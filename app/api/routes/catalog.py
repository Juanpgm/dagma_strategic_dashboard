from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse

from app.clients.datosdagma import DatosDagmaClient, DatosDagmaClientError
from app.schemas.catalog import BootstrapSummaryResponse, DatasetListResponse, TableCatalogResponse
from app.services.catalog_service import CatalogService

router = APIRouter(tags=["catalog"])


def _service() -> CatalogService:
    return CatalogService(DatosDagmaClient())


@router.get("/health", summary="Estado de la API remota")
def health() -> Any:
    try:
        return DatosDagmaClient().get_health()
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/datasets", response_model=DatasetListResponse, summary="Datasets disponibles")
def datasets() -> DatasetListResponse:
    try:
        return DatasetListResponse(**_service().get_datasets())
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/tables", summary="Compatibilidad: lista simple de tablas CMUA")
def tables(
    limit: int = Query(default=500, ge=1, le=5000),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    client = DatosDagmaClient()
    try:
        body = client.get_dataset_rows("tables", limit=limit, offset=offset)
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    rows = client.normalize_table_rows(body, database="cmua", source_dataset="tables")
    return {"count": len(rows), "tables": [row.table for row in rows], "raw": body}


@router.get("/data/{dataset}", summary="Compatibilidad: consulta generica de dataset")
def dataset_data(
    dataset: str,
    limit: int = Query(default=100, ge=1, le=5000),
    offset: int = Query(default=0, ge=0),
) -> JSONResponse:
    try:
        body = DatosDagmaClient().get_dataset_rows(dataset, limit=limit, offset=offset)
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return JSONResponse(content=body)


@router.get("/catalog/tables", response_model=TableCatalogResponse, summary="Catalogo unificado de tablas")
def catalog_tables(
    db: str = Query(default="todas", pattern="^(cmua|rcd|todas)$"),
    schema: str = Query(default=""),
    search: str = Query(default=""),
) -> TableCatalogResponse:
    try:
        payload = _service().filter_catalog(database=db, schema=schema, search=search)
        return TableCatalogResponse(**payload)
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/table-preview", summary="Preview normalizado de una tabla")
def table_preview(
    db: str = Query(min_length=1),
    schema: str = Query(min_length=1),
    table: str = Query(min_length=1),
    limit: int = Query(default=20, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> JSONResponse:
    try:
        payload = DatosDagmaClient().get_table_preview(
            database=db,
            schema=schema,
            table=table,
            limit=limit,
            offset=offset,
        )
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return JSONResponse(content=payload)


@router.get("/dashboard/bootstrap", response_model=BootstrapSummaryResponse, summary="Resumen para inicializar dashboards")
def dashboard_bootstrap() -> BootstrapSummaryResponse:
    try:
        return BootstrapSummaryResponse(**_service().get_bootstrap_summary())
    except DatosDagmaClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
