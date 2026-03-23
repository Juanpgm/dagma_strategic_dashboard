from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

import requests

from app.core.config import Settings, settings


class DatosDagmaClientError(RuntimeError):
    """Raised when the remote datosDagma API returns an error or cannot be reached."""


@dataclass(slots=True)
class TableCatalogRow:
    database: str
    schema: str
    table: str
    source_dataset: str

    def to_dict(self) -> dict[str, str]:
        return asdict(self)


class DatosDagmaClient:
    def __init__(self, config: Settings = settings) -> None:
        self.config = config
        self.session = requests.Session()

    def _headers(self, auth_required: bool) -> dict[str, str]:
        headers = {"Accept": "application/json"}
        if auth_required:
            if not self.config.datosdagma_api_key:
                raise DatosDagmaClientError(
                    "No se encontro DATOSDAGMA_API_KEY. Define la variable o habilita el fallback al PDF."
                )
            headers["X-API-Key"] = self.config.datosdagma_api_key
        return headers

    def _request(
        self,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        auth_required: bool = True,
    ) -> Any:
        url = f"{self.config.datosdagma_base_url}{path}"
        try:
            response = self.session.get(
                url,
                headers=self._headers(auth_required),
                params=params,
                timeout=self.config.datosdagma_timeout,
                verify=self.config.datosdagma_verify_ssl,
            )
        except requests.RequestException as exc:
            raise DatosDagmaClientError(f"Error llamando API remota: {exc}") from exc

        try:
            body: Any = response.json()
        except ValueError:
            body = {"raw": response.text}

        if not response.ok:
            raise DatosDagmaClientError(f"HTTP {response.status_code}: {body}")

        return body

    def get_health(self) -> Any:
        return self._request("/v1/health", auth_required=False)

    def get_datasets(self) -> Any:
        return self._request("/v1/datasets")

    def get_dataset_rows(self, dataset: str, limit: int = 100, offset: int = 0) -> Any:
        return self._request(f"/v1/data/{dataset}", params={"limit": limit, "offset": offset})

    def get_table_preview(
        self,
        *,
        database: str,
        schema: str,
        table: str,
        limit: int = 20,
        offset: int = 0,
    ) -> Any:
        return self._request(
            "/v1/table-preview",
            params={
                "db": database,
                "schema": schema,
                "table": table,
                "limit": limit,
                "offset": offset,
            },
        )

    @staticmethod
    def normalize_dataset_names(payload: Any) -> list[str]:
        if isinstance(payload, list):
            result: list[str] = []
            for item in payload:
                if isinstance(item, str):
                    result.append(item)
                elif isinstance(item, dict):
                    for key in ("name", "dataset", "id"):
                        value = item.get(key)
                        if value:
                            result.append(str(value))
                            break
            return result

        if isinstance(payload, dict):
            for key in ("datasets", "data", "items", "result"):
                if key in payload:
                    return DatosDagmaClient.normalize_dataset_names(payload[key])

        return []

    @staticmethod
    def normalize_table_rows(payload: Any, *, database: str, source_dataset: str) -> list[TableCatalogRow]:
        if isinstance(payload, dict) and isinstance(payload.get("rows"), list):
            rows = payload["rows"]
        elif isinstance(payload, list):
            rows = payload
        else:
            rows = []

        normalized: list[TableCatalogRow] = []
        for row in rows:
            if not isinstance(row, dict):
                continue

            schema = str(row.get("schemaname") or row.get("schema") or "").strip()
            table = str(row.get("tablename") or row.get("table") or row.get("name") or "").strip()
            if schema and table:
                normalized.append(
                    TableCatalogRow(
                        database=database,
                        schema=schema,
                        table=table,
                        source_dataset=source_dataset,
                    )
                )

        return normalized
