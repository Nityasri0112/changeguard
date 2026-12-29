class ChangeGuardEngineError(Exception):
    """Base class for all engine-level errors."""


class OasdiffNotFoundError(ChangeGuardEngineError):
    """npx or oasdiff could not be found on PATH."""


class OasdiffExecutionError(ChangeGuardEngineError):
    """oasdiff process exited with a non-zero return code."""

    def __init__(self, message: str, stderr: str = "") -> None:
        super().__init__(message)
        self.stderr = stderr


class OasdiffOutputError(ChangeGuardEngineError):
    """oasdiff produced output that could not be parsed as a list of changes."""


class InvalidOpenAPISpecError(ChangeGuardEngineError):
    """OpenAPI spec content was rejected before subprocess invocation."""


class InvalidConsumerSourceError(ChangeGuardEngineError):
    """A consumer source file could not be parsed as valid Python."""

    def __init__(self, message: str, filename: str, line: int | None = None) -> None:
        super().__init__(message)
        self.filename = filename
        self.line = line
