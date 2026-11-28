from flask import Blueprint, request, jsonify
from database.models import db, Category

categories_bp = Blueprint('categories', __name__)


@categories_bp.route('/', methods=['GET'])
def get_categories():
    type_filter = request.args.get('type')
    q = Category.query
    if type_filter:
        q = q.filter((Category.type == type_filter) | (Category.type == 'both'))
    cats = q.order_by(Category.name).all()
    return jsonify([c.to_dict() for c in cats])


@categories_bp.route('/', methods=['POST'])
def create_category():
    data = request.get_json()
    c = Category(
        name=data['name'],
        type=data['type'],
        color=data.get('color', '#10b981'),
        icon=data.get('icon', 'tag')
    )
    db.session.add(c)
    db.session.commit()
    return jsonify(c.to_dict()), 201


@categories_bp.route('/<int:cid>', methods=['PUT'])
def update_category(cid):
    c = Category.query.get_or_404(cid)
    data = request.get_json()
    if 'name' in data:
        c.name = data['name']
    if 'type' in data:
        c.type = data['type']
    if 'color' in data:
        c.color = data['color']
    if 'icon' in data:
        c.icon = data['icon']
    db.session.commit()
    return jsonify(c.to_dict())


@categories_bp.route('/<int:cid>', methods=['DELETE'])
def delete_category(cid):
    c = Category.query.get_or_404(cid)
    db.session.delete(c)
    db.session.commit()
    return jsonify({'message': 'Deleted'})
