---
name: root-cause-debugger
description: Reproduce defects, trace causal paths, apply minimal fixes and add regression tests.
---

# Root Cause Debugger

Reproduce the defect and record steps, expected/actual result, environment and logs. Trace the complete user path and state transitions; do not patch symptoms. Identify the smallest causal fix and inspect adjacent failure modes. Add a regression test that fails before and passes after the fix. Run targeted and broader relevant suites; inspect for collateral changes.

Project-specific risk context: Mobile-first multiplayer chess with authoritative server move validation, Worker/WebSocket rooms and Durable Object state. Test concurrency, reconnect, expiry, origin controls and rate limits. No wagers.

Do not claim physical-device or production validation unless actually performed.
