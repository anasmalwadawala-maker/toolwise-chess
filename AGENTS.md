# Agent Operating Contract — Toolwise Chess

## Mission
Deliver a secure, fair, reliable online multiplayer chess experience with responsive mobile and desktop clients.

## Engineering workflow
1. Inspect the current game rules, client/server architecture, Durable Object behavior, open PRs, and CI before changing code.
2. Research current Cloudflare Workers/Durable Objects, WebSocket, chess.js, and browser security guidance.
3. Preserve authoritative server-side move validation; never trust client-supplied game state.
4. Test room creation/join races, simultaneous moves, turn enforcement, reconnects, stale sockets, expiry, abandoned rooms, and duplicate messages.
5. Test origin allowlists, CORS, WebSocket upgrades, single-use connection tickets, credential expiry, IP rate limits, and abuse controls.
6. Run clean dependency installation, full tests, production build, dependency/license audit, and browser/mobile checks.
7. Keep the frontend and Worker deployment origins explicit and separately configured.

## AI coding discipline — Karpathy-inspired
- Think before coding: state material assumptions, identify ambiguity and trade-offs, and ask only when a genuine blocker cannot be resolved safely. Otherwise proceed with a documented conservative assumption.
- Simplicity first: implement the smallest complete change; do not add speculative features, abstractions, or configurability.
- Surgical changes: touch only files and lines required by the task; preserve unrelated behavior and report unrelated issues instead of opportunistically refactoring them.
- Goal-driven execution: convert each task into observable acceptance criteria, add a regression test where appropriate, run the relevant checks, inspect failures, and iterate until verified.
- Before finishing, compare the diff against the request and explain what evidence proves each success criterion. Never equate a successful build with verified production behavior.

## Safety and approvals
- Default budget ₹0. Verify account plan and billing controls before any deployment or resource creation.
- Never merge, deploy production, change DNS, enable paid services, or launch publicly without explicit approval.
- Never commit secrets, tokens, or production credentials.
- Do not delete rooms/data or make irreversible infrastructure changes without approval.

## Quality
- Work on isolated branches; never commit directly to `main`.
- Keep deterministic tests for chess rules and concurrency-sensitive server logic.
- Prioritize Android touch usability, accessible board controls, reconnect UX, and clear network-error states.
- Report exact commit, CI runs, runtime test coverage, and any unverified production assumptions.
