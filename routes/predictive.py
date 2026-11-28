from flask import Blueprint, request, jsonify
from analytics.predictive_engine import PredictiveEngine

predictive_bp = Blueprint('predictive', __name__)
engine = PredictiveEngine()


@predictive_bp.route('/forecast', methods=['GET'])
def forecast():
    horizon = int(request.args.get('horizon', 3))
    method = request.args.get('method', 'auto')
    result = engine.forecast_all(horizon=horizon, method=method)
    return jsonify(result)


@predictive_bp.route('/income', methods=['GET'])
def forecast_income():
    horizon = int(request.args.get('horizon', 3))
    result = engine.forecast_income(horizon=horizon)
    return jsonify(result)


@predictive_bp.route('/expense', methods=['GET'])
def forecast_expense():
    horizon = int(request.args.get('horizon', 3))
    result = engine.forecast_expense(horizon=horizon)
    return jsonify(result)


@predictive_bp.route('/balance', methods=['GET'])
def forecast_balance():
    horizon = int(request.args.get('horizon', 3))
    result = engine.forecast_balance(horizon=horizon)
    return jsonify(result)


@predictive_bp.route('/saving-goal/<int:goal_id>', methods=['GET'])
def forecast_saving(goal_id):
    result = engine.forecast_saving_goal(goal_id)
    return jsonify(result)

@predictive_bp.route('/compare/<tipe>', methods=['GET'])
def compare(tipe):
    if tipe not in ('income', 'expense'):
        return jsonify({'status': 'error', 'message': 'tipe harus income atau expense'}), 400
    horizon = request.args.get('horizon', 3, type=int)
    return jsonify(engine.compare_methods(tipe, horizon))
