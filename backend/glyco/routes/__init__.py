"""HTTP routes, one module per feature.

To add a feature: create `routes/<feature>.py` with a `router = APIRouter(tags=[...])`, put the
logic in a service method (or its own module), then add the router to ROUTERS below. Routes get
the service with `Depends(get_service)`; an unknown user raises `UserNotFound`, which the app
turns into a 404 for every route.
"""
from . import demo, meals, sensor, system, users

ROUTERS = [
    system.router,       # /health, /model
    users.router,        # /users, /users/{id}/status|forecast|glucose|readings|events|report
    meals.router,        # /users/{id}/meals (list, manual entry, photo confirmation)
    meals.photo_router,  # /meals/... : photo analysis and corrections, from ../meal
    sensor.router,       # /session/connect, /sync
    demo.router,         # /demo/replay
]
