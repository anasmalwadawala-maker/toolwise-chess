# MVP test plan

## Local setup
Run `npm run worker:dev` in one terminal and `npm run dev` in another. Open the Vite URL on two separate browsers/devices on the same reachable development setup.

## Automated chess rules
- Initial position has 20 legal moves.
- Reject illegal moves.
- Fool's Mate is recognized as checkmate.
- Pawn promotion works.
- Castling, en passant, stalemate, repetition and insufficient material remain covered by chess rules tests.

## Private-room integration
- Create a room; verify a 12-character room code and White assignment.
- Join from a second browser/device; verify Black assignment.
- Reject a third player and invalid room codes.
- A join request for a never-created 12-character code must return 404 and must not create an orphan room.
- Reject null, array, malformed JSON and missing-name request bodies for room creation and joining.
- Move from White; both clients should show the same board after server confirmation.
- Try an out-of-turn move, malformed JSON, invalid coordinates and illegal move; server must reject them.
- Send move messages with unexpected fields or invalid promotion values; server must reject them without changing the board.
- Disconnect one client, wait for automatic retry, then confirm it receives the latest authoritative FEN.
- Refresh a browser tab and confirm its session-only room credentials restore the same player connection and latest board.
- Open the same room token in a second tab; verify the newer socket remains registered when the old socket closes.
- Close a tab intentionally and confirm the other player can continue.
- Verify resignation and clocks only after those features are implemented.

## WebSocket Hibernation verification
The Durable Object now uses `ctx.acceptWebSocket()`, `ctx.getWebSockets()` and serialized socket attachments rather than in-memory socket tracking and event listeners.
- Automated reconnect test confirms a new connection supersedes the old connection for the same player.
- Automated workerd eviction test confirms both authenticated WebSockets remain connected across Durable Object eviction, restore the stored game state, and continue a legal White-then-Black move sequence.
- Confirm in the Cloudflare runtime that the Durable Object can hibernate while sockets remain connected.
- After hibernation/eviction, send a move and confirm `webSocketMessage` restores the player identity from the serialized attachment and broadcasts the authoritative state.
- Reconnect after hibernation using a fresh ticket; confirm the previous connection closes and the new connection receives current FEN/PGN.
- Verify a disconnected/closed socket is not selected as the active connection.
- Verify a socket error does not corrupt room state or prevent the other player from continuing.

## Security hardening implemented on the feature branch
- Player credentials are random 256-bit tokens with a 24-hour expiry.
- WebSocket connections use random 256-bit, single-use tickets with a 60-second lifetime instead of placing the long-lived player token in the WebSocket URL.
- The server rejects missing, invalid, expired and replayed tickets.
- Per-IP fixed-window limits are applied to room creation (10/minute), joining (30/minute), ticket issuance (60/minute) and WebSocket upgrades (60/minute).
- Rate-limit counters are stored in a SQLite Durable Object.
- Private room codes now use 12 hexadecimal characters; allocation retries up to five times on collisions.
- Durable Object alarms expire inactive player sessions and clear abandoned room state.
- WebSocket message size, message shape, coordinates, promotion and turn order remain validated server-side.

## Automated security coverage now present
- Ticket expiry and sequential plus concurrent replay protection; concurrent upgrades using the same one-time ticket allow exactly one connection.
- Room-code collision retry and simultaneous room creation.
- Simultaneous join attempts for the final available seat.
- Rate limits for room creation, joining, ticket issuance and WebSocket upgrades.
- Expired rate-limit bucket cleanup using a simulated alarm/time test.
- Reconnection using a fresh one-time ticket; the previous socket is superseded.
- Latest observed PR CI run (#65): 36 tests passed across 2 files; build passed; dependency audit reported 0 vulnerabilities. The run tested the PR merge ref containing branch head `3d3f877`.

## Remaining release gates
- Decide whether to allow renewal of the 24-hour player session; current behavior is fixed expiry, with no renewal endpoint.
- Review rate-limit thresholds with realistic usage and consider a per-room limit in addition to per-IP limits.
- Add a dependency lockfile and switch CI to `npm ci`.
- Restrict allowed origins to the final deployed frontend domain before deployment; do not add a production domain until separately approved.
- Re-run CI after any subsequent code/test commits and verify the exact branch head is included. Documentation-only commits do not change runtime behavior, but should still be checked before final review.
- Complete deployed Cloudflare Durable Object hibernation/restart tests; local workerd eviction behavior is now covered automatically.
- Complete two-device browser tests on Android-sized and desktop viewports, including offline/online recovery and refresh.
- Complete dependency/license review.
- Verify the actual Cloudflare account plan, billing settings and spending controls; published Free-plan quotas alone do not verify account configuration.
- Separate user approval required before any deployment, merge or public launch.
