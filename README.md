# Toolwise Chess

**Play. Learn. Improve.** An original, mobile-first chess project built separately from Toolwise Daily.

## Current prototype
- Local chess with legal moves, promotion, undo, restart, board flip, move history and captured pieces.
- Private room creation and joining through a Cloudflare Worker API.
- WebSocket client sends moves to the server; the server validates legal moves and broadcasts authoritative FEN.
- Durable Object persists the current FEN and player tokens.
- Private-room reconnect support: session-only credentials are retained in the current browser tab, reconnect attempts use increasing delays, and the server sends the latest board state after reconnect or refresh.
- WebSocket replacement is guarded so a stale connection cannot remove the newer connection from the room.
- Chess rules unit tests and a GitHub Actions test/build workflow.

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

## MVP 0.1 limits
This remains an early prototype, not production-ready. Reconnection logic is implemented but has not yet been verified in a real two-device session. Clocks, draw offers, resign UI, matchmaking, ratings, chat, AI opponents, profiles and full security hardening are not complete. Room codes are eight characters and guest tokens currently have no expiry. Do not use this for valuable or competitive games.

## Guardrails
- ₹0 budget; do not enable paid services or incur paid usage.
- No deployment or public launch without separate approval.
- Preserve the existing Toolwise Daily repository and all 50 tools.
- No betting, wagers or gambling mechanics.
- Original design and assets only.

## Verification status
The latest source changes are committed, but npm install, automated tests, production build, browser checks and a live two-device multiplayer/reconnection session have not been executed or confirmed in this work session. Do not treat the prototype as verified until those checks pass. Check the repository's Actions tab for workflow results.
