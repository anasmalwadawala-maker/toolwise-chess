# Toolwise Chess

**Play. Learn. Improve.** An original, mobile-first chess project built separately from Toolwise Daily.

## Current prototype
- Local chess with legal moves, promotion, undo, restart, board flip, move history and captured pieces.
- Private online rooms with 12-character room codes.
- Cloudflare Worker API and SQLite-backed Durable Objects hold authoritative game state.
- Random 256-bit player tokens expire after 24 hours.
- WebSocket authentication uses 256-bit, single-use connection tickets that expire after 60 seconds; the long-lived player token is not placed in the WebSocket URL.
- Per-IP rate limits cover room creation, joining, ticket issuance and WebSocket upgrades.
- Durable Object alarms expire inactive player sessions and clear abandoned room state.
- Server validates player identity, turn order, move coordinates, promotion and legal moves.
- WebSockets use the Durable Object Hibernation API, with per-socket player identity stored in serialized attachments.
- Reconnection requests a fresh one-time ticket and receives the latest authoritative game state.
- Chess rules and Worker API tests run through GitHub Actions.

## Run locally (two terminals)
Terminal 1 — Worker:
```sh
npm install
npm run worker:dev
```
Terminal 2 — frontend:
```sh
npm run dev
```
Open the Vite local address shown in the terminal. The Vite proxy forwards `/api` and WebSocket requests to the Worker at port 8787.

Run checks:
```sh
npm test
npm run build
```

## Prototype limits
This remains an early prototype, not production-ready. Automated tests cover ticket expiry and replay protection, room-code collision, alarm cleanup, simultaneous room joins, socket replacement on reconnect, WebSocket continuity across Durable Object eviction and concurrent single-use ticket replay protection. The latest observed PR CI run (#65) passed 36 tests across 2 files, built successfully and reported 0 dependency vulnerabilities; it tested the PR merge ref containing branch head `3d3f877`. This validates the Hibernation API against Cloudflare's local workerd test runtime, but does not replace testing on a deployed Cloudflare account or real Android/desktop devices. Dependency lockfile and deterministic `npm ci` installation remain outstanding. Clocks, draw offers, resignation, matchmaking, ratings, chat, AI opponents and profiles are not complete. Do not use this for valuable or competitive games.

## Guardrails
- ₹0 budget; do not enable paid services or incur paid usage.
- No deployment, merge or public launch without separate approval.
- Preserve the existing Toolwise Daily repository and all 50 tools.
- No betting, wagers or gambling mechanics.
- Original design and assets only.

## Verification status
Security hardening is being developed on the separate `security/harden-multiplayer-auth-rate-limits` branch. It is not deployed. CI run #59 passed for the PR merge ref containing the latest branch head. Manual Cloudflare Hibernation behavior, two-device testing (Android and desktop), offline/online recovery and refresh testing remain release gates. Cloudflare Workers and SQLite-backed Durable Objects have published Free-plan allowances, but this account's actual plan, billing settings and spending controls remain unverified because the connected account does not grant Billing Read permission. No deployment or paid resources are authorized.

## Separate frontend and Worker hosting

The frontend can target a separately hosted Worker by setting `VITE_API_BASE_URL` at build time. Copy `.env.example` to `.env.local` for local development or configure the same variable in the frontend host's build settings. Use the Worker origin only (for example, `https://your-worker.example.workers.dev`), without an `/api` suffix.

The Worker must allow the exact frontend origin in its `ALLOWED_ORIGINS` variable, as a comma-separated list. Keep localhost entries for local development and add the real HTTPS frontend origin only when its hostname is known. The Worker handles CORS preflight for JSON and Authorization requests and rejects unapproved browser origins. WebSocket upgrades also enforce the same Origin allowlist.

For local same-origin development, leave `VITE_API_BASE_URL` empty; Vite proxies API and WebSocket traffic to the local Worker.
