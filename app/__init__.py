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

    @app.after_request
    def disable_page_cache(response):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response

    from .routes import register_routes

    register_routes(app)
    return app
