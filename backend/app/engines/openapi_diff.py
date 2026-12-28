import json
import subprocess
from pathlib import Path


def compare_openapi_specs(
    old_spec: Path,
    new_spec: Path,
) -> list[dict]:
    """Compare two OpenAPI specifications using oasdiff."""

    command = [
        "cmd.exe",
        "/c",
        "npx",
        "oasdiff",
        "breaking",
        str(old_spec),
        str(new_spec),
        "-f",
        "json",
    ]

    result = subprocess.run(
        command,
        capture_output=True,
        text=True,
        check=True,
        shell=False,
    )

    changes = json.loads(result.stdout)

    return changes