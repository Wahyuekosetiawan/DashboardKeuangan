from flask import Blueprint, request, jsonify
from database.models import db, SavingGoal, SavingDeposit
from datetime import date, datetime
import math

saving_goals_bp = Blueprint('saving_goals', __name__)


def calculate_estimate(goal):
    deposits = SavingDeposit.query.filter_by(goal_id=goal.id).order_by(SavingDeposit.date).all()
    if len(deposits) < 2:
        return None, None

    # Calculate average monthly deposit
    amounts = [d.amount for d in deposits]
    avg_deposit = sum(amounts) / len(amounts)

    remaining = goal.target_amount - goal.current_amount
    if avg_deposit <= 0 or remaining <= 0:
        return None, None

    # Estimate months needed
    months_needed = remaining / avg_deposit
    today = date.today()
    est_year = today.year + (today.month + math.ceil(months_needed) - 1) // 12
    est_month = (today.month + math.ceil(months_needed) - 1) % 12 + 1
    est_date = date(est_year, est_month, 1)

    return round(avg_deposit, 2), est_date.isoformat()


@saving_goals_bp.route('/', methods=['GET'])
def get_goals():
    goals = SavingGoal.query.all()
    result = []
    for g in goals:
        d = g.to_dict()
        avg_dep, est_date = calculate_estimate(g)
        d['avg_deposit'] = avg_dep
        d['estimated_date'] = est_date
        d['deposit_count'] = SavingDeposit.query.filter_by(goal_id=g.id).count()
        result.append(d)
    return jsonify(result)


@saving_goals_bp.route('/<int:gid>', methods=['GET'])
def get_goal(gid):
    g = SavingGoal.query.get_or_404(gid)
    d = g.to_dict()
    avg_dep, est_date = calculate_estimate(g)
    d['avg_deposit'] = avg_dep
    d['estimated_date'] = est_date
    deposits = SavingDeposit.query.filter_by(goal_id=gid).order_by(SavingDeposit.date.desc()).all()
    d['deposits'] = [dep.to_dict() for dep in deposits]
    return jsonify(d)


@saving_goals_bp.route('/', methods=['POST'])
def create_goal():
    data = request.get_json()
    target_date = None
    if data.get('target_date'):
        target_date = datetime.strptime(data['target_date'], '%Y-%m-%d').date()
    g = SavingGoal(
        name=data['name'],
        target_amount=float(data['target_amount']),
        current_amount=float(data.get('initial_amount', 0)),
        initial_amount=float(data.get('initial_amount', 0)),
        target_date=target_date,
        is_active=True
    )
    db.session.add(g)
    db.session.commit()
    return jsonify(g.to_dict()), 201


@saving_goals_bp.route('/<int:gid>', methods=['PUT'])
def update_goal(gid):
    g = SavingGoal.query.get_or_404(gid)
    data = request.get_json()
    if 'name' in data:
        g.name = data['name']
    if 'target_amount' in data:
        g.target_amount = float(data['target_amount'])
    if 'target_date' in data and data['target_date']:
        g.target_date = datetime.strptime(data['target_date'], '%Y-%m-%d').date()
    if 'is_active' in data:
        g.is_active = data['is_active']
    db.session.commit()
    return jsonify(g.to_dict())


@saving_goals_bp.route('/<int:gid>/deposit', methods=['POST'])
def add_deposit(gid):
    g = SavingGoal.query.get_or_404(gid)
    data = request.get_json()
    amount = float(data['amount'])
    dep = SavingDeposit(
        goal_id=gid,
        amount=amount,
        date=datetime.strptime(data['date'], '%Y-%m-%d').date(),
        notes=data.get('notes', '')
    )
    g.current_amount += amount
    db.session.add(dep)
    db.session.commit()
    return jsonify(dep.to_dict()), 201


@saving_goals_bp.route('/deposits/<int:did>', methods=['DELETE'])
def delete_deposit(did):
    dep = SavingDeposit.query.get_or_404(did)
    goal = SavingGoal.query.get(dep.goal_id)
    if goal:
        goal.current_amount = max(0, goal.current_amount - dep.amount)
    db.session.delete(dep)
    db.session.commit()
    return jsonify({'message': 'Deleted'})


@saving_goals_bp.route('/<int:gid>/simulation', methods=['GET'])
def simulate(gid):
    g = SavingGoal.query.get_or_404(gid)
    weekly = float(request.args.get('weekly', 0))
    monthly = float(request.args.get('monthly', 0))

    remaining = g.target_amount - g.current_amount
    result = {}

    if weekly > 0:
        weeks = math.ceil(remaining / weekly)
        result['weekly'] = {
            'deposit': weekly,
            'weeks_needed': weeks,
            'months_needed': round(weeks / 4.33, 1)
        }

    if monthly > 0:
        months = math.ceil(remaining / monthly)
        result['monthly'] = {
            'deposit': monthly,
            'months_needed': months
        }

    result['remaining'] = remaining
    result['current'] = g.current_amount
    result['target'] = g.target_amount
    return jsonify(result)


@saving_goals_bp.route('/<int:gid>/history-chart', methods=['GET'])
def history_chart(gid):
    deposits = SavingDeposit.query.filter_by(goal_id=gid).order_by(SavingDeposit.date).all()
    g = SavingGoal.query.get_or_404(gid)

    running = g.initial_amount
    chart_data = [{'date': g.created_at.date().isoformat(), 'amount': running, 'deposit': 0}]
    for d in deposits:
        running += d.amount
        chart_data.append({'date': d.date.isoformat(), 'amount': running, 'deposit': d.amount})

    return jsonify({'chart': chart_data, 'target': g.target_amount})
