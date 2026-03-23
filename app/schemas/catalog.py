from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


DatabaseName = Literal["cmua", "rcd", "todas"]


class DatasetListResponse(BaseModel):
    datasets: list[str]
    raw: Any


class TableCatalogRowModel(BaseModel):
    database: str
    schema: str
    table: str
    source_dataset: str


class TableCatalogResponse(BaseModel):
    total: int
    filtered: int
    by_database: dict[str, int]
    rows: list[TableCatalogRowModel]


class TablePreviewRequest(BaseModel):
    db: str = Field(min_length=1)
    schema: str = Field(min_length=1)
    table: str = Field(min_length=1)
    limit: int = Field(default=20, ge=1, le=200)
    offset: int = Field(default=0, ge=0)


class BootstrapSummaryResponse(BaseModel):
    health: Any
    datasets: list[str]
    catalog_summary: dict[str, Any]
