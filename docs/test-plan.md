# MVP test plan

## Local setup
Run `npm run worker:dev` in one terminal and `npm run dev` in another. Open the Vite URL on two separate browsers/devices on the same reachable development setup.

## Automated chess rules
- Initial position has 20 legal moves.
- Reject illegal moves.
- Fool's Mate is recognized as checkmate.
- Pawn promotion works.
- Extend coverage for castling, en passant, stalemate, repetition and insufficient material.

## Private-room integration
- Create a room; verify an eight-character code and White assignment.
- Join from a second browser/device; verify Black assignment.
- Reject a third player and invalid room codes.
- A join request for a never-created room must return 404 and must not create an orphan room.
- Reject null, array, malformed JSON and missing-name request bodies for both room creation and joining.
- Move from White; both clients should show the same board after server confirmation.
- Try an out-of-turn move, malformed JSON, invalid coordinates and illegal move; server must reject them.
- Send move messages with unexpected fields or invalid promotion values; server must reject them without changing the board.
- Disconnect one client, wait for automatic retry, then confirm it receives the latest authoritative FEN.
- Refresh a browser tab and confirm its session-only room credentials restore the same player connection and latest board.
- Open the same room token in a second tab; verify the newer socket remains registered when the old socket closes.
- Close a tab intentionally and confirm the other player can continue.
- Verify resignation and clocks only after those features are implemented.

## Security before public beta
- Restrict allowed origins to the deployed frontend domain.
- Add per-IP and per-room rate limiting (not implemented yet).
- Add room/player token expiry and secure token lifecycle (not implemented yet).
- Ensure all actions are authorized server-side.
- Add message size, schema and move validation tests.
- Do not expose room tokens in logs or analytics.
- Review room-code collision handling and abandoned-room cleanup; room creation now retries up to five times on a code collision, but collision retry still needs a deterministic test.
- Verify the retry cap returns a clear 503 response if every generated code collides.

## Release gates
- Automated tests and production build pass.
- Two-device browser test passes on Android-sized and desktop viewports, including offline/online recovery and refresh.
- Dependency/license review completed.
- Cloudflare free-tier quotas and billing behavior rechecked.
- Separate user approval required before any deployment or launch.
