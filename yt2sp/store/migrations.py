"""SQLite schema & versioned forward migrations using PRAGMA user_version."""
from __future__ import annotations

import sqlite3

SCHEMA_VERSION = 3

BASE_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS playlists (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    yt_playlist_id    TEXT UNIQUE NOT NULL,
    title             TEXT,
    track_count       INTEGER,
    unavailable_count INTEGER DEFAULT 0,
    extracted_at      TEXT,
    source_provider   TEXT DEFAULT 'youtube',
    destination_provider TEXT DEFAULT 'spotify',
    description       TEXT DEFAULT '',
    thumbnail_url     TEXT,
    exported_playlist_id TEXT,
    exported_url      TEXT
);

CREATE TABLE IF NOT EXISTS tracks (
    video_id        TEXT PRIMARY KEY,
    title           TEXT,
    artists         TEXT,
    album           TEXT,
    duration_ms     INTEGER,
    video_type      TEXT,
    genre           TEXT,
    genre_source    TEXT,
    source_provider TEXT DEFAULT 'youtube',
    isrc            TEXT,
    thumbnail_url   TEXT,
    preview_url     TEXT
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id),
    video_id    TEXT    NOT NULL REFERENCES tracks(video_id),
    position    INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, video_id)
);

CREATE TABLE IF NOT EXISTS matches (
    video_id         TEXT PRIMARY KEY REFERENCES tracks(video_id),
    spotify_id       TEXT,
    tier             TEXT,
    score            REAL,
    status           TEXT DEFAULT 'pending',
    result_title     TEXT,
    result_artist    TEXT,
    decided_by       TEXT,
    reason           TEXT,
    updated_at       TEXT,
    dest_id          TEXT,
    result_url       TEXT,
    result_thumbnail TEXT
);

CREATE TABLE IF NOT EXISTS api_cache (
    key           TEXT PRIMARY KEY,
    response_json TEXT,
    http_status   INTEGER,
    cached_at     TEXT
);

CREATE TABLE IF NOT EXISTS runs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at  TEXT,
    finished_at TEXT,
    summary     TEXT
);

CREATE TABLE IF NOT EXISTS golden (
    video_id         TEXT PRIMARY KEY,
    spotify_id_human TEXT,
    notes            TEXT
);

CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
CREATE INDEX IF NOT EXISTS idx_matches_status_spid ON matches(status, spotify_id);
CREATE INDEX IF NOT EXISTS idx_matches_spid ON matches(spotify_id);
CREATE INDEX IF NOT EXISTS idx_pt_playlist ON playlist_tracks(playlist_id);
CREATE INDEX IF NOT EXISTS idx_pt_video ON playlist_tracks(video_id);
CREATE INDEX IF NOT EXISTS idx_api_cache_key ON api_cache(key);
"""

_V2_COLUMNS = [
    "ALTER TABLE tracks ADD COLUMN genre TEXT",
    "ALTER TABLE tracks ADD COLUMN genre_source TEXT",
    "ALTER TABLE playlists ADD COLUMN unavailable_count INTEGER DEFAULT 0",
    "ALTER TABLE playlists ADD COLUMN source_provider TEXT DEFAULT 'youtube'",
    "ALTER TABLE playlists ADD COLUMN destination_provider TEXT DEFAULT 'spotify'",
    "ALTER TABLE playlists ADD COLUMN description TEXT DEFAULT ''",
    "ALTER TABLE playlists ADD COLUMN thumbnail_url TEXT",
    "ALTER TABLE tracks ADD COLUMN source_provider TEXT DEFAULT 'youtube'",
    "ALTER TABLE tracks ADD COLUMN isrc TEXT",
    "ALTER TABLE tracks ADD COLUMN thumbnail_url TEXT",
    "ALTER TABLE tracks ADD COLUMN preview_url TEXT",
    "ALTER TABLE matches ADD COLUMN dest_id TEXT",
    "ALTER TABLE matches ADD COLUMN result_url TEXT",
    "ALTER TABLE matches ADD COLUMN result_thumbnail TEXT",
    "ALTER TABLE playlists ADD COLUMN exported_playlist_id TEXT",
    "ALTER TABLE playlists ADD COLUMN exported_url TEXT",
]


def _migrate_v1(conn: sqlite3.Connection) -> None:
    conn.executescript(BASE_SCHEMA_SQL)


def _migrate_v2(conn: sqlite3.Connection) -> None:
    for col_ddl in _V2_COLUMNS:
        try:
            conn.execute(col_ddl)
        except sqlite3.OperationalError:
            pass
    conn.execute("CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre)")


def _migrate_v3(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        UPDATE playlists
        SET source_provider = 'spotify', destination_provider = 'ytm'
        WHERE (source_provider IS NULL OR source_provider = 'youtube')
          AND length(yt_playlist_id) = 22
          AND yt_playlist_id NOT LIKE 'PL%'
          AND yt_playlist_id NOT LIKE 'RD%'
          AND yt_playlist_id NOT LIKE 'OLAK%'
        """
    )
    conn.execute(
        """
        UPDATE playlists
        SET source_provider = 'youtube', destination_provider = 'spotify'
        WHERE (yt_playlist_id LIKE 'PL%' OR yt_playlist_id LIKE 'RD%' OR yt_playlist_id LIKE 'OLAK%')
          AND (source_provider IS NULL OR source_provider = '' OR source_provider = 'spotify')
        """
    )


_MIGRATIONS: list[tuple[int, object]] = [
    (1, _migrate_v1),
    (2, _migrate_v2),
    (3, _migrate_v3),
]


def get_schema_version(conn: sqlite3.Connection) -> int:
    return int(conn.execute("PRAGMA user_version").fetchone()[0])


def run_migrations(conn: sqlite3.Connection) -> int:
    """Apply pending schema migrations and update PRAGMA user_version."""
    current = get_schema_version(conn)
    for version, fn in _MIGRATIONS:
        if current < version:
            fn(conn)
            conn.execute(f"PRAGMA user_version = {version}")
            conn.commit()
            current = version
    return current
