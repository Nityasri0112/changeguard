
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.services.analysis import (
    ConsumerValidationError,
    DiffExecutionError,
    DiffOutputError,
    DiffToolNotFoundError,
    EngineOutputError,
    SpecValidationError,
)

client = TestClient(app)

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
    "severity": 3,
    "affected_consumers": [
        {
            "file": "client.py",
            "line": 4,
            "type": "endpoint_reference",
        }
    ],
    "impact_count": 1,
    "risk_score": 75,
    "risk_level": "high",
}


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_returns_200(mock_service):
    mock_service.return_value = [_IMPACT_ITEM]

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 200

    body = response.json()

    assert body["breaking_changes_count"] == 1
    assert len(body["impacts"]) == 1
    assert body["impacts"][0]["path"] == "/users"
    assert body["impacts"][0]["severity"] == 3
    assert body["impacts"][0]["impact_count"] == 1
    assert body["impacts"][0]["risk_score"] == 75
    assert body["impacts"][0]["risk_level"] == "high"
    assert body["impacts"][0]["affected_consumers"][0]["file"] == "client.py"


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_no_breaking_changes(mock_service):
    mock_service.return_value = []

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 200

    body = response.json()

    assert body["breaking_changes_count"] == 0
    assert body["impacts"] == []


def test_post_analysis_run_empty_old_spec_returns_422():
    response = client.post(
        "/analysis/run",
        json={"old_spec": "", "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 422


def test_post_analysis_run_empty_new_spec_returns_422():
    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": ""},
    )

    assert response.status_code == 422


def test_post_analysis_run_oversized_spec_returns_422():
    oversized = "x" * 100_001

    response = client.post(
        "/analysis/run",
        json={"old_spec": oversized, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 422


def test_post_analysis_run_too_many_consumers_returns_422():
    consumers = {f"file{i}.py": "x = 1\n" for i in range(21)}

    response = client.post(
        "/analysis/run",
        json={
            "old_spec": _VALID_OLD_SPEC,
            "new_spec": _VALID_NEW_SPEC,
            "consumer_sources": consumers,
        },
    )

    assert response.status_code == 422


def test_post_analysis_run_oversized_consumer_source_returns_422():
    consumers = {"big.py": "x" * 50_001}

    response = client.post(
        "/analysis/run",
        json={
            "old_spec": _VALID_OLD_SPEC,
            "new_spec": _VALID_NEW_SPEC,
            "consumer_sources": consumers,
        },
    )

    assert response.status_code == 422


def test_post_analysis_run_non_python_consumer_returns_422():
    response = client.post(
        "/analysis/run",
        json={
            "old_spec": _VALID_OLD_SPEC,
            "new_spec": _VALID_NEW_SPEC,
            "consumer_sources": {"client.js": "fetch('/users')"},
        },
    )

    assert response.status_code == 422


def test_post_analysis_run_consumer_path_traversal_returns_422():
    response = client.post(
        "/analysis/run",
        json={
            "old_spec": _VALID_OLD_SPEC,
            "new_spec": _VALID_NEW_SPEC,
            "consumer_sources": {"../evil.py": "x = 1\n"},
        },
    )

    assert response.status_code == 422


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_spec_validation_error_returns_400(mock_service):
    mock_service.side_effect = SpecValidationError("external ref")

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 400


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_consumer_validation_error_returns_400(mock_service):
    mock_service.side_effect = ConsumerValidationError("syntax error")

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 400


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_diff_tool_not_found_returns_503(mock_service):
    mock_service.side_effect = DiffToolNotFoundError("not found")

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 503


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_diff_execution_error_returns_422(mock_service):
    mock_service.side_effect = DiffExecutionError("bad spec")

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 422


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_diff_output_error_returns_502(mock_service):
    mock_service.side_effect = DiffOutputError("unexpected output")

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 502


@patch("app.api.analysis.run_analysis")
def test_post_analysis_run_engine_output_error_returns_500(mock_service):
    mock_service.side_effect = EngineOutputError("bad structure")

    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC, "new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 500


def test_post_analysis_run_missing_old_spec_returns_422():
    response = client.post(
        "/analysis/run",
        json={"new_spec": _VALID_NEW_SPEC},
    )

    assert response.status_code == 422


def test_post_analysis_run_missing_new_spec_returns_422():
    response = client.post(
        "/analysis/run",
        json={"old_spec": _VALID_OLD_SPEC},
    )

    assert response.status_code == 422