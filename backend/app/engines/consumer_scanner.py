import ast


def scan_consumer_code(
    source_code: str,
    changed_paths: list[str],
) -> list[dict]:
    """Find API endpoint references in Python consumer code."""

    tree = ast.parse(source_code)
    findings = []

    for node in ast.walk(tree):
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            for path in changed_paths:
                if path in node.value:
                    findings.append(
                        {
                            "path": path,
                            "line": node.lineno,
                            "type": "endpoint_reference",
                        }
                    )

    return findings