
from pathlib import Path
from unittest.mock import patch

import pytest

from app.engines.exceptions import (
    OasdiffExecutionError,
    OasdiffNotFoundError,
    OasdiffOutputError,
)
from app.services.analysis import (
    ConsumerValidationError,
    DiffExecutionError,
    DiffOutputError,
    DiffToolNotFoundError,
    EngineOutputError,
    SpecValidationError,
    run_analysis,
)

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

_BREAKING_CHANGE = {
    "id": "response-required-property-removed",
    "text": "removed the required property `email`",
    "level": 3,
    "operation": "GET",
    "path": "/users",
    "section": "paths",
    "fingerprint": "abc123",
}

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

_CONSUMER_SOURCES = {
    "client.py": (
        'import requests\n'
        'response = requests.get("https://api.example.com/users")\n'
    )
}


@patch("app.services.analysis.analyze_impact")
@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_happy_path(mock_diff, mock_impact):
    mock_diff.return_value = [_BREAKING_CHANGE]
    mock_impact.return_value = [_IMPACT_ITEM]

    result = run_analysis(
        _VALID_OLD_SPEC,
        _VALID_NEW_SPEC,
        _CONSUMER_SOURCES,
    )

    assert len(result) == 1
    assert result[0]["path"] == "/users"
    assert result[0]["severity"] == 3
    assert result[0]["impact_count"] == 1
    assert result[0]["risk_score"] == 75
    assert result[0]["risk_level"] == "high"
    assert result[0]["affected_consumers"][0]["file"] == "client.py"

    mock_diff.assert_called_once()
    mock_impact.assert_called_once_with(
        [_BREAKING_CHANGE],
        _CONSUMER_SOURCES,
    )


@patch("app.services.analysis.analyze_impact")
@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_no_breaking_changes(mock_diff, mock_impact):
    mock_diff.return_value = []
    mock_impact.return_value = []

    result = run_analysis(
        _VALID_OLD_SPEC,
        _VALID_NEW_SPEC,
        _CONSUMER_SOURCES,
    )

    assert result == []
    mock_impact.assert_called_once_with([], _CONSUMER_SOURCES)


@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_oasdiff_not_found(mock_diff):
    mock_diff.side_effect = OasdiffNotFoundError("not found")

    with pytest.raises(DiffToolNotFoundError):
        run_analysis(_VALID_OLD_SPEC, _VALID_NEW_SPEC, {})


@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_oasdiff_execution_failure(mock_diff):
    mock_diff.side_effect = OasdiffExecutionError(
        "non-zero exit",
        stderr="bad yaml",
    )

    with pytest.raises(DiffExecutionError):
        run_analysis(_VALID_OLD_SPEC, _VALID_NEW_SPEC, {})


@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_malformed_json_output(mock_diff):
    mock_diff.side_effect = OasdiffOutputError("bad json")

    with pytest.raises(DiffOutputError):
        run_analysis(_VALID_OLD_SPEC, _VALID_NEW_SPEC, {})


def test_run_analysis_invalid_consumer_syntax():
    with pytest.raises(ConsumerValidationError) as exc_info:
        run_analysis(
            _VALID_OLD_SPEC,
            _VALID_NEW_SPEC,
            {"bad.py": "def f(\n"},
        )

    assert "bad.py" in str(exc_info.value)


def test_run_analysis_external_file_ref_rejected():
    spec_with_file_ref = """
openapi: 3.0.3
info:
  title: Test
  version: 1.0.0
paths:
  /x:
    get:
      responses:
        "200":
          $ref: 'file:///etc/passwd'
"""

    with pytest.raises(SpecValidationError) as exc_info:
        run_analysis(spec_with_file_ref, _VALID_NEW_SPEC, {})

    assert "external" in str(exc_info.value).lower()


def test_run_analysis_external_http_ref_rejected():
    spec_with_http_ref = """
openapi: 3.0.3
info:
  title: Test
  version: 1.0.0
paths:
  /x:
    get:
      responses:
        "200":
          $ref: 'https://attacker.example.com/schema.json'
"""

    with pytest.raises(SpecValidationError) as exc_info:
        run_analysis(spec_with_http_ref, _VALID_NEW_SPEC, {})

    assert "external" in str(exc_info.value).lower()


@patch("app.services.analysis.analyze_impact")
@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_fragment_ref_allowed(mock_diff, mock_impact):
    spec_with_fragment_ref = """
openapi: 3.0.3
info:
  title: Test
  version: 1.0.0
components:
  schemas:
    User:
      type: object
paths:
  /users:
    get:
      responses:
        "200":
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
"""

    mock_diff.return_value = []
    mock_impact.return_value = []

    result = run_analysis(spec_with_fragment_ref, _VALID_NEW_SPEC, {})

    assert result == []


def test_run_analysis_invalid_yaml_spec():
    with pytest.raises(SpecValidationError) as exc_info:
        run_analysis("{ not: valid: yaml: [", _VALID_NEW_SPEC, {})

    assert "old_spec" in str(exc_info.value)


@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_temp_files_cleaned_up(mock_diff):
    captured_paths: list[Path] = []

    def capture_and_raise(old_path: Path, new_path: Path):
        captured_paths.extend([old_path, new_path])
        raise OasdiffExecutionError("forced failure")

    mock_diff.side_effect = capture_and_raise

    with pytest.raises(DiffExecutionError):
        run_analysis(_VALID_OLD_SPEC, _VALID_NEW_SPEC, {})

    assert len(captured_paths) == 2

    for path in captured_paths:
        assert not path.exists(), f"Temp file was not cleaned up: {path}"


@patch("app.services.analysis.analyze_impact")
@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_engine_output_missing_keys(mock_diff, mock_impact):
    mock_diff.return_value = [_BREAKING_CHANGE]
    mock_impact.return_value = [{"path": "/users"}]

    with pytest.raises(EngineOutputError):
        run_analysis(
            _VALID_OLD_SPEC,
            _VALID_NEW_SPEC,
            _CONSUMER_SOURCES,
        )


@patch("app.services.analysis.analyze_impact")
@patch("app.services.analysis.compare_openapi_specs")
def test_run_analysis_engine_output_not_a_list(mock_diff, mock_impact):
    mock_diff.return_value = [_BREAKING_CHANGE]
    mock_impact.return_value = {"unexpected": "dict"}

    with pytest.raises(EngineOutputError):
        run_analysis(
            _VALID_OLD_SPEC,
            _VALID_NEW_SPEC,
            _CONSUMER_SOURCES,
        )