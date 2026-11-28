from flask import Blueprint, request, jsonify
from database.models import db, AppSettings, Budget, Category
from datetime import date

settings_bp = Blueprint('settings', __name__)


@settings_bp.route('/', methods=['GET'])
def get_settings():
    settings = AppSettings.query.all()
    return jsonify({s.key: s.value for s in settings})


@settings_bp.route('/', methods=['PUT'])
def update_settings():
    data = request.get_json()
    for key, value in data.items():
        s = AppSettings.query.filter_by(key=key).first()
        if s:
            s.value = str(value)
        else:
            s = AppSettings(key=key, value=str(value))
            db.session.add(s)
    db.session.commit()
    return jsonify({'message': 'Settings updated'})


@settings_bp.route('/budgets', methods=['GET'])
def get_budgets():
    today = date.today()
    month = int(request.args.get('month', today.month))
    year = int(request.args.get('year', today.year))
    budgets = Budget.query.filter_by(month=month, year=year).all()
    return jsonify([b.to_dict() for b in budgets])


@settings_bp.route('/budgets', methods=['POST'])
def upsert_budget():
    data = request.get_json()
    today = date.today()
    month = int(data.get('month', today.month))
    year = int(data.get('year', today.year))
    category_id = int(data['category_id'])
    amount = float(data['amount'])

    b = Budget.query.filter_by(category_id=category_id, month=month, year=year).first()
    if b:
        b.amount = amount
    else:
        b = Budget(category_id=category_id, amount=amount, month=month, year=year)
        db.session.add(b)
    db.session.commit()
    return jsonify(b.to_dict()), 201


@settings_bp.route('/budgets/<int:bid>', methods=['DELETE'])
def delete_budget(bid):
    b = Budget.query.get_or_404(bid)
    db.session.delete(b)
    db.session.commit()
    return jsonify({'message': 'Deleted'})
