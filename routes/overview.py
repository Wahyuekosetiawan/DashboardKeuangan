from flask import Blueprint, request, jsonify
from database.models import db, Transaction, Budget, Category
from sqlalchemy import func
from datetime import date, datetime, timedelta
import calendar

overview_bp = Blueprint('overview', __name__)


def get_period_dates(period='this_month'):
    today = date.today()
    if period == 'this_month':
        start = date(today.year, today.month, 1)
        end = today
    elif period == 'last_month':
        first = date(today.year, today.month, 1)
        end = first - timedelta(days=1)
        start = date(end.year, end.month, 1)
    elif period == 'last_3_months':
        end = today
        start = today - timedelta(days=90)
    elif period == 'last_6_months':
        end = today
        start = today - timedelta(days=180)
    elif period == 'this_year':
        start = date(today.year, 1, 1)
        end = today
    elif period == 'all':
        # ambil tanggal transaksi paling awal di DB
        from database.models import Transaction as Tx
        from sqlalchemy import func as sqlfunc
        earliest = db.session.query(sqlfunc.min(Tx.date)).scalar()
        start = earliest if earliest else date(today.year, 1, 1)
        end = today
    elif period == 'custom':
        return None, None
    else:
        start = date(today.year, today.month, 1)
        end = today
    return start, end


@overview_bp.route('/kpi', methods=['GET'])
def get_kpi():
    period = request.args.get('period', 'this_month')
    start, end = get_period_dates(period)
    if period == 'custom':
        start = datetime.strptime(request.args.get('start_date'), '%Y-%m-%d').date()
        end = datetime.strptime(request.args.get('end_date'), '%Y-%m-%d').date()

    # Current period
    q_income = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.type == 'income',
        Transaction.date >= start,
        Transaction.date <= end
    ).scalar() or 0

    q_expense = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.type == 'expense',
        Transaction.is_saving_deposit == False,
        Transaction.date >= start,
        Transaction.date <= end
    ).scalar() or 0

    # Previous period for comparison
    delta = (end - start).days + 1
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=delta - 1)

    prev_income = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.type == 'income',
        Transaction.date >= prev_start,
        Transaction.date <= prev_end
    ).scalar() or 0

    prev_expense = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.type == 'expense',
        Transaction.is_saving_deposit == False,
        Transaction.date >= prev_start,
        Transaction.date <= prev_end
    ).scalar() or 0

    # Total savings (all saving deposits)
    total_savings = db.session.query(func.sum(Transaction.amount)).filter(
        Transaction.type == 'expense',
        Transaction.is_saving_deposit == True,
        Transaction.date >= start,
        Transaction.date <= end
    ).scalar() or 0

    net_balance = q_income - q_expense - total_savings
    expense_ratio = (q_expense / q_income * 100) if q_income > 0 else 0

    def pct_change(current, prev):
        if prev == 0:
            return 100 if current > 0 else 0
        return round((current - prev) / prev * 100, 2)

    return jsonify({
        'income': round(q_income, 2),
        'expense': round(q_expense, 2),
        'net_balance': round(net_balance, 2),
        'savings': round(total_savings, 2),
        'expense_ratio': round(expense_ratio, 2),
        'income_change': pct_change(q_income, prev_income),
        'expense_change': pct_change(q_expense, prev_expense),
        'period': {'start': start.isoformat(), 'end': end.isoformat()}
    })


@overview_bp.route('/daily-trend', methods=['GET'])
def daily_trend():
    period = request.args.get('period', 'this_month')
    start, end = get_period_dates(period)
    if period == 'custom':
        start = datetime.strptime(request.args.get('start_date'), '%Y-%m-%d').date()
        end = datetime.strptime(request.args.get('end_date'), '%Y-%m-%d').date()

    rows = db.session.query(
        Transaction.date,
        Transaction.type,
        func.sum(Transaction.amount).label('total')
    ).filter(
        Transaction.date >= start,
        Transaction.date <= end,
        Transaction.is_saving_deposit == False
    ).group_by(Transaction.date, Transaction.type).order_by(Transaction.date).all()

    data = {}
    for row in rows:
        d = row.date.isoformat()
        if d not in data:
            data[d] = {'date': d, 'income': 0, 'expense': 0}
        data[d][row.type] = round(row.total, 2)

    # Fill gaps
    current = start
    while current <= end:
        d = current.isoformat()
        if d not in data:
            data[d] = {'date': d, 'income': 0, 'expense': 0}
        current += timedelta(days=1)

    return jsonify(sorted(data.values(), key=lambda x: x['date']))


@overview_bp.route('/category-expense', methods=['GET'])
def category_expense():
    period = request.args.get('period', 'this_month')
    start, end = get_period_dates(period)
    if period == 'custom':
        start = datetime.strptime(request.args.get('start_date'), '%Y-%m-%d').date()
        end = datetime.strptime(request.args.get('end_date'), '%Y-%m-%d').date()

    rows = db.session.query(
        Category.name,
        Category.color,
        func.sum(Transaction.amount).label('total')
    ).join(Transaction, Transaction.category_id == Category.id).filter(
        Transaction.type == 'expense',
        Transaction.is_saving_deposit == False,
        Transaction.date >= start,
        Transaction.date <= end
    ).group_by(Category.name, Category.color).order_by(func.sum(Transaction.amount).desc()).all()

    total = sum(r.total for r in rows)
    result = []
    for r in rows:
        result.append({
            'category': r.name,
            'color': r.color,
            'amount': round(r.total, 2),
            'percentage': round(r.total / total * 100, 2) if total > 0 else 0
        })
    return jsonify(result)


@overview_bp.route('/weekly-cashflow', methods=['GET'])
def weekly_cashflow():
    period = request.args.get('period', 'last_3_months')
    start, end = get_period_dates(period)

    rows = db.session.query(
        Transaction.date,
        Transaction.type,
        Transaction.amount
    ).filter(
        Transaction.date >= start,
        Transaction.date <= end,
        Transaction.is_saving_deposit == False
    ).all()

    weeks = {}
    for r in rows:
        iso = r.date.isocalendar()
        week_key = f"{iso[0]}-W{iso[1]:02d}"
        if week_key not in weeks:
            weeks[week_key] = {'week': week_key, 'income': 0, 'expense': 0}
        weeks[week_key][r.type] += r.amount

    result = sorted(weeks.values(), key=lambda x: x['week'])
    for w in result:
        w['income'] = round(w['income'], 2)
        w['expense'] = round(w['expense'], 2)
        w['net'] = round(w['income'] - w['expense'], 2)
    return jsonify(result[-12:])  # Last 12 weeks


@overview_bp.route('/top-expenses', methods=['GET'])
def top_expenses():
    period = request.args.get('period', 'this_month')
    start, end = get_period_dates(period)

    rows = Transaction.query.filter(
        Transaction.type == 'expense',
        Transaction.is_saving_deposit == False,
        Transaction.date >= start,
        Transaction.date <= end
    ).order_by(Transaction.amount.desc()).limit(5).all()

    return jsonify([t.to_dict() for t in rows])


@overview_bp.route('/monthly-performance', methods=['GET'])
def monthly_performance():
    today = date.today()
    result = []
    running_balance = 0

    for i in range(5, -1, -1):
        if today.month - i <= 0:
            year = today.year - 1
            month = today.month - i + 12
        else:
            year = today.year
            month = today.month - i

        start = date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end = date(year, month, min(last_day, today.day if (year == today.year and month == today.month) else last_day))

        income = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.type == 'income',
            Transaction.date >= start,
            Transaction.date <= end
        ).scalar() or 0

        expense = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.type == 'expense',
            Transaction.is_saving_deposit == False,
            Transaction.date >= start,
            Transaction.date <= end
        ).scalar() or 0

        savings = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.type == 'expense',
            Transaction.is_saving_deposit == True,
            Transaction.date >= start,
            Transaction.date <= end
        ).scalar() or 0

        running_balance += income - expense - savings
        result.append({
            'month': f"{year}-{month:02d}",
            'month_label': date(year, month, 1).strftime('%b %Y'),
            'income': round(income, 2),
            'expense': round(expense, 2),
            'savings': round(savings, 2),
            'net': round(income - expense - savings, 2),
            'balance': round(running_balance, 2)
        })

    return jsonify(result)


@overview_bp.route('/budget-vs-actual', methods=['GET'])
def budget_vs_actual():
    today = date.today()
    month = int(request.args.get('month', today.month))
    year = int(request.args.get('year', today.year))
    start = date(year, month, 1)
    last_day = calendar.monthrange(year, month)[1]
    end = date(year, month, last_day)

    budgets = Budget.query.filter_by(month=month, year=year).all()
    result = []
    for b in budgets:
        actual = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.type == 'expense',
            Transaction.is_saving_deposit == False,
            Transaction.category_id == b.category_id,
            Transaction.date >= start,
            Transaction.date <= end
        ).scalar() or 0
        result.append({
            'category': b.category.name if b.category else '',
            'color': b.category.color if b.category else '#10b981',
            'budget': b.amount,
            'actual': round(actual, 2),
            'variance': round(b.amount - actual, 2),
            'usage_pct': round(actual / b.amount * 100, 2) if b.amount > 0 else 0
        })
    result.sort(key=lambda x: x['actual'], reverse=True)
    return jsonify(result)
