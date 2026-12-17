# ADR-002: Keep Core Engines Independent

## Status
Accepted

## Context
ChangeGuard contains core engines responsible for API diffing, dependency scanning, impact analysis, risk evaluation, and test selection.

These engines implement the main business logic of the application.

If engines directly depend on FastAPI or database code, they become harder to test, reuse, and maintain.

## Decision
Core engines must remain independent of the application framework and database.

- Engines contain core business logic.
- Services coordinate workflows between engines and repositories.
- Repositories handle database operations.
- API routes handle HTTP requests and responses.

Engines must not directly import FastAPI, SQLAlchemy, or database session objects.

## Alternatives Considered

### Framework-Dependent Engines
Not selected because coupling business logic to FastAPI would make independent testing and reuse harder.

### Direct Database Access from Engines
Not selected because it mixes business logic with persistence responsibilities.

## Consequences

### Positive
- Engines can be tested independently.
- Business logic can be reused in different workflows.
- Framework and database changes have less impact on core logic.
- Clear separation of responsibilities.

### Trade-offs
- Services must coordinate interactions between engines and repositories.
- Additional interfaces and data transfer objects may be needed as the project grows.

## Future Considerations
Review module boundaries as new engines are introduced. Keep core business logic independent even when the application becomes more complex.
