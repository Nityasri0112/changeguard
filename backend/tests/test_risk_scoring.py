from app.engines.risk_scoring import calculate_risk


def test_calculate_low_risk():
    result = calculate_risk(impact_count=0, severity=1)

    assert result["score"] == 20
    assert result["level"] == "low"


def test_calculate_medium_risk():
    result = calculate_risk(impact_count=2, severity=2)

    assert result["score"] == 70
    assert result["level"] == "high"


def test_calculate_high_risk():
    result = calculate_risk(impact_count=4, severity=3)

    assert result["score"] == 100
    assert result["level"] == "high"