"""
Loop backend application factory.
"""
import os
from flask import Flask, jsonify
from flask_cors import CORS

from .config import get_config
from .extensions import db, bcrypt, cache
from .auth import auth_bp



def create_app(config_name: str | None = None) -> Flask:
    app = Flask(__name__)
    app.config.from_object(get_config(config_name))

    # API Request caching
    # Simple cache stores results in flask memory, timeout default set to 1 hr
    app.config["CACHE_TYPE"] = "SimpleCache"
    app.config["CACHE_DEFAULT_TIMEOUT"] = 3600

    # --- Extensions ---
    db.init_app(app)
    bcrypt.init_app(app)
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
    )
    cache.init_app(app)

    # --- Blueprints ---
    app.register_blueprint(auth_bp, url_prefix="/api/auth")

    from .places import places_bp
    app.register_blueprint(places_bp, url_prefix="/api/places")

    
    from .reviews import reviews_bp
    app.register_blueprint(reviews_bp, url_prefix="/api")


    from .lists import lists_bp
    app.register_blueprint(lists_bp, url_prefix = "/api")

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"}), 200

    @app.errorhandler(404)
    def not_found(_e):
        return jsonify({"error": "not_found", "message": "Resource not found."}), 404

    @app.errorhandler(500)
    def server_error(_e):
        return jsonify({"error": "server_error", "message": "Something went wrong."}), 500

    return app
