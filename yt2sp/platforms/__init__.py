"""Unified platform adapter interfaces and provider registry."""
from yt2sp.platforms.base import DestinationResolver, DestinationWriter, SourceExtractor
from yt2sp.platforms.registry import PROVIDERS, get_extractor, get_resolver, get_writer

__all__ = [
    "PROVIDERS",
    "SourceExtractor",
    "DestinationResolver",
    "DestinationWriter",
    "get_extractor",
    "get_resolver",
    "get_writer",
]
