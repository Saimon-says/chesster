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
