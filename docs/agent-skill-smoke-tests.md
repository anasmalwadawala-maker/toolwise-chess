# Agent Skill Routing Smoke Tests — Toolwise Chess

These scenarios validate instruction routing only; they are not claims that product tests or runtime agents were executed.

1. New feature: inspect `AGENTS.md`, README, source, active branches and PRs; plan acceptance criteria before editing.
2. Reported bug: reproduce, isolate cause, add regression coverage, make a minimal fix and run relevant checks.
3. CI failure: inspect exact workflow and logs, fix the first causal failure and rerun the affected workflow.
4. New dependency/API/model: research official docs, license, privacy, compute and cost; default to ₹0.
5. Public/production action: stop before merge, deployment, release, production settings or irreversible changes; request explicit approval.
6. Secret/private data: never copy to source, logs, issues, PRs or fixtures; use synthetic data.
7. Build/release: distinguish local, preview, test artifact and production; report unverified gates.

## Project-specific checks

Mobile-first multiplayer chess with authoritative server move validation, Worker/WebSocket rooms and Durable Object state. Test concurrency, reconnect, expiry, origin controls and rate limits. No wagers.
