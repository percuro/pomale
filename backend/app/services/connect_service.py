"""Connecting the household's overview (vorzimma) without copying a key.

The overview sends the person to /connect with a request: a state, a PKCE challenge and what it
would like to do. The person confirms it here, and the browser goes back with a one-time code. The
overview's server then trades the code, together with the secret behind the challenge, for a key
of this person (token_service). The key is listed in the profile and revoked there like any other.

What keeps this narrow:

- The browser only goes back to VORZIMMA_URL, the address the operator configured. No address is
  taken from the request, and without VORZIMMA_URL nothing here works.
- The code is in the fragment of that address, good for two minutes and one try, and worth nothing
  without the secret, which never passes the browser.
- Only CONNECT_SCOPES can be asked for. What this version does not know is left out, so a newer
  overview still connects, with less.

Inviting: with the scope "invite" the overview's server can make a one-time link to this instance, for
somebody it invited itself and at the moment they come (docs/api.md). It hands the link over in the
fragment of /connect, and the page there makes the account and connects in one go. Only an admin can
give this scope, and it ends when they are none any more. The link makes ordinary accounts only, is
good for half an hour and for one person.

Codes are kept in memory, hashed: exactly one process runs (SQLite), and after a restart the
person confirms again.
"""

import base64
import hashlib
import secrets
from dataclasses import dataclass
from datetime import timedelta
from threading import Lock
from time import monotonic
from urllib.parse import urlencode, urlsplit

from fastapi import Request
from sqlalchemy.orm import Session

from app.config import get_vorzimma_url
from app.errors import AppError
from app.models.api_token import SCOPE_CHECKIN, SCOPE_INVITE, SCOPE_READ, ApiToken
from app.models.user import User
from app.schemas.connect import ConnectConfirm
from app.services import audit_service
from app.services.invitation_service import InvitationService
from app.services.login_rate_limiter import LoginRateLimiter
from app.services.token_service import TokenService, hash_token, token_rate_limiter

# The two scopes every key can have, for all habits, also those created later, and inviting
CONNECT_SCOPES = (SCOPE_READ, SCOPE_CHECKIN, SCOPE_INVITE)
# The page of the overview that takes the code
RETURN_PATH = "/connected"
CODE_SECONDS = 120
CODES_PER_ACCOUNT = 5
# Made when the person is on their way here, so it need not last
INVITATION_FOR = timedelta(minutes=30)
INVITATIONS_PER_DAY = 20
# Counts every invitation of a key, not only failures
invitation_limiter = LoginRateLimiter(
    name="connect_invite", window_seconds=24 * 60 * 60, account_limit=INVITATIONS_PER_DAY, ip_limit=10**9
)


@dataclass(frozen=True)
class Grant:
    user_id: int
    scopes: tuple[str, ...]
    challenge: str
    expires: float


class Grants:
    """The confirmed requests nobody has collected yet, by the hash of their code."""

    def __init__(self) -> None:
        self._grants: dict[str, Grant] = {}
        self._lock = Lock()

    def add(self, code: str, grant: Grant) -> None:
        with self._lock:
            now = monotonic()
            self._grants = {key: kept for key, kept in self._grants.items() if kept.expires > now}
            own = [key for key, kept in self._grants.items() if kept.user_id == grant.user_id]
            if len(own) >= CODES_PER_ACCOUNT:
                # The oldest makes room: a dict keeps the order things were added in
                del self._grants[own[0]]
            self._grants[hash_token(code)] = grant

    def take(self, code: str) -> Grant | None:
        """Every code works once, also when the rest of the attempt is wrong."""
        with self._lock:
            grant = self._grants.pop(hash_token(code), None)
        return grant if grant is not None and grant.expires > monotonic() else None

    def reset(self) -> None:
        with self._lock:
            self._grants.clear()


grants = Grants()


def _home() -> str:
    url = get_vorzimma_url()
    if url is None:
        raise AppError(404, "connect.off", "This instance is not set up to be connected")
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}{parts.path.rstrip('/')}"


def challenge_of(verifier: str) -> str:
    return base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode("ascii")


def confirm(db: Session, user: User, data: ConnectConfirm) -> str:
    """The address the browser goes back to, with a code for the key the person agreed to."""
    home = _home()
    scopes = tuple(scope for scope in CONNECT_SCOPES if scope in data.scopes)
    # Left out like a scope nobody knows: the overview sees what it got
    if SCOPE_INVITE in scopes and not user.is_admin:
        scopes = tuple(scope for scope in scopes if scope != SCOPE_INVITE)
    if not scopes:
        raise AppError(422, "connect.nothing_known", "Nothing asked for is known here")
    # Said here, where the person can do something about it, not only when the code is used
    TokenService(db).check_new(user)
    code = secrets.token_urlsafe(32)
    grants.add(code, Grant(user.id, scopes, data.code_challenge, monotonic() + CODE_SECONDS))
    return f"{home}{RETURN_PATH}#{urlencode({'code': code, 'state': data.state})}"


def exchange(db: Session, request: Request, code: str, verifier: str) -> dict:
    """The key, for the server that started the request. Wrong codes count like wrong keys,
    and like there the right one always gets through."""
    home = _home()
    address = audit_service.client_ip(request) or "unknown"
    grant = grants.take(code)
    user = db.get(User, grant.user_id) if grant is not None else None
    fits = grant is not None and secrets.compare_digest(challenge_of(verifier), grant.challenge)
    if not fits or user is None or not user.is_active:
        token_rate_limiter.check(address, address)
        audit_service.record_failure(db, token_rate_limiter, address, request)
        raise AppError(400, "connect.code_invalid", "The code is wrong, used or expired")
    label = urlsplit(home).netloc[:80]
    _, raw = TokenService(db).create(user, label, list(grant.scopes), habit_ids=[])
    return {"token": raw, "scopes": list(grant.scopes), "account": user.display_name or user.username}


def invite(db: Session, request: Request, key: ApiToken, instead_of: str | None = None) -> dict:
    """A one-time link for a new account. Whether the key's owner may still invite is asked anew each
    time: who is no longer an admin cannot let anybody in through an old key either."""
    if not key.user.is_admin:
        raise AppError(403, "auth.forbidden", "Only admins may do this")
    counted = f"key-{key.id}"
    invitation_limiter.check(counted, "-")
    invitations = InvitationService(db)
    token, expires_at = invitations.create_for_connection(key.user, key.label, INVITATION_FOR, instead_of)
    audit_service.record_failure(db, invitation_limiter, counted, request, target=key.user)
    audit_service.record(db, "token.invited", actor=key.user, target=key.user, label=key.label)
    return {"token": token, "expires_at": expires_at}
