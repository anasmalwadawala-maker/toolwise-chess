---
name: project-autopilot
description: Plan and coordinate safe, evidence-based project milestones while preserving scope and reporting verified progress.
---

# Project Autopilot

Read `AGENTS.md`, README, branch history, open PRs/issues and relevant source before planning. Define a small milestone, acceptance criteria and rollback path. Prioritize correctness, mobile usability, security and preservation of existing behavior. Implement only on an isolated feature branch, run relevant checks and report exact evidence, limitations and blockers.

Project constraints: Mobile-first multiplayer chess with authoritative server move validation, Worker/WebSocket rooms and Durable Object state. Test concurrency, reconnect, expiry, origin controls and rate limits. No wagers.

Do not infer approval for restricted actions from “continue”.
