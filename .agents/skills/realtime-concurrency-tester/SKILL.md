---
name: realtime-concurrency-tester
description: Test real-time and concurrent systems for race conditions, duplicate actions, ordering errors, reconnect failures and state divergence. Use for WebSockets, multiplayer games, collaborative tools, queues and concurrent database operations.
---

# Realtime and Concurrency Tester

## Model invariants
1. Define authoritative state, valid transitions, ordering rules, ownership and idempotency requirements.
2. Identify concurrent actors, retry paths, timeouts, reconnects and stale-client behavior.
3. Express invariants such as one accepted move per turn, no duplicate charge, monotonic sequence or single owner of a resource.

## Test strategy
- Submit simultaneous conflicting operations.
- Replay duplicate requests and delayed messages.
- Reorder, drop and duplicate events.
- Disconnect and reconnect during state transitions.
- Test expired sessions, stale versions and invalid origins.
- Exercise rate limits and resource cleanup.
- Verify server-authoritative state and client reconciliation.
- Use deterministic barriers, fake clocks and repeatable seeds for race tests.

## Verification
Run stress and integration tests where safe. Capture failing seeds, event sequences and final state. Confirm the regression test fails before and passes after the fix when possible.

## Guardrails
Do not stress production systems or generate uncontrolled traffic. Do not weaken concurrency checks to hide flaky failures. Protect session tokens and user data.
