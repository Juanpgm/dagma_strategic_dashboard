from __future__ import annotations

from collections import Counter
from typing import Any

from app.clients.datosdagma import DatosDagmaClient, TableCatalogRow


class CatalogService:
    def __init__(self, client: DatosDagmaClient | None = None) -> None:
        self.client = client or DatosDagmaClient()

    def get_datasets(self) -> dict[str, Any]:
        raw = self.client.get_datasets()
        return {"datasets": self.client.normalize_dataset_names(raw), "raw": raw}

    def get_catalog(self) -> list[TableCatalogRow]:
        cmua = self.client.normalize_table_rows(
            self.client.get_dataset_rows("tables", limit=1000, offset=0),
            database="cmua",
            source_dataset="tables",
        )
        rcd = self.client.normalize_table_rows(
            self.client.get_dataset_rows("rcd_tables", limit=1000, offset=0),
            database="rcd",
            source_dataset="rcd_tables",
        )
        rows = cmua + rcd
        rows.sort(key=lambda item: (item.database, item.schema, item.table))
        return rows

    def filter_catalog(
        self,
        *,
        database: str = "todas",
        schema: str = "",
        search: str = "",
    ) -> dict[str, Any]:
        rows = self.get_catalog()
        filtered: list[TableCatalogRow] = []
        search_lower = search.lower().strip()
        schema_lower = schema.lower().strip()

        for row in rows:
            if database != "todas" and row.database != database:
                continue
            if schema_lower and row.schema.lower() != schema_lower:
                continue
            if search_lower and search_lower not in row.schema.lower() and search_lower not in row.table.lower():
                continue
            filtered.append(row)

        by_database = Counter(item.database for item in filtered)
        return {
            "total": len(rows),
            "filtered": len(filtered),
            "by_database": dict(by_database),
            "rows": [item.to_dict() for item in filtered],
        }

    def get_bootstrap_summary(self) -> dict[str, Any]:
        health = self.client.get_health()
        datasets = self.get_datasets()["datasets"]
        catalog = self.filter_catalog()
        by_schema = Counter(row["schema"] for row in catalog["rows"])

        return {
            "health": health,
            "datasets": datasets,
            "catalog_summary": {
                "total": catalog["total"],
                "filtered": catalog["filtered"],
                "by_database": catalog["by_database"],
                "top_schemas": dict(by_schema.most_common(15)),
            },
        }
