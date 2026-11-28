from flask import Blueprint, jsonify
from analytics.adaptive_engine import AdaptiveEngine

adaptive_bp = Blueprint('adaptive', __name__)
engine = AdaptiveEngine()


@adaptive_bp.route('/insights', methods=['GET'])
def insights():
    result = engine.generate_insights()
    return jsonify(result)


@adaptive_bp.route('/alerts', methods=['GET'])
def alerts():
    result = engine.generate_alerts()
    return jsonify(result)


@adaptive_bp.route('/anomalies', methods=['GET'])
def anomalies():
    result = engine.detect_anomalies()
    return jsonify(result)
