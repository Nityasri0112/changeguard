from app.engines.impact import analyze_impact


def test_analyze_impact_finds_affected_consumer():
    breaking_changes = [
        {
            "id": "endpoint-removed",
            "path": "/users",
            "operation": "GET",
            "text": "GET /users was removed",
            "level": 3,
        }
    ]

    consumer_sources = {
        "client.py": """
import requests

response = requests.get("https://api.example.com/users")
"""
    }

    result = analyze_impact(
        breaking_changes,
        consumer_sources,
    )

    assert len(result) == 1
    assert result[0]["path"] == "/users"
    assert result[0]["severity"] == 3
    assert result[0]["impact_count"] == 1
    assert result[0]["affected_consumers"][0]["file"] == "client.py"
