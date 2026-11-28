"""HTTP routes, one module per feature.

To add a feature: create `routes/<feature>.py` with a `router = APIRouter(tags=[...])`, put the
logic in a service method (or its own module), then add the router to ROUTERS below. Routes get
the service with `Depends(get_service)`; an unknown user raises `UserNotFound`, which the app
turns into a 404 for every route.
"""
from . import chat, demo, doctor, meals, scan, sensor, story, system, users

ROUTERS = [
    chat.router,         # /users/{id}/chat : Mo's chat (Claude + live data)
    doctor.router,       # /users/{id}/doctor... : share data with Alan's doctors, message them
    story.router,        # /users/{id}/story : Mo explains the day (home screen cards)
    system.router,       # /health, /model
    users.router,        # /users, /users/{id}/status|forecast|glucose|readings|events|report
    meals.router,        # /users/{id}/meals (list, manual entry, photo confirmation)
    meals.photo_router,  # /meals/... : photo analysis and corrections, from ../meal
    scan.router,         # /products/{barcode} : scan tab, from ../scan
    sensor.router,       # /session/connect, /sync
    demo.router,         # /demo/replay
]
