from pydantic import BaseModel, Field, field_validator

_MAX_SPEC_CHARS = 100_000
_MAX_SOURCE_CHARS = 50_000
_MAX_CONSUMER_FILES = 20


class AnalysisRequest(BaseModel):
    old_spec: str = Field(min_length=1, max_length=_MAX_SPEC_CHARS)
    new_spec: str = Field(min_length=1, max_length=_MAX_SPEC_CHARS)
    consumer_sources: dict[str, str] = Field(default_factory=dict)

    @field_validator("consumer_sources")
    @classmethod
    def validate_consumer_sources(cls, v: dict[str, str]) -> dict[str, str]:
        if len(v) > _MAX_CONSUMER_FILES:
            raise ValueError(
                f"consumer_sources must not exceed {_MAX_CONSUMER_FILES} files."
            )
        for filename, source in v.items():
            if not filename.endswith(".py"):
                raise ValueError(
                    f"Consumer file '{filename}' must be a Python (.py) file."
                )
            if "/" in filename or "\\" in filename or ".." in filename:
                raise ValueError(
                    f"Consumer filename '{filename}' must not contain path separators."
                )
            if len(source) > _MAX_SOURCE_CHARS:
                raise ValueError(
                    f"Consumer file '{filename}' exceeds the maximum allowed size."
                )
        return v


# Mirrors the exact dict keys produced by analyze_impact() in engines/impact.py.
class AffectedConsumer(BaseModel):
    file: str
    line: int
    type: str


class BreakingChangeImpact(BaseModel):
    change_id: str | None
    path: str
    operation: str | None
    description: str | None
    affected_consumers: list[AffectedConsumer]
    impact_count: int


class AnalysisResponse(BaseModel):
    breaking_changes_count: int
    impacts: list[BreakingChangeImpact]
