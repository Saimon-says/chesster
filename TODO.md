# Chesster TODO

This is the implementation roadmap. Remove each item after it is completed and committed. Keep priorities ordered; prefer small, independently testable deliverables.

## P0 — Stability and core completion

- [ ] Fix remaining navigation and replay edge cases
  - [ ] Verify replay behavior after undo, new game, and Stockfish moves
  - [ ] Prevent replay mode from accepting live moves until Last/live mode is restored
  - [ ] Add keyboard navigation for move history
- [ ] Complete chess end-state handling
  - [ ] Cover checkmate, stalemate, insufficient material, repetition, and fifty-move rule
  - [ ] Prevent moves after game over
  - [ ] Add persistent and explicit end-state API fields
- [ ] Secure and harden hot-seat sessions
  - [ ] Replace development secret handling with environment configuration
  - [ ] Review session state and move payload validation
  - [ ] Add request limits and CSRF protection before network multiplayer

## P1 — Board and layout usability

- [x] Change browser tab icon to the blue board scheme
  - [x] Create a blue favicon matching the board/logo palette
  - [x] Add favicon for browser and mobile tab contexts
- [x] Blue browser tab favicon
- [ ] Scale board and move history to the available screen
  - [x] Define minimum and maximum board sizes
  - [x] Fit board and side panel within desktop viewport height
  - [x] Collapse move history below the board on narrow screens
  - [ ] Add landscape and portrait tablet layouts
  - [ ] Test common desktop, tablet, and mobile viewport sizes
- [ ] Keep move history and navigation on the right hand side
  - [ ] Consolidate move log and replay controls into one desktop side panel
  - [ ] Preserve a single control bar and prevent duplicate markup
  - [ ] Provide a compact mobile history layout
- [ ] Improve board interaction polish
  - [ ] Shade the origin and destination squares for the last move or currently selected replay move
  - [ ] Update the square shading when navigating move history and clear it at the initial position
  - [ ] Add clear drag hover/invalid-drop feedback
  - [ ] Preserve legal move highlights during pointer dragging
  - [ ] Add promotion selection UI instead of a browser prompt
  - [ ] Add keyboard and screen-reader move announcements

## P1 — Captured pieces and material score

- [x] Add captured-piece tracking to game state
  - [x] Detect captures in the move domain
  - [x] Store captured white and black pieces separately
  - [x] Expose captured pieces in API responses
- [x] Render captured pieces in player bars
  - [x] Show black captures next to the player who captured them
  - [x] Show white captures next to the player who captured them
- [x] Calculate and display material advantage
  - [x] Use pawn=1, knight/bishop=3, rook=5, queen=9
  - [x] Display signed advantage only when it is positive
  - [x] Update score after each move and undo

## P1 — Game-over result experience

- [x] Create initial game-end detection UI
  - [x] Detect checkmate and server-side python-chess terminal outcomes
  - [ ] Detect resignation and timeout (not yet implemented)
  - [x] Display “White wins”, “Black wins”, or “Draw” prominently
- [x] Create game-end summary panel
  - [x] Show winner/result reason
  - [x] Show total moves and full-move count
  - [ ] Show elapsed time where timers are enabled (timers pending)
  - [x] Add New Game and Review Moves actions
- [ ] Add game-end visual effect
  - [x] Add restrained board/result-state treatment
  - [ ] Respect reduced-motion accessibility settings

## P1 — New game setup

- [x] Create New Game configuration page or modal
  - [x] Add game mode: hot-seat
  - [x] Add game mode: versus Stockfish
  - [x] Add player-name fields
  - [x] Add side/color selection
  - [x] Add difficulty selection for Stockfish
  - [x] Add time-control presets
  - [x] Add auto-flip toggle
  - [x] Start or cancel configuration safely
- [x] Add game setup API contract
  - [x] Validate player names and selected colors
  - [x] Validate Stockfish difficulty and time limits
  - [x] Create game state from setup payload
- [x] Replace placeholder New Game button behavior
  - [x] Open setup UI instead of starting immediately
  - [x] Preserve sensible defaults
  - [ ] Add confirmation when abandoning an active game

## P1 — Timers

- [x] Add server-authoritative clock state
  - [x] Track active side and last move timestamp
  - [x] Update remaining time after each move
  - [ ] Handle pause/resume and page reload safely
- [x] Render timers in player bars
  - [x] Count down only for the active side
  - [x] Highlight active-time state
  - [x] Display hours, minutes, seconds, and optional increment
- [x] Implement basic time controls
  - [x] Add start time presets
  - [x] Add increment per move
  - [x] Detect timeout before a move is accepted
  - [ ] Integrate timeout with game-over summary
- [ ] Test timer edge cases

## P1 — Stockfish integration completion

- [x] Add Stockfish binary setup documentation and environment validation
- [x] Add engine difficulty configuration
- [x] Add per-move engine thinking indicator
- [x] Prevent human moves while Stockfish is calculating
- [x] Add engine undo behavior for a complete human/engine move pair
- [ ] Add engine and rules integration tests

## P2 — Skins and visual customization

- [ ] Define a board/piece theme configuration model
- [ ] Add board skin selection
- [ ] Add piece skin selection
- [ ] Provide built-in light, blue, wood, and high-contrast themes
- [ ] Persist theme preference locally
- [ ] Keep themes independent from chess rules

## P2 — Piece animation and sound

- [ ] Add piece movement animation between squares
- [ ] Add idle and capture animations behind a preference toggle
- [ ] Respect reduced-motion settings
- [ ] Add move, capture, check, and game-over sound effects
- [ ] Add mute and volume controls

## P2 — Accounts and persistence

- [ ] Choose database and migration tooling
- [ ] Add user accounts and authentication
- [ ] Persist completed and in-progress games
- [ ] Add game history and replay restoration
- [ ] Add ratings and statistics

## P3 — Online multiplayer

- [ ] Define real-time protocol and server authority
- [ ] Add game rooms and invitations
- [ ] Add matchmaking
- [ ] Add reconnect and disconnect handling
- [ ] Add spectators
- [ ] Add clocks, chat moderation, and presence

## P3 — Additional chess features

- [ ] Add move notation export/import
- [ ] Add board/FEN import and export
- [ ] Add analysis mode
- [ ] Add puzzles
- [ ] Add opening names and move classification
- [ ] Add move takeback approval for online games

## Completed

- [x] Initial Flask application baseline
- [x] Server-authoritative hot-seat move validation
- [x] Hot-seat two-player click and drag controls
- [x] Legal move and capture hints
- [x] Optional board auto-flipping
- [x] Move history replay snapshots
- [x] First, previous, next, and last replay controls
- [x] Blue minimalist board theme
- [x] Board perimeter 3D-style frame
- [x] Basic local Stockfish UCI integration baseline
- [x] GitHub repository and initial commit history
- [x] Initial viewport-responsive board sizing
- [x] Highlight the current replay position in the move list
  - [x] Apply an active-row or active-move style for the selected ply
  - [x] Scroll the active move into view when navigating history
  - [x] Clear replay highlighting when returning to the live position
- [x] Initial game-end result summary overlay
- [x] Captured-piece tracking and material score
- [x] New Game setup dialog
- [x] Basic server-authoritative timers
