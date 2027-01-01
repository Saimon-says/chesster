from app import create_app


def test_health_endpoint():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_index_page():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert b"Chesster" in response.data
    assert b'id="board"' in response.data
    assert b'id="move-log"' in response.data


def test_sample_game_state():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/api/game/sample")

    assert response.status_code == 200
    payload = response.get_json()
    assert payload["players"]["white"]["name"] == "Chesster"
    assert payload["players"]["black"]["name"] == "Stockfish"
    assert len(payload["positions"]) == 22
    assert payload["moves"][0] == {"number": 1, "white": "e4", "black": "e5"}


def test_hot_seat_legal_move_and_undo():
    app = create_app({"TESTING": True})
    client = app.test_client()

    created = client.post("/api/games/hot-seat")
    assert created.status_code == 201

    moved = client.post("/api/games/hot-seat/moves", json={"from": "e2", "to": "e4"})
    assert moved.status_code == 200
    payload = moved.get_json()
    assert payload["accepted"] is True
    assert payload["san"] == "e4"
    assert payload["turn"] == "black"

    undone = client.post("/api/games/hot-seat/undo")
    assert undone.status_code == 200
    payload = undone.get_json()
    assert payload["accepted"] is True
    assert payload["turn"] == "white"
    assert payload["moves"] == []


def test_hot_seat_rejects_illegal_move():
    app = create_app({"TESTING": True})
    client = app.test_client()
    client.post("/api/games/hot-seat")

    moved = client.post("/api/games/hot-seat/moves", json={"from": "e2", "to": "e5"})

    assert moved.status_code == 409
    payload = moved.get_json()
    assert payload["accepted"] is False
    assert payload["reason"] == "Illegal move"


def test_hot_seat_move_requires_squares():
    app = create_app({"TESTING": True})
    client = app.test_client()

    response = client.post("/api/games/hot-seat/moves", json={"from": "e2"})

    assert response.status_code == 400


def test_hot_seat_page_includes_auto_flip_controls():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert b'id="auto-flip"' in response.data
    assert b'id="flip-board"' in response.data
    assert b'hot-seat.js' in response.data
    assert b'game.js' not in response.data


def test_engine_game_reports_unconfigured_stockfish(monkeypatch):
    monkeypatch.delenv("STOCKFISH_PATH", raising=False)
    app = create_app({"TESTING": True})
    client = app.test_client()

    created = client.post("/api/games/engine")
    assert created.status_code == 201

    moved = client.post("/api/games/engine/moves", json={"from": "e2", "to": "e4"})
    assert moved.status_code == 503
    payload = moved.get_json()
    assert payload["accepted"] is False
    assert "STOCKFISH_PATH" in payload["reason"]


def test_game_page_includes_stockfish_control():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert b'id="engine-game"' in response.data
