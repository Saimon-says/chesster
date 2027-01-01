# Chesster Technical Requirements

## Purpose

Chesster is an extensible, web-based chess application for human hot-seat play, games against Stockfish, and future online multiplayer. This document is the living source of truth for technical DOs and DONTs.

## Project decisions

- **Backend:** Python 3.12+ with Flask.
- **Chess rules:** `python-chess` is the source of truth for board state, move generation, SAN, FEN, check, checkmate, and draws.
- **Engine:** Stockfish runs locally through the UCI protocol; no public API or browser-side engine dependency is assumed.
- **Frontend:** Server-rendered Flask templates with vanilla JavaScript, HTML, and CSS for the initial deliverable. React/Vue may be considered later for complex UI state, but no framework is required now.
- **Online multiplayer:** Not in the initial implementation. Use session/game abstractions and a clear server-side API so real-time multiplayer can be added later.
- **Persistence:** Start without a database. Add PostgreSQL and migrations when saved games, accounts, ratings, or persistent game rooms are implemented.

## Functional scope

### Initial scope

- Start a new chess position.
- Display an 8x8 board with correct orientation and piece rendering.
- Support drag-and-drop and click-to-select/click-to-place controls.
- Highlight selected squares and legally reachable destinations.
- Reject illegal moves and keep board state unchanged on rejected requests.
- Support hot-seat play for two human players.
- Support undo for local/hot-seat games.
- Preserve move history, turn, check/checkmate state, and draw state.
- Provide an accessible and keyboard-operable baseline UI.

### Planned scope

- Play against Stockfish with configurable skill and time controls.
- Online multiplayer for two human players.
- Authentication and saved games.
- Piece and board skins.
- Piece movement and idle animations.
- Sound effects and move clocks.
- Ratings, matchmaking, analysis, puzzles, and spectators.

## Architecture DOs

- DO keep chess rules outside route handlers in a dedicated game/domain module.
- DO use an application factory (`create_app`) and configuration classes.
- DO validate every move on the server before mutating game state.
- DO return explicit JSON results for accepted/rejected moves and game status.
- DO represent canonical game state with FEN and move history in a portable format.
- DO give chess UI controls descriptive labels and visible keyboard focus.
- DO keep browser state replaceable from server state after each move.
- DO write tests for legal moves, illegal moves, checkmate, stalemate, promotions, castling, and en passant.
- DO isolate Stockfish process management behind an engine interface.
- DO document environment variables and setup commands in `README.md`.
- DO keep external integrations behind small interfaces to enable testing and replacement.

## Architecture DONTs

- DONT trust the browser to enforce chess legality or authoritative game state.
- DONT call Stockfish in a Flask route using an ad hoc, per-request process; manage engine lifecycle explicitly.
- DONT expose process commands, secrets, filesystem paths, or engine internals to the browser.
- DONT couple piece skins or animations to chess rules.
- DONT perform real-time multiplayer in the initial baseline with ad hoc shared in-memory state.
- DONT store authoritative games only in browser JavaScript.
- DONT introduce a frontend framework, database, authentication system, or WebSocket server before a concrete product need.
- DONT commit Stockfish binaries, secrets, virtual environments, build output, or local database files.
- DONT invent public Stockfish API dependencies; engine integration is local UCI unless a provider is explicitly selected later.

## API direction

Initial routes should remain small and predictable:

- `GET /` — render the chess application.
- `POST /api/games` — create a game.
- `GET /api/games/<game_id>` — return canonical state.
- `POST /api/games/<game_id>/moves` — submit a move.
- `POST /api/games/<game_id>/undo` — undo a move for local play.

This shape may expand for engine and online multiplayer modes. Response payloads must include a move result, FEN, side to move, legal moves, and terminal state.

## Security and operations

- Use environment variables for configuration and keep defaults development-safe.
- Add CSRF protection before accepting state-changing online sessions.
- Do not store passwords or tokens in source control.
- Set request limits and validate payload sizes.
- Run with a production WSGI server outside development.

## Quality gates

- Automated tests must pass before merging a deliverable.
- Chess rule tests must use `python-chess` independently of HTTP/UI tests.
- Any move path must be tested against illegal source/destination combinations.
- Database or WebSocket work must start with a migration/contract decision and integration tests.
- Every deliverable must receive a concise git commit with a precise summary of what changed.

## Delivered hot-seat baseline

- A session-backed hot-seat game starts from the standard initial position.
- Flask validates all submitted moves with `python-chess` and rejects illegal moves with HTTP 409.
- Accepted moves update the server-side board, turn, move history, check state, and game-over state.
- The UI provides click-to-select/place and drag-and-drop controls.
- Selected pieces show server-returned legal destination hints.
- A legal move may be undone through the server-side undo endpoint.
- Browser JavaScript does not mutate chess state; it only renders server state.

## Definition of done for this initial baseline

- Repository initialization and README are complete.
- Flask application factory starts locally.
- `GET /` returns the application shell.
- Automated tests verify app startup and page response.
- Automated tests verify legal moves, rejected illegal moves, and undo.
- Next planned deliverable is Stockfish integration or persistent online multiplayer.

## Hot-seat board orientation

- The board starts from White orientation and switches to the player to move after accepted moves when auto-flip is enabled.
- Auto-flip is enabled by default and must remain optional and persisted in browser-local settings.
- A manual flip control is always available and does not change server-side game state.
- Undo and new-game actions must restore a consistent orientation from the current side to move.

## Stockfish integration baseline

- Stockfish is an optional local UCI engine, never an unauthenticated public API dependency.
- Set `STOCKFISH_PATH` to the absolute path of a compatible engine executable.
- If the setting is missing or invalid, the server returns HTTP 503 with an actionable configuration message.
- Engine move generation must remain server-side and must validate the resulting move through `python-chess` state.

## Board interactions

- Both click-to-place and pointer drag-and-drop are supported.
- Pointer dragging highlights the source square plus legal move and capture destinations.
- The move log and first/previous/next/last controls expose server-recorded position snapshots.
- First moves to ply 0, Previous decrements one ply, Next increments one ply, and Last moves to the live position.
- Replay views are read-only until Last or a live move returns to play.
- Illegal drag or click destinations never mutate server state.
- The board uses a blue-oriented light/dark palette with a restrained perimeter border and 3D shadow.

## Board sizing and browser presentation

- The browser tab icon must use the blue board palette.
- Desktop boards must fit available viewport height and leave room for player bars and side controls.
- Narrow layouts must use the full board width and move the history panel below the board.

## Captures and replay position

- Captured pieces are derived server-side from move history.
- White and Black capture lists and material values must remain in API state.
- Player bars display captured pieces and positive material advantage only.
- Replay snapshots include cumulative capture state for each ply.
- The move list highlights the active ply and scrolls it into view during replay navigation.

## Game-end summary

- Terminal board outcomes are derived by `python-chess` and returned as explicit game state.
- The UI displays the winner or draw title, result reason, move count, and full-move count.
- Review Moves closes the result overlay and remains in replay mode.
- New Game closes the overlay and starts the selected game mode again.
- Resignation and timeout outcomes require separate implementation and must not be inferred only from board state.

## New Game setup and timers

- New Game opens a setup dialog instead of creating an immediate game.
- Setup supports hot-seat or Stockfish mode, player names, selected side, time preset, increment, Stockfish difficulty, and auto-flip.
- Server setup state must validate names, colors, difficulty, time, and increment limits.
- Clocks track the active side, deduct elapsed time, and add increment after accepted moves.
- A move is rejected when the active side is out of time.
