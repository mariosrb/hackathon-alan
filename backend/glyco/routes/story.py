"""Mo's story of the day: gentle cards that explain the day from the person's data (home screen)."""
from fastapi import APIRouter, Depends, Request

from ..http import clean, get_service
from ..service import GlycoService
from ..story import StoryDesk

router = APIRouter(tags=["accueil"])


def get_story(request: Request, service: GlycoService = Depends(get_service)) -> StoryDesk:
    desk = getattr(request.app.state, "story", None)
    if desk is None or desk.service is not service:
        desk = request.app.state.story = StoryDesk(service)
    return desk


@router.get("/users/{user_id}/story", summary="Mo explains the day in 2-3 gentle cards (pending: Claude is writing)")
def story(user_id: str, desk: StoryDesk = Depends(get_story)):
    return clean(desk.get(user_id))
