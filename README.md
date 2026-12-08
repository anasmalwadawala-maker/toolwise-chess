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
This remains an early prototype, not production-ready. The new security changes require CI verification and real two-device testing. Deterministic ticket-expiry, room-code collision and alarm-cleanup tests remain to be added. Dependency lockfile and deterministic `npm ci` installation remain outstanding. Clocks, draw offers, resignation, matchmaking, ratings, chat, AI opponents and profiles are not complete. Do not use this for valuable or competitive games.

## Guardrails
- ₹0 budget; do not enable paid services or incur paid usage.
- No deployment, merge or public launch without separate approval.
- Preserve the existing Toolwise Daily repository and all 50 tools.
- No betting, wagers or gambling mechanics.
- Original design and assets only.

## Verification status
Security hardening is being developed on the separate `security/harden-multiplayer-auth-rate-limits` branch. It is not deployed. Do not treat the changes as verified until the branch's CI test and build run passes, followed by manual two-device and reconnect testing. Cloudflare billing status remains unverified because the connected account does not grant Billing Read permission.
