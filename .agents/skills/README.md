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

Use README, existing security/design/research documents, tests and CI as supporting context. Keep changes isolated, preserve existing work, add regression tests, and report evidence honestly.

Project context: Mobile-first multiplayer chess with authoritative server move validation, Worker/WebSocket rooms and Durable Object state. Test concurrency, reconnect, expiry, origin controls and rate limits. No wagers.

No spending, merge, public release, deployment, destructive changes, history rewrites or secret exposure without explicit approval.
