import ast
import json
import tempfile
from pathlib import Path
from typing import Any

import yaml

from app.engines.exceptions import (
    ChangeGuardEngineError,
    InvalidConsumerSourceError,
    OasdiffExecutionError,
    OasdiffNotFoundError,
    OasdiffOutputError,
)
from app.engines.impact import analyze_impact
from app.engines.openapi_diff import compare_openapi_specs


class AnalysisServiceError(Exception):
    """Raised by the service layer. Contains a safe user-facing message only.

    The API router maps subclasses to HTTP status codes. The service itself
    has no knowledge of HTTP.
    """


class SpecValidationError(AnalysisServiceError):
    """Spec content was structurally invalid or contained external references."""


class ConsumerValidationError(AnalysisServiceError):
    """A consumer source file contained invalid Python syntax."""


class DiffToolNotFoundError(AnalysisServiceError):
    """The oasdiff tool could not be found on PATH."""


class DiffExecutionError(AnalysisServiceError):
    """oasdiff ran but exited with a non-zero return code."""


class DiffOutputError(AnalysisServiceError):
    """oasdiff produced output that could not be interpreted."""


class EngineOutputError(AnalysisServiceError):
    """An engine returned a result that did not match the expected structure."""


def _parse_spec(content: str, label: str) -> Any:
    """Parse spec content as YAML or JSON. Raises SpecValidationError on failure."""
    try:
        return yaml.safe_load(content)
    except yaml.YAMLError:
        pass
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        pass
    raise SpecValidationError(
        f"The {label} could not be parsed as valid YAML or JSON."
    )


def _collect_refs(node: Any, refs: list[str]) -> None:
    """Recursively collect all $ref values from a parsed spec structure."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "$ref" and isinstance(value, str):
                refs.append(value)
            else:
                _collect_refs(value, refs)
    elif isinstance(node, list):
        for item in node:
            _collect_refs(item, refs)


def _validate_no_external_refs(parsed_spec: Any, label: str) -> None:
    """Reject any $ref that is not a plain fragment reference (#...).

    File references (file:///, relative paths) and network references
    (http://, https://) are both rejected to prevent server-side
    path traversal and outbound network requests during oasdiff execution.
    """
    refs: list[str] = []
    _collect_refs(parsed_spec, refs)
    for ref in refs:
        if not ref.startswith("#"):
            raise SpecValidationError(
                f"The {label} contains an external $ref which is not permitted."
            )


def _validate_consumer_syntax(consumer_sources: dict[str, str]) -> None:
    """Attempt ast.parse on every consumer file before calling any engine.

    Raises InvalidConsumerSourceError for the first file that fails to parse,
    so the caller can distinguish a scan with zero findings from a failed scan.
    """
    for filename, source in consumer_sources.items():
        try:
            ast.parse(source)
        except SyntaxError as exc:
            raise InvalidConsumerSourceError(
                f"Consumer file '{filename}' contains invalid Python syntax.",
                filename=filename,
                line=exc.lineno,
            ) from exc


def _validate_impact_report(report: Any) -> list[dict]:
    """Confirm the impact engine returned a list of dicts with required keys.

    Raises EngineOutputError if the structure is unexpected.
    """
    if not isinstance(report, list):
        raise EngineOutputError(
            "Impact engine returned an unexpected result type."
        )
    required_keys = {"change_id", "path", "operation", "description",
                     "affected_consumers", "impact_count"}
    for i, item in enumerate(report):
        if not isinstance(item, dict):
            raise EngineOutputError(
                f"Impact engine result item {i} is not a dict."
            )
        missing = required_keys - item.keys()
        if missing:
            raise EngineOutputError(
                f"Impact engine result item {i} is missing keys: {missing}."
            )
        if not isinstance(item["affected_consumers"], list):
            raise EngineOutputError(
                f"Impact engine result item {i} 'affected_consumers' is not a list."
            )
        for j, consumer in enumerate(item["affected_consumers"]):
            if not isinstance(consumer, dict):
                raise EngineOutputError(
                    f"Impact engine result item {i} consumer {j} is not a dict."
                )
            consumer_keys = {"file", "line", "type"}
            missing_c = consumer_keys - consumer.keys()
            if missing_c:
                raise EngineOutputError(
                    f"Impact engine result item {i} consumer {j} "
                    f"is missing keys: {missing_c}."
                )
    return report


def run_analysis(
    old_spec_content: str,
    new_spec_content: str,
    consumer_sources: dict[str, str],
) -> list[dict]:
    """Run the full analysis pipeline and return a validated impact report.

    Steps:
        1. Parse and structurally validate both specs (YAML/JSON).
        2. Reject any external $ref in either spec.
        3. Validate Python syntax of all consumer sources.
        4. Write specs to a managed temp directory.
        5. Run oasdiff via compare_openapi_specs.
        6. Run impact analysis via analyze_impact.
        7. Validate the engine output structure before returning.

    Returns:
        A list of impact report dicts matching the BreakingChangeImpact schema.

    Raises:
        SpecValidationError: Spec could not be parsed or contains external refs.
        ConsumerValidationError: A consumer file has invalid Python syntax.
        DiffToolNotFoundError: oasdiff/npx not found on PATH.
        DiffExecutionError: oasdiff exited non-zero (e.g. invalid spec content).
        DiffOutputError: oasdiff output could not be interpreted.
        EngineOutputError: An engine returned an unexpected result structure.
    """
    old_parsed = _parse_spec(old_spec_content, "old_spec")
    new_parsed = _parse_spec(new_spec_content, "new_spec")

    _validate_no_external_refs(old_parsed, "old_spec")
    _validate_no_external_refs(new_parsed, "new_spec")

    try:
        _validate_consumer_syntax(consumer_sources)
    except InvalidConsumerSourceError as exc:
        raise ConsumerValidationError(str(exc)) from exc

    try:
        with tempfile.TemporaryDirectory() as tmp_dir:
            old_path = Path(tmp_dir) / "old.yaml"
            new_path = Path(tmp_dir) / "new.yaml"
            old_path.write_text(old_spec_content, encoding="utf-8")
            new_path.write_text(new_spec_content, encoding="utf-8")
            breaking_changes = compare_openapi_specs(old_path, new_path)
    except OasdiffNotFoundError as exc:
        raise DiffToolNotFoundError(
            "The diff tool is not available. Contact the system administrator."
        ) from exc
    except OasdiffExecutionError as exc:
        raise DiffExecutionError(
            "The OpenAPI specifications could not be processed. "
            "Ensure both specifications are valid OpenAPI documents."
        ) from exc
    except OasdiffOutputError as exc:
        raise DiffOutputError(
            "The diff tool produced an unexpected result."
        ) from exc
    except ChangeGuardEngineError as exc:
        raise AnalysisServiceError(
            "An unexpected engine error occurred."
        ) from exc

    impact_report = analyze_impact(breaking_changes, consumer_sources)

    return _validate_impact_report(impact_report)
