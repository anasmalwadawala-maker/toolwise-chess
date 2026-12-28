---
name: api-contract-reviewer
description: Review and test API contracts across clients and services, including schemas, authentication, validation, errors, pagination, compatibility and versioning. Use when designing, integrating or changing REST, GraphQL, WebSocket or other service interfaces.
---

# API Contract Reviewer

## Review workflow
1. Identify API consumers, providers, versions, trust boundaries and critical workflows.
2. Inspect OpenAPI/schema definitions, request/response models, error conventions and existing contract tests.
3. Verify required/optional fields, types, bounds, formats, defaults and unknown-field behavior.
4. Check authentication, authorization, ownership checks, rate limits and input validation.
5. Test success, invalid input, missing auth, forbidden access, not-found, conflict, throttling, timeout and server errors.
6. Review pagination, sorting, idempotency, retries, concurrency and partial failure semantics.
7. Assess backward compatibility and rollout/versioning requirements.
8. Add contract tests and document intentional breaking changes.

## Reporting
Provide endpoint/event, issue, impact, proposed contract and test evidence. Distinguish schema validation from a live integration test.

## Guardrails
Never include real credentials or customer payloads in fixtures or reports. Do not call production write endpoints without explicit approval. Do not change public API behavior silently.
