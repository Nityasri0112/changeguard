# ChangeGuard ML Labeling Policy

## 1. Purpose

This document defines how risk labels are assigned to API changes for the initial Machine Learning dataset.

The goal is to create consistent labels using controlled API mutations and actual consumer regression test outcomes.

## 2. Risk Labels

### Low Risk
- No new consumer regression test failures are caused by the API change.
- Existing baseline tests continue to pass.

### Medium Risk
- One or more non-critical consumer tests fail because of the API change.
- The agreed High Risk threshold is not reached.

### High Risk
- Any critical consumer regression test fails because of the API change.
- Or the agreed failure percentage threshold is reached.

## 3. Baseline Test Execution

Before applying an API mutation:

1. Run the consumer project's existing tests.
2. Record all passing and failing tests.
3. Identify pre-existing failures.
4. Exclude pre-existing failures from mutation-caused failure calculations.

Only newly introduced failures should contribute to the risk label.

## 4. Controlled API Mutations

Generate experimental API changes from known OpenAPI specifications.

Examples include:

- Removing response fields.
- Adding required request parameters.
- Changing field types.
- Narrowing enum values.
- Making response fields nullable.
- Adding optional request fields.

Each mutation must be recorded with its original specification, modified specification, and mutation type.

## 5. Failure Percentage

Calculate the failure percentage using:

Newly failed eligible tests / Total eligible baseline-passing tests × 100

Tests that failed before the mutation are excluded.

If no eligible baseline-passing tests exist, mark the sample as insufficient evidence rather than assigning a normal risk label.

## 6. Critical Tests

Critical tests must be explicitly identified in the sample project's test metadata.

Failure of any critical test results in a High Risk label.

## 7. Dataset Quality and Leakage Prevention

- Group related mutations by their original source specification and project.
- Keep related samples within the same training or testing split.
- Do not use rule-based risk output as an ML input feature.
- Record mutation type, test outcomes, and relevant impact information.
- Mark generated data as synthetic and experimental.
- Do not claim production accuracy from synthetic data.

## 8. Initial Threshold

The exact Medium-to-High failure percentage threshold and critical test metadata format must be finalized before dataset generation.

## 9. Evaluation

Evaluate the model using:

- Precision
- Recall
- F1-score
- Confusion matrix

Compare ML results with the deterministic rule-based baseline.

Report results honestly, including cases where ML does not outperform the baseline.

## 10. Limitations

Risk labels depend on the quality and coverage of consumer tests.

A passing test suite does not guarantee that an API change is safe.

Synthetic mutation data may not fully represent real-world API changes.

