from flask import Blueprint, request, jsonify, send_file
from database.models import db, Transaction, Category
from sqlalchemy import func
from datetime import date, datetime, timedelta
import io
import calendar

reports_bp = Blueprint('reports', __name__)


@reports_bp.route('/summary', methods=['GET'])
def summary():
    year = int(request.args.get('year', date.today().year))
    months_data = []
    for m in range(1, 13):
        start = date(year, m, 1)
        last_day = calendar.monthrange(year, m)[1]
        end = date(year, m, last_day)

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

        months_data.append({
            'month': m,
            'month_label': date(year, m, 1).strftime('%B'),
            'income': round(income, 2),
            'expense': round(expense, 2),
            'savings': round(savings, 2),
            'net': round(income - expense - savings, 2)
        })

    return jsonify({'year': year, 'months': months_data})


@reports_bp.route('/export/xlsx', methods=['GET'])
def export_xlsx():
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment
    start = request.args.get('start_date')
    end = request.args.get('end_date')

    q = Transaction.query
    if start:
        q = q.filter(Transaction.date >= datetime.strptime(start, '%Y-%m-%d').date())
    if end:
        q = q.filter(Transaction.date <= datetime.strptime(end, '%Y-%m-%d').date())
    q = q.order_by(Transaction.date.desc())
    transactions = q.all()

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Transactions'

    header_fill = PatternFill(start_color='0D1B2A', end_color='0D1B2A', fill_type='solid')
    header_font = Font(color='10B981', bold=True)

    headers = ['ID', 'Date', 'Name', 'Type', 'Category', 'Amount', 'Payment Method', 'Notes']
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal='center')

    for row, t in enumerate(transactions, 2):
        ws.cell(row=row, column=1, value=t.id)
        ws.cell(row=row, column=2, value=t.date.isoformat())
        ws.cell(row=row, column=3, value=t.name)
        ws.cell(row=row, column=4, value=t.type)
        ws.cell(row=row, column=5, value=t.category_ref.name if t.category_ref else '')
        ws.cell(row=row, column=6, value=t.amount)
        ws.cell(row=row, column=7, value=t.payment_method)
        ws.cell(row=row, column=8, value=t.notes)

    for col in ws.columns:
        max_len = max(len(str(cell.value or '')) for cell in col)
        ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 40)

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return send_file(output, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                     as_attachment=True, download_name='finsight_transactions.xlsx')


@reports_bp.route('/export/csv', methods=['GET'])
def export_csv():
    import csv
    start = request.args.get('start_date')
    end = request.args.get('end_date')

    q = Transaction.query
    if start:
        q = q.filter(Transaction.date >= datetime.strptime(start, '%Y-%m-%d').date())
    if end:
        q = q.filter(Transaction.date <= datetime.strptime(end, '%Y-%m-%d').date())
    transactions = q.order_by(Transaction.date.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['ID', 'Date', 'Name', 'Type', 'Category', 'Amount', 'Payment Method', 'Notes'])
    for t in transactions:
        writer.writerow([t.id, t.date.isoformat(), t.name, t.type,
                         t.category_ref.name if t.category_ref else '',
                         t.amount, t.payment_method, t.notes])

    output.seek(0)
    return send_file(io.BytesIO(output.getvalue().encode('utf-8')),
                     mimetype='text/csv', as_attachment=True, download_name='finsight_transactions.csv')


@reports_bp.route('/template/xlsx', methods=['GET'])
def template_xlsx():
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Transactions'
    ws.append(['Date', 'Name', 'Type', 'Category', 'Amount', 'Payment Method', 'Notes'])
    ws.append(['2024-01-15', 'Salary', 'income', 'Salary', '5500000', 'Bank Transfer', 'Monthly salary'])
    ws.append(['2024-01-16', 'Grocery', 'expense', 'Food & Dining', '150000', 'Cash', ''])

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return send_file(output, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                     as_attachment=True, download_name='finsight_template.xlsx')


@reports_bp.route('/template/csv', methods=['GET'])
def template_csv():
    csv_content = "Date,Name,Type,Category,Amount,Payment Method,Notes\n"
    csv_content += "2024-01-15,Salary,income,Salary,5500000,Bank Transfer,Monthly salary\n"
    csv_content += "2024-01-16,Grocery,expense,Food & Dining,150000,Cash,\n"
    return send_file(io.BytesIO(csv_content.encode('utf-8')),
                     mimetype='text/csv', as_attachment=True, download_name='finsight_template.csv')
