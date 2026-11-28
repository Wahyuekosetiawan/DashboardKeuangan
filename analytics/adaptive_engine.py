import numpy as np
import pandas as pd
from database.models import db, Transaction, Category, SavingGoal, SavingDeposit
from sqlalchemy import func
from datetime import date, timedelta
import calendar


class AdaptiveEngine:

    def _monthly_total(self, type_filter, year, month, is_saving=False):
        start = date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end = date(year, month, last_day)
        total = db.session.query(func.sum(Transaction.amount)).filter(
            Transaction.type == type_filter,
            Transaction.is_saving_deposit == is_saving,
            Transaction.date >= start,
            Transaction.date <= end
        ).scalar() or 0
        return float(total)

    def _category_total(self, cat_name, year, month):
        start = date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end = date(year, month, last_day)
        total = db.session.query(func.sum(Transaction.amount)).join(
            Category, Category.id == Transaction.category_id
        ).filter(
            Category.name == cat_name,
            Transaction.type == 'expense',
            Transaction.is_saving_deposit == False,
            Transaction.date >= start,
            Transaction.date <= end
        ).scalar() or 0
        return float(total)

    def _get_prev_month(self, year, month, offset=1):
        m = month - offset
        y = year
        while m <= 0:
            m += 12
            y -= 1
        return y, m

    def detect_anomalies(self):
        today = date.today()
        cur_y, cur_m = today.year, today.month
        prev_y, prev_m = self._get_prev_month(cur_y, cur_m, 1)
        prev2_y, prev2_m = self._get_prev_month(cur_y, cur_m, 2)
        prev3_y, prev3_m = self._get_prev_month(cur_y, cur_m, 3)

        cats = Category.query.filter_by(type='expense').all()
        anomalies = []

        for cat in cats:
            cur = self._category_total(cat.name, cur_y, cur_m)
            prev = self._category_total(cat.name, prev_y, prev_m)
            p2 = self._category_total(cat.name, prev2_y, prev2_m)
            p3 = self._category_total(cat.name, prev3_y, prev3_m)

            avg_3m = np.mean([prev, p2, p3]) if any([prev, p2, p3]) else 0
            if avg_3m > 0 and cur > avg_3m * 1.3:
                pct = round((cur - avg_3m) / avg_3m * 100, 1)
                anomalies.append({
                    'category': cat.name,
                    'color': cat.color,
                    'current': round(cur, 2),
                    'avg_3m': round(avg_3m, 2),
                    'increase_pct': pct,
                    'severity': 'high' if pct > 50 else 'medium'
                })

        anomalies.sort(key=lambda x: x['increase_pct'], reverse=True)
        return anomalies

    def generate_alerts(self):
        today = date.today()
        cur_y, cur_m = today.year, today.month
        prev_y, prev_m = self._get_prev_month(cur_y, cur_m, 1)

        alerts = []

        # Income alert
        cur_income = self._monthly_total('income', cur_y, cur_m)
        prev_income = self._monthly_total('income', prev_y, prev_m)
        if prev_income > 0 and cur_income < prev_income * 0.85:
            pct = round((prev_income - cur_income) / prev_income * 100, 1)
            alerts.append({
                'type': 'warning',
                'icon': 'trending-down',
                'title': 'Penurunan Pemasukan',
                'message': f'Pemasukan bulan ini turun {pct}% dibanding bulan lalu.',
                'severity': 'high'
            })

        # Expense alert
        cur_expense = self._monthly_total('expense', cur_y, cur_m)
        prev_expense = self._monthly_total('expense', prev_y, prev_m)
        if prev_expense > 0 and cur_expense > prev_expense * 1.2:
            pct = round((cur_expense - prev_expense) / prev_expense * 100, 1)
            alerts.append({
                'type': 'danger',
                'icon': 'alert-triangle',
                'title': 'Pengeluaran Meningkat Signifikan',
                'message': f'Pengeluaran bulan ini naik {pct}% dibanding bulan lalu.',
                'severity': 'high'
            })

        # Balance alert
        net = cur_income - cur_expense
        if net < 0:
            alerts.append({
                'type': 'danger',
                'icon': 'x-circle',
                'title': 'Pengeluaran Melebihi Pemasukan',
                'message': f'Defisit saldo sebesar Rp {abs(net):,.0f} bulan ini.',
                'severity': 'critical'
            })

        # Anomaly alerts
        anomalies = self.detect_anomalies()
        for a in anomalies[:3]:
            alerts.append({
                'type': 'warning',
                'icon': 'pie-chart',
                'title': f'Lonjakan Pengeluaran: {a["category"]}',
                'message': f'Pengeluaran {a["category"]} naik {a["increase_pct"]}% dari rata-rata 3 bulan terakhir.',
                'severity': a['severity']
            })

        # Saving goal alert
        goal = SavingGoal.query.filter_by(is_active=True).first()
        if goal and goal.target_date:
            today_d = date.today()
            days_left = (goal.target_date - today_d).days
            if days_left < 60 and goal.current_amount < goal.target_amount * 0.7:
                pct_done = round(goal.current_amount / goal.target_amount * 100, 1)
                alerts.append({
                    'type': 'info',
                    'icon': 'watch',
                    'title': 'Target Smartwatch Butuh Perhatian',
                    'message': f'Target tanggal {goal.target_date.isoformat()} dalam {days_left} hari. Progres saat ini {pct_done}%.',
                    'severity': 'medium'
                })

        return {'alerts': alerts, 'count': len(alerts)}

    def generate_insights(self):
        today = date.today()
        cur_y, cur_m = today.year, today.month
        prev_y, prev_m = self._get_prev_month(cur_y, cur_m, 1)

        insights = []

        cur_income = self._monthly_total('income', cur_y, cur_m)
        prev_income = self._monthly_total('income', prev_y, prev_m)
        cur_expense = self._monthly_total('expense', cur_y, cur_m)
        prev_expense = self._monthly_total('expense', prev_y, prev_m)

        # Income trend
        if prev_income > 0:
            inc_change = (cur_income - prev_income) / prev_income * 100
            if inc_change > 5:
                insights.append({
                    'type': 'positive',
                    'icon': 'trending-up',
                    'title': 'Pemasukan Meningkat',
                    'body': f'Pemasukan bulan ini sebesar Rp {cur_income:,.0f}, naik {inc_change:.1f}% dari bulan lalu.',
                    'action': 'Alokasikan kenaikan pemasukan ke tabungan untuk mempercepat target.'
                })
            elif inc_change < -5:
                insights.append({
                    'type': 'negative',
                    'icon': 'trending-down',
                    'title': 'Pemasukan Menurun',
                    'body': f'Pemasukan turun {abs(inc_change):.1f}% dari bulan lalu. Pertimbangkan sumber penghasilan tambahan.',
                    'action': 'Kurangi pengeluaran tidak esensial dan cari freelance project.'
                })

        # Expense pattern
        exp_ratio = cur_expense / cur_income * 100 if cur_income > 0 else 0
        if exp_ratio > 80:
            insights.append({
                'type': 'negative',
                'icon': 'alert-circle',
                'title': 'Rasio Pengeluaran Tinggi',
                'body': f'Pengeluaran mencapai {exp_ratio:.1f}% dari pemasukan. Idealnya di bawah 70%.',
                'action': 'Review pengeluaran di kategori hiburan, belanja, dan makan agar lebih terkontrol.'
            })
        elif exp_ratio < 60:
            insights.append({
                'type': 'positive',
                'icon': 'check-circle',
                'title': 'Pengelolaan Keuangan Baik',
                'body': f'Pengeluaran hanya {exp_ratio:.1f}% dari pemasukan. Kamu berhasil mengendalikan keuangan.',
                'action': 'Pertahankan pola ini dan tingkatkan porsi tabungan.'
            })

        # Category insights
        rows = db.session.query(
            Category.name, Category.color,
            func.sum(Transaction.amount).label('total')
        ).join(Transaction, Transaction.category_id == Category.id).filter(
            Transaction.type == 'expense',
            Transaction.is_saving_deposit == False,
            Transaction.date >= date(cur_y, cur_m, 1),
            Transaction.date <= today
        ).group_by(Category.name, Category.color).order_by(
            func.sum(Transaction.amount).desc()
        ).limit(1).first()

        if rows:
            insights.append({
                'type': 'info',
                'icon': 'pie-chart',
                'title': f'Pengeluaran Terbesar: {rows.name}',
                'body': f'Kategori {rows.name} menghabiskan Rp {rows.total:,.0f} bulan ini.',
                'action': f'Periksa apakah pengeluaran {rows.name} sesuai dengan anggaran yang ditetapkan.'
            })

        # Saving goal progress
        goal = SavingGoal.query.filter_by(is_active=True).first()
        if goal:
            pct = goal.current_amount / goal.target_amount * 100 if goal.target_amount > 0 else 0
            remaining = goal.target_amount - goal.current_amount
            insights.append({
                'type': 'info',
                'icon': 'target',
                'title': f'Target Tabungan: {goal.name}',
                'body': f'Progres tabungan {pct:.1f}%. Sisa yang dibutuhkan Rp {remaining:,.0f}.',
                'action': 'Tambahkan setoran rutin untuk mencapai target lebih cepat.'
            })

        # Anomaly insights
        anomalies = self.detect_anomalies()
        for a in anomalies[:2]:
            insights.append({
                'type': 'warning',
                'icon': 'zap',
                'title': f'Anomali Pengeluaran: {a["category"]}',
                'body': f'Pengeluaran {a["category"]} bulan ini Rp {a["current"]:,.0f}, '
                        f'naik {a["increase_pct"]}% dari rata-rata 3 bulan terakhir.',
                'action': f'Tinjau transaksi {a["category"]} dan kurangi jika memungkinkan.'
            })

        return {
            'insights': insights,
            'generated_at': today.isoformat(),
            'summary': {
                'cur_income': round(cur_income, 2),
                'cur_expense': round(cur_expense, 2),
                'expense_ratio': round(exp_ratio, 2),
                'net': round(cur_income - cur_expense, 2)
            }
        }
