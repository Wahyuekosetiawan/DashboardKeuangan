import numpy as np
import pandas as pd
from datetime import date, timedelta
import calendar
from database.models import Transaction, SavingGoal, SavingDeposit
from sqlalchemy import func
from database.models import db


class PredictiveEngine:

    MIN_DATA_POINTS = 2

    def _get_monthly_data(self, type_filter, is_saving=False):
        """Aggregate transactions by month."""
        rows = db.session.query(
            Transaction.date,
            Transaction.amount
        ).filter(
            Transaction.type == type_filter,
            Transaction.is_saving_deposit == is_saving
        ).order_by(Transaction.date).all()

        if not rows:
            return pd.Series(dtype=float)

        df = pd.DataFrame(rows, columns=['date', 'amount'])
        df['month'] = pd.to_datetime(df['date']).dt.to_period('M')
        monthly = df.groupby('month')['amount'].sum()
        return monthly

    def _moving_average(self, series, window=3, horizon=3):
        if len(series) < self.MIN_DATA_POINTS:
            return None, 'insufficient_data'
        values = series.values.astype(float)
        w = min(window, len(values))
        forecast = []
        last = list(values)
        for _ in range(horizon):
            pred = np.mean(last[-w:])
            forecast.append(round(float(pred), 2))
            last.append(pred)
        return forecast, 'moving_average'

    def _linear_regression(self, series, horizon=3):
        if len(series) < self.MIN_DATA_POINTS:
            return None, 'insufficient_data'
        from sklearn.linear_model import LinearRegression
        values = series.values.astype(float)
        X = np.arange(len(values)).reshape(-1, 1)
        y = values
        model = LinearRegression()
        model.fit(X, y)
        future_X = np.arange(len(values), len(values) + horizon).reshape(-1, 1)
        preds = model.predict(future_X)
        forecast = [round(max(0, float(p)), 2) for p in preds]

        # R² score
        r2 = round(float(model.score(X, y)), 4)
        return forecast, 'linear_regression', r2

    def _exponential_smoothing(self, series, alpha=0.3, horizon=3):
        if len(series) < self.MIN_DATA_POINTS:
            return None, 'insufficient_data'
        values = series.values.astype(float)
        smoothed = values[0]
        for v in values[1:]:
            smoothed = alpha * v + (1 - alpha) * smoothed
        forecast = [round(float(smoothed), 2)] * horizon
        return forecast, 'exponential_smoothing'

    def _choose_method(self, series):
        n = len(series)
        if n < 3:
            return 'moving_average'
        if n >= 6:
            return 'linear_regression'
        return 'exponential_smoothing'

    def _next_months_labels(self, series, horizon):
        if len(series) == 0:
            today = date.today()
            last_period = pd.Period(today, 'M')
        else:
            last_period = series.index[-1]
        labels = []
        for i in range(1, horizon + 1):
            p = last_period + i
            labels.append(p.strftime('%b %Y'))
        return labels

    def _build_history(self, series):
        return [{'month': str(p), 'label': p.strftime('%b %Y'), 'value': round(float(v), 2)}
                for p, v in series.items()]

    def forecast_income(self, horizon=3):
        series = self._get_monthly_data('income')
        return self._run_forecast(series, horizon, 'income')

    def forecast_expense(self, horizon=3):
        series = self._get_monthly_data('expense', is_saving=False)
        return self._run_forecast(series, horizon, 'expense')

    def _run_forecast(self, series, horizon, label):
        history = self._build_history(series)
        n = len(series)
        if n < self.MIN_DATA_POINTS:
            return {
                'status': 'insufficient_data',
                'message': f'Need at least {self.MIN_DATA_POINTS} months of data. Currently have {n}.',
                'history': history,
                'forecast': [],
                'type': label
            }

        method = self._choose_method(series)
        r2 = None

        if method == 'linear_regression':
            result = self._linear_regression(series, horizon)
            forecast_values = result[0]
            if len(result) == 3:
                r2 = result[2]
        elif method == 'exponential_smoothing':
            forecast_values, method = self._exponential_smoothing(series, horizon=horizon)
        else:
            forecast_values, method = self._moving_average(series, horizon=horizon)

        if forecast_values is None:
            return {'status': 'insufficient_data', 'history': history, 'forecast': [], 'type': label}

        future_labels = self._next_months_labels(series, horizon)
        forecast = [{'label': lbl, 'value': val} for lbl, val in zip(future_labels, forecast_values)]

        # Confidence intervals (simple ±10% based on std)
        std = float(np.std(series.values)) if len(series) > 1 else 0
        for f in forecast:
            f['lower'] = round(max(0, f['value'] - std), 2)
            f['upper'] = round(f['value'] + std, 2)

        # Trend direction
        if len(series) >= 2:
            trend = 'up' if series.iloc[-1] > series.iloc[0] else 'down' if series.iloc[-1] < series.iloc[0] else 'stable'
        else:
            trend = 'stable'

        return {
            'status': 'ok',
            'type': label,
            'method': method,
            'method_description': self._method_desc(method),
            'data_points': n,
            'r2_score': r2,
            'trend': trend,
            'history': history,
            'forecast': forecast
        }

    def forecast_balance(self, horizon=3):
        income_result = self.forecast_income(horizon)
        expense_result = self.forecast_expense(horizon)

        if income_result['status'] != 'ok' or expense_result['status'] != 'ok':
            return {'status': 'insufficient_data', 'message': 'Need income and expense history for balance forecast.'}

        # Build historical balance
        inc_series = self._get_monthly_data('income')
        exp_series = self._get_monthly_data('expense', is_saving=False)
        all_periods = sorted(set(list(inc_series.index) + list(exp_series.index)))
        history = []
        running = 0
        for p in all_periods:
            inc = float(inc_series.get(p, 0))
            exp = float(exp_series.get(p, 0))
            running += inc - exp
            history.append({'label': p.strftime('%b %Y'), 'income': round(inc, 2),
                             'expense': round(exp, 2), 'balance': round(running, 2)})

        forecast = []
        for inc_f, exp_f in zip(income_result['forecast'], expense_result['forecast']):
            running += inc_f['value'] - exp_f['value']
            forecast.append({
                'label': inc_f['label'],
                'income': inc_f['value'],
                'expense': exp_f['value'],
                'balance': round(running, 2)
            })

        return {
            'status': 'ok',
            'history': history,
            'forecast': forecast,
            'method': income_result['method']
        }

    def forecast_saving_goal(self, goal_id):
        from flask import current_app
        goal = SavingGoal.query.get(goal_id)
        if not goal:
            return {'status': 'error', 'message': 'Goal not found'}

        deposits = SavingDeposit.query.filter_by(goal_id=goal_id).order_by(SavingDeposit.date).all()
        if len(deposits) < 2:
            return {
                'status': 'insufficient_data',
                'message': 'Need at least 2 deposits to forecast.',
                'goal': goal.to_dict()
            }

        amounts = [d.amount for d in deposits]
        avg_deposit = np.mean(amounts)
        remaining = goal.target_amount - goal.current_amount
        months_needed = remaining / avg_deposit if avg_deposit > 0 else float('inf')

        # Project future accumulation
        today = date.today()
        projection = []
        current_amt = goal.current_amount
        for i in range(1, int(months_needed) + 2):
            current_amt = min(current_amt + avg_deposit, goal.target_amount)
            m = today.month + i
            y = today.year + (m - 1) // 12
            m = (m - 1) % 12 + 1
            projection.append({
                'label': date(y, m, 1).strftime('%b %Y'),
                'amount': round(current_amt, 2),
                'target': goal.target_amount
            })
            if current_amt >= goal.target_amount:
                break

        est_date = None
        if avg_deposit > 0 and remaining > 0:
            months = int(np.ceil(remaining / avg_deposit))
            m = today.month + months
            y = today.year + (m - 1) // 12
            m = (m - 1) % 12 + 1
            est_date = date(y, m, 1).isoformat()

        return {
            'status': 'ok',
            'goal': goal.to_dict(),
            'avg_deposit': round(avg_deposit, 2),
            'estimated_completion': est_date,
            'months_needed': round(months_needed, 1),
            'projection': projection,
            'method': 'moving_average'
        }

    def forecast_all(self, horizon=3, method='auto'):
        return {
            'income': self.forecast_income(horizon),
            'expense': self.forecast_expense(horizon),
            'balance': self.forecast_balance(horizon),
        }
    def _backtest(self, series, method, window=3, alpha=0.3):
        """Prediksi satu langkah ke depan pada tiap titik, lalu bandingkan dengan nilai aktual."""
        values = series.values.astype(float)
        actual, pred = [], []
        for t in range(2, len(values)):  # butuh minimal 2 data sebagai dasar
            train = values[:t]
            if method == 'moving_average':
                p = np.mean(train[-window:])
            elif method == 'exponential_smoothing':
                s = train[0]
                for v in train[1:]:
                    s = alpha * v + (1 - alpha) * s
                p = s
            else:  # linear_regression
                x = np.arange(len(train))
                slope, intercept = np.polyfit(x, train, 1)
                p = slope * len(train) + intercept
            actual.append(values[t])
            pred.append(p)
        if not actual:
            return None
        a, p = np.array(actual), np.array(pred)
        err = a - p
        return {
            'mae': round(float(np.mean(np.abs(err))), 2),
            'rmse': round(float(np.sqrt(np.mean(err ** 2))), 2),
            'mape': round(float(np.mean(np.abs(err) / np.where(a == 0, 1, a)) * 100), 2),
        }

    def compare_methods(self, type_filter='income', horizon=3):
        series = self._get_monthly_data(type_filter, is_saving=False if type_filter == 'expense' else False)
        if len(series) < self.MIN_DATA_POINTS:
            return {'status': 'insufficient_data', 'data_points': len(series)}

        labels = self._next_months_labels(series, horizon)
        results = {}

        ma, _ = self._moving_average(series, horizon=horizon)
        es, _ = self._exponential_smoothing(series, horizon=horizon)
        lr = self._linear_regression(series, horizon)[0]

        for name, fc in [('moving_average', ma), ('exponential_smoothing', es), ('linear_regression', lr)]:
            results[name] = {
                'forecast': [{'label': l, 'value': v} for l, v in zip(labels, fc)],
                'error': self._backtest(series, name),
            }

        scored = {k: v['error']['mape'] for k, v in results.items() if v['error']}
        best = min(scored, key=scored.get) if scored else None

        return {
            'status': 'ok',
            'type': type_filter,
            'data_points': len(series),
            'history': self._build_history(series),
            'methods': results,
            'best_method': best,
        }

    @staticmethod
    def _method_desc(method):
        descriptions = {
            'moving_average': 'Moving Average: Prediksi berdasarkan rata-rata nilai beberapa periode terakhir. Cocok untuk data dengan fluktuasi acak.',
            'linear_regression': 'Linear Regression: Memodelkan tren linier dari data historis menggunakan metode Ordinary Least Squares. Cocok untuk data dengan tren yang jelas.',
            'exponential_smoothing': 'Exponential Smoothing: Memberikan bobot lebih besar pada data terkini. Cocok untuk data dengan tren lambat berubah.'
        }
        return descriptions.get(method, '')
