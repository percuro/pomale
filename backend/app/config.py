"""Runtime configuration, read from environment variables.

Only PUBLIC_URL is required in production; everything else has a safe default.
See docs/configuration.md for the full reference.
"""

import logging
import os
from dataclasses import dataclass
from datetime import time
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

APP_NAME = "pomale"

logger = logging.getLogger(__name__)


class ConfigError(RuntimeError):
    """Raised when the configuration cannot work; the message is shown to the operator."""


TRUE_VALUES = {"1", "true", "yes", "on"}
FALSE_VALUES = {"0", "false", "no", "off"}
COOKIE_SAMESITE_VALUES = {"lax", "strict", "none"}


def env_bool(name: str, default: bool = False) -> bool:
    """An unset or empty variable is the default; anything but on/off values stops the start."""
    value = os.getenv(name)
    if value is None or not value.strip():
        return default
    value = value.strip().lower()
    if value in TRUE_VALUES:
        return True
    if value in FALSE_VALUES:
        return False
    raise ConfigError(f"{name} must be true or false (also on/off, yes/no, 1/0), got {value!r}")


def env_positive_int(name: str, default: int) -> int:
    """An unset or empty variable is the default; anything but a whole number above 0 stops the start."""
    value = os.getenv(name, "").strip()
    if not value:
        return default
    try:
        number = int(value)
    except ValueError:
        number = 0
    if number <= 0:
        raise ConfigError(f"{name} must be a whole number above 0, got {value!r}")
    return number


def get_database_url() -> str:
    return os.getenv("DATABASE_URL", "sqlite:////data/habits.db")


def get_public_url() -> str:
    """External base URL, e.g. https://habits.example.org (no path)."""
    value = os.getenv("PUBLIC_URL", "").strip().rstrip("/")
    if not value:
        raise ConfigError("PUBLIC_URL is not set, e.g. PUBLIC_URL=https://habits.example.org")
    parts = urlsplit(value)
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        raise ConfigError(f"PUBLIC_URL must start with http:// or https:// (got {value!r})")
    if parts.path not in {"", "/"}:
        raise ConfigError("PUBLIC_URL must not contain a path; serving under a sub-path is not supported")
    return f"{parts.scheme}://{parts.netloc}"


def get_vorzimma_url() -> str | None:
    """The household's overview (vorzimma): opened from there, the app shows a link back to it."""
    value = os.getenv("VORZIMMA_URL", "").strip()
    if not value:
        return None
    parts = urlsplit(value)
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        raise ConfigError(f"VORZIMMA_URL must start with http:// or https:// and name a host (got {value!r})")
    return value


def get_allowed_origins() -> list[str]:
    """Origins allowed for state-changing requests: PUBLIC_URL plus optional CORS_ORIGINS."""
    origins = [get_public_url()]
    extra = os.getenv("CORS_ORIGINS", "")
    origins += [origin.strip().rstrip("/") for origin in extra.split(",") if origin.strip()]
    return origins


def csrf_enabled() -> bool:
    return env_bool("CSRF_PROTECTION", True)


def cookie_secure() -> bool:
    """Secure cookies unless explicitly disabled; defaults to on for https PUBLIC_URL."""
    if os.getenv("COOKIE_SECURE", "").strip():
        return env_bool("COOKIE_SECURE")
    return get_public_url().startswith("https://")


def get_cookie_samesite() -> str:
    value = os.getenv("COOKIE_SAMESITE", "").strip().lower() or "lax"
    if value not in COOKIE_SAMESITE_VALUES:
        raise ConfigError(f"COOKIE_SAMESITE must be lax, strict or none, got {value!r}")
    return value


def get_session_idle_minutes() -> int:
    return env_positive_int("SESSION_IDLE_MINUTES", 30 * 24 * 60)


def get_session_absolute_hours() -> int:
    return env_positive_int("SESSION_ABSOLUTE_HOURS", 90 * 24)


# Removed settings: still set, they stop the start with a hint instead of being ignored silently
REMOVED_SETTINGS = {
    "TRACKER_TZ": "TRACKER_TZ was removed in 1.0, set DEFAULT_TIMEZONE instead",
}


def check_removed_settings() -> None:
    for name, hint in REMOVED_SETTINGS.items():
        if os.getenv(name, "").strip():
            raise ConfigError(hint)


def get_default_timezone_name() -> str:
    return os.getenv("DEFAULT_TIMEZONE", "").strip() or "UTC"


@lru_cache
def _zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ConfigError(f"Unknown time zone {name!r} in DEFAULT_TIMEZONE") from exc


def get_default_timezone() -> ZoneInfo:
    return _zone(get_default_timezone_name())


REGISTRATION_MODES = ("invite", "open")


def get_registration_mode() -> str:
    """invite (default): accounts only through an admin's invitation; open: anyone may register."""
    value = os.getenv("REGISTRATION", "").strip().lower() or "invite"
    if value not in REGISTRATION_MODES:
        raise ConfigError(f"REGISTRATION must be 'invite' or 'open' (got {value!r})")
    return value


def get_invite_expiry_days() -> int:
    return env_positive_int("INVITE_EXPIRY_DAYS", 7)


def get_audit_retention_days() -> int:
    return env_positive_int("AUDIT_RETENTION_DAYS", 180)


@dataclass(frozen=True)
class OidcSettings:
    issuer: str
    client_id: str
    # None = public client: PKCE only, no client authentication at the token endpoint
    client_secret: str | None
    scopes: str
    # Name on the sign-in button, e.g. "Authelia"; None = a translated "single sign-on"
    label: str | None
    auto_create: bool


def get_oidc_settings() -> OidcSettings | None:
    """None when OIDC is not configured (OIDC_ISSUER empty)."""
    issuer = os.getenv("OIDC_ISSUER", "").strip()
    if not issuer:
        return None
    parts = urlsplit(issuer)
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        raise ConfigError(f"OIDC_ISSUER must start with https:// (got {issuer!r})")
    client_id = os.getenv("OIDC_CLIENT_ID", "").strip()
    if not client_id:
        raise ConfigError("OIDC_CLIENT_ID is required when OIDC_ISSUER is set")
    scopes = " ".join(os.getenv("OIDC_SCOPES", "").split()) or "openid profile email"
    if "openid" not in scopes.split():
        raise ConfigError(f"OIDC_SCOPES must contain openid (got {scopes!r})")
    return OidcSettings(
        # Compared exactly with the provider's "issuer"; only a trailing slash is forgiven
        issuer=issuer,
        client_id=client_id,
        client_secret=os.getenv("OIDC_CLIENT_SECRET", "").strip() or None,
        scopes=scopes,
        label=os.getenv("OIDC_LABEL", "").strip()[:40] or None,
        auto_create=env_bool("OIDC_AUTO_CREATE", False),
    )


def password_login_enabled() -> bool:
    """PASSWORD_LOGIN=off: accounts sign in, register and are set up through OIDC only."""
    return env_bool("PASSWORD_LOGIN", True)


def get_oidc_redirect_uri() -> str:
    return f"{get_public_url()}/api/v1/auth/oidc/callback"


def api_docs_enabled() -> bool:
    """API_DOCS=false hides /api/openapi.json (the API itself is unaffected)."""
    return env_bool("API_DOCS", True)


def demo_mode() -> bool:
    """DEMO_MODE=true: a public demo that resets itself every hour (services/demo_service.py)."""
    return env_bool("DEMO_MODE", False)


def backup_enabled() -> bool:
    """BACKUP_ENABLED=false turns off the daily backup (a backup can still be made by hand)."""
    return env_bool("BACKUP_ENABLED", True) and not demo_mode()


def get_backup_time() -> time:
    """BACKUP_TIME: local time (DEFAULT_TIMEZONE) of the daily backup, "HH:MM"."""
    value = os.getenv("BACKUP_TIME", "").strip() or "03:00"
    try:
        hours, minutes = value.split(":")
        return time(int(hours), int(minutes))
    except ValueError as exc:
        raise ConfigError(f"BACKUP_TIME must be a time like 03:00, not {value!r}") from exc


def get_backup_keep_days() -> int:
    value = os.getenv("BACKUP_KEEP_DAYS", "").strip() or "14"
    if not value.isdigit() or not 1 <= int(value) <= 365:
        raise ConfigError(f"BACKUP_KEEP_DAYS must be a number of days from 1 to 365, not {value!r}")
    return int(value)


def get_backup_dir() -> Path:
    """BACKUP_DIR, by default "backups" next to the database file (/data/backups in the image)."""
    value = os.getenv("BACKUP_DIR", "").strip()
    if value:
        return Path(value)
    url = get_database_url()
    prefix = "sqlite:///"
    if not url.startswith(prefix):
        raise ConfigError("Backups need a SQLite DATABASE_URL")
    return Path(url[len(prefix) :]).parent / "backups"


def push_enabled() -> bool:
    """PUSH_ENABLED=false turns reminders off: no scheduler, no push endpoints, no UI."""
    return env_bool("PUSH_ENABLED", True) and not demo_mode()


def get_push_contact() -> str:
    """VAPID "sub": how push services can reach the operator. Apple requires mailto: or https://."""
    value = os.getenv("PUSH_CONTACT", "").strip()
    if not value:
        return get_public_url()
    if not (value.startswith("mailto:") or value.startswith("https://")):
        raise ConfigError(f"PUSH_CONTACT must start with mailto: or https:// (got {value!r})")
    return value


# Hosts of the push services that browsers use. Push subscriptions with any other endpoint are
# rejected, so the server never sends requests to addresses a user made up.
DEFAULT_PUSH_HOSTS = (
    "fcm.googleapis.com",  # Chrome, Edge on Android, Opera, Samsung Internet
    "*.push.services.mozilla.com",  # Firefox
    "*.notify.windows.com",  # Edge on Windows
    "*.push.apple.com",  # Safari, iPhone and iPad home-screen apps
)


def get_push_allowed_hosts() -> tuple[str, ...]:
    """The defaults plus PUSH_ALLOWED_HOSTS (comma-separated; "*.example.org" matches subdomains)."""
    extra = os.getenv("PUSH_ALLOWED_HOSTS", "")
    return DEFAULT_PUSH_HOSTS + tuple(host.strip().lower() for host in extra.split(",") if host.strip())


def _is_local(host: str) -> bool:
    return host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".localhost")


def _check_demo_mode() -> None:
    """The demo turns off what makes no sense for a shared, hourly reset account; it refuses
    settings that ask for it explicitly."""
    conflicts = []
    if env_bool("PUSH_ENABLED", False):
        conflicts.append("PUSH_ENABLED")
    if env_bool("BACKUP_ENABLED", False):
        conflicts.append("BACKUP_ENABLED")
    if get_registration_mode() != "invite":
        conflicts.append("REGISTRATION")
    if not password_login_enabled():
        conflicts.append("PASSWORD_LOGIN")
    if os.getenv("OIDC_ISSUER", "").strip():
        conflicts.append("OIDC_ISSUER")
    if conflicts:
        raise ConfigError(f"DEMO_MODE=true does not work with {', '.join(conflicts)}; leave them unset")


def validate() -> None:
    """Fail fast at startup with a readable message instead of on the first request."""
    check_removed_settings()
    if demo_mode():
        _check_demo_mode()
    get_public_url()
    get_default_timezone()
    get_registration_mode()
    get_vorzimma_url()
    # Typos in on/off and number settings stop the start instead of silently using the default
    csrf_enabled()
    cookie_secure()
    get_cookie_samesite()
    get_session_idle_minutes()
    get_session_absolute_hours()
    get_invite_expiry_days()
    get_audit_retention_days()
    password_login_enabled()
    api_docs_enabled()
    backup_enabled()
    push_enabled()
    if push_enabled():
        get_push_contact()
    get_backup_time()
    get_backup_keep_days()
    get_backup_dir()
    oidc = get_oidc_settings()
    if not password_login_enabled() and oidc is None:
        raise ConfigError("PASSWORD_LOGIN=off needs OIDC: set OIDC_ISSUER and OIDC_CLIENT_ID")
    if oidc is not None:
        # The provider is not contacted here: pomale starts even while it is down
        host = urlsplit(oidc.issuer).hostname or ""
        if oidc.issuer.startswith("http://") and not _is_local(host):
            logger.warning("OIDC_ISSUER uses http://; tokens and codes travel unencrypted")
