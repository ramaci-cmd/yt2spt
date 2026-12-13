"""Shared CLI helpers."""
from __future__ import annotations

from pathlib import Path

import typer
from rich import print as rprint
from rich.console import Console

from yt2sp.config import load_config
from yt2sp.store import db as database

console = Console(legacy_windows=False)


def ensure_db() -> None:
    """Pastikan DB sudah diinisialisasi."""
    if not Path("yt2sp.db").exists():
        rprint("[red]Database belum ada. Jalankan dulu: yt2sp init[/red]")
        raise typer.Exit(1)
    database.init_db()


def cfg() -> dict:
    return load_config()
