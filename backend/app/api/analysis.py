from fastapi import APIRouter, HTTPException, status

from app.schemas.analysis import AnalysisRequest, AnalysisResponse, BreakingChangeImpact
from app.services.analysis import (
    AnalysisServiceError,
    ConsumerValidationError,
    DiffExecutionError,
    DiffOutputError,
    DiffToolNotFoundError,
    EngineOutputError,
    SpecValidationError,
    run_analysis,
)

router = APIRouter(
    prefix="/analysis",
    tags=["Analysis"],
)

_STATUS_MAP: dict[type[AnalysisServiceError], int] = {
    SpecValidationError: status.HTTP_400_BAD_REQUEST,
    ConsumerValidationError: status.HTTP_400_BAD_REQUEST,
    DiffToolNotFoundError: status.HTTP_503_SERVICE_UNAVAILABLE,
    DiffExecutionError: status.HTTP_422_UNPROCESSABLE_CONTENT,
    DiffOutputError: status.HTTP_502_BAD_GATEWAY,
    EngineOutputError: status.HTTP_500_INTERNAL_SERVER_ERROR,
}


@router.post(
    "/run",
    response_model=AnalysisResponse,
    status_code=status.HTTP_200_OK,
)
def run_analysis_endpoint(request: AnalysisRequest) -> AnalysisResponse:
    try:
        impacts = run_analysis(
            request.old_spec,
            request.new_spec,
            request.consumer_sources,
        )
    except AnalysisServiceError as exc:
        http_status = _STATUS_MAP.get(type(exc), status.HTTP_500_INTERNAL_SERVER_ERROR)
        raise HTTPException(status_code=http_status, detail=str(exc))

    return AnalysisResponse(
        breaking_changes_count=len(impacts),
        impacts=[BreakingChangeImpact(**item) for item in impacts],
    )
