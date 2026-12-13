"""Repository helpers for API cache, golden set, and genre queries."""
from __future__ import annotations

import json
import sqlite3
from typing import Callable


def get_cache(get_conn: Callable[[], sqlite3.Connection], key: str) -> dict | None:
    row = get_conn().execute(
        "SELECT response_json FROM api_cache WHERE key=?", (key,)
    ).fetchone()
    return json.loads(row["response_json"]) if row else None


def set_cache(
    get_conn: Callable[[], sqlite3.Connection],
    now_iso: Callable[[], str],
    key: str,
    data: dict,
    http_status: int = 200,
) -> None:
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO api_cache (key, response_json, http_status, cached_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
            response_json=excluded.response_json,
            http_status=excluded.http_status,
            cached_at=excluded.cached_at
        """,
        (key, json.dumps(data, ensure_ascii=False), http_status, now_iso()),
    )
    conn.commit()


def upsert_golden(
    get_conn: Callable[[], sqlite3.Connection],
    video_id: str,
    spotify_id_human: str,
    notes: str = "",
) -> None:
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO golden (video_id, spotify_id_human, notes)
        VALUES (?, ?, ?)
        ON CONFLICT(video_id) DO UPDATE SET
            spotify_id_human=excluded.spotify_id_human,
            notes=excluded.notes
        """,
        (video_id, spotify_id_human, notes),
    )
    conn.commit()


def get_golden_set(get_conn: Callable[[], sqlite3.Connection]) -> list[sqlite3.Row]:
    return get_conn().execute(
        """
        SELECT g.*, m.spotify_id as matched_id, m.status, m.score
        FROM golden g
        LEFT JOIN matches m ON m.video_id = g.video_id
        """
    ).fetchall()


def update_track_genre(
    get_conn: Callable[[], sqlite3.Connection],
    video_id: str,
    genre: str,
    source: str | None = None,
) -> None:
    conn = get_conn()
    if source:
        conn.execute("UPDATE tracks SET genre=?, genre_source=? WHERE video_id=?", (genre, source, video_id))
    else:
        conn.execute("UPDATE tracks SET genre=? WHERE video_id=?", (genre, video_id))
    conn.commit()


def get_tracks_without_genre(
    get_conn: Callable[[], sqlite3.Connection],
    include_uncategorized: bool = True,
) -> list[sqlite3.Row]:
    cond = "t.genre IS NULL OR t.genre = '' OR t.genre = 'Uncategorized'" if include_uncategorized else "t.genre IS NULL OR t.genre = ''"
    return get_conn().execute(
        f"""
        SELECT t.*, m.result_title, m.result_artist
        FROM tracks t
        LEFT JOIN matches m ON m.video_id = t.video_id
        WHERE {cond}
        """
    ).fetchall()


def get_playlist_genres(get_conn: Callable[[], sqlite3.Connection], playlist_id: int) -> list[sqlite3.Row]:
    return get_conn().execute(
        """
        SELECT COALESCE(t.genre, 'Uncategorized') as genre, COUNT(*) as track_count
        FROM playlist_tracks pt
        JOIN tracks t ON t.video_id = pt.video_id
        LEFT JOIN matches m ON m.video_id = pt.video_id
        WHERE pt.playlist_id = ?
        GROUP BY genre
        ORDER BY track_count DESC
        """,
        (playlist_id,),
    ).fetchall()


def get_playlist_tracks_for_genre(
    get_conn: Callable[[], sqlite3.Connection], playlist_id: int, genre: str
) -> list[sqlite3.Row]:
    return get_conn().execute(
        """
        SELECT t.*, pt.position, m.spotify_id, m.status, m.score, m.tier, m.reason
        FROM playlist_tracks pt
        JOIN tracks t ON t.video_id = pt.video_id
        LEFT JOIN matches m ON m.video_id = pt.video_id
        WHERE pt.playlist_id = ?
          AND LOWER(TRIM(COALESCE(t.genre, 'Uncategorized'))) = LOWER(TRIM(?))
        ORDER BY pt.position
        """,
        (playlist_id, genre),
    ).fetchall()


def get_all_library_genres(get_conn: Callable[[], sqlite3.Connection]) -> list[sqlite3.Row]:
    return get_conn().execute(
        """
        SELECT COALESCE(t.genre, 'Uncategorized') as genre, COUNT(DISTINCT t.video_id) as track_count
        FROM tracks t
        GROUP BY genre
        ORDER BY track_count DESC
        """
    ).fetchall()


def get_all_library_tracks_for_genre(get_conn: Callable[[], sqlite3.Connection], genre: str) -> list[sqlite3.Row]:
    return get_conn().execute(
        """
        SELECT t.*,
               COALESCE(MIN(pt.position), 0) as position,
               m.spotify_id, m.status, m.score, m.tier, m.reason,
               GROUP_CONCAT(DISTINCT p.title) as in_playlists
        FROM tracks t
        LEFT JOIN matches m ON m.video_id = t.video_id
        LEFT JOIN playlist_tracks pt ON pt.video_id = t.video_id
        LEFT JOIN playlists p ON p.id = pt.playlist_id
        WHERE LOWER(TRIM(COALESCE(t.genre, 'Uncategorized'))) = LOWER(TRIM(?))
        GROUP BY t.video_id
        ORDER BY t.rowid DESC
        """,
        (genre,),
    ).fetchall()
