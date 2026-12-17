"""Check the HTTP methods and path templates used by the browser client."""
import re
from pathlib import Path

from app.main import app


def test_client_routes():
    source = (Path(__file__).resolve().parents[2] / "frontend/src/services/api.ts").read_text(encoding="utf8")
    routes = {(method, re.sub(r"\{[^}]+\}", "{}", route.path))
              for route in app.routes for method in getattr(route, "methods", [])}
    checked = set()
    for part in re.split(r"\n  async \w+\(", source)[1:]:
        path = re.search(r"\$\{BASE_URL\}(/[^?`]+)", part)
        if path:
            method = re.search(r"method: '([A-Z]+)'", part)
            url = path.group(1).replace("$"+"{queryString}", "")
            checked.add((method.group(1) if method else "GET", re.sub(r"\$\{[^}]+\}", "{}", url)))
    checked.update({("POST", "/api/v1/auth/forgot-password"), ("POST", "/api/v1/auth/reset-password"),
                    ("GET", "/api/v1/farmer/history")})
    checked.add(("GET", "/health/ready"))
    assert len(checked) >= 45
    assert not checked - routes, checked - routes
    for tool in ("disease", "pest"):
        assert any(r.path == f"/api/v1/ws/{tool}/live" for r in app.routes)
