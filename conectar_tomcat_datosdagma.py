from __future__ import annotations

import argparse
import sys

from app.clients.datosdagma import DatosDagmaClient, DatosDagmaClientError
from app.core.config import settings


def mask_secret(secret: str | None) -> str:
    if not secret:
        return "<NO_DEFINIDA>"
    if len(secret) <= 6:
        return "***"
    return f"{secret[:3]}***{secret[-3:]}"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Smoke test de conectividad contra datosDagma.")
    parser.add_argument("--preview-db", default="", help="Base publicada para preview, por ejemplo cmua o rcd.")
    parser.add_argument("--preview-schema", default="", help="Esquema de la tabla a muestrear.")
    parser.add_argument("--preview-table", default="", help="Tabla a muestrear.")
    parser.add_argument("--preview-limit", default=5, type=int, help="Filas de muestra para preview.")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    client = DatosDagmaClient(settings)

    print("=== Conexion API datosDagma ===")
    print(f"Base URL: {settings.datosdagma_base_url}")
    print(f"API Key usada: {mask_secret(settings.datosdagma_api_key)}")
    print(f"Verify SSL: {settings.datosdagma_verify_ssl}")

    try:
        health = client.get_health()
        datasets_raw = client.get_datasets()
        datasets = client.normalize_dataset_names(datasets_raw)
        cmua_rows = client.normalize_table_rows(
            client.get_dataset_rows("tables", limit=1000, offset=0),
            database="cmua",
            source_dataset="tables",
        )
        rcd_rows = client.normalize_table_rows(
            client.get_dataset_rows("rcd_tables", limit=1000, offset=0),
            database="rcd",
            source_dataset="rcd_tables",
        )
    except DatosDagmaClientError as exc:
        print(f"[ERROR] {exc}")
        return 1

    print(f"Health: {health}")
    print(f"Datasets detectados: {datasets if datasets else '[no reconocido]'}")
    print(f"Total tablas CMUA visibles: {len(cmua_rows)}")
    print(f"Total tablas RCD visibles: {len(rcd_rows)}")

    if args.preview_db and args.preview_schema and args.preview_table:
        try:
            preview = client.get_table_preview(
                database=args.preview_db,
                schema=args.preview_schema,
                table=args.preview_table,
                limit=args.preview_limit,
                offset=0,
            )
        except DatosDagmaClientError as exc:
            print(f"[ERROR] Preview fallido: {exc}")
            return 1

        columns = preview.get("columns") if isinstance(preview, dict) else None
        rows = preview.get("rows") if isinstance(preview, dict) else None
        print("\n=== Preview de tabla ===")
        print(f"Tabla: {args.preview_db}.{args.preview_schema}.{args.preview_table}")
        print(f"Columnas: {columns if isinstance(columns, list) else '[no disponibles]'}")
        print(f"Filas recuperadas: {len(rows) if isinstance(rows, list) else 0}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
