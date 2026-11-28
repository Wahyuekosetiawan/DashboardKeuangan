from flask import Blueprint, request, jsonify
from database.models import db, Transaction, Category
from datetime import date, datetime

transactions_bp = Blueprint('transactions', __name__)


@transactions_bp.route('/', methods=['GET'])
def get_transactions():
    q = Transaction.query
    type_filter = request.args.get('type')
    category_id = request.args.get('category_id')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    search = request.args.get('search')
    sort_by = request.args.get('sort_by', 'date')
    sort_dir = request.args.get('sort_dir', 'desc')
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 50))

    if type_filter:
        q = q.filter(Transaction.type == type_filter)
    if category_id:
        q = q.filter(Transaction.category_id == int(category_id))
    if start_date:
        q = q.filter(Transaction.date >= datetime.strptime(start_date, '%Y-%m-%d').date())
    if end_date:
        q = q.filter(Transaction.date <= datetime.strptime(end_date, '%Y-%m-%d').date())
    if search:
        q = q.filter(Transaction.name.ilike(f'%{search}%'))

    if sort_by == 'amount':
        col = Transaction.amount
    elif sort_by == 'name':
        col = Transaction.name
    else:
        col = Transaction.date

    if sort_dir == 'asc':
        q = q.order_by(col.asc())
    else:
        q = q.order_by(col.desc())

    total = q.count()
    items = q.offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'transactions': [t.to_dict() for t in items],
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    })


@transactions_bp.route('/<int:tid>', methods=['GET'])
def get_transaction(tid):
    t = Transaction.query.get_or_404(tid)
    return jsonify(t.to_dict())


@transactions_bp.route('/', methods=['POST'])
def create_transaction():
    data = request.get_json()
    t = Transaction(
        date=datetime.strptime(data['date'], '%Y-%m-%d').date(),
        name=data['name'],
        type=data['type'],
        category_id=int(data['category_id']),
        amount=float(data['amount']),
        payment_method=data.get('payment_method', 'Cash'),
        notes=data.get('notes', ''),
        is_saving_deposit=data.get('is_saving_deposit', False)
    )
    db.session.add(t)
    db.session.commit()
    return jsonify(t.to_dict()), 201


@transactions_bp.route('/<int:tid>', methods=['PUT'])
def update_transaction(tid):
    t = Transaction.query.get_or_404(tid)
    data = request.get_json()
    if 'date' in data:
        t.date = datetime.strptime(data['date'], '%Y-%m-%d').date()
    if 'name' in data:
        t.name = data['name']
    if 'type' in data:
        t.type = data['type']
    if 'category_id' in data:
        t.category_id = int(data['category_id'])
    if 'amount' in data:
        t.amount = float(data['amount'])
    if 'payment_method' in data:
        t.payment_method = data['payment_method']
    if 'notes' in data:
        t.notes = data['notes']
    if 'is_saving_deposit' in data:
        t.is_saving_deposit = data['is_saving_deposit']
    db.session.commit()
    return jsonify(t.to_dict())


@transactions_bp.route('/<int:tid>', methods=['DELETE'])
def delete_transaction(tid):
    t = Transaction.query.get_or_404(tid)
    db.session.delete(t)
    db.session.commit()
    return jsonify({'message': 'Deleted'})


@transactions_bp.route('/bulk-delete', methods=['POST'])
def bulk_delete():
    data = request.get_json()
    ids = data.get('ids', [])
    Transaction.query.filter(Transaction.id.in_(ids)).delete(synchronize_session=False)
    db.session.commit()
    return jsonify({'message': f'Deleted {len(ids)} transactions'})
