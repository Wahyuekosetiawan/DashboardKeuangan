import numpy as np
import pandas as pd
from database.models import db, Transaction, Category, SavingGoal
from sqlalchemy import func
from datetime import date, timedelta
import calendar
import math


# Kategori fleksibel ("wants") dan kebutuhan ("needs") — nama Inggris bawaan
# ditambah nama Indonesia dari data Eko. Satu daftar dipakai di tiga tempat
# (Savings Opportunities, skenario penghematan, aturan 50/30/20) supaya
# ketiganya konsisten. Sebelumnya hanya nama Inggris yang dikenal, jadi
# kategori Indonesia (Makan, Jajan, Hiburan, ...) tidak pernah masuk
# perhitungan dan tabel Savings Opportunities kosong.
FLEXIBLE_CATEGORIES = [
    'Food & Dining', 'Entertainment', 'Shopping', 'Subscriptions',
    'Makan', 'Jajan', 'Hiburan', 'Belanja', 'Pulsa',
]
NEEDS_CATEGORIES = [
    'Rent', 'Utilities', 'Health', 'Education', 'Transportation',
    'Tagihan & Biaya', 'Bepergian', 'Transport', 'Bahan makanan', 'Kebutuhan Kuliah',
]


class OptimizationEngine:

    def _get_avg_monthly(self, type_filter, months=3, is_saving=False):
        today = date.today()
        start = today - timedelta(days=months * 30)
        rows = db.session.query(
            Transaction.date,
            Transaction.amount
        ).filter(
            Transaction.type == type_filter,
            Transaction.is_saving_deposit == is_saving,
            Transaction.date >= start
        ).all()

        if not rows:
            return 0, {}

        df = pd.DataFrame(rows, columns=['date', 'amount'])
        df['month'] = pd.to_datetime(df['date']).dt.to_period('M')
        monthly = df.groupby('month')['amount'].sum()
        return float(monthly.mean()), float(monthly.sum())

    def _get_category_avg(self, months=3):
        today = date.today()
        start = today - timedelta(days=months * 30)
        rows = db.session.query(
            Category.name,
            Category.color,
            func.sum(Transaction.amount).label('total')
        ).join(Transaction, Transaction.category_id == Category.id).filter(
            Transaction.type == 'expense',
            Transaction.is_saving_deposit == False,
            Transaction.date >= start
        ).group_by(Category.name, Category.color).all()

        result = {}
        for r in rows:
            result[r.name] = {
                'name': r.name,
                'color': r.color,
                'total': round(float(r.total), 2),
                'monthly_avg': round(float(r.total) / months, 2)
            }
        return result

    def analyze(self):
        avg_income, _ = self._get_avg_monthly('income')
        avg_expense, _ = self._get_avg_monthly('expense')
        cats = self._get_category_avg()

        sorted_cats = sorted(cats.values(), key=lambda x: x['monthly_avg'], reverse=True)
        total_expense = sum(c['monthly_avg'] for c in sorted_cats)

        for c in sorted_cats:
            c['pct'] = round(c['monthly_avg'] / total_expense * 100, 2) if total_expense > 0 else 0

        # Identify savings opportunities
        flexible_cats = FLEXIBLE_CATEGORIES
        savings_opportunities = []
        for c in sorted_cats:
            if c['name'] in flexible_cats and c['monthly_avg'] > 0:
                savings_opportunities.append({
                    'category': c['name'],
                    'current': c['monthly_avg'],
                    'potential_savings_10pct': round(c['monthly_avg'] * 0.10, 2),
                    'potential_savings_20pct': round(c['monthly_avg'] * 0.20, 2),
                    'potential_savings_30pct': round(c['monthly_avg'] * 0.30, 2),
                })

        savings_rate = round((avg_income - avg_expense) / avg_income * 100, 2) if avg_income > 0 else 0

        return {
            'avg_monthly_income': round(avg_income, 2),
            'avg_monthly_expense': round(avg_expense, 2),
            'avg_monthly_net': round(avg_income - avg_expense, 2),
            'savings_rate': savings_rate,
            'top_categories': sorted_cats[:8],
            'savings_opportunities': savings_opportunities
        }

    def _build_scenario(self, avg_income, cats, reduction_pct, label, description):
        flexible = FLEXIBLE_CATEGORIES
        new_budget = {}
        total_savings = 0
        for name, data in cats.items():
            if name in flexible:
                reduced = round(data['monthly_avg'] * (1 - reduction_pct), 2)
                saving = round(data['monthly_avg'] - reduced, 2)
                new_budget[name] = {'budget': reduced, 'saving': saving}
                total_savings += saving
            else:
                new_budget[name] = {'budget': data['monthly_avg'], 'saving': 0}

        total_expense = sum(v['budget'] for v in new_budget.values())
        net = avg_income - total_expense
        optimal_saving = max(0, net * 0.5)  # 50% of net to saving

        # Estimate smartwatch goal
        goal = SavingGoal.query.filter_by(is_active=True).first()
        months_to_goal = None
        if goal:
            remaining = goal.target_amount - goal.current_amount
            monthly_deposit = total_savings + optimal_saving
            if monthly_deposit > 0:
                months_to_goal = math.ceil(remaining / monthly_deposit)
                today = date.today()
                m = today.month + months_to_goal
                y = today.year + (m - 1) // 12
                est_month = (m - 1) % 12 + 1
                est_date = date(y, est_month, 1).isoformat()
            else:
                est_date = None
        else:
            est_date = None

        return {
            'scenario': label,
            'description': description,
            'reduction_pct': round(reduction_pct * 100),
            'total_monthly_savings': round(total_savings, 2),
            'total_expense': round(total_expense, 2),
            'net_after_expense': round(net, 2),
            'recommended_saving_deposit': round(optimal_saving, 2),
            'remaining_balance': round(net - optimal_saving, 2),
            'months_to_smartwatch': months_to_goal,
            'estimated_smartwatch_date': est_date,
            'budget_breakdown': [
                {'category': k, 'budget': v['budget'], 'saving': v['saving']}
                for k, v in sorted(new_budget.items(), key=lambda x: x[1]['budget'], reverse=True)
            ]
        }

    def generate_scenarios(self):
        avg_income, _ = self._get_avg_monthly('income')
        cats = self._get_category_avg()

        conservative = self._build_scenario(avg_income, cats, 0.10, 'Conservative',
            'Penghematan ringan 10% pada kategori fleksibel. Perubahan gaya hidup minimal.')
        moderate = self._build_scenario(avg_income, cats, 0.20, 'Moderate',
            'Penghematan menengah 20% pada kategori fleksibel. Keseimbangan antara kenyamanan dan target tabungan.')
        aggressive = self._build_scenario(avg_income, cats, 0.35, 'Aggressive',
            'Penghematan signifikan 35% pada kategori fleksibel. Target tabungan tercapai lebih cepat.')

        return {
            'avg_income': round(avg_income, 2),
            'scenarios': [conservative, moderate, aggressive]
        }

    def recommend_budget(self):
        cats = self._get_category_avg()
        avg_income, _ = self._get_avg_monthly('income')

        # 50/30/20 rule based allocation
        needs_pct = 0.50
        wants_pct = 0.30
        savings_pct = 0.20

        needs_cats = NEEDS_CATEGORIES
        wants_cats = FLEXIBLE_CATEGORIES

        recs = []
        for name, data in cats.items():
            if name in needs_cats:
                limit = avg_income * needs_pct / max(len([c for c in cats if c in needs_cats]), 1)
            elif name in wants_cats:
                limit = avg_income * wants_pct / max(len([c for c in cats if c in wants_cats]), 1)
            else:
                limit = data['monthly_avg']

            recs.append({
                'category': name,
                'current_avg': data['monthly_avg'],
                'recommended_budget': round(limit, 2),
                'over_budget': data['monthly_avg'] > limit
            })

        return {
            'recommended_savings': round(avg_income * savings_pct, 2),
            'avg_income': round(avg_income, 2),
            'rule': '50/30/20',
            'recommendations': sorted(recs, key=lambda x: x['current_avg'], reverse=True)
        }
