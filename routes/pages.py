from flask import Blueprint, render_template

pages_bp = Blueprint('pages', __name__)

@pages_bp.route('/')
def index():
    return render_template('index.html')

@pages_bp.route('/transactions')
def transactions():
    return render_template('index.html')

@pages_bp.route('/reports')
def reports():
    return render_template('index.html')

@pages_bp.route('/saving-goals')
def saving_goals():
    return render_template('index.html')

@pages_bp.route('/predictive')
def predictive():
    return render_template('index.html')

@pages_bp.route('/optimization')
def optimization():
    return render_template('index.html')

@pages_bp.route('/adaptive')
def adaptive():
    return render_template('index.html')

@pages_bp.route('/data-management')
def data_management():
    return render_template('index.html')

@pages_bp.route('/settings')
def settings():
    return render_template('index.html')
