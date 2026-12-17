# ChangeGuard System Architecture

## 1. Architecture Style

ChangeGuard follows a Modular Monolith architecture.

The backend is a single FastAPI application with independently organized modules.

## 2. Main Components

- API Diff Engine
- Dependency Scanner
- Impact Analysis Engine
- Rule-Based Risk Engine
- ML Risk Prediction Engine
- Explainability Engine
- Test Discovery and Selection Engine
- Regression Test Execution Engine
- Report Engine
- GitHub App Integration

## 3. Technology Stack

Frontend: React, TypeScript, Tailwind CSS

Backend: Python, FastAPI

Database: PostgreSQL

ORM: SQLAlchemy

Migrations: Alembic

Machine Learning: Scikit-learn, Random Forest

Explainability: SHAP

Testing: Pytest, HTTPX

CI/CD: GitHub Actions

Containerization: Docker

## 4. High-Level Workflow

1. Developer provides old and new OpenAPI specifications.
2. API Diff Engine identifies changes.
3. Dependency Scanner finds API usage in consumer code.
4. Impact Analysis Engine identifies potentially affected components.
5. Rule-Based Risk Engine calculates baseline risk.
6. ML Engine predicts regression risk. SHAP explains the prediction.
7. Test Selection Engine identifies relevant tests.
8. Testing Engine executes tests in a controlled environment.
9. Report Engine generates results.
10. Results are stored and displayed in the dashboard.

## 5. Module Responsibilities

Engines contain core algorithms and do not depend on FastAPI or database code.

Services coordinate business workflows.

Repositories manage database operations.

API endpoints expose functionality through HTTP.

## 6. Security and Design Principles

Uploaded repository code is never executed directly on the application server. Only trusted sample projects run until isolation is in place.

Deterministic compatibility detection and actual regression testing remain the foundation.

Machine Learning enhances risk estimation. It does not replace API compatibility rules or test execution.
