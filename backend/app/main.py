from fastapi import FastAPI

from app.api.analysis import router as analysis_router
from app.api.projects import router as projects_router
from app.middleware.body_size import BodySizeLimitMiddleware

_ANALYSIS_BODY_LIMIT = 1_500_000  # 1.5 MB in bytes

app = FastAPI(
    title="ChangeGuard API",
    description="API Change Impact Analysis and Automated Regression Testing Platform",
    version="0.1.0",
)

app.add_middleware(
    BodySizeLimitMiddleware,
    max_bytes=_ANALYSIS_BODY_LIMIT,
    path_prefixes=("/analysis/",),
)


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ChangeGuard API",
    }


app.include_router(projects_router)
app.include_router(analysis_router)
