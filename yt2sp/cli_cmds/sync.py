"""CLI commands for playlist extraction, resolution, review, and export."""
from __future__ import annotations

import json
import re
from pathlib import Path

import typer
from rich import print as rprint
from rich.progress import BarColumn, Progress, SpinnerColumn, TaskProgressColumn, TextColumn
from rich.prompt import Prompt
from rich.table import Table

from yt2sp.cli_cmds.common import cfg, console, ensure_db
from yt2sp.store import db as database


def _extract_spotify_id(raw: str) -> str | None:
    """Extract Spotify track ID from URI or URL."""
    m = re.search(r"spotify:track:([A-Za-z0-9]{22})", raw)
    if m:
        return m.group(1)
    m = re.search(r"open\.spotify\.com/track/([A-Za-z0-9]{22})", raw)
    if m:
        return m.group(1)
    raw = raw.strip()
    if re.match(r"^[A-Za-z0-9]{22}$", raw):
        return raw
    return None


def extract(
    playlist: str = typer.Option(None, "--playlist", "-p", help="URL atau ID playlist Spotify (atau YTM)"),
    all_playlists: bool = typer.Option(False, "--all", help="Semua playlist library YTM"),
    liked: bool = typer.Option(False, "--liked", help="Liked Songs YTM"),
) -> None:
    """Ekstrak playlist dari Spotify (atau YouTube Music) ke database."""
    ensure_db()
    from yt2sp.sources.spotify_extract import clean_spotify_playlist_id, extract_spotify_playlist

    if playlist:
        sp_id = clean_spotify_playlist_id(playlist)
        if sp_id:
            rprint(f"\n[bold cyan]Mengekstrak dari Spotify:[/bold cyan] {sp_id}")
            try:
                res = extract_spotify_playlist(sp_id)
            except Exception as exc:
                rprint(f"[red]Gagal ekstrak dari Spotify: {exc}[/red]")
                raise typer.Exit(1)

            total_tracks = len(res.tracks)
            rprint(f"[bold cyan]Playlist:[/bold cyan] {res.title} ({total_tracks} lagu)")
            if res.unavailable_count > 0:
                rprint(f"[yellow]⚠️  Audit: {res.unavailable_count} lagu tidak dapat dimuat.[/yellow]")

            sp_pid = getattr(res, "playlist_id", None) or getattr(res, "id", sp_id)
            cover_img = getattr(res, "cover_image", None) or getattr(res, "thumbnail_url", None)
            playlist_db_id = database.upsert_playlist(
                sp_pid,
                res.title,
                total_tracks,
                unavailable_count=res.unavailable_count,
                source_provider="spotify",
                destination_provider="ytm",
                description=getattr(res, "description", "") or "",
                thumbnail_url=cover_img,
            )

            saved = 0
            with Progress(
                SpinnerColumn(),
                TextColumn("[progress.description]{task.description}"),
                BarColumn(),
                TaskProgressColumn(),
                console=console,
            ) as progress:
                task = progress.add_task("Menyimpan lagu...", total=total_tracks)
                for pos, tr in enumerate(res.tracks):
                    database.upsert_track(
                        tr.track_id,
                        tr.title,
                        tr.artists,
                        tr.album,
                        tr.duration_ms,
                        "song",
                        thumbnail_url=tr.thumbnail_url,
                        preview_url=tr.preview_url,
                        isrc=tr.isrc,
                        source_provider="spotify",
                    )
                    database.upsert_playlist_track(playlist_db_id, tr.track_id, pos)
                    saved += 1
                    progress.advance(task)

            rprint(f"  [green][OK] {saved} lagu disimpan dari Spotify[/green]")
            rprint(f"\n[bold green]Total: {saved} lagu tersimpan di database.[/bold green]")
            rprint("Jalankan [cyan]yt2sp resolve[/cyan] untuk mulai matching ke YouTube Music.")
            return

    from yt2sp.ytm.extract import (
        clean_playlist_id,
        get_library_playlists,
        get_liked_songs,
        get_playlist_details,
        get_ytm,
        parse_track,
    )

    ytm = get_ytm()
    targets: list[tuple[str, str]] = []

    if liked:
        targets.append(("LIKED_SONGS", "Liked Songs"))

    if all_playlists:
        rprint("[cyan]Mengambil daftar playlist library...[/cyan]")
        for p in get_library_playlists(ytm):
            pid = p.get("playlistId") or p.get("browseId", "")
            title = p.get("title", "Untitled")
            if pid:
                targets.append((pid, title))
    elif playlist:
        targets.append((clean_playlist_id(playlist), "Playlist"))

    if not targets:
        rprint("[red]Tentukan --playlist ID/Link, --all, atau --liked.[/red]")
        raise typer.Exit(1)

    total_saved = 0
    for yt_pid, pl_title in targets:
        unavail = 0
        if yt_pid == "LIKED_SONGS":
            try:
                tracks_raw = get_liked_songs(ytm)
            except Exception as exc:
                rprint(f"[red]{exc}[/red]")
                continue
        else:
            try:
                res = get_playlist_details(ytm, yt_pid)
                fetched_title, tracks_raw = res
                unavail = getattr(res, "unavailable_count", 0)
                if fetched_title:
                    pl_title = fetched_title
            except Exception as exc:
                rprint(f"[red]Gagal ambil playlist {yt_pid}: {exc}[/red]")
                continue

        rprint(f"\n[bold cyan]Mengekstrak:[/bold cyan] {pl_title} ({yt_pid}) - {len(tracks_raw)} lagu")
        if unavail > 0:
            rprint(f"[yellow]⚠️  Audit YouTube Music: {unavail} lagu tidak dapat dimuat karena telah dihapus atau dijadikan privat oleh uploader di YouTube.[/yellow]")

        playlist_db_id = database.upsert_playlist(yt_pid, pl_title, len(tracks_raw), unavailable_count=unavail)

        saved = 0
        skipped = 0
        with Progress(
            SpinnerColumn(),
            TextColumn("[progress.description]{task.description}"),
            BarColumn(),
            TaskProgressColumn(),
            console=console,
        ) as progress:
            task = progress.add_task("Menyimpan lagu...", total=len(tracks_raw))
            for pos, raw in enumerate(tracks_raw):
                track = parse_track(raw)
                if track:
                    database.upsert_track(
                        track["video_id"],
                        track["title"],
                        track["artists"],
                        track["album"],
                        track["duration_ms"],
                        track["video_type"],
                    )
                    database.upsert_playlist_track(playlist_db_id, track["video_id"], pos)
                    saved += 1
                else:
                    skipped += 1
                progress.advance(task)

        rprint(f"  [green][OK] {saved} lagu disimpan[/green], {skipped} dilewati")
        total_saved += saved

    rprint(f"\n[bold green]Total: {total_saved} lagu tersimpan di database.[/bold green]")
    rprint("Jalankan [cyan]yt2sp resolve[/cyan] untuk mulai matching ke Spotify.")


def resolve(
    limit: int = typer.Option(None, "--limit", "-n", help="Batas jumlah lagu"),
    rate: float = typer.Option(None, "--rate", "-r", help="Request per menit"),
) -> None:
    """Jalankan resolver Spotify untuk semua lagu pending (bisa dihentikan & dilanjutkan)."""
    ensure_db()
    conf = cfg()
    r = rate or conf["resolve"]["rate_per_minute"]

    pending = database.get_pending_tracks()
    total = len(pending) if not limit else min(len(pending), limit)

    if total == 0:
        rprint("[green]Tidak ada lagu yang perlu diproses.[/green]")
        return

    rprint(f"\n[bold]Memproses {total} lagu[/bold] @ {r} req/menit\n")
    rprint("[dim]Tekan Ctrl+C untuk berhenti – progres otomatis tersimpan.[/dim]\n")

    from yt2sp.resolve.pipeline import run_resolve

    counts = {"processed": 0, "auto": 0, "review": 0, "failed": 0, "skipped": 0}

    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        BarColumn(),
        TaskProgressColumn(),
        console=console,
    ) as progress:
        task = progress.add_task("Resolving...", total=total)

        def on_progress(video_id: str, status: str, score: float) -> None:
            counts["processed"] += 1
            if status == "resolved_auto":
                counts["auto"] += 1
                label = "[green][OK] auto[/green]"
            elif status == "needs_review":
                counts["review"] += 1
                label = "[yellow]? review[/yellow]"
            elif status == "skipped":
                counts["skipped"] += 1
                label = "[dim]skip[/dim]"
            else:
                counts["failed"] += 1
                label = "[red][X] gagal[/red]"
            progress.update(
                task,
                advance=1,
                description=f"{label} {video_id[:11]}... score={score:.2f}",
            )

        try:
            run_resolve(
                limit=limit,
                rate_per_minute=r,
                auto_threshold=conf["match"]["auto_accept_threshold"],
                review_threshold=conf["match"]["review_threshold"],
                title_weight=conf["match"]["title_weight"],
                artist_weight=conf["match"]["artist_weight"],
                duration_tolerance=conf["match"]["duration_tolerance_pct"],
                on_progress=on_progress,
            )
        except KeyboardInterrupt:
            rprint("\n[yellow]Dihentikan – progres tersimpan.[/yellow]")

    t = Table(title="Hasil Resolve", show_header=True)
    t.add_column("Status")
    t.add_column("Jumlah", justify="right")
    t.add_row("[green]Auto accepted[/green]", str(counts["auto"]))
    t.add_row("[yellow]Perlu review[/yellow]", str(counts["review"]))
    t.add_row("[red]Gagal[/red]", str(counts["failed"]))
    t.add_row("[dim]Dilewati[/dim]", str(counts["skipped"]))
    console.print(t)

    if counts["review"] > 0:
        rprint(f"\nJalankan [cyan]yt2sp review[/cyan] untuk {counts['review']} lagu yang perlu dicek.")


def review() -> None:
    """Review interaktif lagu yang perlu dikonfirmasi."""
    ensure_db()
    tracks = database.get_review_tracks()

    if not tracks:
        rprint("[green]Tidak ada lagu yang perlu direview.[/green]")
        return

    rprint(f"\n[bold]{len(tracks)} lagu butuh review.[/bold]\n")
    rprint("[dim]Perintah: [a]ccept / [r]eject / [s]kip / [m]anual URI / [q]uit[/dim]\n")

    for t in tracks:
        artists = json.loads(t["artists"]) if t["artists"] else []
        console.rule()
        rprint(f"[bold]YouTube Music:[/bold] {t['title']} – {', '.join(artists)}")
        rprint(f"[bold]Spotify match:[/bold] {t['result_title']} – {t['result_artist']}")
        rprint(f"[bold]Score:[/bold] {t['score']:.3f}  |  [bold]Alasan:[/bold] {t['reason'] or '-'}")
        rprint(f"[bold]Spotify URI:[/bold] spotify:track:{t['spotify_id']}")
        rprint(f"[bold]Cari manual:[/bold] https://open.spotify.com/search/{t['title'].replace(' ', '%20')}")

        while True:
            action = Prompt.ask("Aksi", choices=["a", "r", "s", "m", "q"], default="s")
            if action == "a":
                database.set_match(
                    t["video_id"],
                    spotify_id=t["spotify_id"],
                    tier=t["tier"],
                    score=t["score"],
                    status="accepted",
                    result_title=t["result_title"],
                    result_artist=t["result_artist"],
                    decided_by="human",
                    reason="diterima manual",
                )
                rprint("[green][OK] Diterima[/green]")
                break
            if action == "r":
                database.set_match(
                    t["video_id"],
                    spotify_id=None,
                    tier=t["tier"],
                    score=t["score"],
                    status="rejected",
                    decided_by="human",
                    reason="ditolak manual",
                )
                rprint("[red][X] Ditolak[/red]")
                break
            if action == "m":
                raw_uri = Prompt.ask("Paste Spotify URI atau link")
                sp_id = _extract_spotify_id(raw_uri)
                if sp_id:
                    database.set_match(
                        t["video_id"],
                        spotify_id=sp_id,
                        tier=t["tier"],
                        score=1.0,
                        status="accepted",
                        decided_by="human_manual",
                        reason="diisi manual",
                    )
                    rprint(f"[green][OK] Disimpan: spotify:track:{sp_id}[/green]")
                    break
                rprint("[red]Format tidak valid. Contoh: spotify:track:4cOdK2wGLETKBW3PvgPWqT[/red]")
                continue
            if action == "s":
                rprint("[dim]Dilewati[/dim]")
                break
            if action == "q":
                rprint("[yellow]Review dihentikan.[/yellow]")
                return


def export(
    output: Path = typer.Option(Path("output"), "--output", "-o", help="Direktori output CSV/file"),
    chunk: int = typer.Option(None, "--chunk", "-c", help="URI per blok"),
    dedup: bool = typer.Option(False, "--dedup", help="Hapus duplikat URI"),
    by_genre: bool = typer.Option(False, "--by-genre", "-g", help="Pisahkan export playlist berdasarkan Genre"),
    ytm: bool = typer.Option(False, "--ytm", help="Buat dan isi playlist langsung di akun YouTube Music"),
    privacy: str = typer.Option("PRIVATE", "--privacy", help="Privasi playlist YouTube Music (PRIVATE, UNLISTED, PUBLIC)"),
) -> None:
    """Export playlist ke YouTube Music langsung atau simpan file laporan CSV."""
    ensure_db()
    conf = cfg()
    chunk_size = chunk or conf["export"]["chunk_size"]
    out_dir = output

    from yt2sp.export.report import write_csv_report
    from yt2sp.export.writer import write_uri_blocks

    playlists = database.get_all_playlists()
    if not playlists:
        rprint("[red]Belum ada playlist di database. Jalankan yt2sp extract dulu.[/red]")
        raise typer.Exit(1)

    for pl in playlists:
        tracks = database.get_playlist_tracks(pl["id"])
        pl_title = pl["title"] or f"playlist_{pl['yt_playlist_id']}"

        if ytm:
            from yt2sp.destinations.ytm_writer import check_ytm_auth, create_and_populate_ytm_playlist
            auth_ok, auth_err = check_ytm_auth()
            if not auth_ok:
                rprint(f"[red]Autentikasi YouTube Music gagal: {auth_err}. Jalankan yt2sp auth-ytm terlebih dahulu.[/red]")
            else:
                ytm_vids = []
                for t in tracks:
                    if t["status"] in ("accepted", "resolved_auto"):
                        dest_id = (t["dest_id"] if "dest_id" in t.keys() else None) or t["spotify_id"]
                        if dest_id:
                            ytm_vids.append(dest_id)
                if ytm_vids:
                    rprint(f"\n[bold cyan]Mengekspor ke YouTube Music:[/bold cyan] {pl_title} ({len(ytm_vids)} lagu)")
                    try:
                        exp_res = create_and_populate_ytm_playlist(
                            title=f"{pl_title} (Spotify2YTM)",
                            track_ids=ytm_vids,
                            privacy_status=privacy,
                        )
                        rprint(f"  [bold green][OK] Playlist dibuat:[/bold green] {exp_res.playlist_url}")
                        rprint(f"  [green]{exp_res.total_added} lagu berhasil ditambahkan.[/green]")
                    except Exception as exc:
                        rprint(f"  [red]Gagal ekspor ke YouTube Music: {exc}[/red]")
                else:
                    rprint(f"[yellow]⚠ {pl_title}: Tidak ada lagu yang lolos untuk diekspor ke YouTube Music.[/yellow]")

        if by_genre:
            genres_summary = database.get_playlist_genres(pl["id"])
            if not genres_summary:
                rprint(f"[yellow]⚠ {pl_title}: belum ada lagu yang cocok untuk diexport.[/yellow]")
                continue

            rprint(f"\n[bold cyan]Mengekspor playlist per Genre:[/bold cyan] {pl_title}")
            for g_row in genres_summary:
                genre_name = g_row["genre"]
                g_tracks = database.get_playlist_tracks_for_genre(pl["id"], genre_name)
                g_uris = [f"spotify:track:{t['spotify_id']}" for t in g_tracks if t["spotify_id"]]
                if g_uris:
                    sub_title = f"{pl_title} - {genre_name}"
                    files = write_uri_blocks(sub_title, g_uris, out_dir / "uris", chunk_size, dedup)
                    rprint(f"  [green][OK] {genre_name}:[/green] {len(g_uris)} lagu -> {len(files)} file")
        else:
            accepted_uris = [
                f"spotify:track:{t['spotify_id']}"
                for t in tracks
                if t["status"] in ("accepted", "resolved_auto") and t["spotify_id"]
            ]
            if accepted_uris:
                files = write_uri_blocks(pl_title, accepted_uris, out_dir / "uris", chunk_size, dedup)
                rprint(f"[green][OK] {pl_title}:[/green] {len(accepted_uris)} lagu -> {len(files)} file")
            else:
                rprint(f"[yellow]⚠ {pl_title}:[/yellow] tidak ada lagu yang lolos")

        csv_path = write_csv_report(pl_title, tracks, out_dir / "reports")
        rprint(f"  [dim]Report CSV: {csv_path}[/dim]")

    rprint(f"\n[bold green][OK] Selesai. File tersimpan di {out_dir}[/bold green]")
