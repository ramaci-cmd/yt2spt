"""Protocol definitions for music platform extractors, resolvers, and writers."""
from __future__ import annotations

from typing import Any, Protocol, runtime_checkable


@runtime_checkable
class SourceExtractor(Protocol):
    """Extracts playlist metadata and track list from a music platform."""

    provider: str

    def clean_id(self, raw_input: str) -> str: ...

    def extract_playlist(self, playlist_id: str) -> Any: ...


@runtime_checkable
class DestinationResolver(Protocol):
    """Searches destination catalog for matching track candidates."""

    provider: str

    def search(self, query: str, *, limit: int = 5) -> list[Any]: ...


@runtime_checkable
class DestinationWriter(Protocol):
    """Creates or populates playlists on the destination platform."""

    provider: str

    def export_playlist(self, title: str, track_ids: list[str], **kwargs: Any) -> Any: ...
