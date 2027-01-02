from app.engines.consumer_scanner import scan_consumer_code


def analyze_impact(
    breaking_changes: list[dict],
    consumer_sources: dict[str, str],
) -> list[dict]:
    """Identify consumer files affected by breaking API changes."""

    impact_report = []

    for change in breaking_changes:
        path = change.get("path")

        if not path:
            continue

        affected_consumers = []

        for file_path, source_code in consumer_sources.items():
            findings = scan_consumer_code(
                source_code,
                [path],
            )

            for finding in findings:
                affected_consumers.append(
                    {
                        "file": file_path,
                        "line": finding["line"],
                        "type": finding["type"],
                    }
                )

        impact_report.append(
            {
                "change_id": change.get("id"),
                "path": path,
                "operation": change.get("operation"),
                "description": change.get("text"),
                "severity": change.get("level", 1),
                "affected_consumers": affected_consumers,
                "impact_count": len(affected_consumers),
            }
        )

    return impact_report