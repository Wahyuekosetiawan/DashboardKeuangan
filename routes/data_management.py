from flask import Blueprint, request, jsonify, current_app
from database.models import db, Transaction, Category
from datetime import datetime
import os
import pandas as pd

data_management_bp = Blueprint('data_management', __name__)

ALLOWED_EXTENSIONS = {'xlsx', 'csv'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@data_management_bp.route('/upload/preview', methods=['POST'])
def preview_upload():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if not file.filename or not allowed_file(file.filename):
        return jsonify({'error': 'Invalid file type. Only .xlsx and .csv allowed.'}), 400

    ext = file.filename.rsplit('.', 1)[1].lower()
    try:
        if ext == 'xlsx':
            df = pd.read_excel(file, engine='openpyxl')
        else:
            df = pd.read_csv(file)
    except Exception as e:
        return jsonify({'error': f'Could not read file: {str(e)}'}), 400

    df.columns = [str(c).strip() for c in df.columns]
    preview = df.head(10).fillna('').to_dict(orient='records')
    return jsonify({
        'columns': list(df.columns),
        'preview': preview,
        'total_rows': len(df)
    })


@data_management_bp.route('/upload/import', methods=['POST'])
def import_data():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if not file.filename or not allowed_file(file.filename):
        return jsonify({'error': 'Invalid file type'}), 400

    column_map = request.form.to_dict()
    ext = file.filename.rsplit('.', 1)[1].lower()

    try:
        if ext == 'xlsx':
            df = pd.read_excel(file, engine='openpyxl')
        else:
            df = pd.read_csv(file)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

    df.columns = [str(c).strip() for c in df.columns]

    # Map columns
    col_date = column_map.get('date', 'Date')
    col_name = column_map.get('name', 'Name')
    col_type = column_map.get('type', 'Type')
    col_category = column_map.get('category', 'Category')
    col_amount = column_map.get('amount', 'Amount')
    col_payment = column_map.get('payment_method', 'Payment Method')
    col_notes = column_map.get('notes', 'Notes')

    imported = 0
    skipped = 0
    errors = []

    categories = {c.name.lower(): c for c in Category.query.all()}

    # Mapping nilai tipe dari berbagai bahasa/format
    TYPE_MAP = {
        'income': 'income', 'expense': 'expense',
        'pemasukan': 'income', 'pengeluaran': 'expense',
        'in': 'income', 'out': 'expense',
        'kredit': 'income', 'debit': 'expense',
        'credit': 'income', 'debit': 'expense',
        'masuk': 'income', 'keluar': 'expense',
    }

    for idx, row in df.iterrows():
        try:
            raw_date = row.get(col_date, '')
            raw_name = str(row.get(col_name, '')).strip()
            raw_type = str(row.get(col_type, '')).strip().lower()
            raw_cat = str(row.get(col_category, '')).strip()
            raw_payment = str(row.get(col_payment, 'Cash')).strip() if col_payment in df.columns else 'Cash'
            raw_notes = str(row.get(col_notes, '')).strip() if col_notes in df.columns else ''

            # Skip baris header duplikat atau kosong
            if not raw_name or raw_name.lower() in ('name', 'judul', 'nama', 'nan', ''):
                skipped += 1
                continue

            # Normalisasi tipe
            normalized_type = TYPE_MAP.get(raw_type, '')

            # Fallback: cek dari kolom jumlah_bertanda jika ada
            if not normalized_type:
                signed_col = None
                for candidate in ['jumlah_bertanda', 'signed_amount', 'amount_signed']:
                    if candidate in df.columns:
                        signed_col = candidate
                        break
                if signed_col:
                    try:
                        signed_val = float(str(row.get(signed_col, 0)).replace(',', ''))
                        normalized_type = 'income' if signed_val >= 0 else 'expense'
                    except Exception:
                        pass

            # Fallback: cek dari nilai amount (positif = income, negatif = expense)
            if not normalized_type:
                raw_amount_check = row.get(col_amount, 0)
                try:
                    val = float(str(raw_amount_check).replace(',', '').replace('Rp', ''))
                    normalized_type = 'income' if val >= 0 else 'expense'
                except Exception:
                    pass

            if not normalized_type:
                skipped += 1
                errors.append(f"Row {idx+2}: Unrecognized type '{raw_type}'")
                continue

            # Skip hanya jenis Transfer & Koreksi murni
            if raw_type in ('transfer & koreksi', 'transfer'):
                skipped += 1
                continue
            raw_cat_lower = raw_cat.lower()
            if raw_cat_lower in ('koreksi saldo',):
                skipped += 1
                continue

            # Parse date
            if isinstance(raw_date, str):
                for fmt in ('%Y-%m-%d', '%d/%m/%Y', '%m/%d/%Y', '%d-%m-%Y', '%Y/%m/%d'):
                    try:
                        parsed_date = datetime.strptime(raw_date.strip(), fmt).date()
                        break
                    except ValueError:
                        continue
                else:
                    skipped += 1
                    errors.append(f"Row {idx+2}: Invalid date '{raw_date}'")
                    continue
            else:
                try:
                    parsed_date = pd.to_datetime(raw_date).date()
                except Exception:
                    skipped += 1
                    continue

            # Amount — ambil nilai absolut (tipe sudah ditentukan dari kolom type/signed)
            raw_amount = row.get(col_amount, 0)
            try:
                amount = abs(float(str(raw_amount).replace(',', '').replace('Rp', '').strip()))
            except Exception:
                skipped += 1
                continue

            if amount <= 0:
                skipped += 1
                continue

            # Category — buat otomatis jika belum ada
            if not raw_cat or raw_cat.lower() in ('nan', ''):
                raw_cat = normalized_type.capitalize()
            cat = categories.get(raw_cat.lower())
            if not cat:
                cat_type = 'income' if normalized_type == 'income' else 'expense'
                cat = Category(name=raw_cat, type=cat_type, color='#6366f1', icon='tag')
                db.session.add(cat)
                db.session.flush()
                categories[raw_cat.lower()] = cat

            # Duplicate check
            existing = Transaction.query.filter_by(
                date=parsed_date, name=raw_name, amount=amount, type=normalized_type
            ).first()
            if existing:
                skipped += 1
                continue

            t = Transaction(
                date=parsed_date,
                name=raw_name,
                type=normalized_type,
                category_id=cat.id,
                amount=amount,
                payment_method=raw_payment if raw_payment not in ('nan', '') else 'Cash',
                notes=raw_notes if raw_notes not in ('nan', '') else ''
            )
            db.session.add(t)
            imported += 1

        except Exception as e:
            errors.append(f"Row {idx+2}: {str(e)}")
            skipped += 1

    db.session.commit()
    return jsonify({
        'imported': imported,
        'skipped': skipped,
        'errors': errors[:20]  # Cap error list
    })


@data_management_bp.route('/clear-demo', methods=['POST'])
def clear_demo():
    Transaction.query.delete()
    db.session.commit()
    return jsonify({'message': 'All transactions cleared'})


@data_management_bp.route('/stats', methods=['GET'])
def stats():
    from database.models import SavingGoal, SavingDeposit, Budget
    return jsonify({
        'transactions': Transaction.query.count(),
        'categories': Category.query.count(),
        'saving_goals': SavingGoal.query.count(),
        'saving_deposits': SavingDeposit.query.count(),
        'budgets': Budget.query.count(),
    })
