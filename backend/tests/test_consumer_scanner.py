from app.engines.consumer_scanner import scan_consumer_code


def test_scan_consumer_code_finds_changed_endpoint():
    source_code = """
import requests

response = requests.get("https://api.example.com/users")
"""

    result = scan_consumer_code(
        source_code,
        ["/users"],
    )

    assert len(result) == 1
    assert result[0]["path"] == "/users"
    assert result[0]["line"] == 4
    assert result[0]["type"] == "endpoint_reference"