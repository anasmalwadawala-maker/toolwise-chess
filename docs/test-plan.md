# MVP test plan

- Rules: movement, check, castling, en passant, promotion, checkmate, stalemate, draws.
- Rooms: create, join once, reject third player, synchronize legal moves, reject out-of-turn and unauthorized actions.
- Reliability: disconnect/reconnect and restore persisted state.
- Security: strict payload sizes, identity checks, server-authoritative FEN/results, origin allowlist and rate limiting before public beta.
- Release gates: unit/integration/browser tests, Android and desktop checks, dependency/license review, free-tier quota review.
- Deployment and public launch require separate approval.