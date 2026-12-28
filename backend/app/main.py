from fastapi import FastAPI

from app.api.projects import router as projects_router

app = FastAPI(
    title="ChangeGuard API",
    description="API Change Impact Analysis and Automated Regression Testing Platform",
    version="0.1.0",
)


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ChangeGuard API",
    }


app.include_router(projects_router)