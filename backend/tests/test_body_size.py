"""Tests for the ASGI body size limit middleware on /analysis/run."""
import json
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import _ANALYSIS_BODY_LIMIT, app

client = TestClient(app, raise_server_exceptions=False)

_VALID_OLD_SPEC = """
openapi: 3.0.3
info:
  title: Test API
  version: 1.0.0
paths:
  /users:
    get:
      responses:
        "200":
          description: OK
"""

_VALID_NEW_SPEC = """
openapi: 3.0.3
info:
  title: Test API
  version: 2.0.0
paths:
  /users:
    get:
      responses:
        "200":
          description: OK
"""

_IMPACT_ITEM = {
    "change_id": "response-required-property-removed",
    "path": "/users",
    "operation": "GET",
    "description": "removed the required property `email`",
    "affected_consumers": [],
    "impact_count": 0,
}


def _make_body_of_size(target_bytes: int) -> bytes:
    """Build a JSON request body whose encoded size is at least target_bytes."""
    # Pad old_spec with spaces to reach the target size.
    base = {"old_spec": "", "new_spec": _VALID_NEW_SPEC, "consumer_sources": {}}
    base_bytes = len(json.dumps(base).encode())
    padding = max(0, target_bytes - base_bytes)
    base["old_spec"] = " " * padding
    return json.dumps(base).encode()


@patch("app.api.analysis.run_analysis")
def test_body_below_limit_passes(mock_service):
    """A request well within the 1.5 MB limit reaches the endpoint normally."""
    mock_service.return_value = [_IMPACT_ITEM]

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    # Service was called — middleware did not block it.
    assert response.status_code == 200
    mock_service.assert_called_once()


def test_body_above_limit_returns_413():
    """A request body exceeding 1.5 MB returns HTTP 413."""
    oversized_body = _make_body_of_size(_ANALYSIS_BODY_LIMIT + 1)

    response = client.post(
        "/analysis/run",
        content=oversized_body,
        headers={"Content-Type": "application/json"},
    )

    assert response.status_code == 413
    assert response.json() == {"detail": "Request body too large."}


def test_body_exactly_at_limit_passes():
    """A request body of exactly the limit size is not rejected by the middleware.

    Note: the Pydantic field validators will reject this payload because the
    spec content is whitespace, not valid YAML. The important assertion is that
    the middleware returns 422 (Pydantic), not 413 (middleware).
    """
    at_limit_body = _make_body_of_size(_ANALYSIS_BODY_LIMIT)

    response = client.post(
        "/analysis/run",
        content=at_limit_body,
        headers={"Content-Type": "application/json"},
    )

    # Middleware passed it through; Pydantic rejected the whitespace spec.
    assert response.status_code != 413


def test_chunked_body_above_limit_returns_413():
    """A chunked request (no Content-Length) exceeding the limit returns 413.

    httpx sends a generator as a chunked transfer encoding request,
    which arrives without a Content-Length header. The middleware must
    count actual bytes received, not rely on the header.
    """
    oversized_body = _make_body_of_size(_ANALYSIS_BODY_LIMIT + 1)

    # Yield the body in two chunks to simulate chunked transfer encoding.
    def chunked():
        mid = len(oversized_body) // 2
        yield oversized_body[:mid]
        yield oversized_body[mid:]

    response = client.post(
        "/analysis/run",
        content=chunked(),
        headers={"Content-Type": "application/json"},
    )

    assert response.status_code == 413
    assert response.json() == {"detail": "Request body too large."}


def test_health_endpoint_unaffected_by_middleware():
    """/health is not under /analysis/ and must not be affected by the middleware."""
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_projects_endpoint_unaffected_by_middleware():
    """/projects/ is not under /analysis/ and must not be affected by the middleware.

    A GET to /projects/ will fail with a DB connection error in the test
    environment, but it must not return 413.
    """
    response = client.get("/projects/")

    assert response.status_code != 413
