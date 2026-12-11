import http.server
import os
import sys
import time as _time
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    class HandlerBase(http.server.SimpleHTTPRequestHandler):
        def _send_json(self, data: Any, status: int = 200) -> None: ...
        def _check_admin_token(self, params: Any) -> bool: ...
        def _is_admin(self, params: Any = None) -> bool: ...
        def _extraer_session_token(self, params: Any = None) -> str: ...
        def _is_static_allowed(self, path: str) -> bool: ...
        def _handle_submit_score(self, params: Any) -> None: ...
        def _handle_admin_points(self, params: Any) -> None: ...
else:
    HandlerBase = object

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)
_DB_DIR = os.path.join(BASE_DIR, "database")
if _DB_DIR not in sys.path:
    sys.path.insert(0, _DB_DIR)

try:
    from database import gestor_db
except ImportError:
    import gestor_db

ADMIN_SECRET_TOKEN = (
    os.environ.get("ADMIN_TOKEN")
    or os.environ.get("AJ_ADMIN_TOKEN")
    or os.environ.get("ADMIN_SECRET_TOKEN")
    or ""
).strip()

# Tokens de sesión arcade de un solo uso
_ARCADE_TOKENS: dict = {}


def _safe_int(val, default=0):
    if isinstance(val, (list, tuple)):
        val = val[0] if val else default
    if val is None or val == "":
        return default
    try:
        return int(val)
    except (ValueError, TypeError):
        return default


def _safe_str(val, default=""):
    if isinstance(val, (list, tuple)):
        val = val[0] if val else default
    if val is None:
        return default
    return str(val).strip()


def _safe_url(url, default=""):
    """Valida que una URL comience con http(s):// antes de usarla en DB o respuestas."""
    if not url:
        return default
    s = str(url).strip()
    if s.startswith(("https://", "http://")):
        return s[:500]
    return default
