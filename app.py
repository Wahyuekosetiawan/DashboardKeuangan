from flask import Flask
from flask_cors import CORS
from database.models import db
from routes.transactions import transactions_bp
from routes.overview import overview_bp
from routes.saving_goals import saving_goals_bp
from routes.predictive import predictive_bp
from routes.optimization import optimization_bp
from routes.adaptive import adaptive_bp
from routes.data_management import data_management_bp
from routes.reports import reports_bp
from routes.settings import settings_bp
from routes.categories import categories_bp
import os

app = Flask(__name__, static_folder='frontend/static', template_folder='frontend/templates')
CORS(app)

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(BASE_DIR, 'database', 'finsight.db')}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'finsight-secret-key-2024'
app.config['UPLOAD_FOLDER'] = os.path.join(BASE_DIR, 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, 'database'), exist_ok=True)

db.init_app(app)

app.register_blueprint(transactions_bp, url_prefix='/api/transactions')
app.register_blueprint(overview_bp, url_prefix='/api/overview')
app.register_blueprint(saving_goals_bp, url_prefix='/api/saving-goals')
app.register_blueprint(predictive_bp, url_prefix='/api/predictive')
app.register_blueprint(optimization_bp, url_prefix='/api/optimization')
app.register_blueprint(adaptive_bp, url_prefix='/api/adaptive')
app.register_blueprint(data_management_bp, url_prefix='/api/data')
app.register_blueprint(reports_bp, url_prefix='/api/reports')
app.register_blueprint(settings_bp, url_prefix='/api/settings')
app.register_blueprint(categories_bp, url_prefix='/api/categories')

from routes.pages import pages_bp
app.register_blueprint(pages_bp)

with app.app_context():
    db.create_all()
    from database.seed import seed_demo_data
    seed_demo_data()

if __name__ == '__main__':
    app.run(debug=True, port=5000)
