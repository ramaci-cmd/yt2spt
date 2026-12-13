"""SQLite database layer – semua state disimpan di sini (WAL mode)."""
from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from yt2sp.store import genre_repo
from yt2sp.store.migrations import get_schema_version, run_migrations

DB_PATH = Path("yt2sp.db")

_local = threading.local()


def _get_conn() -> sqlite3.Connection:
    """Return per-thread connection with high-performance PRAGMAs."""
    if not hasattr(_local, "conn") or _local.conn is None:
        _local.conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
        _local.conn.row_factory = sqlite3.Row
        _local.conn.execute("PRAGMA journal_mode=WAL")
        _local.conn.execute("PRAGMA synchronous=NORMAL")
        _local.conn.execute("PRAGMA foreign_keys=ON")
        _local.conn.execute("PRAGMA cache_size=-64000")  # 64MB page cache in RAM
        _local.conn.execute("PRAGMA temp_store=MEMORY")  # in-memory temp tables and sorting
        _local.conn.execute("PRAGMA mmap_size=268435456")  # 256MB memory-mapped I/O
    return _local.conn


def init_db(db_path: Path | None = None) -> None:
    """Buat tabel jika belum ada."""
    global DB_PATH
    if db_path:
        DB_PATH = Path(db_path)
        if hasattr(_local, "conn") and _local.conn is not None:
            try:
                _local.conn.close()
            except Exception:
                pass
            _local.conn = None
    conn = _get_conn()
    run_migrations(conn)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── Playlist ──────────────────────────────────────────────────────────────────

def upsert_playlist(
    yt_playlist_id: str,
    title: str,
    track_count: int,
    unavailable_count: int = 0,
    *,
    description: str = "",
    thumbnail_url: str | None = None,
    source_provider: str = "youtube",
    destination_provider: str = "spotify",
) -> int:
    conn = _get_conn()
    conn.execute(
        """
        INSERT INTO playlists (yt_playlist_id, title, track_count, unavailable_count, extracted_at,
                               description, thumbnail_url, source_provider, destination_provider)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(yt_playlist_id) DO UPDATE SET
            title=excluded.title,
            track_count=excluded.track_count,
            unavailable_count=excluded.unavailable_count,
            extracted_at=excluded.extracted_at,
            description=COALESCE(excluded.description, playlists.description),
            thumbnail_url=COALESCE(excluded.thumbnail_url, playlists.thumbnail_url),
            source_provider=excluded.source_provider,
            destination_provider=excluded.destination_provider
        """,
        (yt_playlist_id, title, track_count, unavailable_count, now_iso(),
         description, thumbnail_url, source_provider, destination_provider),
    )
    conn.commit()
    row = conn.execute(
        "SELECT id FROM playlists WHERE yt_playlist_id=?", (yt_playlist_id,)
    ).fetchone()
    return row["id"]


def get_all_playlists() -> list[sqlite3.Row]:
    return _get_conn().execute("SELECT * FROM playlists ORDER BY id").fetchall()


def get_playlist(playlist_id: int) -> sqlite3.Row | None:
    return _get_conn().execute(
        "SELECT * FROM playlists WHERE id=?", (playlist_id,)
    ).fetchone()


def get_playlist_by_ytid(yt_playlist_id: str) -> sqlite3.Row | None:
    return _get_conn().execute(
        "SELECT * FROM playlists WHERE yt_playlist_id=?", (yt_playlist_id,)
    ).fetchone()


def get_playlist_sample_video_ids(playlist_id: int, limit: int = 4) -> list[str]:
    """Return up to `limit` video_ids for a playlist to render a 2x2 collage artwork."""
    rows = _get_conn().execute(
        """
        SELECT pt.video_id
        FROM playlist_tracks pt
        WHERE pt.playlist_id = ?
        ORDER BY pt.position
        LIMIT ?
        """,
        (playlist_id, limit),
    ).fetchall()
    return [r["video_id"] for r in rows if r["video_id"]]


def get_playlist_sample_thumbnails(playlist_id: int, limit: int = 4) -> list[str]:
    """Return up to `limit` thumbnail URLs for tracks in a playlist."""
    rows = _get_conn().execute(
        """
        SELECT t.thumbnail_url, t.video_id
        FROM playlist_tracks pt
        JOIN tracks t ON t.video_id = pt.video_id
        WHERE pt.playlist_id = ?
        ORDER BY pt.position
        LIMIT ?
        """,
        (playlist_id, limit),
    ).fetchall()
    thumbs: list[str] = []
    for r in rows:
        if r["thumbnail_url"]:
            thumbs.append(r["thumbnail_url"])
        elif r["video_id"] and len(r["video_id"]) == 11:
            thumbs.append(f"https://i.ytimg.com/vi/{r['video_id']}/mqdefault.jpg")
    return thumbs



# ── Track ─────────────────────────────────────────────────────────────────────

def upsert_track(
    video_id: str,
    title: str,
    artists: list[str],
    album: str,
    duration_ms: int,
    video_type: str = "MUSIC_VIDEO_TYPE_ATV",
    *,
    thumbnail_url: str | None = None,
    preview_url: str | None = None,
    isrc: str | None = None,
    source_provider: str = "youtube",
) -> None:
    conn = _get_conn()
    conn.execute(
        """
        INSERT INTO tracks (video_id, title, artists, album, duration_ms, video_type,
                            thumbnail_url, preview_url, isrc, source_provider)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(video_id) DO UPDATE SET
            title=excluded.title,
            artists=excluded.artists,
            album=excluded.album,
            duration_ms=excluded.duration_ms,
            video_type=excluded.video_type,
            thumbnail_url=COALESCE(excluded.thumbnail_url, tracks.thumbnail_url),
            preview_url=COALESCE(excluded.preview_url, tracks.preview_url),
            isrc=COALESCE(excluded.isrc, tracks.isrc),
            source_provider=excluded.source_provider
        """,
        (
            video_id,
            title,
            json.dumps(artists, ensure_ascii=False),
            album,
            duration_ms,
            video_type,
            thumbnail_url,
            preview_url,
            isrc,
            source_provider,
        ),
    )
    conn.commit()


def get_track(video_id: str) -> sqlite3.Row | None:
    """Return single track by video_id."""
    return _get_conn().execute(
        "SELECT * FROM tracks WHERE video_id=?", (video_id,)
    ).fetchone()


def upsert_playlist_track(playlist_id: int, video_id: str, position: int) -> None:
    conn = _get_conn()
    conn.execute(
        """
        INSERT INTO playlist_tracks (playlist_id, video_id, position)
        VALUES (?, ?, ?)
        ON CONFLICT(playlist_id, video_id) DO UPDATE SET position=excluded.position
        """,
        (playlist_id, video_id, position),
    )
    conn.commit()


def get_playlist_tracks(playlist_id: int) -> list[sqlite3.Row]:
    """Return tracks+matches for a playlist in order."""
    return _get_conn().execute(
        """
        SELECT t.*, pt.position, m.spotify_id, m.dest_id, m.result_url, m.result_thumbnail,
               m.status, m.score, m.tier, m.reason,
               m.result_title, m.result_artist
        FROM playlist_tracks pt
        JOIN tracks t ON t.video_id = pt.video_id
        LEFT JOIN matches m ON m.video_id = pt.video_id
        WHERE pt.playlist_id = ?
        ORDER BY pt.position
        """,
        (playlist_id,),
    ).fetchall()


def get_all_library_tracks() -> list[sqlite3.Row]:
    """Return all unique tracks across the entire library with match info and playlist names."""
    return _get_conn().execute(
        """
        SELECT t.*,
               COALESCE(MIN(pt.position), 0) as position,
               m.spotify_id, m.dest_id, m.result_url, m.result_thumbnail,
               m.status, m.score, m.tier, m.reason,
               m.result_title, m.result_artist,
               GROUP_CONCAT(DISTINCT p.title) as in_playlists
        FROM tracks t
        LEFT JOIN matches m ON m.video_id = t.video_id
        LEFT JOIN playlist_tracks pt ON pt.video_id = t.video_id
        LEFT JOIN playlists p ON p.id = pt.playlist_id
        GROUP BY t.video_id
        ORDER BY t.rowid DESC
        """
    ).fetchall()


# ── Match ─────────────────────────────────────────────────────────────────────

def init_match(video_id: str) -> None:
    """Buat baris match dengan status pending jika belum ada."""
    conn = _get_conn()
    conn.execute(
        "INSERT OR IGNORE INTO matches (video_id, status, updated_at) VALUES (?, 'pending', ?)",
        (video_id, now_iso()),
    )
    conn.commit()


def set_match(
    video_id: str,
    *,
    spotify_id: str | None = None,
    tier: str,
    score: float,
    status: str,
    result_title: str = "",
    result_artist: str = "",
    decided_by: str = "auto",
    reason: str = "",
    dest_id: str | None = None,
    result_url: str = "",
    result_thumbnail: str = "",
) -> None:
    # Synchronize dest_id and spotify_id for bidirectional compatibility
    effective_dest_id = dest_id or spotify_id
    effective_spotify_id = spotify_id or dest_id
    conn = _get_conn()
    conn.execute(
        """
        INSERT INTO matches
            (video_id, spotify_id, dest_id, tier, score, status, result_title, result_artist,
             decided_by, reason, result_url, result_thumbnail, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(video_id) DO UPDATE SET
            spotify_id=excluded.spotify_id,
            dest_id=excluded.dest_id,
            tier=excluded.tier,
            score=excluded.score,
            status=excluded.status,
            result_title=excluded.result_title,
            result_artist=excluded.result_artist,
            decided_by=excluded.decided_by,
            reason=excluded.reason,
            result_url=COALESCE(excluded.result_url, matches.result_url),
            result_thumbnail=COALESCE(excluded.result_thumbnail, matches.result_thumbnail),
            updated_at=excluded.updated_at
        """,
        (
            video_id, effective_spotify_id, effective_dest_id, tier, score, status,
            result_title, result_artist, decided_by, reason,
            result_url, result_thumbnail, now_iso(),
        ),
    )
    conn.commit()


def get_match(video_id: str) -> sqlite3.Row | None:
    return _get_conn().execute(
        "SELECT * FROM matches WHERE video_id=?", (video_id,)
    ).fetchone()


def get_pending_tracks(playlist_id: int | None = None) -> list[sqlite3.Row]:
    """Tracks yang belum punya match final."""
    if playlist_id is not None:
        return _get_conn().execute(
            """
            SELECT t.*
            FROM playlist_tracks pt
            JOIN tracks t ON t.video_id = pt.video_id
            LEFT JOIN matches m ON m.video_id = t.video_id
            WHERE pt.playlist_id = ?
              AND (m.video_id IS NULL OR m.status = 'pending')
            ORDER BY pt.position
            """,
            (playlist_id,),
        ).fetchall()
    return _get_conn().execute(
        """
        SELECT t.*
        FROM tracks t
        LEFT JOIN matches m ON m.video_id = t.video_id
        WHERE m.video_id IS NULL
           OR m.status = 'pending'
        ORDER BY t.video_id
        """
    ).fetchall()


def reset_unresolved_tracks_to_pending(playlist_id: int | None = None, reset_all: bool = False) -> int:
    """Reset status match ke pending untuk lagu yang belum accepted atau auto."""
    conn = _get_conn()
    if playlist_id is not None:
        if reset_all:
            cur = conn.execute(
                """
                UPDATE matches
                SET status = 'pending'
                WHERE video_id IN (SELECT video_id FROM playlist_tracks WHERE playlist_id=?)
                """,
                (playlist_id,),
            )
        else:
            cur = conn.execute(
                """
                UPDATE matches
                SET status = 'pending'
                WHERE video_id IN (SELECT video_id FROM playlist_tracks WHERE playlist_id=?)
                  AND status NOT IN ('accepted', 'resolved_auto')
                """,
                (playlist_id,),
            )
    else:
        if reset_all:
            cur = conn.execute("UPDATE matches SET status = 'pending'")
        else:
            cur = conn.execute("UPDATE matches SET status = 'pending' WHERE status NOT IN ('accepted', 'resolved_auto')")
    conn.commit()
    return cur.rowcount



def get_review_tracks() -> list[sqlite3.Row]:
    """Tracks yang butuh review manual."""
    return _get_conn().execute(
        """
        SELECT t.*, m.spotify_id, m.score, m.tier, m.result_title, m.result_artist, m.reason
        FROM matches m
        JOIN tracks t ON t.video_id = m.video_id
        WHERE m.status = 'needs_review'
        ORDER BY m.score DESC
        """
    ).fetchall()


def get_missing_tracks(playlist_id: int | None = None) -> list[sqlite3.Row]:
    """Lagu yang sudah dicari tapi gagal, ditolak, atau butuh review (BUKAN yang masih pending/antrean)."""
    conn = _get_conn()
    if playlist_id:
        return conn.execute(
            """
            SELECT t.*, pt.position, m.spotify_id, m.status, m.score, m.reason, m.result_title, m.result_artist
            FROM playlist_tracks pt
            JOIN tracks t ON t.video_id = pt.video_id
            JOIN matches m ON m.video_id = pt.video_id
            WHERE pt.playlist_id = ?
              AND m.status IN ('failed', 'rejected', 'needs_review')
            ORDER BY pt.position
            """,
            (playlist_id,),
        ).fetchall()
    return conn.execute(
        """
        SELECT t.*, m.spotify_id, m.status, m.score, m.reason, m.result_title, m.result_artist
        FROM tracks t
        JOIN matches m ON m.video_id = t.video_id
        WHERE m.status IN ('failed', 'rejected', 'needs_review')
        ORDER BY t.video_id
        """
    ).fetchall()


def get_status_summary() -> dict[str, Any]:
    conn = _get_conn()
    total = conn.execute("SELECT COUNT(*) FROM tracks").fetchone()[0]
    by_status: dict[str, int] = {}
    for row in conn.execute(
        "SELECT status, COUNT(*) as n FROM matches GROUP BY status"
    ).fetchall():
        by_status[row["status"]] = row["n"]
    pending = total - sum(by_status.values())
    return {
        "total": total,
        "pending": pending,
        "resolved_auto": by_status.get("resolved_auto", 0),
        "needs_review": by_status.get("needs_review", 0),
        "accepted": by_status.get("accepted", 0),
        "rejected": by_status.get("rejected", 0),
        "failed": by_status.get("failed", 0),
        "skipped": by_status.get("skipped", 0),
    }


# ── API Cache, Golden Set & Genre (delegated to genre_repo) ───────────────────

def get_cache(key: str) -> dict | None:
    return genre_repo.get_cache(_get_conn, key)


def set_cache(key: str, data: dict, http_status: int = 200) -> None:
    genre_repo.set_cache(_get_conn, now_iso, key, data, http_status)


def upsert_golden(video_id: str, spotify_id_human: str, notes: str = "") -> None:
    genre_repo.upsert_golden(_get_conn, video_id, spotify_id_human, notes)


def get_golden_set() -> list[sqlite3.Row]:
    return genre_repo.get_golden_set(_get_conn)


def update_track_genre(video_id: str, genre: str, source: str | None = None) -> None:
    genre_repo.update_track_genre(_get_conn, video_id, genre, source)


def get_tracks_without_genre(include_uncategorized: bool = True) -> list[sqlite3.Row]:
    return genre_repo.get_tracks_without_genre(_get_conn, include_uncategorized)


def get_playlist_genres(playlist_id: int) -> list[sqlite3.Row]:
    return genre_repo.get_playlist_genres(_get_conn, playlist_id)


def get_playlist_tracks_for_genre(playlist_id: int, genre: str) -> list[sqlite3.Row]:
    return genre_repo.get_playlist_tracks_for_genre(_get_conn, playlist_id, genre)


def get_all_library_genres() -> list[sqlite3.Row]:
    return genre_repo.get_all_library_genres(_get_conn)


def get_all_library_tracks_for_genre(genre: str) -> list[sqlite3.Row]:
    return genre_repo.get_all_library_tracks_for_genre(_get_conn, genre)


# ── Reset & Data Deletion ─────────────────────────────────────────────────────

def reset_all_data(clear_cache: bool = False) -> None:
    """Clear all playlist, track, match, and run data to reset from scratch."""
    conn = _get_conn()
    conn.execute("DELETE FROM matches")
    conn.execute("DELETE FROM playlist_tracks")
    conn.execute("DELETE FROM tracks")
    conn.execute("DELETE FROM playlists")
    conn.execute("DELETE FROM runs")
    if clear_cache:
        conn.execute("DELETE FROM api_cache")
    conn.commit()
    try:
        conn.execute("VACUUM")
    except Exception:
        pass


def update_playlist_export(playlist_id: int, exported_id: str, exported_url: str) -> None:
    conn = _get_conn()
    conn.execute(
        "UPDATE playlists SET exported_playlist_id = ?, exported_url = ? WHERE id = ?",
        (exported_id, exported_url, playlist_id),
    )
    conn.commit()


def get_all_exported_remote_playlists() -> list[str]:
    conn = _get_conn()
    rows = conn.execute(
        "SELECT exported_playlist_id FROM playlists WHERE exported_playlist_id IS NOT NULL AND exported_playlist_id != ''"
    ).fetchall()
    return [r["exported_playlist_id"] for r in rows if r["exported_playlist_id"]]


def delete_playlist(playlist_id: int) -> None:
    """Delete a single playlist and cleanup orphaned tracks."""
    delete_playlists([playlist_id])


def delete_playlists(playlist_ids: list[int]) -> int:
    """Delete multiple playlists simultaneously from the database."""
    if not playlist_ids:
        return 0
    conn = _get_conn()
    placeholders = ",".join("?" for _ in playlist_ids)
    conn.execute(f"DELETE FROM playlist_tracks WHERE playlist_id IN ({placeholders})", playlist_ids)
    conn.execute(f"DELETE FROM playlists WHERE id IN ({placeholders})", playlist_ids)
    # Remove orphaned tracks and matches
    conn.execute(
        "DELETE FROM matches WHERE video_id NOT IN (SELECT video_id FROM playlist_tracks)"
    )
    conn.execute(
        "DELETE FROM tracks WHERE video_id NOT IN (SELECT video_id FROM playlist_tracks)"
    )
    conn.commit()
    try:
        conn.execute("VACUUM")
    except Exception:
        pass
    return len(playlist_ids)


def delete_track(video_id: str, playlist_id: int | None = None) -> None:
    """Delete a single track from a specific playlist or across the entire database."""
    delete_tracks([video_id], playlist_id)


def delete_tracks(video_ids: list[str], playlist_id: int | None = None) -> int:
    """Delete multiple tracks from a specific playlist or across the entire database."""
    if not video_ids:
        return 0
    conn = _get_conn()
    placeholders = ",".join("?" for _ in video_ids)
    if playlist_id is not None:
        conn.execute(
            f"DELETE FROM playlist_tracks WHERE playlist_id=? AND video_id IN ({placeholders})",
            [playlist_id, *video_ids],
        )
        conn.execute(
            "UPDATE playlists SET track_count = (SELECT COUNT(*) FROM playlist_tracks WHERE playlist_id=?) WHERE id=?",
            (playlist_id, playlist_id),
        )
        # Remove matches and tracks if they no longer exist in any playlist
        conn.execute(
            "DELETE FROM matches WHERE video_id NOT IN (SELECT video_id FROM playlist_tracks)"
        )
        conn.execute(
            "DELETE FROM tracks WHERE video_id NOT IN (SELECT video_id FROM playlist_tracks)"
        )
    else:
        affected_playlists = [
            row[0]
            for row in conn.execute(
                f"SELECT DISTINCT playlist_id FROM playlist_tracks WHERE video_id IN ({placeholders})",
                video_ids,
            ).fetchall()
        ]
        conn.execute(f"DELETE FROM playlist_tracks WHERE video_id IN ({placeholders})", video_ids)
        conn.execute(f"DELETE FROM matches WHERE video_id IN ({placeholders})", video_ids)
        conn.execute(f"DELETE FROM tracks WHERE video_id IN ({placeholders})", video_ids)
        for pid in affected_playlists:
            conn.execute(
                "UPDATE playlists SET track_count = (SELECT COUNT(*) FROM playlist_tracks WHERE playlist_id=?) WHERE id=?",
                (pid, pid),
            )
    conn.commit()
    try:
        conn.execute("VACUUM")
    except Exception:
        pass
    return len(video_ids)

