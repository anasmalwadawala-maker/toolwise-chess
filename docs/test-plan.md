# MVP test plan

## Local setup
Run `npm run worker:dev` in one terminal and `npm run dev` in another. Open the Vite URL on two separate browsers/devices.

## Automated chess rules
- Initial position has 20 legal moves.
- Reject illegal moves.
- Fool's Mate is recognized as checkmate.
- Pawn promotion works.
- Extend coverage for castling, en passant, stalemate, repetition and insufficient material.

## Private-room manual integration
- Create a room; verify an eight-character code and White assignment.
- Join from a second browser/device; verify Black assignment.
- Reject a third player and invalid room codes.
- Move from White; both clients should show the same board after server confirmation.
- Try an out-of-turn move and malformed payload; server must reject it.
- Refresh/disconnect: current UI does not yet restore the socket automatically. Record this as a known failure until reconnection is implemented.
- Verify resignation and clocks only after those features are implemented.

## Security before public beta
- Restrict allowed origins to the deployed frontend domain.
- Add per-IP and per-room rate limiting.
- Add room/player token expiry and secure token lifecycle.
- Ensure all actions are authorized server-side.
- Add message size, schema and move validation tests.
- Do not expose room tokens in logs or analytics.

## Release gates
- Automated tests and production build pass.
- Two-device browser test passes on Android-sized and desktop viewports.
- Dependency/license review completed.
- Cloudflare free-tier quotas and billing behavior rechecked.
- Separate user approval required before any deployment or launch.
