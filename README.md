# Toolwise Chess

**Play. Learn. Improve.** An original, mobile-first chess project built separately from Toolwise Daily.

## Current prototype
- Local chess with legal moves, promotion, undo, restart, board flip, move history and captured pieces.
- Private room creation and joining UI connected to the Worker API.
- WebSocket client sends moves to the server; server validates legal moves and broadcasts authoritative FEN.
- Durable Object persists the current FEN and guest player tokens.
- Chess rules unit tests and GitHub Actions test/build workflow.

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
This is an early prototype, not production-ready. Reconnection, clocks, draw offers, resign UI, matchmaking, ratings, chat, AI opponents, profiles and full security hardening are not complete. Room codes are eight characters and guest tokens are prototype credentials. Do not use this for valuable or competitive games.

## Guardrails
- ₹0 budget; do not enable paid services or incur paid usage.
- No deployment or public launch without separate approval.
- Preserve the existing Toolwise Daily repository and all 50 tools.
- No betting, wagers or gambling mechanics.
- Original design and assets only.

## Verification status
Files are committed, but the current environment has not executed npm install, tests, browser checks or a live two-device multiplayer session. Do not treat this prototype as verified until those checks pass. GitHub Actions status should be checked in the repository's Actions tab.
