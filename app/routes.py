import chess
from flask import jsonify, render_template


SAMPLE_MOVES = [
    "e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6",
    "d4", "exd4", "cxd4", "Bb4+", "Nc3", "Bxc3+", "bxc3",
    "d5", "exd5", "Nxd5", "O-O", "O-O", "Re1",
]


def build_sample_game():
    board = chess.Board()
    positions = [{"fen": board.fen(), "move": None}]

    for san in SAMPLE_MOVES:
        move = board.parse_san(san)
        board.push(move)
        positions.append({"fen": board.fen(), "move": san})

    move_rows = []
    for index in range(0, len(SAMPLE_MOVES), 2):
        move_rows.append({
            "number": index // 2 + 1,
            "white": SAMPLE_MOVES[index],
            "black": SAMPLE_MOVES[index + 1] if index + 1 < len(SAMPLE_MOVES) else None,
        })

    return {
        "players": {
            "white": {"name": "Chesster", "rating": 1842},
            "black": {"name": "Stockfish", "rating": 1900},
        },
        "positions": positions,
        "moves": move_rows,
    }


def register_routes(app):
    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/health")
    def health():
        return jsonify(status="ok")

    @app.get("/api/game/sample")
    def sample_game():
        return jsonify(build_sample_game())
