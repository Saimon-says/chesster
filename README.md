# Chesster

Chesster is a web-based chess application being developed with Python and Flask. The project is designed to grow from local hot-seat play into Stockfish games, online multiplayer, skins, and animations.

## Status

Initial repository baseline. It establishes the Flask application structure and technical requirements; chess gameplay is implemented in subsequent deliverables.

## Requirements

- Python 3.12 or newer
- Recommended: Python virtual environment

## Setup

On Windows, double-click `run_app.bat` in the project folder to start the web app. Keep its console window open while playing, then visit `http://127.0.0.1:5000/`.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install --upgrade pip
pip install -r requirements.txt
flask --app app:create_app run --debug
```

Open `http://127.0.0.1:5000/`.

## Tests

```powershell
python -m pytest
```

## Documentation

- [Technical requirements and DO/DONT policy](docs/TECHNICAL_REQUIREMENTS.md)
- [Prioritized implementation TODO roadmap](TODO.md)

## Development conventions

- `app/` contains the Flask application.
- `tests/` contains automated tests.
- The chess domain, HTTP API, and UI remain separated as the project grows.
- Every deliverable should be committed with a precise description of what was added.

## Stockfish setup

To play against Stockfish, set `STOCKFISH_PATH` to a local UCI engine executable:

```powershell
$env:STOCKFISH_PATH = 'C:\\path\\to\\stockfish.exe'
flask --app app:create_app run --debug
```

Restart the terminal session or Flask process after changing the environment variable. The setup dialog also allows human/engine side, difficulty, time, and increment configuration.
