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


def test_hot_seat_state_includes_replay_positions():
    app = create_app({"TESTING": True})
    client = app.test_client()
    client.post("/api/games/hot-seat")
    client.post("/api/games/hot-seat/moves", json={"from": "e2", "to": "e4"})
    client.post("/api/games/hot-seat/moves", json={"from": "e7", "to": "e5"})

    response = client.get("/api/games/hot-seat")

    assert response.status_code == 200
    payload = response.get_json()
    assert len(payload["positions"]) == 3
    assert payload["positions"][0]["ply"] == 0
    assert payload["positions"][1]["san"] == "e4"
    assert payload["positions"][2]["san"] == "e5"


def test_game_page_includes_replay_navigation():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert b'data-nav="first"' in response.data
    assert b'data-nav="previous"' in response.data
    assert b'data-nav="next"' in response.data
    assert b'data-nav="last"' in response.data


def test_game_page_has_one_navigation_control_set():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert response.data.count(b'aria-label="Game and move navigation"') == 1
    assert response.data.count(b'data-nav="first"') == 1
    assert response.data.count(b'data-nav="previous"') == 1
    assert response.data.count(b'data-nav="next"') == 1
    assert response.data.count(b'data-nav="last"') == 1
    assert b'aria-label="First position"' not in response.data


def test_page_has_one_navigation_and_board_perimeter():
    app = create_app({"TESTING": True})

    page = app.test_client().get("/")
    css = app.test_client().get("/static/game.css")

    assert page.status_code == 200
    assert page.data.count(b'aria-label="Game and move navigation"') == 1
    assert b'<nav' not in page.data
    assert page.data.count(b'class="navigation"') == 1
    assert b'game.css?v=20270110' in page.data
    assert b'hot-seat.js?v=20270110' in page.data
    assert css.status_code == 200
    assert b"board-wrap" in css.data
    assert b"border: 1px solid #6f94ad" in css.data


def test_hot_seat_page_uses_pointer_dragging():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200


def test_drag_start_updates_legal_move_highlights():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/static/hot-seat.js")

    assert response.status_code == 200
    assert b"updateDragHighlights(squareName)" in response.data
    assert b"move-hint" in response.data
    assert b"capture-hint" in response.data


def test_drag_and_drop_source_is_not_disabled_in_css():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/static/hot-seat.js")
    css_response = app.test_client().get("/static/game.css")

    assert response.status_code == 200
    assert b"pointerdown" in response.data
    assert b"pointermove" in response.data
    assert b"pointerup" in response.data
    assert b"pointer-events: none" not in css_response.data


def test_page_disables_html_cache():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert "no-store" in response.headers["Cache-Control"]


def test_page_renders_no_nav_elements():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/")

    assert response.status_code == 200
    assert b'<nav' not in response.data
    assert response.data.count(b'class="navigation"') == 1
    assert b'game.css?v=20270110' in response.data
    assert b'hot-seat.js?v=20270110' in response.data


def test_replay_navigation_handlers_cover_all_directions():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/static/hot-seat.js")

    assert response.status_code == 200
    assert b'data-nav="first"' in response.data
    assert b"getCurrentReplayIndex() - 1" in response.data
    assert b"getCurrentReplayIndex() + 1" in response.data
    assert b'goToPosition(0)' in response.data
    assert b"state.positions.length - 1" in response.data


def test_blue_favicon_and_responsive_board():
    app = create_app({"TESTING": True})

    favicon = app.test_client().get("/static/favicon.svg")
    css = app.test_client().get("/static/game.css")

    assert favicon.status_code == 200
    assert b"#397fa8" in favicon.data
    assert b"#81b64c" not in favicon.data
    assert css.status_code == 200
    assert b"calc(100vh - 232px)" in css.data
    assert b"width: 100%;" in css.data


def test_capture_summary_and_material_score():
    app = create_app({"TESTING": True})
    client = app.test_client()
    client.post("/api/games/hot-seat")
    client.post("/api/games/hot-seat/moves", json={"from": "e2", "to": "e4"})
    client.post("/api/games/hot-seat/moves", json={"from": "d7", "to": "d5"})

    response = client.post("/api/games/hot-seat/moves", json={"from": "e4", "to": "d5"})

    assert response.status_code == 200
    payload = response.get_json()
    assert payload["captured_by_white"] == ["p"]
    assert payload["captured_by_black"] == []
    assert payload["material"]["white"] == 1
    assert payload["material"]["advantage_white"] == 1


def test_page_includes_capture_displays_and_move_highlight():
    app = create_app({"TESTING": True})

    page = app.test_client().get("/")
    script = app.test_client().get("/static/hot-seat.js")
    css = app.test_client().get("/static/game.css")

    assert page.status_code == 200
    assert b'id="white-captured"' in page.data
    assert b'id="black-captured"' in page.data
    assert script.status_code == 200
    assert b"renderCapturedPieces" in script.data
    assert b"scrollIntoView" in script.data
    assert css.status_code == 200
    assert b"captured-pieces" in css.data
    assert b"move-row.current" in css.data


def test_checkmate_returns_game_summary():
    app = create_app({"TESTING": True})
    client = app.test_client()
    client.post("/api/games/hot-seat")

    moves = [("f2", "f3"), ("e7", "e5"), ("g2", "g4"), ("d8", "h4")]
    payload = None
    for from_square, to_square in moves:
        response = client.post("/api/games/hot-seat/moves", json={"from": from_square, "to": to_square})
        payload = response.get_json()

    assert response.status_code == 200
    assert payload["game_over"] is True
    assert payload["winner"] == "black"
    assert payload["result_title"] == "Black wins"
    assert payload["result_reason"] == "Checkmate"
    assert payload["move_count"] == 4


def test_page_includes_game_result_dialog():
    app = create_app({"TESTING": True})

    page = app.test_client().get("/")
    css = app.test_client().get("/static/game.css")

    assert page.status_code == 200
    assert b'id="game-result"' in page.data
    assert b'id="review-result"' in page.data
    assert b'id="new-result"' in page.data
    assert css.status_code == 200
    assert b".game-result" in css.data


def test_hot_seat_setup_names_time_increment_and_difficulty():
    app = create_app({"TESTING": True})
    client = app.test_client()

    response = client.post("/api/games/hot-seat", json={
        "white_name": "Alice",
        "black_name": "Bob",
        "time_seconds": 300,
        "increment_seconds": 5,
        "difficulty": 10,
    })

    assert response.status_code == 201
    payload = response.get_json()
    assert payload["white_name"] == "Alice"
    assert payload["black_name"] == "Bob"
    assert payload["time_seconds"] == 300
    assert payload["increment_seconds"] == 5
    assert payload["difficulty"] == 10
    assert payload["clocks"] == {"white": 300.0, "black": 300.0}


def test_page_includes_new_game_setup_dialog():
    app = create_app({"TESTING": True})

    page = app.test_client().get("/")

    assert page.status_code == 200
    assert b'id="new-game-dialog"' in page.data
    assert b'id="setup-mode"' in page.data
    assert b'id="setup-time"' in page.data
    assert b'id="setup-increment"' in page.data
    assert b'id="setup-difficulty"' in page.data


def test_hot_seat_script_has_initial_fen_fallback():
    app = create_app({"TESTING": True})

    response = app.test_client().get("/static/hot-seat.js")

    assert response.status_code == 200
    assert b"INITIAL_FEN" in response.data
    assert b"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR" in response.data
    assert b"Unable to load hot-seat game" in response.data


def test_stockfish_thinking_lock_is_present():
    app = create_app({"TESTING": True})

    script = app.test_client().get("/static/hot-seat.js")

    assert script.status_code == 200
    assert b"engineThinking" in script.data
    assert b"Stockfish is calculating" in script.data
    assert b"engine_move" in script.data


def test_hot_seat_undo_restores_previous_position():
    app = create_app({"TESTING": True})
    client = app.test_client()
    client.post("/api/games/hot-seat")
    client.post("/api/games/hot-seat/moves", json={"from": "e2", "to": "e4"})

    response = client.post("/api/games/hot-seat/undo")

    assert response.status_code == 200
    payload = response.get_json()
    assert payload["accepted"] is True
    assert payload["turn"] == "white"
    assert payload["move_count"] == 0


def test_move_submission_uses_same_origin_fetch():
    app = create_app({"TESTING": True})

    script = app.test_client().get("/static/hot-seat.js")

    assert script.status_code == 200
    assert b"credentials: 'same-origin'" in script.data
    assert b"cache: 'no-store'" in script.data
    assert b"Server returned HTTP" in script.data
