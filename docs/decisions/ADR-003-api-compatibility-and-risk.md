# ADR-003: API Compatibility and Risk Classification

## Status
Accepted

## Context
ChangeGuard must identify API changes and estimate their potential impact on consumer applications.

Not every API change is breaking. Classification depends on whether existing consumers can continue using the updated API without modification.

## Decision

API changes will be classified using deterministic compatibility rules.

The initial classifications are:

### Breaking
- Adding a required request parameter.
- Changing a request field type incompatibly.
- Narrowing accepted request values or constraints.
- Removing a response field.
- Changing a response field type incompatibly.
- Introducing a new authentication requirement.

### Potentially Breaking
- Making a response field nullable.
- Widening a response enum when consumers may not handle new values.
- Removing a request field when provider validation behavior makes compatibility uncertain.

### Usually Non-Breaking
- Adding an optional request field.
- Adding a response field.
- Widening accepted request values.

## Risk Evaluation

API compatibility classification and regression risk are separate concepts.

Compatibility rules identify potentially breaking changes.

Risk evaluation considers additional evidence, including affected consumers, dependency usage, criticality, and regression test outcomes.

The deterministic rule-based risk engine will provide the baseline. Machine Learning may enhance risk estimation but will not replace compatibility rules or actual test results.

## Consequences

### Positive
- Consistent and explainable API change classification.
- Clear separation between compatibility and regression risk.
- Easier unit testing using controlled API specification changes.

### Trade-offs
- Some compatibility decisions depend on provider behavior and consumer expectations.
- Static specifications may not reveal every runtime behavior.
- Classification rules must be reviewed and expanded as new cases are discovered.

## Future Considerations
Support additional OpenAPI change types and validate classifications against controlled fixtures and regression test results.
