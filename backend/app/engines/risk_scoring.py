def calculate_risk(impact_count: int, severity: int) -> dict:
    """Calculate an explainable risk score for an API change."""

    score = min(100, (severity * 20) + (impact_count * 15))

    if score >= 70:
        level = "high"
    elif score >= 35:
        level = "medium"
    else:
        level = "low"

    return {
        "score": score,
        "level": level,
        "impact_count": impact_count,
        "severity": severity,
    }