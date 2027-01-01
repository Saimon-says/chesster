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
