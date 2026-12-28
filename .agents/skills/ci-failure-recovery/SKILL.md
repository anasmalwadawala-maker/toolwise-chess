---
name: ci-failure-recovery
description: Diagnose and repair failing or flaky continuous-integration workflows by tracing the first meaningful error, reproducing it and validating a minimal fix. Use when GitHub Actions or another CI pipeline fails, stalls or becomes unreliable.
---

# CI Failure Recovery

## Triage
1. Identify the exact workflow, run, commit, job, runner and triggering event.
2. Read the complete failing step log; locate the earliest causal error rather than the final cascade.
3. Classify the failure: source defect, test defect, dependency drift, cache, environment, permissions, timeout, resource exhaustion or external outage.
4. Compare with the last known passing run and inspect relevant workflow/config changes.
5. Reproduce locally or in a safe isolated branch when feasible.

## Repair
- Make the smallest root-cause fix.
- Pin or update dependencies only when evidence supports it; avoid arbitrary version churn.
- Keep permissions least-privilege and avoid exposing environment variables.
- For flaky tests, identify race, timing or shared-state causes before retrying.
- Preserve logs and evidence without leaking tokens, personal data or secrets.
- Re-run the failed job and the broader affected suite.

## Completion criteria
A fix is verified only when a new run for the changed commit completes successfully and the original failure mode is covered. If the runner or external service remains unavailable, mark the result blocked or unverified.

## Guardrails
Do not disable required checks, remove tests, loosen branch protection, add paid runners or change deployment workflows without approval. Never force-push or rewrite history.
