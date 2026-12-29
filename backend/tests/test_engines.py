import json
from pathlib import Path
from unittest.mock import Mock, patch

from app.engines.openapi_diff import compare_openapi_specs


def test_compare_openapi_specs_returns_parsed_changes():
    expected_changes = [
        {
            "id": "response-required-property-removed",
            "text": "removed the required property `email` from the response with the `200` status",
            "level": 3,
            "operation": "GET",
            "path": "/users",
            "section": "paths",
            "fingerprint": "b59579da08d6",
        }
    ]

    completed_process = Mock()
    completed_process.returncode = 0
    completed_process.stderr = ""
    completed_process.stdout = json.dumps(expected_changes)

    with patch(
        "app.engines.openapi_diff.subprocess.run",
        return_value=completed_process,
    ) as mock_run:
        result = compare_openapi_specs(
            Path("../samples/old-api.yaml"),
            Path("../samples/new-api.yaml"),
        )

    assert result == expected_changes
    mock_run.assert_called_once()