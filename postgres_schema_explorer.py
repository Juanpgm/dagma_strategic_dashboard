from __future__ import annotations

import os
import sys
from pathlib import Path
from urllib.parse import quote_plus

from sqlalchemy import create_engine, inspect, text

ENV_PATH = Path('.env')
TABLES_OUT = Path('postgres_tables.txt')
MERMAID_OUT = Path('postgres_er_diagram.mmd')


def load_dotenv(path: Path) -> None:
    if not path.exists():
        return

    for raw in path.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def env(name: str, default: str | None = None) -> str | None:
    value = os.getenv(name, default)
    if value is None:
        return None
    value = value.strip()
    return value if value else None


def build_pg_url() -> str:
    host = env('PGHOST')
    port = env('PGPORT', '5432')
    db = env('PGDATABASE')
    user = env('PGUSER')
    password = env('PGPASSWORD')

    missing = [
        name
        for name, val in {
            'PGHOST': host,
            'PGDATABASE': db,
            'PGUSER': user,
            'PGPASSWORD': password,
        }.items()
        if not val
    ]
    if missing:
        raise ValueError('Faltan variables PostgreSQL: ' + ', '.join(missing))

    return (
        f"postgresql+psycopg2://{quote_plus(user)}:{quote_plus(password)}"
        f"@{host}:{port}/{db}"
    )


def get_target_schemas(all_schemas: list[str]) -> list[str]:
    raw = env('PGSCHEMAS')
    if not raw:
        return [s for s in all_schemas if s not in {'information_schema', 'pg_catalog'}]
    wanted = [part.strip() for part in raw.split(',') if part.strip()]
    return [s for s in wanted if s in all_schemas]


def sanitize_mermaid_id(value: str) -> str:
    return ''.join(ch if ch.isalnum() else '_' for ch in value)


def to_int(value: str | None, default: int) -> int:
    try:
        return int(value) if value else default
    except ValueError:
        return default


def main() -> int:
    load_dotenv(ENV_PATH)

    try:
        url = build_pg_url()
    except ValueError as exc:
        print(f"[ERROR] {exc}")
        print('Completa credenciales en .env y vuelve a ejecutar.')
        return 1

    engine = create_engine(url)
    try:
        with engine.connect() as conn:
            conn.execute(text('SELECT 1'))
    except Exception as exc:
        print(f"[ERROR] Conexion PostgreSQL fallida: {exc}")
        return 1

    inspector = inspect(engine)
    schemas = inspector.get_schema_names()
    target_schemas = get_target_schemas(schemas)
    max_tables = to_int(env('PGMAX_TABLES', '0'), 0)

    if not target_schemas:
        print('[ERROR] No hay esquemas validos para explorar.')
        return 1

    lines: list[str] = []
    entities: list[str] = []
    relations: list[tuple[str, str, str]] = []

    print('=== Tablas PostgreSQL accesibles ===')
    total = 0

    for schema in target_schemas:
        tables = inspector.get_table_names(schema=schema)
        if max_tables > 0:
            tables = tables[:max_tables]
        if not tables:
            continue

        print(f"\n[{schema}] ({len(tables)} tablas)")
        lines.append(f'[{schema}]')
        for table in tables:
            print(f' - {table}')
            lines.append(f'{schema}.{table}')
            total += 1

            source_id = sanitize_mermaid_id(f'{schema}_{table}')
            entities.append(source_id)

            for fk in inspector.get_foreign_keys(table, schema=schema):
                ref_schema = fk.get('referred_schema') or schema
                ref_table = fk.get('referred_table')
                if not ref_table:
                    continue
                cols = fk.get('constrained_columns') or []
                label = ','.join(cols) if cols else 'fk'

                target_id = sanitize_mermaid_id(f'{ref_schema}_{ref_table}')
                relations.append((target_id, source_id, label))

    TABLES_OUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')

    mermaid_lines = ['erDiagram']
    for entity in sorted(set(entities)):
        mermaid_lines.append(f'  {entity} {{')
        mermaid_lines.append('    string id')
        mermaid_lines.append('  }')

    for parent, child, label in sorted(set(relations)):
        mermaid_lines.append(f'  {parent} ||--o{{ {child} : "{label}"')

    MERMAID_OUT.write_text('\n'.join(mermaid_lines) + '\n', encoding='utf-8')

    print(f"\nTotal tablas: {total}")
    print(f'Listado guardado en: {TABLES_OUT}')
    print(f'Diagrama ER (Mermaid) en: {MERMAID_OUT}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
