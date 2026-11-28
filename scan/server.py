"""Standalone server for the scan tab: uvicorn scan.server:app --port 8002

The main backend mounts the same router: `app.include_router(scan.api.router)`.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import router

app = FastAPI(title="Mo · scan", description="Code-barres → couleur vert / jaune / rouge pour la glycémie")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(router)


@app.get("/health")
def health():
    return {"ok": True}
