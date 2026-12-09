import logging
from flask import Blueprint, jsonify
from backend.services.traffic_service import TrafficService

logger = logging.getLogger("aegisnet.traffic")
traffic_bp = Blueprint('traffic', __name__)

@traffic_bp.route('/api/traffic/predict', methods=['GET', 'POST'])
def predict_traffic():
    try:
        traffic_service = TrafficService()
        forecast = traffic_service.get_traffic_forecast()
        return jsonify(forecast), 200
    except FileNotFoundError:
        logger.error("Traffic time-series dataset missing")
        return jsonify({"error": "Traffic time-series dataset is currently unavailable."}), 404
    except Exception:
        logger.exception("Failed to generate traffic forecast")
        return jsonify({"error": "Failed to generate network traffic forecast."}), 500
