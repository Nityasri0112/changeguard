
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
from app.engines.risk_scoring import calculate_risk


class AnalysisServiceError(Exception):
    """Raised by the service layer."""


class SpecValidationError(AnalysisServiceError):
    """Spec content is invalid or contains external references."""


class ConsumerValidationError(AnalysisServiceError):
    """A consumer source file contains invalid Python syntax."""


class DiffToolNotFoundError(AnalysisServiceError):
    """The diff tool could not be found."""


class DiffExecutionError(AnalysisServiceError):
    """The diff tool exited with an error."""


class DiffOutputError(AnalysisServiceError):
    """The diff tool produced invalid output."""


class EngineOutputError(AnalysisServiceError):
    """An engine returned an unexpected result structure."""


def _parse_spec(content: str, label: str) -> Any:
    """Parse spec content as YAML or JSON."""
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
    """Collect all $ref values from a parsed specification."""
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
    """Reject external references."""
    refs: list[str] = []
    _collect_refs(parsed_spec, refs)

    for ref in refs:
        if not ref.startswith("#"):
            raise SpecValidationError(
                f"The {label} contains an external $ref which is not permitted."
            )


def _validate_consumer_syntax(consumer_sources: dict[str, str]) -> None:
    """Validate Python syntax in consumer source files."""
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
    """Validate the completed impact and risk report."""
    if not isinstance(report, list):
        raise EngineOutputError(
            "Impact engine returned an unexpected result type."
        )

    required_keys = {
        "change_id",
        "path",
        "operation",
        "description",
        "severity",
        "affected_consumers",
        "impact_count",
        "risk_score",
        "risk_level",
    }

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
                f"Impact engine result item {i} "
                "'affected_consumers' is not a list."
            )

        for j, consumer in enumerate(item["affected_consumers"]):
            if not isinstance(consumer, dict):
                raise EngineOutputError(
                    f"Impact engine result item {i} consumer {j} is not a dict."
                )

            consumer_keys = {"file", "line", "type"}
            missing_consumer_keys = consumer_keys - consumer.keys()

            if missing_consumer_keys:
                raise EngineOutputError(
                    f"Impact engine result item {i} consumer {j} "
                    f"is missing keys: {missing_consumer_keys}."
                )

    return report


def run_analysis(
    old_spec_content: str,
    new_spec_content: str,
    consumer_sources: dict[str, str],
) -> list[dict]:
    """Run OpenAPI comparison, impact analysis and risk scoring."""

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

    # Validate raw engine output before calculating risk.
    if not isinstance(impact_report, list):
        raise EngineOutputError(
            "Impact engine returned an unexpected result type."
        )

    required_impact_keys = {
        "change_id",
        "path",
        "operation",
        "description",
        "severity",
        "affected_consumers",
        "impact_count",
    }

    for i, item in enumerate(impact_report):
        if not isinstance(item, dict):
            raise EngineOutputError(
                f"Impact engine result item {i} is not a dict."
            )

        missing = required_impact_keys - item.keys()
        if missing:
            raise EngineOutputError(
                f"Impact engine result item {i} is missing keys: {missing}."
            )

    for item in impact_report:
        risk = calculate_risk(
            impact_count=item["impact_count"],
            severity=item["severity"],
        )

        item["risk_score"] = risk["score"]
        item["risk_level"] = risk["level"]

    return _validate_impact_report(impact_report)
