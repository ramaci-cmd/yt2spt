"""Tests for CLI commands and helpers."""
from __future__ import annotations

from pathlib import Path

from typer.testing import CliRunner

from yt2sp.cli import app
from yt2sp.cli_cmds.sync import _extract_spotify_id
from yt2sp.store import db

runner = CliRunner()


def test_extract_spotify_id_variants():
    assert _extract_spotify_id("spotify:track:4cOdK2wGLETKBW3PvgPWqT") == "4cOdK2wGLETKBW3PvgPWqT"
    assert _extract_spotify_id("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc") == "4cOdK2wGLETKBW3PvgPWqT"
    assert _extract_spotify_id("4cOdK2wGLETKBW3PvgPWqT") == "4cOdK2wGLETKBW3PvgPWqT"
    assert _extract_spotify_id("invalid") is None


def test_cli_init_status_smoke_and_reset(tmp_path: Path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "yt2sp.db")
    db._local.conn = None

    res_init = runner.invoke(app, ["init"])
    assert res_init.exit_code == 0
    assert (tmp_path / "yt2sp.db").exists()
    assert (tmp_path / "config.toml").exists()

    pl_id = db.upsert_playlist("PL_CLI_1", "CLI Test Playlist", 1)
    db.upsert_track("vid_cli_1", "Song A", ["Artist A"], "Album A", 180000, "song")
    db.upsert_playlist_track(pl_id, "vid_cli_1", 0)
    db.update_track_genre("vid_cli_1", "Pop", source="test")

    res_status = runner.invoke(app, ["status"])
    assert res_status.exit_code == 0
    assert "CLI Test Playlist" in res_status.output

    res_split = runner.invoke(app, ["split"])
    assert res_split.exit_code == 0
    assert "Pop" in res_split.output

    res_smoke = runner.invoke(app, ["smoke-test"])
    assert res_smoke.exit_code == 0
    assert (tmp_path / "smoke_test_uris.txt").exists()

    res_reset = runner.invoke(app, ["reset", "--force"])
    assert res_reset.exit_code == 0
    assert len(db.get_all_playlists()) == 0
