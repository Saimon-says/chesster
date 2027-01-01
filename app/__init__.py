from flask import Flask


def create_app(test_config=None):
    """Create and configure the Flask application."""
    app = Flask(__name__)

    app.config.from_mapping(
        SECRET_KEY="development-only",
        JSON_SORT_KEYS=False,
    )

    if test_config:
        app.config.update(test_config)

    from .routes import register_routes

    register_routes(app)
    return app
