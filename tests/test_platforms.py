"""Tests for unified platform registry and protocols."""
from __future__ import annotations

import pytest

from yt2sp.platforms import (
    DestinationResolver,
    DestinationWriter,
    SourceExtractor,
    get_extractor,
    get_resolver,
    get_writer,
)


def test_platform_registry_adapters():
    for prov in ("youtube", "ytm", "spotify"):
        ext = get_extractor(prov)
        res = get_resolver(prov)
        wri = get_writer(prov)
        assert isinstance(ext, SourceExtractor)
        assert isinstance(res, DestinationResolver)
        assert isinstance(wri, DestinationWriter)


def test_platform_registry_unsupported():
    with pytest.raises(ValueError):
        get_extractor("apple_music")
    with pytest.raises(ValueError):
        get_resolver("tidal")
    with pytest.raises(ValueError):
        get_writer("deezer")
