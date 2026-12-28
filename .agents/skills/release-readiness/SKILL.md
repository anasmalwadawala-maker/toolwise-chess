---
name: release-readiness
description: Assess build, preview and release readiness without confusing CI success with production validation.
---

# Release Readiness

Identify the exact artifact and environment: local build, preview, test artifact or production release. Verify clean setup, full relevant tests, build, dependency/license audit and security review. Confirm mobile/browser compatibility and real-device checks where needed. Check versioning, configuration, rollback, monitoring, privacy disclosure and known limitations. Produce a go/no-go report with exact evidence and remaining gates.

Project-specific release gates: Mobile-first multiplayer chess with authoritative server move validation, Worker/WebSocket rooms and Durable Object state. Test concurrency, reconnect, expiry, origin controls and rate limits. No wagers.

CI success alone is not production readiness. Do not merge, publish, deploy or distribute without explicit approval.
