from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_user
from app.api.dependencies.demo import NOT_IN_DEMO
from app.db.database import get_db
from app.errors import AppError
from app.models.api_token import ApiToken
from app.models.user import User
from app.schemas.connect import (
    ConnectConfirm,
    ConnectConfirmed,
    Connected,
    ConnectExchange,
    ConnectInvitation,
    ConnectInvite,
)
from app.services import connect_service
from app.services.token_service import TokenService, token_for

router = APIRouter()


@router.post("", response_model=ConnectConfirmed, dependencies=NOT_IN_DEMO)
def confirm(data: ConnectConfirm, user: User = Depends(require_user), db: Session = Depends(get_db)):
    """The person agrees that the household's overview may act for them (with a session only)."""
    return ConnectConfirmed(redirect_to=connect_service.confirm(db, user, data))


@router.post("/token", response_model=Connected, status_code=status.HTTP_201_CREATED)
def exchange(data: ConnectExchange, request: Request, db: Session = Depends(get_db)):
    """The overview's server collects the key with the one-time code and the secret behind the
    challenge. Without a session: the two are the proof."""
    return connect_service.exchange(db, request, data.code, data.code_verifier)


@router.delete("/token", status_code=status.HTTP_204_NO_CONTENT)
def disconnect(request: Request, user: User = Depends(require_user), db: Session = Depends(get_db)):
    """The key that asks ends itself, whatever it may do."""
    TokenService(db).revoke(user, _key(request).id)


@router.post(
    "/invitations", response_model=ConnectInvitation, status_code=status.HTTP_201_CREATED, dependencies=NOT_IN_DEMO
)
def invite(
    request: Request,
    data: ConnectInvite | None = None,
    _user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    """A one-time invitation to this instance, valid for half an hour, for a person the overview is
    about to send to /connect. Needs the scope "invite".

    With "instead_of" the link made before stops working; if somebody already came in with it, there is
    no other one (409)."""
    return connect_service.invite(db, request, _key(request), data.instead_of if data else None)


def _key(request: Request) -> ApiToken:
    token = token_for(request)
    if token is None:
        raise AppError(404, "token.not_found", "This address is for a key")
    return token
