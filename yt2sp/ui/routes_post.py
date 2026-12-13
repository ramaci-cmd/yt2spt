"""POST API route handlers for yt2sp Web UI."""
from __future__ import annotations

import json
import logging
import re
import time
import urllib.request
from pathlib import Path
from typing import Any

from yt2sp.config import load_config
from yt2sp.store import db
from yt2sp.ui.jobs import cancel_event, cancel_job, get_job_state, submit_job, update_job
from yt2sp.ui.preview import invalidate_api_cache

logger = logging.getLogger(__name__)


def handle_post(handler: Any, path: str, payload: dict[str, Any]) -> bool:
    """Handle POST /api/* routes. Returns True if handled."""
    if path == "/api/cancel":
        was_running = cancel_job()
        handler._send_json({"status": "cancelled", "was_running": was_running})
        return True

    if path == "/api/extract":
        raw_pl = payload.get("playlist_id", "").strip()
        liked = payload.get("liked", False)
        direction = (payload.get("direction") or "auto").strip().lower()

        def _run() -> None:
            try:
                db.init_db()
                from yt2sp.sources.spotify_extract import clean_spotify_playlist_id, extract_spotify_playlist
                from yt2sp.ytm.extract import (
                    clean_playlist_id,
                    get_liked_songs,
                    get_playlist_details,
                    get_ytm,
                    parse_track,
                )

                clean_sp_id = clean_spotify_playlist_id(raw_pl)
                if direction == "sp_to_yt":
                    is_spotify_source = True
                elif direction == "yt_to_sp":
                    is_spotify_source = False
                else:
                    is_spotify_source = bool(clean_sp_id)

                if is_spotify_source:
                    update_job(True, "extract", 0, 0, "Menghubungi Spotify...")
                    sp_id = clean_sp_id or clean_spotify_playlist_id(raw_pl)
                    if not sp_id:
                        raise ValueError("Link atau ID Playlist Spotify tidak valid!")
                    res = extract_spotify_playlist(sp_id)
                    pl_title = res.title
                    tracks_raw = res.tracks
                    unavail_count = res.unavailable_count
                    sp_pid = getattr(res, "playlist_id", None) or getattr(res, "id", sp_id)
                    total = len(tracks_raw)
                    if total == 0:
                        raise ValueError(f"Tidak ada lagu ditemukan di playlist Spotify '{pl_title}'. Pastikan playlist bersifat Publik.")

                    update_job(True, "extract", 0, total, f"Menyimpan {total} lagu dari '{pl_title}'...")
                    cover_img = getattr(res, "cover_image", None) or getattr(res, "thumbnail_url", None)
                    db_pl_id = db.upsert_playlist(
                        sp_pid,
                        pl_title,
                        total,
                        unavailable_count=unavail_count,
                        source_provider="spotify",
                        destination_provider="ytm",
                        description=getattr(res, "description", "") or "",
                        thumbnail_url=cover_img,
                    )

                    saved = 0
                    for pos, tr in enumerate(tracks_raw):
                        if cancel_event.is_set():
                            update_job(False, "extract", saved, total, f"Ekstraksi dibatalkan ({saved} lagu tersimpan).")
                            return
                        db.upsert_track(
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
                        db.upsert_playlist_track(db_pl_id, tr.track_id, pos)
                        saved += 1
                        update_job(True, "extract", pos + 1, total, f"Menyimpan ({pos + 1}/{total}): {str(tr.title)[:25]}")

                    finish_msg = f"Selesai! {saved} lagu berhasil ditarik dari playlist Spotify '{pl_title}'."
                    if unavail_count > 0:
                        finish_msg += f" ({unavail_count} lagu tidak dapat dimuat)."
                    update_job(False, "extract", saved, total, finish_msg)
                else:
                    update_job(True, "extract", 0, 0, "Menghubungi YouTube Music...")
                    ytm = get_ytm()
                    if liked:
                        tracks_raw = get_liked_songs(ytm)
                        pl_title, yt_pid, unavail_count = "Liked Songs", "LIKED_SONGS", 0
                    else:
                        clean_yt_id = clean_playlist_id(raw_pl)
                        if not clean_yt_id:
                            raise ValueError("Link atau ID Playlist YouTube Music tidak valid!")
                        res_yt = get_playlist_details(ytm, clean_yt_id)
                        pl_title = res_yt.title
                        tracks_raw = res_yt.tracks
                        unavail_count = getattr(res_yt, "unavailable_count", 0)
                        yt_pid = clean_yt_id

                    total = len(tracks_raw)
                    if total == 0:
                        raise ValueError(f"Tidak ada lagu ditemukan di playlist '{pl_title}'.")

                    update_job(True, "extract", 0, total, f"Menyimpan {total} lagu dari '{pl_title}'...")
                    db_pl_id = db.upsert_playlist(
                        yt_pid,
                        pl_title,
                        total,
                        unavailable_count=unavail_count,
                        source_provider="youtube",
                        destination_provider="spotify",
                    )

                    saved = 0
                    for pos, raw in enumerate(tracks_raw):
                        if cancel_event.is_set():
                            update_job(False, "extract", saved, total, f"Ekstraksi dibatalkan ({saved} lagu tersimpan).")
                            return
                        track = parse_track(raw)
                        raw_title = (track["title"] if track else (raw.get("title") or "")) or "Lagu"
                        if track:
                            db.upsert_track(
                                track["video_id"],
                                track["title"],
                                track["artists"],
                                track["album"],
                                track["duration_ms"],
                                track["video_type"],
                                source_provider="youtube",
                            )
                            db.upsert_playlist_track(db_pl_id, track["video_id"], pos)
                            saved += 1
                        update_job(True, "extract", pos + 1, total, f"Menyimpan ({pos + 1}/{total}): {str(raw_title)[:25]}")

                    update_job(False, "extract", saved, total, f"Selesai! {saved} lagu berhasil ditarik dari '{pl_title}'.")
            except Exception as exc:
                logger.exception("Extract error: %s", exc)
                update_job(False, "extract", 0, 0, f"Gagal: {str(exc)}", error=str(exc))

        if not submit_job("extract", "Menyiapkan ekstraksi playlist...", _run):
            handler._send_json({"error": "Proses lain sedang berjalan"}, 400)
            return True
        handler._send_json({"status": "started"})
        return True

    if path == "/api/resolve":
        pl_id_param = payload.get("playlist_id")
        force_rematch = payload.get("force", False)

        def _run() -> None:
            from yt2sp.resolve.pipeline import run_resolve

            try:
                db.init_db()
                cfg = load_config()
                pl_id = None
                if pl_id_param not in (None, "all", "", 0, "0"):
                    try:
                        pl_id = int(pl_id_param)
                    except (ValueError, TypeError):
                        pl_id = None

                pending = db.get_pending_tracks(playlist_id=pl_id)
                if len(pending) == 0:
                    reset_count = db.reset_unresolved_tracks_to_pending(playlist_id=pl_id, reset_all=force_rematch)
                    if reset_count > 0:
                        pending = db.get_pending_tracks(playlist_id=pl_id)

                total = len(pending)
                if total == 0:
                    all_tracks = db.get_playlist_tracks(pl_id) if pl_id else db.get_all_library_tracks()
                    tot_count = max(len(all_tracks), 1)
                    update_job(False, "resolve", tot_count, tot_count, f"Semua {tot_count} lagu sudah cocok! Siap diekspor.")
                    return

                update_job(True, "resolve", 0, total, f"Memulai pencarian untuk {total} lagu...")

                def on_progress(vid: str, status: str, score: float) -> None:
                    curr = get_job_state()["current"] + 1
                    tr = db.get_track(vid)
                    t_title = tr["title"] if tr and tr["title"] else vid[:10]
                    status_label = (
                        "Cocok" if status == "resolved_auto"
                        else ("Review" if status == "needs_review" else ("Dilewati" if status == "skipped" else "Belum Ketemu"))
                    )
                    update_job(True, "resolve", curr, total, f"Mencocokkan ({curr}/{total}): {t_title[:25]} [{status_label}]")

                run_resolve(
                    playlist_id=pl_id,
                    rate_per_minute=cfg["resolve"]["rate_per_minute"],
                    auto_threshold=cfg["match"]["auto_accept_threshold"],
                    review_threshold=cfg["match"]["review_threshold"],
                    on_progress=on_progress,
                    stop_event=cancel_event,
                )
                if cancel_event.is_set():
                    curr = get_job_state()["current"]
                    update_job(False, "resolve", curr, total, f"Pencocokan dibatalkan ({curr} lagu tersimpan).")
                else:
                    update_job(False, "resolve", total, total, "Pencocokan selesai!")
            except Exception as exc:
                logger.exception("Resolve error: %s", exc)
                update_job(False, "resolve", 0, 0, f"Error: {str(exc)[:150]}", error=str(exc))

        if not submit_job("resolve", "Menyiapkan daftar lagu untuk dicocokkan...", _run):
            handler._send_json({"error": "Pencocokan sedang berjalan"}, 400)
            return True
        handler._send_json({"status": "started"})
        return True

    if path == "/api/tag-genre":
        def _run() -> None:
            from yt2sp.resolve.genre import fetch_genre_validated

            try:
                db.init_db()
                missing = db.get_tracks_without_genre(include_uncategorized=True)
                total = len(missing)
                update_job(True, "genre", 0, total, f"Mendeteksi & memvalidasi genre untuk {total} lagu...")

                for idx, t in enumerate(missing, 1):
                    if cancel_event.is_set():
                        update_job(False, "genre", idx - 1, total, f"Deteksi genre dibatalkan ({idx - 1} lagu selesai).")
                        return
                    artists = json.loads(t["artists"]) if t["artists"] else []
                    r_title = t["result_title"] if "result_title" in t.keys() else None
                    r_artist = t["result_artist"] if "result_artist" in t.keys() else None
                    gres = fetch_genre_validated(t["title"] or "", artists, result_title=r_title, result_artist=r_artist)
                    db.update_track_genre(t["video_id"], gres.genre, source=gres.source)
                    update_job(True, "genre", idx, total, f"Genre ({idx}/{total}): {gres.genre} [{gres.status}] - {t['title'][:20]}")

                update_job(False, "genre", total, total, "Validasi & deteksi genre selesai!")
            except Exception as exc:
                logger.exception("Genre error: %s", exc)
                update_job(False, "genre", 0, 0, f"Error: {str(exc)[:150]}", error=str(exc))

        if not submit_job("genre", "Menyiapkan deteksi genre...", _run):
            handler._send_json({"error": "Proses lain sedang berjalan"}, 400)
            return True
        handler._send_json({"status": "started"})
        return True

    if path == "/api/review":
        return _handle_review(handler, payload)

    if path == "/api/choose-alternative":
        db.init_db()
        video_id = payload.get("video_id")
        spotify_id = payload.get("spotify_id")
        if not video_id or not spotify_id:
            handler._send_json({"error": "Payload tidak lengkap"}, 400)
            return True
        artist = payload.get("artist", "")
        tag = payload.get("tag", "Penyanyi Berbeda (Cover)")
        db.set_match(
            video_id,
            spotify_id=spotify_id,
            tier="alternative",
            score=0.90,
            status="accepted",
            result_title=payload.get("title", ""),
            result_artist=artist,
            decided_by="user_alternative",
            reason=f"Dipilih pengguna: {tag} ({artist})",
        )
        invalidate_api_cache()
        handler._send_json({"status": "ok"})
        return True

    if path == "/api/reset":
        db.init_db()
        if payload.get("delete_remote", False):
            try:
                from yt2sp.destinations.ytm_writer import check_ytm_auth, get_authenticated_ytm

                if check_ytm_auth():
                    ytm = get_authenticated_ytm()
                    for r_pid in db.get_all_exported_remote_playlists():
                        try:
                            ytm.delete_playlist(r_pid)
                        except Exception as e:
                            logger.warning("Gagal hapus playlist remote YTM %s: %s", r_pid, e)
            except Exception as exc:
                logger.warning("Error saat hapus remote playlist: %s", exc)
        db.reset_all_data(clear_cache=payload.get("clear_cache", False))
        update_job(False, None, 0, 0, "Database berhasil dikosongkan. Siap mulai dari 0.")
        handler._send_json({"status": "ok", "message": "Semua data berhasil direset ke 0."})
        return True

    if path == "/api/delete-playlist":
        return _handle_delete_playlist(handler, payload)

    if path == "/api/delete-track":
        return _handle_delete_track(handler, payload)

    if path == "/api/create-grouped-playlist":
        return _handle_create_grouped(handler, payload)

    if path in ("/api/export", "/api/export-ytm"):
        return _handle_export(handler, path, payload)

    if path == "/api/save-ytm-auth":
        headers_raw = (payload.get("headers") or "").strip()
        if not headers_raw:
            handler._send_json({"error": "Header/cURL tidak boleh kosong."}, 400)
            return True
        try:
            from ytmusicapi import setup
            from yt2sp.destinations.ytm_writer import normalize_browser_headers

            setup(filepath="ytm_auth.json", headers_raw=normalize_browser_headers(headers_raw))
            invalidate_api_cache()
            handler._send_json({"status": "ok", "message": "Autentikasi YouTube Music berhasil disimpan!"})
        except Exception as exc:
            logger.exception("Save YTM auth error: %s", exc)
            handler._send_json({"error": f"Gagal menyimpan autentikasi: {str(exc)}"}, 400)
        return True

    return False


def _handle_review(handler: Any, payload: dict[str, Any]) -> bool:
    db.init_db()
    video_id = payload.get("video_id")
    action = payload.get("action")
    spotify_id = payload.get("spotify_id")

    if not video_id or action not in ("accept", "reject", "manual"):
        handler._send_json({"error": "Payload tidak valid"}, 400)
        return True

    if action in ("accept", "reject"):
        m = db.get_match(video_id)
        if not m:
            handler._send_json({"error": "Lagu belum memiliki data pencocokan"}, 404)
            return True
        if action == "accept":
            db.set_match(
                video_id,
                spotify_id=m["spotify_id"],
                tier=m["tier"] or "T1",
                score=m["score"] or 1.0,
                status="accepted",
                result_title=m["result_title"] or "",
                result_artist=m["result_artist"] or "",
                decided_by="ui_human",
                reason="Diterima lewat UI",
            )
        else:
            db.set_match(
                video_id,
                spotify_id=None,
                tier=m["tier"] or "T1",
                score=m["score"] or 0.0,
                status="rejected",
                decided_by="ui_human",
                reason="Ditolak lewat UI",
            )
        invalidate_api_cache()
        handler._send_json({"status": "ok"})
        return True

    track = db.get_track(video_id)
    m = db.get_match(video_id)
    if not track and not m:
        handler._send_json({"error": "Lagu tidak ditemukan di database"}, 404)
        return True

    clean_input = (spotify_id or "").strip()
    final_id = None
    for pat in (
        r"music\.youtube\.com/watch\?v=([a-zA-Z0-9_-]{11})",
        r"(?:youtube\.com/watch\?v=|youtu\.be/)([a-zA-Z0-9_-]{11})",
        r"^([a-zA-Z0-9_-]{11})$",
        r"(?:open\.spotify\.com/track/|spotify:track:)([A-Za-z0-9]{22})",
    ):
        match = re.search(pat, clean_input)
        if match:
            final_id = match.group(1)
            break

    if not final_id:
        handler._send_json({
            "error": "Link atau Video ID YouTube Music tidak valid. Masukkan URL seperti https://music.youtube.com/watch?v=... atau Video ID 11 karakter."
        }, 400)
        return True

    yt_title, yt_thumbnail = "", ""
    oembed_url = (
        f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={final_id}&format=json"
        if len(final_id) == 11
        else f"https://open.spotify.com/oembed?url=https://open.spotify.com/track/{final_id}"
    )
    try:
        req = urllib.request.Request(oembed_url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=3) as r:
            oembed_data = json.loads(r.read().decode("utf-8"))
            yt_title = oembed_data.get("title", "")
            yt_thumbnail = oembed_data.get("thumbnail_url", "")
    except Exception:
        pass

    track_title = track["title"] if track else (m["result_title"] if m else "")
    artists_val = track["artists"] if track else (m["result_artist"] if m else "")
    db.set_match(
        video_id,
        spotify_id=final_id,
        tier="manual",
        score=1.0,
        status="accepted",
        result_title=yt_title or track_title or "YouTube Music Track",
        result_artist=artists_val or "Manual Input",
        decided_by="ui_manual",
        reason="Diinput manual oleh pengguna lewat UI",
        dest_id=final_id,
        result_url=f"https://music.youtube.com/watch?v={final_id}" if len(final_id) == 11 else None,
        result_thumbnail=yt_thumbnail or None,
    )
    invalidate_api_cache()
    handler._send_json({
        "status": "ok",
        "spotify_id": final_id,
        "dest_id": final_id,
        "title": yt_title or track_title,
        "thumbnail_url": yt_thumbnail,
    })
    return True


def _handle_delete_playlist(handler: Any, payload: dict[str, Any]) -> bool:
    db.init_db()
    playlist_ids = payload.get("playlist_ids")
    playlist_id = payload.get("playlist_id")

    if payload.get("delete_remote", False):
        try:
            from yt2sp.destinations.ytm_writer import check_ytm_auth, get_authenticated_ytm

            if check_ytm_auth():
                ytm = get_authenticated_ytm()
                target_pids = list(playlist_ids) if isinstance(playlist_ids, list) else ([playlist_id] if playlist_id else [])
                for pid in target_pids:
                    try:
                        p_row = db.get_playlist(int(pid))
                        if p_row:
                            keys = p_row.keys()
                            exp_id = p_row["exported_playlist_id"] if "exported_playlist_id" in keys else None
                            yt_id = p_row["yt_playlist_id"] if "yt_playlist_id" in keys else None
                            to_del = exp_id or (yt_id if yt_id and (yt_id.startswith("PL") or yt_id.startswith("RD")) else None)
                            if to_del:
                                ytm.delete_playlist(to_del)
                    except Exception as e:
                        logger.warning("Gagal hapus remote playlist: %s", e)
        except Exception as exc:
            logger.warning("Error saat remote playlist delete: %s", exc)

    if playlist_ids and isinstance(playlist_ids, list):
        valid_ids = [int(pid) for pid in playlist_ids if str(pid).isdigit()]
        if not valid_ids:
            handler._send_json({"error": "Daftar ID playlist tidak valid"}, 400)
            return True
        db.delete_playlists(valid_ids)
        invalidate_api_cache()
        handler._send_json({"status": "ok", "message": f"{len(valid_ids)} playlist berhasil dihapus."})
        return True

    if playlist_id:
        try:
            pl_id = int(playlist_id)
        except (ValueError, TypeError):
            handler._send_json({"error": "ID playlist tidak valid"}, 400)
            return True
        db.delete_playlist(pl_id)
        invalidate_api_cache()
        handler._send_json({"status": "ok", "message": f"Playlist {pl_id} berhasil dihapus."})
        return True

    handler._send_json({"error": "ID playlist tidak diberikan"}, 400)
    return True


def _handle_delete_track(handler: Any, payload: dict[str, Any]) -> bool:
    db.init_db()
    video_ids = payload.get("video_ids")
    video_id = payload.get("video_id")
    playlist_id = payload.get("playlist_id")
    pl_id = None
    if playlist_id not in (None, "all", "", 0, "0"):
        try:
            pl_id = int(playlist_id)
        except (ValueError, TypeError):
            pl_id = None

    if payload.get("delete_remote", False) and pl_id:
        try:
            from yt2sp.destinations.ytm_writer import check_ytm_auth, get_authenticated_ytm

            if check_ytm_auth():
                p_row = db.get_playlist(pl_id)
                if p_row and "exported_playlist_id" in p_row.keys() and p_row["exported_playlist_id"]:
                    ytm = get_authenticated_ytm()
                    r_pl = ytm.get_playlist(p_row["exported_playlist_id"])
                    del_set = set([str(v) for v in video_ids] if video_ids else [str(video_id)])
                    to_remove = [
                        {"videoId": item["videoId"], "setVideoId": item["setVideoId"]}
                        for item in r_pl.get("tracks", [])
                        if item.get("videoId") in del_set and "setVideoId" in item
                    ]
                    if to_remove:
                        ytm.remove_playlist_items(p_row["exported_playlist_id"], to_remove)
        except Exception as e:
            logger.warning("Gagal hapus lagu dari remote playlist YTM: %s", e)

    if video_ids and isinstance(video_ids, list):
        clean_vids = [str(v) for v in video_ids if v]
        if not clean_vids:
            handler._send_json({"error": "Daftar video ID kosong"}, 400)
            return True
        db.delete_tracks(clean_vids, pl_id)
        invalidate_api_cache()
        handler._send_json({"status": "ok", "message": f"{len(clean_vids)} lagu berhasil dihapus."})
        return True

    if video_id:
        db.delete_track(str(video_id), pl_id)
        invalidate_api_cache()
        handler._send_json({"status": "ok", "message": f"Lagu {video_id} berhasil dihapus."})
        return True

    handler._send_json({"error": "Video ID diperlukan"}, 400)
    return True


def _handle_create_grouped(handler: Any, payload: dict[str, Any]) -> bool:
    db.init_db()
    groups = payload.get("groups", [])
    if not groups and "title" in payload:
        groups = [payload]
    if not groups:
        handler._send_json({"error": "Daftar grup playlist kosong"}, 400)
        return True

    conn = db._get_conn()
    created_results = []
    for g in groups:
        title = (g.get("title") or "Custom Group").strip()
        vids = g.get("video_ids", [])
        if not vids:
            continue
        valid_vids = [
            str(vid)
            for vid in vids
            if conn.execute("SELECT 1 FROM tracks WHERE video_id=?", (str(vid),)).fetchone()
        ]
        if not valid_vids:
            continue
        custom_pid = f"CUSTOM_{int(time.time() * 1000)}_{abs(hash(title)) % 10000}"
        pl_id = db.upsert_playlist(custom_pid, title, len(valid_vids))
        for pos, vid in enumerate(valid_vids):
            try:
                db.upsert_playlist_track(pl_id, vid, pos)
            except Exception:
                pass
        created_results.append({"id": pl_id, "title": title, "track_count": len(valid_vids)})

    invalidate_api_cache()
    handler._send_json({"status": "ok", "created": created_results})
    return True


def _handle_export(handler: Any, path: str, payload: dict[str, Any]) -> bool:
    db.init_db()
    pl_id_param = payload.get("playlist_id")
    custom_title = (payload.get("title") or "").strip()
    custom_desc = (payload.get("description") or "").strip()
    privacy = (payload.get("privacy") or "PRIVATE").upper()
    if privacy not in ("PRIVATE", "PUBLIC", "UNLISTED"):
        privacy = "PRIVATE"

    pl_id = None
    if pl_id_param not in (None, "all", "", 0, "0"):
        try:
            pl_id = int(pl_id_param)
        except (ValueError, TypeError):
            pl_id = None

    pl_info = db.get_playlist(pl_id) if pl_id else None
    explicit_target = (payload.get("target") or payload.get("destination") or "").lower()

    if path == "/api/export-ytm" or explicit_target in ("ytm", "ytmusic", "youtube"):
        target_dest = "ytm"
    elif explicit_target in ("spotify", "sp"):
        target_dest = "spotify"
    elif pl_info and ("destination_provider" in pl_info.keys() and pl_info["destination_provider"] == "ytm"):
        target_dest = "ytm"
    elif pl_info and ("destination_provider" in pl_info.keys() and pl_info["destination_provider"] == "spotify"):
        target_dest = "spotify"
    else:
        target_dest = "ytm"

    if pl_id:
        raw_tracks = db.get_playlist_tracks(pl_id)
        default_title = pl_info["title"] if pl_info else "Migrated Playlist"
    else:
        raw_tracks = db.get_all_library_tracks()
        default_title = "Migrated Library"

    final_title = custom_title or default_title

    if target_dest == "ytm":
        from yt2sp.destinations.ytm_writer import check_ytm_auth, create_and_populate_ytm_playlist

        auth_ok, auth_err = check_ytm_auth()
        if not auth_ok:
            handler._send_json({
                "error": f"Autentikasi YouTube Music belum siap: {auth_err}. Silakan setup akun di tab Accounts."
            }, 401)
            return True

        track_ids = [
            row.get("dest_id") or row.get("spotify_id")
            for t in raw_tracks
            for row in [dict(t)]
            if row.get("status") in ("accepted", "resolved_auto") and (row.get("dest_id") or row.get("spotify_id"))
        ]
        if not track_ids:
            handler._send_json({
                "error": "Tidak ada lagu yang sudah disetujui (accepted / auto) untuk diekspor ke YouTube Music."
            }, 400)
            return True

        try:
            res = create_and_populate_ytm_playlist(
                title=f"{final_title} (Spotify2YTM)" if "Spotify2YTM" not in final_title else final_title,
                track_ids=track_ids,
                description=custom_desc or "Migrated using YT2SP Unified Migration Platform",
                privacy_status=privacy,
            )
            if pl_id:
                db.update_playlist_export(pl_id, res.playlist_id, res.playlist_url)
            handler._send_json({
                "status": "ok",
                "destination": "ytm",
                "playlist_id": res.playlist_id,
                "playlist_url": res.playlist_url,
                "total_added": res.total_added,
                "total_requested": res.total_requested,
                "failed_count": len(res.failed_ids),
                "title": final_title,
            })
        except Exception as exc:
            logger.exception("Export YTM error: %s", exc)
            handler._send_json({"error": f"Gagal mengekspor playlist ke YouTube Music: {str(exc)}"}, 500)
        return True

    from yt2sp.export.report import write_csv_report
    from yt2sp.export.writer import write_uri_blocks

    uris, accepted_tracks = [], []
    for t in raw_tracks:
        row = dict(t)
        sp_id = row.get("spotify_id") or row.get("dest_id")
        if row.get("status") in ("accepted", "resolved_auto") and sp_id:
            uris.append(f"spotify:track:{sp_id}")
            accepted_tracks.append(t)

    if not uris:
        handler._send_json({
            "error": "Tidak ada lagu yang sudah disetujui (accepted / auto) untuk diekspor ke Spotify."
        }, 400)
        return True

    out_dir = Path("output")
    files = write_uri_blocks(final_title, uris, out_dir / "uris", chunk_size=int(payload.get("chunk_size", 50)))
    csv_path = write_csv_report(final_title, accepted_tracks, out_dir / "reports")
    handler._send_json({
        "status": "ok",
        "destination": "spotify",
        "total_uris": len(uris),
        "files_created": [str(f) for f in files],
        "report_file": str(csv_path),
        "title": final_title,
        "message": f"Export Spotify selesai. {len(uris)} URI tersimpan di {out_dir / 'uris'}.",
    })
    return True
