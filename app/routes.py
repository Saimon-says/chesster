import chess
from flask import jsonify, render_template, request, session

from .game import HotSeatGame, deserialize_game, serialize_game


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

    @app.post("/api/games/hot-seat")
    def create_hot_seat_game():
        game = HotSeatGame()
        session["hot_seat_game"] = serialize_game(game)
        return jsonify(serialize_game(game)), 201

    @app.get("/api/games/hot-seat")
    def get_hot_seat_game():
        game = deserialize_game(session.get("hot_seat_game"))
        session["hot_seat_game"] = serialize_game(game)
        return jsonify(serialize_game(game))

    @app.post("/api/games/hot-seat/moves")
    def submit_hot_seat_move():
        payload = request.get_json(silent=True) or {}
        from_square = payload.get("from")
        to_square = payload.get("to")
        promotion = payload.get("promotion")

        if not isinstance(from_square, str) or not isinstance(to_square, str):
            return jsonify(accepted=False, reason="Move requires from and to squares"), 400

        game = deserialize_game(session.get("hot_seat_game"))
        result = game.move(from_square.lower(), to_square.lower(), promotion)
        session["hot_seat_game"] = serialize_game(game)
        status = 200 if result["accepted"] else 409
        return jsonify(result), status

    @app.post("/api/games/hot-seat/undo")
    def undo_hot_seat_move():
        game = deserialize_game(session.get("hot_seat_game"))
        result = game.undo()
        session["hot_seat_game"] = serialize_game(game)
        return jsonify(result)

    @app.get("/api/game/sample")
    def sample_game():
        return jsonify(build_sample_game())

    @app.post("/api/game/hotseat")
    def create_hotseat_game():
        data = request.json or {}
        white_player = data.get("white", "Chesster")
        black_player = data.get("black", "Stockfish")
        session["game"] = HotSeatGame(white_player, black_player).fen
        return jsonify(status="ok")

    @app.post("/api/game/move")
    def make_move():
        data = request.json or {}
        move = data.get("move")
        game = deserialize_game(session.get("game"))
        game.play(move)
        session["game"] = serialize_game(game)
        return jsonify(status="ok", fen=game.fen())

    @app.post("/api/game/undo")
    def undo_move():
        game = deserialize_game(session.get("game"))
        game.undo()
        session["game"] = serialize_game(game)
        return jsonify(status="ok", fen=game.fen())

    @app.get("/api/game/state")
    def get_game_state():
        game = deserialize_game(session.get("game"))
        return jsonify(fen=game.fen(), moves=game.move_history())
