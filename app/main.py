from __future__ import annotations

from fastapi import FastAPI

from app.api.routes.catalog import router as catalog_router
from app.core.config import settings

app = FastAPI(
    title=settings.app_name,
    description=(
        "Backend modular para exploracion y futura analitica ejecutiva del DAGMA. "
        "Expone compatibilidad con el proxy actual y agrega endpoints listos para dashboard."
    ),
    version="0.1.0",
)

app.include_router(catalog_router)


@app.get("/", tags=["meta"], summary="Resumen del servicio")
def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "environment": settings.app_env,
        "docs": "/docs",
        "openapi": "/openapi.json",
        "health": "/health",
        "bootstrap": "/dashboard/bootstrap",
        "catalog": "/catalog/tables",
        "preview": "/table-preview",
    }
