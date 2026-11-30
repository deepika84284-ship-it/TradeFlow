import os
import sys

# Ensure backend/ modules (routes, models, database, auth_deps) resolve cleanly
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from main import app as fastapi_app  # noqa: E402


class StripApiPrefixMiddleware:
    """Strip `/api` prefix when invoked through Vercel serverless rewrites."""

    def __init__(self, asgi_app):
        self.asgi_app = asgi_app

    async def __call__(self, scope, receive, send):
        if scope.get("type") in ("http", "websocket"):
            path = scope.get("path", "")
            if path == "/api" or path.startswith("/api/"):
                new_scope = dict(scope)
                new_scope["path"] = path[4:] or "/"
                raw_path = new_scope.get("raw_path")
                if isinstance(raw_path, (bytes, bytearray)):
                    if raw_path == b"/api" or raw_path.startswith(b"/api/"):
                        new_scope["raw_path"] = raw_path[4:] or b"/"
                await self.asgi_app(new_scope, receive, send)
                return
        await self.asgi_app(scope, receive, send)


app = StripApiPrefixMiddleware(fastapi_app)
