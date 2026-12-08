# Toolwise Chess

**Play. Learn. Improve.** An original, mobile-first chess project built in a repository separate from Toolwise Daily.

## Current status
- Local chessboard with legal moves, promotion, undo, restart, board flip, move history and captured pieces.
- Initial Cloudflare Worker + Durable Object private-room backend scaffold.
- Chess rules unit tests and a GitHub Actions test/build workflow.
- Multiplayer interface is not yet connected to the frontend.
- No deployment or public launch has taken place.

## MVP 0.1 scope
Two human players, private room code, guest names, server-side legal move validation, WebSocket move sync, persisted game state and reconnect support. Public matchmaking, ratings, chat, AI opponents, payments and ads are out of scope for this first milestone.

## Guardrails
- ₹0 budget; do not enable paid services or incur paid usage.
- Never deploy or launch without separate approval.
- Preserve the existing Toolwise Daily repository and all 50 tools.
- No betting, wagers or gambling mechanics.
- Use original design and assets.

## Local development
```sh
npm install
npm run dev
npm test
npm run build
```

To run the Worker locally, use `npm run worker:dev` after installing dependencies and reviewing the Wrangler configuration.

## Verification status
The code has been committed, but tests and build have not yet been executed in this environment. The GitHub Actions workflow is intended to run them on pushes and pull requests. Treat this as an early development scaffold, not production-ready software.
