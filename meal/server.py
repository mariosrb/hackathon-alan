"""Standalone server for the meal feature: uvicorn meal.server:app --port 8001

The main backend can instead do `app.include_router(meal.api.router)`.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import router

app = FastAPI(title="Mo · repas", description="Photo du repas → aliments, grammages et glucides")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(router)


@app.get("/health")
def health():
    return {"ok": True}
