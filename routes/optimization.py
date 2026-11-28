from flask import Blueprint, request, jsonify
from analytics.optimization_engine import OptimizationEngine

optimization_bp = Blueprint('optimization', __name__)
engine = OptimizationEngine()


@optimization_bp.route('/analysis', methods=['GET'])
def analysis():
    result = engine.analyze()
    return jsonify(result)


@optimization_bp.route('/scenarios', methods=['GET'])
def scenarios():
    result = engine.generate_scenarios()
    return jsonify(result)


@optimization_bp.route('/budget-recommendation', methods=['GET'])
def budget_recommendation():
    result = engine.recommend_budget()
    return jsonify(result)
