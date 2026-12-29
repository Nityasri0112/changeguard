import json
import subprocess
import sys
from pathlib import Path

from app.engines.exceptions import (
    OasdiffExecutionError,
    OasdiffNotFoundError,
    OasdiffOutputError,
)


def compare_openapi_specs(
    old_spec: Path,
    new_spec: Path,
) -> list[dict]:
    """Compare two OpenAPI specifications using oasdiff.

    Returns a list of breaking change dicts. Returns an empty list when
    oasdiff reports no breaking changes.

    Raises:
        OasdiffNotFoundError: npx or oasdiff is not available on PATH.
        OasdiffExecutionError: oasdiff exited with a non-zero return code.
        OasdiffOutputError: oasdiff output could not be parsed as a list.
    """
    if sys.platform == "win32":
        command = [
            "cmd.exe", "/c", "npx", "oasdiff", "breaking",
            str(old_spec), str(new_spec), "-f", "json",
        ]
    else:
        command = [
            "npx", "oasdiff", "breaking",
            str(old_spec), str(new_spec), "-f", "json",
        ]

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            check=False,
            shell=False,
        )
    except FileNotFoundError as exc:
        raise OasdiffNotFoundError(
            "oasdiff could not be found. Ensure npx and oasdiff are installed."
        ) from exc

    if result.returncode != 0:
        raise OasdiffExecutionError(
            "oasdiff exited with a non-zero return code.",
            stderr=result.stderr,
        )

    try:
        parsed = json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise OasdiffOutputError(
            "oasdiff output could not be parsed as JSON."
        ) from exc

    # oasdiff emits JSON null (→ None) when there are no breaking changes.
    if parsed is None:
        return []

    if not isinstance(parsed, list):
        raise OasdiffOutputError(
            f"oasdiff output was expected to be a list, got {type(parsed).__name__}."
        )

    return parsed
