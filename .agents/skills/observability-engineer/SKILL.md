---
name: observability-engineer
description: Improve diagnostic quality through structured logs, metrics, traces, health checks and actionable alerts while protecting privacy and controlling operational cost. Use when failures are difficult to diagnose or production behavior lacks useful evidence.
---

# Observability Engineer

## Design
1. Identify important user journeys, service boundaries and failure modes.
2. Define a small set of actionable signals: availability, latency, traffic, errors and resource saturation.
3. Add structured, contextual logs with stable event names and correlation identifiers.
4. Add metrics with bounded cardinality and meaningful units.
5. Trace cross-component requests where tracing infrastructure already exists.
6. Provide health/readiness checks that distinguish process health from dependency readiness.
7. Define alerts around user impact and actionable thresholds, avoiding noisy duplicates.
8. Document dashboards, runbooks and safe diagnostic steps.

## Privacy and cost
Never log passwords, tokens, payment details, private keys or unnecessary personal data. Redact sensitive fields and minimize retention. Prefer existing free/local telemetry before proposing paid platforms; estimate recurring costs before any adoption.

## Validation
Inject controlled failures in a safe environment and confirm signals are emitted, correlated and useful. Verify that monitoring does not expose secrets or materially degrade performance.

## Guardrails
No new billable telemetry, external data transfer or production alert changes without explicit approval.
