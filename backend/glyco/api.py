"""App factory. Run with: uv run uvicorn glyco.api:app --reload  (docs at /docs).

The routes live in glyco/routes/ (one module per feature), the logic in glyco/service.py,
the background loops (demo replays, LibreLinkUp polling) in glyco/background.py.
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import background
from .config import Settings
from .i18n import LanguageMiddleware, tr
from .model import Forecaster
from .routes import ROUTERS
from .service import GlycoService, UserNotFound
from .storage import Storage

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


def create_app(settings: Settings | None = None, service: GlycoService | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    if service is None:
        service = GlycoService(settings, Storage(settings.db_path), Forecaster(settings.model_dir))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        tasks = background.start(service, settings)
        yield
        for t in tasks:
            t.cancel()

    app = FastAPI(title="Glyco API", version="0.2.0", lifespan=lifespan,
                  description="Prévision de glycémie, alertes précoces, messages de Mo, photo de repas et rapport médecin.")
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"])
    app.add_middleware(LanguageMiddleware)  # Accept-Language: en -> English texts, otherwise French
    app.state.service = service

    @app.exception_handler(UserNotFound)
    async def unknown_user(request: Request, exc: UserNotFound):
        return JSONResponse(status_code=404, content={"detail": tr(f"Utilisateur inconnu : {exc.args[0]}",
                                                                      f"Unknown user: {exc.args[0]}")})

    for router in ROUTERS:
        app.include_router(router)
    return app


def __getattr__(name: str):  # `uvicorn glyco.api:app` builds the app lazily
    if name == "app":
        globals()["app"] = create_app()
        return globals()["app"]
    raise AttributeError(name)
