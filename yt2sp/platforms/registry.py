"""Registry mapping provider names ('youtube'/'ytm', 'spotify') to adapters."""
from __future__ import annotations

from typing import Any

PROVIDERS = ("youtube", "spotify")


class _SpotifyExtractorAdapter:
    provider = "spotify"

    def clean_id(self, raw_input: str) -> str:
        from yt2sp.platforms.spotify.extract import clean_spotify_playlist_id
        return clean_spotify_playlist_id(raw_input)

    def extract_playlist(self, playlist_id: str) -> Any:
        from yt2sp.platforms.spotify.extract import extract_spotify_playlist
        return extract_spotify_playlist(playlist_id)


class _YTMExtractorAdapter:
    provider = "youtube"

    def clean_id(self, raw_input: str) -> str:
        from yt2sp.platforms.ytm.extract import clean_playlist_id
        return clean_playlist_id(raw_input)

    def extract_playlist(self, playlist_id: str) -> Any:
        from yt2sp.platforms.ytm.extract import get_playlist_details, get_ytm
        return get_playlist_details(get_ytm(), playlist_id)


class _SpotifyResolverAdapter:
    provider = "spotify"

    def search(self, query: str, *, limit: int = 5) -> list[Any]:
        from yt2sp.platforms.spotify.resolver import search_spotify
        return search_spotify(query, limit=limit)


class _YTMResolverAdapter:
    provider = "youtube"

    def search(self, query: str, *, limit: int = 5) -> list[Any]:
        from yt2sp.platforms.ytm.resolver import search_ytm_tracks
        return search_ytm_tracks(query, limit=limit)


class _YTMWriterAdapter:
    provider = "youtube"

    def export_playlist(self, title: str, track_ids: list[str], **kwargs: Any) -> Any:
        from yt2sp.platforms.ytm.writer import create_and_populate_ytm_playlist
        return create_and_populate_ytm_playlist(title=title, track_ids=track_ids, **kwargs)


class _SpotifyURIWriterAdapter:
    provider = "spotify"

    def export_playlist(self, title: str, track_ids: list[str], **kwargs: Any) -> Any:
        from pathlib import Path
        from yt2sp.export.writer import write_uri_blocks
        uris = [f"spotify:track:{tid}" if not tid.startswith("spotify:track:") else tid for tid in track_ids]
        return write_uri_blocks(
            title,
            uris,
            kwargs.get("out_dir", Path("output/uris")),
            kwargs.get("chunk_size", 50),
            kwargs.get("dedup", False),
        )


def _norm(provider: str) -> str:
    p = provider.strip().lower()
    if p in ("yt", "ytm", "youtube_music", "youtube"):
        return "youtube"
    if p in ("sp", "spotify"):
        return "spotify"
    raise ValueError(f"Unsupported provider: {provider!r}")


def get_extractor(provider: str) -> Any:
    p = _norm(provider)
    return _SpotifyExtractorAdapter() if p == "spotify" else _YTMExtractorAdapter()


def get_resolver(provider: str) -> Any:
    p = _norm(provider)
    return _SpotifyResolverAdapter() if p == "spotify" else _YTMResolverAdapter()


def get_writer(provider: str) -> Any:
    p = _norm(provider)
    return _SpotifyURIWriterAdapter() if p == "spotify" else _YTMWriterAdapter()
