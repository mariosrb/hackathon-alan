"""Talk to a doctor from Alan's medical team: share the data (with consent), then message them."""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from ..doctor import DoctorDesk, render_html
from ..http import clean, get_service
from ..i18n import tr
from ..service import GlycoService

router = APIRouter(tags=["médecin"])


def get_desk(request: Request, service: GlycoService = Depends(get_service)) -> DoctorDesk:
    desk = getattr(request.app.state, "doctor", None)
    if desk is None or desk.service is not service:
        desk = request.app.state.doctor = DoctorDesk(service)
    return desk


class ShareIn(BaseModel):
    consent: bool = Field(description="The person explicitly agreed to share their data with the medical team")
    days: int = Field(default=14, ge=1, le=90)


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


@router.get("/users/{user_id}/doctor", summary="What would be shared, the last share and the messages")
def doctor_state(user_id: str, days: int = Query(14, ge=1, le=90), desk: DoctorDesk = Depends(get_desk)):
    last = desk.last_share(user_id)
    return clean({"preview": desk.preview(user_id, days),
                  "share": None if last is None else {"share_id": last["id"], "shared_at": last["shared_at"]},
                  "messages": desk.messages(user_id)})


@router.post("/users/{user_id}/doctor/share", summary="Share the data with the medical team (needs consent)")
def share(user_id: str, body: ShareIn, desk: DoctorDesk = Depends(get_desk)):
    if not body.consent:
        raise HTTPException(400, tr("Il faut ton accord pour partager tes données avec l'équipe médicale.",
                                    "We need your OK before sharing your data with the medical team."))
    return clean(desk.share(user_id, body.days))


@router.post("/users/{user_id}/doctor/messages", summary="Write to the medical team")
def send(user_id: str, body: MessageIn, desk: DoctorDesk = Depends(get_desk)):
    try:
        return clean({"messages": desk.send(user_id, body.text)})
    except PermissionError as e:
        raise HTTPException(409, str(e)) from None


@router.get("/doctor/shares/{share_id}", summary="A shared record, as the doctor receives it (JSON)")
def get_share(share_id: str, desk: DoctorDesk = Depends(get_desk)):
    share = desk.get_share(share_id)
    if share is None:
        raise HTTPException(404, tr("Partage introuvable.", "Share not found."))
    return share


@router.get("/doctor/shares/{share_id}/view", response_class=HTMLResponse, summary="The doctor's page (printable)")
def view_share(share_id: str, desk: DoctorDesk = Depends(get_desk)):
    share = desk.get_share(share_id)
    if share is None:
        raise HTTPException(404, tr("Partage introuvable.", "Share not found."))
    return render_html(share)
