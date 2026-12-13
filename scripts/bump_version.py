"""Auto-bump patch version in pyproject.toml and yt2sp/__init__.py."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PYPROJECT = ROOT / "pyproject.toml"
INIT_PY = ROOT / "yt2sp" / "__init__.py"


def bump_patch(version: str) -> str:
    m = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", version.strip())
    if not m:
        raise ValueError(f"Unsupported version format: {version!r}")
    major, minor, patch = map(int, m.groups())
    return f"{major}.{minor}.{patch + 1}"


def main() -> str:
    py_text = PYPROJECT.read_text(encoding="utf-8")
    m = re.search(r'^version\s*=\s*"([^"]+)"', py_text, flags=re.MULTILINE)
    if not m:
        raise RuntimeError("version not found in pyproject.toml")

    old_ver = m.group(1)
    new_ver = bump_patch(old_ver)

    PYPROJECT.write_text(
        re.sub(r'^(version\s*=\s*")[^"]+(")', rf"\g<1>{new_ver}\2", py_text, count=1, flags=re.MULTILINE),
        encoding="utf-8",
    )

    init_text = INIT_PY.read_text(encoding="utf-8")
    INIT_PY.write_text(
        re.sub(r'^(__version__\s*=\s*")[^"]+(")', rf"\g<1>{new_ver}\2", init_text, count=1, flags=re.MULTILINE),
        encoding="utf-8",
    )
    print(f"Version bumped: {old_ver} -> {new_ver}")
    return new_ver


if __name__ == "__main__":
    main()
