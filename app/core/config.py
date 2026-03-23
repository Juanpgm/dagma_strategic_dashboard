from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path

from pypdf import PdfReader

ENV_PATH = Path(".env")
DEFAULT_PDF_PATH = Path("context/Informe datosDagma_desarrollo.pdf")


def load_env_file(path: Path = ENV_PATH) -> None:
    if not path.exists():
        return

    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _read_pdf_text(pdf_path: Path) -> str:
    if not pdf_path.exists():
        raise FileNotFoundError(f"No se encontro el PDF requerido: {pdf_path}")

    reader = PdfReader(str(pdf_path))
    pages = [(page.extract_text() or "") for page in reader.pages]
    return "\n".join(pages)


def _extract_api_key(pdf_text: str) -> str | None:
    match = re.search(r"\b(datosDagmaApi_[^\s'\"`]+)", pdf_text)
    return match.group(1) if match else None


def _extract_base_url(pdf_text: str) -> str | None:
    match = re.search(r"(https?://[^\s'\"`]+/datosDagma/api)\b", pdf_text, flags=re.IGNORECASE)
    if match:
        return match.group(1).rstrip("/")
    return None


@dataclass(slots=True)
class Settings:
    app_name: str
    app_env: str
    host: str
    port: int
    datosdagma_base_url: str
    datosdagma_api_key: str
    datosdagma_timeout: int
    datosdagma_verify_ssl: bool
    datosdagma_pdf_fallback: bool
    datosdagma_pdf_path: Path
    snapshot_dir: Path

    @classmethod
    def from_env(cls) -> "Settings":
        load_env_file()

        pdf_path = Path(os.getenv("DATOSDAGMA_PDF_PATH", str(DEFAULT_PDF_PATH)))
        allow_pdf_fallback = _env_bool("DATOSDAGMA_PDF_FALLBACK", True)

        base_url = (os.getenv("DATOSDAGMA_BASE_URL") or "").strip()
        api_key = (os.getenv("DATOSDAGMA_API_KEY") or "").strip()

        if allow_pdf_fallback and (not base_url or not api_key):
            pdf_text = _read_pdf_text(pdf_path)
            if not base_url:
                base_url = _extract_base_url(pdf_text) or "https://cmuadev.cali.gov.co/datosDagma/api"
            if not api_key:
                api_key = _extract_api_key(pdf_text) or ""

        if not base_url:
            base_url = "https://cmuadev.cali.gov.co/datosDagma/api"

        snapshot_dir = Path(os.getenv("DAGMA_SNAPSHOT_DIR", "data/snapshots"))

        return cls(
            app_name=os.getenv("APP_NAME", "DAGMA Analytics API"),
            app_env=os.getenv("APP_ENV", "development"),
            host=os.getenv("APP_HOST", "127.0.0.1"),
            port=int(os.getenv("APP_PORT", "8000")),
            datosdagma_base_url=base_url.rstrip("/"),
            datosdagma_api_key=api_key,
            datosdagma_timeout=int(os.getenv("DATOSDAGMA_TIMEOUT", "20")),
            datosdagma_verify_ssl=_env_bool("DATOSDAGMA_VERIFY_SSL", True),
            datosdagma_pdf_fallback=allow_pdf_fallback,
            datosdagma_pdf_path=pdf_path,
            snapshot_dir=snapshot_dir,
        )


settings = Settings.from_env()
