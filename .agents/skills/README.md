# Toolwise Chess — Agent Skills

Read root `AGENTS.md` first. It is the project-specific source of truth; these shared skills complement rather than replace it.

| Skill | Purpose |
|---|---|
| `project-autopilot` | project autopilot |
| `github-orchestrator` | github orchestrator |
| `root-cause-debugger` | root cause debugger |
| `quality-gate-engineer` | quality gate engineer |
| `research-and-architecture` | research and architecture |
| `security-and-approval-guard` | security and approval guard |
| `release-readiness` | release readiness |

## Specialist skills
- `realtime-concurrency-tester`: exercise simultaneous moves, duplicate/reordered WebSocket messages, reconnect races, stale state, expiry and cleanup with deterministic tests.
- `api-contract-reviewer`: review Worker/WebSocket request and event schemas, authentication, validation, errors, compatibility and rate-limit behavior.
- `observability-engineer`: add privacy-safe event logs, bounded metrics, health checks and actionable diagnostics for room lifecycle and socket failures.
- `ci-failure-recovery`: diagnose the first causal GitHub Actions failure and verify a minimal fix without weakening required checks.

Use README, existing security/design/research documents, tests and CI as supporting context. Keep changes isolated, preserve existing work, add regression tests, and report evidence honestly.

Project context: Mobile-first multiplayer chess with authoritative server move validation, Worker/WebSocket rooms and Durable Object state. Test concurrency, reconnect, expiry, origin controls and rate limits. No wagers.

No spending, merge, public release, deployment, destructive changes, history rewrites or secret exposure without explicit approval.
