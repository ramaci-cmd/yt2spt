"""CLI commands for genre tagging, splitting, status, golden set, smoke-test, and reset."""
from __future__ import annotations

import csv
import json
from pathlib import Path

import typer
from rich import print as rprint
from rich.panel import Panel
from rich.progress import BarColumn, Progress, SpinnerColumn, TaskProgressColumn, TextColumn
from rich.prompt import Confirm
from rich.table import Table

from yt2sp.cli_cmds.common import console, ensure_db
from yt2sp.store import db as database


def tag_genre(
    all_uncategorized: bool = typer.Option(
        True,
        "--all-uncategorized/--only-null",
        help="Sertakan lagu yang masih berstatus 'Uncategorized' untuk divalidasi ulang dengan sumber baru",
    )
) -> None:
    """Deteksi dan validasi Genre otomatis (Multi-Source: iTunes + Deezer + Heuristik)."""
    ensure_db()
    from yt2sp.resolve.genre import fetch_genre_validated

    missing = database.get_tracks_without_genre(include_uncategorized=all_uncategorized)
    if not missing:
        rprint("[green][OK] Semua lagu di database sudah memiliki label Genre.[/green]")
        return

    rprint(f"\n[bold]Mendeteksi & Memvalidasi Genre untuk {len(missing)} lagu...[/bold]")
    stats = {
        "validated_agreement": 0,
        "cross_validated": 0,
        "single_source": 0,
        "heuristic": 0,
        "uncategorized": 0,
    }

    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        BarColumn(),
        TaskProgressColumn(),
        console=console,
    ) as progress:
        task = progress.add_task("Mendeteksi genre...", total=len(missing))
        for t in missing:
            artists = json.loads(t["artists"]) if t["artists"] else []
            r_title = t["result_title"] if "result_title" in t.keys() else None
            r_artist = t["result_artist"] if "result_artist" in t.keys() else None
            gres = fetch_genre_validated(
                t["title"] or "",
                artists,
                result_title=r_title,
                result_artist=r_artist,
            )
            database.update_track_genre(t["video_id"], gres.genre, source=gres.source)

            if gres.status == "validated_agreement":
                stats["validated_agreement"] += 1
            elif gres.status == "cross_validated":
                stats["cross_validated"] += 1
            elif gres.status.startswith("single_source"):
                stats["single_source"] += 1
            elif gres.status == "heuristic":
                stats["heuristic"] += 1
            else:
                stats["uncategorized"] += 1

            progress.update(task, advance=1, description=f"[cyan]{gres.genre}[/cyan] ({gres.source[:20]}) : {t['title'][:20]}")

    rprint("\n[bold green][OK] Selesai memberi label & memvalidasi genre![/bold green]")
    val_table = Table(title="Hasil Validasi Multi-Sumber Genre", show_header=True, header_style="bold cyan")
    val_table.add_column("Kategori Validasi", style="white")
    val_table.add_column("Jumlah Lagu", justify="right", style="green")
    val_table.add_column("Deskripsi", style="dim")
    val_table.add_row("Tervalidasi (Agreement)", str(stats["validated_agreement"]), "Kedua sumber (iTunes + Deezer) sepakat")
    val_table.add_row("Validasi Silang (Cross-Validated)", str(stats["cross_validated"]), "Subgenre spesifik tervalidasi antar sumber")
    val_table.add_row("Sumber Tunggal (Single Source)", str(stats["single_source"]), "Ditemukan lewat Deezer atau iTunes saja")
    val_table.add_row("Heuristik Kontekstual", str(stats["heuristic"]), "Dikenali lewat kata kunci konten (Anime/OST/Dangdut)")
    val_table.add_row("Belum Terkategori (Uncategorized)", str(stats["uncategorized"]), "Tidak ditemukan di semua katalog")
    console.print(val_table)
    rprint("Jalankan [cyan]yt2sp split[/cyan] untuk melihat pembagian genre atau [cyan]yt2sp export --by-genre[/cyan] untuk export terpisah.")


def split() -> None:
    """Lihat pembagian lagu berdasarkan Genre di tiap playlist."""
    ensure_db()
    playlists = database.get_all_playlists()
    if not playlists:
        rprint("[red]Belum ada playlist. Jalankan extract dulu.[/red]")
        raise typer.Exit(1)

    for pl in playlists:
        genres = database.get_playlist_genres(pl["id"])
        pl_title = pl["title"] or f"playlist_{pl['yt_playlist_id']}"
        t = Table(title=f"Pembagian Genre: {pl_title}", show_header=True, header_style="bold magenta")
        t.add_column("Genre / Kategori", style="cyan")
        t.add_column("Jumlah Lagu Cocok", justify="right")

        total = 0
        for row in genres:
            t.add_row(row["genre"], str(row["track_count"]))
            total += row["track_count"]

        t.add_section()
        t.add_row("[bold]Total Lagu Siap Pisah[/bold]", f"[bold]{total}[/bold]")
        console.print(t)
        print()

    rprint("Ketik [cyan]yt2sp export --by-genre[/cyan] untuk langsung membuat file playlist terpisah per genre!")


def status() -> None:
    """Tampilkan ringkasan progres."""
    ensure_db()
    s = database.get_status_summary()

    done = s["resolved_auto"] + s["accepted"]
    total = s["total"]
    pct = done / total * 100 if total else 0

    t = Table(title="Status yt2sp", show_header=True, header_style="bold cyan")
    t.add_column("Kategori")
    t.add_column("Jumlah", justify="right")
    t.add_column("Keterangan")

    t.add_row("Total lagu", str(total), "dari semua playlist")
    t.add_row("[dim]Pending[/dim]", str(s["pending"]), "belum diproses")
    t.add_row("[green]Auto accepted[/green]", str(s["resolved_auto"]), "skor ≥ threshold auto")
    t.add_row("[green]Diterima manual[/green]", str(s["accepted"]), "dari review")
    t.add_row("[yellow]Perlu review[/yellow]", str(s["needs_review"]), "jalankan: yt2sp review")
    t.add_row("[red]Gagal[/red]", str(s["failed"]), "tidak ditemukan")
    t.add_row("[dim]Dilewati[/dim]", str(s["skipped"]), "non-musik")
    t.add_row("[bold]TOTAL SIAP EXPORT[/bold]", f"[bold]{done}[/bold]", f"{pct:.1f}% dari total")

    console.print(t)

    playlists = database.get_all_playlists()
    if playlists:
        rprint(f"\n[bold]Playlist di database ({len(playlists)}):[/bold]")
        for p in playlists:
            rprint(f"  • {p['title']} [{p['yt_playlist_id']}] – {p['track_count']} lagu")


def golden(
    action: str = typer.Argument(..., help="import | score"),
    csv_file: Path = typer.Option(None, "--file", "-f", help="CSV untuk import"),
) -> None:
    """Kelola golden set untuk evaluasi akurasi matching."""
    ensure_db()

    if action == "import":
        if not csv_file or not csv_file.exists():
            rprint("[red]Tentukan file CSV dengan --file. Kolom: video_id, spotify_id, notes[/red]")
            raise typer.Exit(1)
        count = 0
        with open(csv_file, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                database.upsert_golden(
                    row.get("video_id", "").strip(),
                    row.get("spotify_id", "").strip(),
                    row.get("notes", "").strip(),
                )
                count += 1
        rprint(f"[green][OK] {count} entri golden set diimpor.[/green]")

    elif action == "score":
        golden_rows = database.get_golden_set()
        if not golden_rows:
            rprint("[red]Golden set kosong. Jalankan: yt2sp golden import --file data.csv[/red]")
            raise typer.Exit(1)

        total = len(golden_rows)
        correct = 0
        found = 0
        for g in golden_rows:
            if g["matched_id"]:
                found += 1
                if g["matched_id"] == g["spotify_id_human"]:
                    correct += 1

        precision = correct / found * 100 if found else 0
        coverage = found / total * 100 if total else 0

        rprint("\n[bold]Golden Set Score:[/bold]")
        rprint(f"  Total lagu        : {total}")
        rprint(f"  Ditemukan         : {found} ({coverage:.1f}%)")
        rprint(f"  Presisi (benar)   : {correct} ({precision:.1f}%)")
        rprint(f"  Target presisi    : ≥ 98%  {'[green][OK][/green]' if precision >= 98 else '[red][X][/red]'}")
        rprint(f"  Target cakupan    : ≥ 80%  {'[green][OK][/green]' if coverage >= 80 else '[red][X][/red]'}")
    else:
        rprint("[red]Aksi tidak dikenal. Gunakan: import | score[/red]")
        raise typer.Exit(1)


def smoke_test() -> None:
    """M0: Generate 5 URI uji untuk Ctrl+V paste test di Spotify Desktop."""
    uris = [
        "spotify:track:4cOdK2wGLETKBW3PvgPWqT",
        "spotify:track:2dIBMHByUGcNPzmYBJ6OAj",
        "spotify:track:2hHeGD57S0BcopfVcmehdl",
        "spotify:track:3AJwUDP919kvQ9QcozQPxg",
        "spotify:track:2OBofMJx94NryV2SK8p8Zf",
    ]
    Path("smoke_test_uris.txt").write_text("\n".join(uris) + "\n", encoding="utf-8")

    rprint(Panel(
        "[bold]M0 Smoke Test – Instruksi Paste[/bold]\n\n"
        "5 URI telah disimpan ke: [cyan]smoke_test_uris.txt[/cyan]\n\n"
        "[bold]Cara uji:[/bold]\n"
        "1. Buka [cyan]smoke_test_uris.txt[/cyan]\n"
        "2. Pilih semua teks (Ctrl+A) → Salin (Ctrl+C)\n"
        "3. Buka Spotify Desktop\n"
        "4. Buat playlist BARU yang kosong\n"
        "5. Klik di dalam area playlist\n"
        "6. Tekan [bold]Ctrl+V[/bold]\n\n"
        "[yellow]Kalau berhasil → lanjut yt2sp extract[/yellow]\n"
        "[red]Kalau gagal → Spotify Desktop versi Anda tidak support paste URI[/red]",
        title="Smoke Test M0",
        border_style="cyan",
    ))


def reset_cmd(
    force: bool = typer.Option(False, "--force", "-f", help="Hapus langsung tanpa konfirmasi"),
    clear_cache: bool = typer.Option(False, "--clear-cache", help="Hapus juga cache pencarian"),
) -> None:
    """Hapus semua data lagu dan playlist di database (mulai dari 0)."""
    ensure_db()
    if not force:
        confirm = Confirm.ask(
            "[bold red]Apakah Anda yakin ingin menghapus SEMUA lagu dan playlist?[/bold red]\nSemua data di database akan direset ke 0",
            default=False,
        )
        if not confirm:
            rprint("[yellow]Batal reset.[/yellow]")
            return
    database.reset_all_data(clear_cache=clear_cache)
    rprint("[green][OK] Database berhasil direset. Semua data lagu dikosongkan ke 0.[/green]")
