# ADR-001: Modular Monolith Architecture

## Status
Accepted

## Context
ChangeGuard contains multiple components, including API diff analysis, dependency scanning, impact analysis, risk prediction, and regression testing.

The project needs clear module boundaries while remaining manageable to develop, test, and deploy.

## Decision
We will use a Modular Monolith architecture.

The backend will run as a single FastAPI application, organized into independent modules.

Core engines will contain business logic and will not directly depend on FastAPI or database code.

## Alternatives Considered

### Microservices
Not selected because they introduce additional deployment, networking, and infrastructure complexity that is unnecessary for the current project scope.

### Simple Monolith
Not selected because loosely organized code could make individual components harder to maintain and test.

## Consequences

### Positive
- Easier local development and deployment.
- Clear separation of responsibilities.
- Simpler testing and debugging.
- Modules can potentially be extracted into separate services in the future.

### Trade-offs
- Modules share one application runtime and deployment.
- Module boundaries must be maintained through disciplined design.

## Future Considerations
If individual modules develop independent scaling or deployment requirements, they can be evaluated for extraction into separate services.
