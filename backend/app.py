import logging
import os
import sys

# Add project root to sys.path so backend imports resolve cleanly
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

from backend.config import Config
from backend.services.model_service import ModelService
from backend.services.history_service import HistoryService
from backend.routes.health import health_bp
from backend.routes.prediction import prediction_bp
from backend.routes.traffic import traffic_bp
from backend.routes.dashboard import dashboard_bp
from backend.routes.history import history_bp


def configure_logging():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )


def create_app():
    configure_logging()
    logger = logging.getLogger("aegisnet.app")

    app = Flask(__name__)
    app.config.from_object(Config)

    # Enable CORS for API endpoints
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Load ML models ONCE at app creation & ensure history DB is initialized
    with app.app_context():
        logger.info("Initializing AegisNet Flask application...")
        ModelService()
        HistoryService()

    # Register Blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(prediction_bp)
    app.register_blueprint(traffic_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(history_bp)

    @app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({"error": "Invalid request."}), 400

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({"error": "Method not allowed for this endpoint."}), 405

    @app.errorhandler(413)
    @app.errorhandler(RequestEntityTooLarge)
    def payload_too_large(e):
        limit_mb = Config.MAX_CONTENT_LENGTH // (1024 * 1024)
        return jsonify({"error": f"Uploaded file exceeds the {limit_mb} MB maximum size limit."}), 413

    @app.errorhandler(500)
    def internal_error(e):
        logger.exception("Unhandled internal server error")
        return jsonify({"error": "Internal server error."}), 500

    return app


app = create_app()

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5000))
    print(f"Starting AegisNet Backend API Server on http://127.0.0.1:{port}")
    app.run(host='0.0.0.0', port=port, debug=False)
