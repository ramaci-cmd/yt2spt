"""Local Web UI Server untuk yt2sp (Zero Dependencies – Menggunakan Python Standard Library)."""
from __future__ import annotations

import gzip
import hashlib
import json
import logging
import mimetypes
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from yt2sp.store import db
from yt2sp.ui.jobs import get_job_state as _get_job_state
from yt2sp.ui.jobs import set_cache_invalidator
from yt2sp.ui.jobs import update_job as _update_job
from yt2sp.ui.preview import invalidate_api_cache as _invalidate_api_cache
from yt2sp.ui.routes_get import handle_get
from yt2sp.ui.routes_post import handle_post

mimetypes.add_type("image/webp", ".webp")
set_cache_invalidator(_invalidate_api_cache)

logger = logging.getLogger(__name__)


class UIHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        pass

    def _is_safe_origin(self) -> bool:
        """Cek apakah origin berasal dari localhost/127.0.0.1 untuk mencegah serangan CSRF dari web lain."""
        origin = self.headers.get("Origin")
        if not origin:
            return True
        try:
            parsed = urllib.parse.urlparse(origin)
            return parsed.hostname in ("127.0.0.1", "localhost", "::1")
        except Exception:
            return False

    def _send_json(self, data: Any, status: int = 200, cache_control: str = "no-cache") -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        accept_encoding = self.headers.get("Accept-Encoding", "").lower()
        use_gzip = "gzip" in accept_encoding and len(raw) > 200

        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        origin = self.headers.get("Origin")
        if origin and self._is_safe_origin():
            self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Cache-Control", cache_control)

        if use_gzip:
            compressed = gzip.compress(raw, compresslevel=6)
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(compressed)))
            self.end_headers()
            self.wfile.write(compressed)
        else:
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

    def _send_file(self, file_path: Path) -> None:
        if not file_path.exists() or not file_path.is_file():
            self.send_error(404, "File Not Found")
            return
        mime_type, _ = mimetypes.guess_type(str(file_path))
        raw = file_path.read_bytes()
        etag = f'"{hashlib.md5(raw).hexdigest()}"'

        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.end_headers()
            return

        is_static_asset = file_path.suffix in (".js", ".css", ".png", ".jpg", ".webp", ".svg", ".woff2")
        cache_control = "public, max-age=3600" if is_static_asset else "no-cache"

        accept_encoding = self.headers.get("Accept-Encoding", "").lower()
        use_gzip = "gzip" in accept_encoding and len(raw) > 512 and bool(
            mime_type and ("text" in mime_type or "javascript" in mime_type or "json" in mime_type)
        )

        self.send_response(200)
        self.send_header("Content-Type", mime_type or "application/octet-stream")
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", cache_control)

        if use_gzip:
            compressed = gzip.compress(raw, compresslevel=6)
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(compressed)))
            self.end_headers()
            self.wfile.write(compressed)
        else:
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

    def do_OPTIONS(self) -> None:
        if not self._is_safe_origin():
            self.send_error(403, "Forbidden Origin")
            return
        origin = self.headers.get("Origin") or "http://127.0.0.1:5000"
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if handle_get(self, path, query):
            return

        ui_dir = Path(__file__).parent
        if path in ("/", "/index.html"):
            self._send_file(ui_dir / "index.html")
            return

        requested = (ui_dir / path.lstrip("/")).resolve()
        if requested.is_file() and str(requested).startswith(str(ui_dir.resolve())):
            self._send_file(requested)
        else:
            self._send_file(ui_dir / "index.html")

    def do_POST(self) -> None:
        if not self._is_safe_origin():
            self._send_json({"error": "Akses ditolak: Permintaan lintas origin tidak diizinkan untuk keamanan."}, 403)
            return

        path = urllib.parse.urlparse(self.path).path
        content_len = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_len).decode("utf-8") if content_len > 0 else "{}"
        try:
            payload = json.loads(body)
        except Exception:
            payload = {}

        if handle_post(self, path, payload):
            return

        self.send_error(404, "Endpoint Not Found")


def start_server(host: str = "127.0.0.1", port: int = 5000, open_browser: bool = True) -> None:
    """Jalankan local server Web UI dan buka browser."""
    db.init_db()
    server = ThreadingHTTPServer((host, port), UIHandler)
    url = f"http://{host}:{port}"
    print(f"\n[OK] yt2sp Web UI berjalan di: {url}")
    print("Tekan Ctrl+C di terminal ini untuk mematikan server.\n")

    if open_browser:
        import webbrowser

        threading.Timer(0.8, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nWeb UI dimatikan.")
        server.server_close()


if __name__ == "__main__":
    start_server()
