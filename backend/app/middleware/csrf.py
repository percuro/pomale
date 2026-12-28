from urllib.parse import urlparse

from fastapi import Request

from app.config import csrf_enabled, get_allowed_origins
from app.errors import error_response
from app.services.auth_service import SESSION_COOKIE_NAME

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
CSRF_HEADER = "X-Habit-CSRF"
CODE_EXCHANGE = "/v1/connect/token"


def _is_api_key_request(request: Request) -> bool:
    """An API key (iOS shortcut, scripts) sends no session cookie and no Origin. A browser never adds
    a bearer key on its own, so such a request cannot be forged by another site; what a key may do
    is limited in token_service. With the session cookie, the request is a session (require_user
    decides the same way) and checked as usual. Other cookies, e.g. of an auth proxy, change nothing."""
    return (
        request.headers.get("Authorization", "").lower().startswith("bearer ")
        and SESSION_COOKIE_NAME not in request.cookies
    )


def _is_code_exchange(request: Request) -> bool:
    """The overview's server collects its key (connect_service). It has no session a foreign site
    could misuse; the one-time code and the secret in the body are what counts."""
    path = request.scope["path"]
    root = request.scope.get("root_path", "")
    if root and path.startswith(root):
        path = path[len(root) :]
    return request.method == "POST" and path == CODE_EXCHANGE and SESSION_COOKIE_NAME not in request.cookies


def _rejected():
    return error_response(403, "csrf.invalid_origin", "Request origin not allowed")


async def enforce_csrf(request: Request, call_next):
    if not csrf_enabled() or request.method not in UNSAFE_METHODS:
        return await call_next(request)
    if _is_api_key_request(request) or _is_code_exchange(request):
        return await call_next(request)

    if request.headers.get(CSRF_HEADER) != "1":
        return _rejected()

    origin = request.headers.get("Origin")
    if not origin:
        referer = request.headers.get("Referer")
        if referer:
            parsed = urlparse(referer)
            origin = f"{parsed.scheme}://{parsed.netloc}"
    trusted_origins = set(get_allowed_origins())
    if not origin or origin.rstrip("/") not in trusted_origins:
        return _rejected()

    return await call_next(request)
