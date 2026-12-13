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
