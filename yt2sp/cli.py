"""yt2sp CLI – entry point semua perintah."""
from __future__ import annotations

import logging
import sys
from pathlib import Path

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

import typer
from rich import print as rprint
from rich.panel import Panel
from rich.prompt import Prompt

from yt2sp.cli_cmds.common import cfg as _cfg
from yt2sp.cli_cmds.common import console, ensure_db as _ensure_db
from yt2sp.cli_cmds.library import golden, reset_cmd, smoke_test, split, status, tag_genre
from yt2sp.cli_cmds.sync import _extract_spotify_id, export, extract, resolve, review
from yt2sp.store import db as database

app = typer.Typer(
    name="yt2sp",
    help="Pindah playlist YouTube Music ke Spotify - Biaya Rp0.",
    add_completion=False,
)

logging.basicConfig(
    level=logging.WARNING,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.FileHandler("yt2sp.log", encoding="utf-8")],
)


@app.command()
def init() -> None:
    """Buat database dan config awal."""
    database.init_db()
    cfg_path = Path("config.toml")
    if not cfg_path.exists():
        cfg_path.write_text(
            "[resolve]\nrate_per_minute = 30\n\n[match]\nauto_accept_threshold = 0.85\nreview_threshold = 0.60\n\n[export]\nchunk_size = 50\n",
            encoding="utf-8",
        )
        rprint("[green]config.toml dibuat.[/green]")
    rprint("[green][OK] Database yt2sp.db siap.[/green]")
    rprint("\nLangkah berikutnya:")
    rprint("  [cyan]yt2sp auth-ytm[/cyan]   – setup autentikasi YouTube Music")
    rprint("  [cyan]yt2sp extract[/cyan]    – ekstrak playlist")


@app.command(name="auth-ytm")
def auth_ytm() -> None:
    """Setup autentikasi YouTube Music (browser headers)."""
    rprint(Panel(
        "[bold]Setup Autentikasi YouTube Music[/bold]\n\n"
        "Pilih metode:\n"
        "  [cyan]1[/cyan] Headers browser (untuk playlist privat)\n"
        "  [cyan]2[/cyan] Tanpa auth (hanya playlist publik)",
        title="auth-ytm",
    ))
    choice = Prompt.ask("Pilih", choices=["1", "2"], default="2")

    if choice == "1":
        rprint("\n[yellow]Ikuti instruksi berikut:[/yellow]")
        rprint("1. Buka browser, buka [link]https://music.youtube.com[/link]")
        rprint("2. Tekan F12 → Network → refresh halaman")
        rprint("3. Cari request ke [cyan]music.youtube.com[/cyan]")
        rprint("4. Klik kanan request → Copy → Copy as cURL")
        rprint("5. Paste di bawah ini (tekan Enter dua kali jika selesai):\n")

        lines: list[str] = []
        rprint("[dim]Paste curl command (Enter kosong untuk selesai):[/dim]")
        while True:
            try:
                line = input()
                if line == "":
                    break
                lines.append(line)
            except EOFError:
                break

        try:
            from ytmusicapi import setup as ytm_setup
            from yt2sp.destinations.ytm_writer import normalize_browser_headers

            normalized = normalize_browser_headers("\n".join(lines))
            ytm_setup(filepath="ytm_auth.json", headers_raw=normalized)
            rprint("[green][OK] ytm_auth.json disimpan.[/green]")
        except Exception as exc:
            rprint(f"[red]Error: {exc}[/red]")
    else:
        rprint("[yellow]Mode publik – playlist privat tidak bisa diakses.[/yellow]")
        auth_file = Path("ytm_auth.json")
        if auth_file.exists():
            auth_file.unlink()
        rprint("[green][OK] Siap tanpa auth.[/green]")


@app.command()
def ui(
    port: int = typer.Option(5000, "--port", "-p", help="Port Web UI server"),
    host: str = typer.Option("127.0.0.1", "--host", help="Host Web UI server"),
    no_browser: bool = typer.Option(False, "--no-browser", help="Jangan otomatis buka browser"),
) -> None:
    """Buka Web UI di browser (antarmuka visual yang mudah digunakan)."""
    _ensure_db()
    from yt2sp.ui.server import start_server

    start_server(host=host, port=port, open_browser=not no_browser)


app.command()(extract)
app.command()(resolve)
app.command()(review)
app.command()(export)
app.command(name="tag-genre")(tag_genre)
app.command()(split)
app.command()(status)
app.command()(golden)
app.command(name="smoke-test")(smoke_test)
app.command(name="reset")(reset_cmd)


if __name__ == "__main__":
    app()
