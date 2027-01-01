# Chesster workspace instructions

## Project context

- Repository: `d:\work\chesster`
- GitHub: https://github.com/Saimon-says/chesster
- Stack: Python 3.12+, Flask, `python-chess`, pytest, and vanilla HTML/CSS/JavaScript.
- The project already implements session-backed hot-seat chess, replay snapshots, move undo, auto-flipping, pointer drag/drop with legal hints, and a local Stockfish UCI baseline.
- Read [technical requirements](docs/TECHNICAL_REQUIREMENTS.md) before architectural or product changes.

## Architecture and conventions

- Keep authoritative chess state and move validation server-side in `app/game.py`.
- Keep Flask endpoints in `app/routes.py`; isolate engine process integration in `app/engine.py`.
- Keep UI templates in `app/templates/` and browser assets in `app/static/`.
- Do not trust browser state or browser JavaScript for chess legality.
- Preserve session/game boundaries and avoid introducing databases, frameworks, or WebSocket systems before they are required.
- Make focused deliverables and add precise tests for new behavior.

## Validation

- Install dependencies with `pip install -r requirements.txt`.
- Run tests with `.\.venv\Scripts\python.exe -m pytest`.
- Run locally with `flask --app app:create_app run --debug`.
- Test both hot-seat and replay behavior after board or move-state changes.
