"""Chat with Mo: the app sends the conversation, Claude answers with the person's live data."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from ..chat import ChatUnavailable, MoChat
from ..http import get_service
from ..service import GlycoService

router = APIRouter(tags=["chat"])

MAX_TEXT = 2000


class ChatMessage(BaseModel):
    from_: Literal["me", "mo"] = Field(alias="from")
    text: str = Field(max_length=MAX_TEXT)


class ChatIn(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, description="Whole conversation, oldest first; last one from « me »")
    first_name: str | None = Field(default=None, max_length=40, description="Prénom affiché dans l'app, pour que Mo salue")


def get_chat(request: Request, service: GlycoService = Depends(get_service)) -> MoChat:
    chat = getattr(request.app.state, "chat", None)
    if chat is None:  # built on first use: the backend starts even without Claude credentials
        chat = request.app.state.chat = MoChat(service)
    return chat


# Plain `def`: FastAPI runs it in a thread pool, so the Claude call (a few seconds) blocks nothing else.
@router.post("/users/{user_id}/chat", summary="Envoyer un message à Mo, recevoir sa réponse")
def chat(user_id: str, body: ChatIn, mo: MoChat = Depends(get_chat)):
    history = [{"from": m.from_, "text": m.text} for m in body.messages]
    try:
        return mo.reply(user_id, history, body.first_name)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None
    except ChatUnavailable as e:
        raise HTTPException(502, str(e)) from None
