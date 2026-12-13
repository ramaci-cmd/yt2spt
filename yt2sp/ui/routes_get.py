"""GET API route handlers for yt2sp Web UI."""
from __future__ import annotations

import json
from typing import Any

import unidecode

from yt2sp.match.normalize import normalize_title
from yt2sp.store import db
from yt2sp.ui.jobs import get_job_state
from yt2sp.ui.preview import (
    clean_preview_query,
    fetch_preview_deezer,
    fetch_preview_itunes,
    get_cached_api,
    set_cached_api,
)


def handle_get(handler: Any, path: str, query: dict[str, list[str]]) -> bool:
    """Handle GET /api/* routes. Returns True if handled."""
    if path == "/api/version":
        from yt2sp import __engine__, __version__

        handler._send_json({
            "version": f"v{__version__}",
            "engine": __engine__,
            "badge": f"v{__version__} • {__engine__}",
        })
        return True

    if path == "/api/status":
        cached = get_cached_api("status", ttl_seconds=1.0)
        if cached is not None:
            handler._send_json(cached)
            return True
        db.init_db()
        summary = db.get_status_summary()
        summary["job"] = get_job_state()
        from yt2sp import __engine__, __version__

        summary["version"] = f"v{__version__}"
        summary["engine"] = __engine__
        summary["version_badge"] = f"v{__version__} • {__engine__}"
        set_cached_api("status", summary)
        handler._send_json(summary)
        return True

    if path == "/api/playlists":
        cached = get_cached_api("playlists", ttl_seconds=2.0)
        if cached is not None:
            handler._send_json(cached)
            return True
        db.init_db()
        pls = db.get_all_playlists()
        data = []
        for p in pls:
            genres = db.get_playlist_genres(p["id"])
            p_keys = p.keys()
            unavail = p["unavailable_count"] if "unavailable_count" in p_keys and p["unavailable_count"] else 0
            data.append({
                "id": p["id"],
                "yt_playlist_id": p["yt_playlist_id"],
                "title": p["title"],
                "track_count": p["track_count"],
                "unavailable_count": unavail,
                "extracted_at": p["extracted_at"],
                "source_provider": (p["source_provider"] if "source_provider" in p_keys else "youtube") or "youtube",
                "destination_provider": (p["destination_provider"] if "destination_provider" in p_keys else "spotify") or "spotify",
                "description": (p["description"] if "description" in p_keys else "") or "",
                "thumbnail_url": (p["thumbnail_url"] if "thumbnail_url" in p_keys else "") or "",
                "genres": [{"genre": g["genre"], "count": g["track_count"]} for g in genres],
                "sample_video_ids": db.get_playlist_sample_video_ids(p["id"], limit=4),
                "sample_thumbnails": db.get_playlist_sample_thumbnails(p["id"], limit=4),
            })
        lib_genres = db.get_all_library_genres()
        res_data = {
            "playlists": data,
            "library": {
                "total_tracks": len(db.get_all_library_tracks()),
                "genres": [{"genre": g["genre"], "count": g["track_count"]} for g in lib_genres],
            },
        }
        set_cached_api("playlists", res_data)
        handler._send_json(res_data)
        return True

    if path == "/api/tracks":
        playlist_id_str = query.get("playlist_id", ["all"])[0]
        genre = query.get("genre", [""])[0]
        status_filter = query.get("status", [""])[0]
        q_search = query.get("q", [""])[0].strip().lower()

        cache_key = f"tracks_{playlist_id_str}_{genre}_{status_filter}_{q_search}"
        cached = get_cached_api(cache_key, ttl_seconds=2.0)
        if cached is not None:
            handler._send_json(cached)
            return True

        db.init_db()
        if playlist_id_str in ("all", "", "0", None):
            raw_tracks = db.get_all_library_tracks()
        else:
            try:
                raw_tracks = db.get_playlist_tracks(int(playlist_id_str))
            except ValueError:
                raw_tracks = db.get_all_library_tracks()

        tracks = []
        for t in raw_tracks:
            t_status = t["status"] or "pending"
            t_genre = t["genre"] or "Uncategorized"
            if status_filter and t_status != status_filter:
                continue
            if genre and t_genre.strip().lower() != genre.strip().lower():
                continue

            artists = json.loads(t["artists"]) if t["artists"] else []
            t_title = t["title"] or ""
            t_album = t["album"] or ""
            t_keys = t.keys()
            in_playlists = t["in_playlists"] if "in_playlists" in t_keys and t["in_playlists"] else ""

            if q_search:
                joined_artists = " ".join(artists).lower()
                if (
                    q_search not in t_title.lower()
                    and q_search not in joined_artists
                    and q_search not in t_album.lower()
                    and q_search not in t_genre.lower()
                ):
                    continue

            r_title = t["result_title"] if "result_title" in t_keys and t["result_title"] else ""
            dest_id_val = (t["dest_id"] if "dest_id" in t_keys else None) or (t["spotify_id"] or "")
            res_thumb_val = (t["result_thumbnail"] if "result_thumbnail" in t_keys else "") or ""
            if not res_thumb_val and dest_id_val and len(dest_id_val) == 11:
                res_thumb_val = f"https://i.ytimg.com/vi/{dest_id_val}/mqdefault.jpg"

            tracks.append({
                "video_id": t["video_id"],
                "title": t_title,
                "ascii_title": unidecode.unidecode(t_title) if t_title else "",
                "artists": artists,
                "album": t_album,
                "duration_s": round((t["duration_ms"] or 0) / 1000),
                "genre": t_genre,
                "status": t_status,
                "score": t["score"],
                "spotify_id": t["spotify_id"] or "",
                "dest_id": dest_id_val,
                "thumbnail_url": (t["thumbnail_url"] if "thumbnail_url" in t_keys else "") or "",
                "result_thumbnail": res_thumb_val,
                "reason": t["reason"] or "",
                "result_title": r_title,
                "ascii_result": unidecode.unidecode(r_title) if r_title else "",
                "genre_source": t["genre_source"] if "genre_source" in t_keys and t["genre_source"] else "",
                "in_playlists": in_playlists,
            })
        res_tracks = {"tracks": tracks, "total": len(tracks)}
        set_cached_api(cache_key, res_tracks)
        handler._send_json(res_tracks)
        return True

    if path == "/api/uris":
        pl_id_str = query.get("playlist_id", ["all"])[0]
        genre = query.get("genre", [""])[0]
        chunk_size = int(query.get("chunk_size", ["50"])[0])
        cache_key = f"uris_{pl_id_str}_{genre}_{chunk_size}"
        cached = get_cached_api(cache_key, ttl_seconds=5.0)
        if cached is not None:
            handler._send_json(cached)
            return True

        db.init_db()
        if pl_id_str in ("all", "", "0"):
            raw_tracks = db.get_all_library_tracks_for_genre(genre) if genre else db.get_all_library_tracks()
        else:
            try:
                pl_id = int(pl_id_str)
                raw_tracks = db.get_playlist_tracks_for_genre(pl_id, genre) if genre else db.get_playlist_tracks(pl_id)
            except ValueError:
                raw_tracks = db.get_all_library_tracks()

        uris = [
            f"spotify:track:{t['spotify_id']}"
            for t in raw_tracks
            if t["status"] in ("accepted", "resolved_auto") and t["spotify_id"]
        ]
        chunks = [
            {"part": i, "count": len(part), "uris": part, "text": "\n".join(part)}
            for i, start in enumerate(range(0, len(uris), chunk_size), 1)
            for part in [uris[start : start + chunk_size]]
        ]
        res_uris = {"total": len(uris), "uris": uris, "chunks": chunks}
        set_cached_api(cache_key, res_uris)
        handler._send_json(res_uris)
        return True

    if path == "/api/missing":
        pl_id_str = query.get("playlist_id", ["all"])[0]
        pl_id = None if pl_id_str in ("all", "", "0") else int(pl_id_str)
        cache_key = f"missing_{pl_id_str}"
        cached = get_cached_api(cache_key, ttl_seconds=3.0)
        if cached is not None:
            handler._send_json(cached)
            return True

        db.init_db()
        data = [
            {
                "video_id": t["video_id"],
                "title": t["title"],
                "artists": json.loads(t["artists"]) if t["artists"] else [],
                "album": t["album"] or "",
                "duration_s": round((t["duration_ms"] or 0) / 1000),
                "status": t["status"] or "pending",
                "score": t["score"],
                "reason": t["reason"] or "",
                "result_title": t["result_title"] or "",
                "result_artist": t["result_artist"] or "",
            }
            for t in db.get_missing_tracks(pl_id)
        ]
        res_missing = {"missing": data}
        set_cached_api(cache_key, res_missing)
        handler._send_json(res_missing)
        return True

    if path == "/api/ytm-auth-status":
        from yt2sp.destinations.ytm_writer import check_ytm_auth

        auth_ok, auth_err = check_ytm_auth()
        handler._send_json({"authenticated": auth_ok, "error": auth_err, "auth_file": "ytm_auth.json"})
        return True

    if path == "/api/alternatives":
        db.init_db()
        vid = query.get("video_id", [""])[0]
        if not vid:
            handler._send_json({"alternatives": []})
            return True
        row = db._get_conn().execute("SELECT * FROM tracks WHERE video_id=?", (vid,)).fetchone()
        if not row:
            handler._send_json({"alternatives": []})
            return True
        artists = json.loads(row["artists"]) if row["artists"] else []
        src_prov = (row["source_provider"] if "source_provider" in row.keys() else None) or "youtube"

        if src_prov == "spotify":
            from yt2sp.destinations.ytm_resolver import find_ytm_alternative_versions

            alts = find_ytm_alternative_versions(row["title"], artists)
            for a in alts:
                if "video_id" in a and "spotify_id" not in a:
                    a["spotify_id"] = a["video_id"]
        else:
            from yt2sp.resolve.spotify_resolver import find_alternative_versions

            alts = find_alternative_versions(row["title"], artists)
            for a in alts:
                if "spotify_id" in a and "video_id" not in a:
                    a["video_id"] = a["spotify_id"]

        handler._send_json({"video_id": vid, "title": row["title"], "artists": artists, "alternatives": alts})
        return True

    if path == "/api/preview":
        _handle_preview(handler, query)
        return True

    if path == "/api/task-status":
        handler._send_json(get_job_state())
        return True

    return False


def _handle_preview(handler: Any, query: dict[str, list[str]]) -> None:
    video_id = query.get("video_id", [""])[0].strip()
    q_param = query.get("q", [""])[0].strip()
    sp_id = query.get("spotify_id", [""])[0].strip()
    title_param = query.get("title", [""])[0].strip()
    artist_param = query.get("artist", [""])[0].strip()

    cache_key = f"preview_v_{video_id}_s_{sp_id}_q_{q_param}_t_{title_param}"
    cached = get_cached_api(cache_key, ttl_seconds=86400.0)
    if cached is not None:
        handler._send_json(cached)
        return

    db.init_db()
    conn = db._get_conn()
    candidates: list[str] = []

    if video_id:
        m_row = conn.execute(
            "SELECT result_title, result_artist, spotify_id FROM matches WHERE video_id=?",
            (video_id,),
        ).fetchone()
        if m_row and m_row["result_title"]:
            art = (m_row["result_artist"] or "").strip("[]\"'")
            candidates.extend([f"{art} {m_row['result_title']}".strip(), m_row["result_title"].strip()])

    if sp_id and not candidates:
        row = conn.execute("SELECT result_title, result_artist FROM matches WHERE spotify_id=?", (sp_id,)).fetchone()
        if row and row["result_title"]:
            art = (row["result_artist"] or "").strip("[]\"'")
            candidates.extend([f"{art} {row['result_title']}".strip(), row["result_title"].strip()])

    if title_param:
        cleaned_tp = clean_preview_query(title_param)
        if cleaned_tp:
            candidates.append(cleaned_tp)
        if artist_param and artist_param.lower() not in (cleaned_tp or title_param).lower():
            candidates.append(f"{artist_param} {cleaned_tp or title_param}".strip())
        candidates.append(title_param.strip())

    if video_id:
        t_row = db.get_track(video_id)
        if t_row:
            if "preview_url" in t_row.keys() and t_row["preview_url"]:
                res_obj = {
                    "preview_url": t_row["preview_url"],
                    "title": t_row["title"] or "",
                    "artist": (json.loads(t_row["artists"])[0] if t_row["artists"] else "")
                    if ("artists" in t_row.keys() and t_row["artists"])
                    else "",
                    "provider": "spotify",
                    "duration": 30,
                }
                set_cached_api(cache_key, res_obj)
                handler._send_json(res_obj)
                return
            if t_row["title"]:
                raw_title = t_row["title"].strip()
                cleaned_db_title = clean_preview_query(raw_title)
                if cleaned_db_title:
                    candidates.append(cleaned_db_title)
                try:
                    arts = json.loads(t_row["artists"]) if t_row["artists"] else []
                    art_str = arts[0] if arts else ""
                except Exception:
                    art_str = ""
                if art_str and art_str.lower() not in (cleaned_db_title or raw_title).lower():
                    candidates.append(f"{art_str} {cleaned_db_title or raw_title}".strip())
                candidates.append(raw_title)

    if q_param:
        cleaned_q = clean_preview_query(q_param)
        if cleaned_q:
            candidates.append(cleaned_q)
        candidates.append(q_param)

    for c in candidates[:]:
        try:
            norm = normalize_title(c)
            if norm:
                candidates.append(norm)
        except Exception:
            pass

    seen: set[str] = set()
    unique_candidates: list[str] = []
    for c in candidates:
        c_str = c.strip()
        if c_str and c_str.lower() not in seen:
            seen.add(c_str.lower())
            unique_candidates.append(c_str)

    preview_url, track_name, artist_name, provider = None, "", "", ""
    for cand in unique_candidates:
        d_res = fetch_preview_deezer(cand)
        if d_res:
            preview_url, track_name, artist_name = d_res
            provider = "deezer"
            break
        it_res = fetch_preview_itunes(cand)
        if it_res:
            preview_url, track_name, artist_name = it_res
            provider = "itunes"
            break

    res_obj = {
        "preview_url": preview_url,
        "title": track_name,
        "artist": artist_name,
        "provider": provider,
        "duration": 30 if preview_url else 0,
    }
    if preview_url:
        set_cached_api(cache_key, res_obj)
    handler._send_json(res_obj)
