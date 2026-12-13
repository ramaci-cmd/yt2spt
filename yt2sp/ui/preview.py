"""In-memory TTL API cache and Deezer/iTunes audio preview helpers."""
from __future__ import annotations

import json
import re
import threading
import time
import urllib.parse
import urllib.request
from typing import Any

_api_cache_store: dict[str, tuple[float, Any]] = {}
_api_cache_lock = threading.Lock()


def get_cached_api(key: str, ttl_seconds: float = 2.0) -> Any | None:
    now = time.monotonic()
    with _api_cache_lock:
        if key in _api_cache_store:
            ts, val = _api_cache_store[key]
            if now - ts < ttl_seconds:
                return val
            del _api_cache_store[key]
    return None


def set_cached_api(key: str, val: Any) -> None:
    with _api_cache_lock:
        _api_cache_store[key] = (time.monotonic(), val)


def invalidate_api_cache() -> None:
    with _api_cache_lock:
        _api_cache_store.clear()


def clean_preview_query(text: str) -> str:
    cleaned = re.sub(r"【[^】]*】", " ", text)
    cleaned = re.sub(r"\[[^\]]*\]", " ", cleaned)
    cleaned = re.sub(r"\([^\)]*\)", " ", cleaned)
    cleaned = re.sub(r"\|\s*.*$", " ", cleaned)
    cleaned = re.sub(
        r"\b(cover|歌ってみた|mv|original song|official video|official music video|official audio|lyric video|lirik)\b",
        " ",
        cleaned,
        flags=re.I,
    )
    return re.sub(r"\s+", " ", cleaned).strip()


def fetch_preview_deezer(query_str: str) -> tuple[str, str, str] | None:
    try:
        url = f"https://api.deezer.com/search?q={urllib.parse.quote(query_str)}&limit=5"
        req = urllib.request.Request(url, headers={"User-Agent": "yt2sp/1.0"})
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            for item in data.get("data", []):
                p = item.get("preview")
                if p:
                    return (p, item.get("title", ""), item.get("artist", {}).get("name", ""))
    except Exception:
        pass
    return None


def fetch_preview_itunes(query_str: str) -> tuple[str, str, str] | None:
    try:
        url = f"https://itunes.apple.com/search?term={urllib.parse.quote(query_str)}&entity=song&limit=5"
        req = urllib.request.Request(url, headers={"User-Agent": "yt2sp/1.0"})
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            for item in data.get("results", []):
                p = item.get("previewUrl")
                if p:
                    return (p, item.get("trackName", ""), item.get("artistName", ""))
    except Exception:
        pass
    return None
