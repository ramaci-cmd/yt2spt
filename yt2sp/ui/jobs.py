"""Thread-safe background job queue for long-running UI tasks (extract, resolve, genre)."""
from __future__ import annotations

import logging
import queue
import threading
from typing import Any, Callable

logger = logging.getLogger(__name__)

cancel_event = threading.Event()
_job_lock = threading.Lock()
_job_queue: queue.Queue[tuple[str, Callable[[], None]]] = queue.Queue()
_worker_started = False
_on_change: Callable[[], None] | None = None

_job_state: dict[str, Any] = {
    "running": False,
    "type": None,
    "current": 0,
    "total": 0,
    "queued": 0,
    "message": "Siap",
    "error": None,
}


def set_cache_invalidator(fn: Callable[[], None]) -> None:
    global _on_change
    _on_change = fn


def _notify_change() -> None:
    if _on_change is not None:
        _on_change()


def _ensure_worker() -> None:
    global _worker_started
    if _worker_started:
        return

    def _worker_loop() -> None:
        while True:
            job_type, fn = _job_queue.get()
            try:
                fn()
            except Exception as exc:
                logger.exception("Unhandled job error (%s): %s", job_type, exc)
                update_job(False, job_type, 0, 0, f"Error: {str(exc)[:150]}", error=str(exc))
            finally:
                with _job_lock:
                    _job_state["queued"] = _job_queue.qsize()
                _job_queue.task_done()

    t = threading.Thread(target=_worker_loop, name="yt2sp-job-worker", daemon=True)
    t.start()
    _worker_started = True


def update_job(
    running: bool,
    job_type: str | None = None,
    current: int = 0,
    total: int = 0,
    message: str = "",
    error: str | None = None,
) -> None:
    with _job_lock:
        _job_state["running"] = running
        _job_state["type"] = job_type
        _job_state["current"] = current
        _job_state["total"] = total
        _job_state["queued"] = _job_queue.qsize()
        _job_state["message"] = message
        _job_state["error"] = error
    _notify_change()


def get_job_state() -> dict[str, Any]:
    with _job_lock:
        state = dict(_job_state)
        state["queued"] = _job_queue.qsize()
        return state


def cancel_job() -> bool:
    cancel_event.set()
    with _job_lock:
        was_running = bool(_job_state["running"])
        curr = _job_state["current"]
        if was_running:
            _job_state["running"] = False
            _job_state["message"] = f"Pencocokan dibatalkan ({curr} lagu tersimpan)."
    _notify_change()
    return was_running


def submit_job(job_type: str, initial_message: str, fn: Callable[[], None]) -> bool:
    """Enqueue a background job if none is currently running. Returns False if busy."""
    cancel_event.clear()
    with _job_lock:
        if _job_state["running"]:
            return False
        _job_state["running"] = True
        _job_state["type"] = job_type
        _job_state["current"] = 0
        _job_state["total"] = 0
        _job_state["message"] = initial_message
        _job_state["error"] = None
        _ensure_worker()
        _job_queue.put((job_type, fn))
        _job_state["queued"] = _job_queue.qsize()
    _notify_change()
    return True
