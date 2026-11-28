// ===== PREDICTIVE ANALYTICS PAGE =====
// File lengkap predictive.js — sudah berisi semua perubahan perbandingan metode.
// Cara pakai: timpa file lama di frontend/static/js/pages/predictive.js dengan file ini.
// Yang berubah dari versi lama: _load (baru), _render (baru: badge terbaik +
// blok perbandingan + pemanggilan fungsi gambar), _renderCompareChart +
// _renderErrorTable (fungsi baru). Fungsi lain tidak diubah.

const PredictivePage = {
  horizon: 3,

  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-predictive">Predictive Analytics</span>
        <div class="d-flex gap-2 align-items-center">
          <span style="font-size:12px;color:var(--text-muted)">Forecast horizon:</span>
          <div class="period-filter">
            ${[1,3,6].map(h => `<button class="period-btn ${h===this.horizon?'active':''}" data-h="${h}">${h} month${h>1?'s':''}</button>`).join('')}
          </div>
        </div>
      </div>

      <!-- BI Card -->
      <div class="insight-card info mb-4">
        <div class="insight-icon">${Utils.svgIcon('info',16)}</div>
        <div>
          <div class="insight-title">Predictive Analytics — Business Intelligence Component</div>
          <div class="insight-body">Modul ini menggunakan data historis transaksi untuk memprediksi pemasukan, pengeluaran, dan saldo masa depan menggunakan metode statistik (Moving Average, Linear Regression, Exponential Smoothing).</div>
        </div>
      </div>

      <div id="predictiveContent"><div class="loading-wrap" style="padding:80px"><div class="spinner"></div><span>Running predictions...</span></div></div>
    `;

    document.querySelectorAll('[data-h]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.horizon = parseInt(btn.dataset.h);
        document.querySelectorAll('[data-h]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._load();
      });
    });

    await this._load();
  },

  async _load() {
    const el = document.getElementById('predictiveContent');
    el.innerHTML = `<div class="loading-wrap" style="padding:80px"><div class="spinner"></div><span>Running predictions...</span></div>`;
    try {
      const [forecast, goals, cmpInc, cmpExp] = await Promise.allSettled([
        API.getForecast({ horizon: this.horizon }),
        API.getSavingGoals(),
        API.getCompare('income', { horizon: this.horizon }),
        API.getCompare('expense', { horizon: this.horizon })
      ]);

      const data = forecast.status === 'fulfilled' ? forecast.value : {};
      const goalList = goals.status === 'fulfilled' ? goals.value : [];
      const activeGoal = goalList.find(g => g.is_active);

      let goalForecast = null;
      if (activeGoal) {
        try { goalForecast = await API.getSavingForecast(activeGoal.id); } catch (e) {}
      }

      // Perbandingan metode: kalau /compare gagal, nilainya null dan
      // _render menampilkan tampilan lama (fallback).
      const cmpIncData = (cmpInc.status === 'fulfilled' && cmpInc.value && cmpInc.value.status === 'ok') ? cmpInc.value : null;
      const cmpExpData = (cmpExp.status === 'fulfilled' && cmpExp.value && cmpExp.value.status === 'ok') ? cmpExp.value : null;

      this._render(data, goalForecast, cmpIncData, cmpExpData);
    } catch (e) {
      el.innerHTML = `<div class="empty-state"><p style="color:var(--rose)">Error: ${e.message}</p></div>`;
    }
  },

  _render(data, goalForecast, cmpInc, cmpExp) {
    const inc = data.income || {};
    const exp = data.expense || {};
    const bal = data.balance || {};

    document.getElementById('predictiveContent').innerHTML = `
      <!-- Income Forecast -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div>
            <div class="chart-title">Income Forecast</div>
            <div class="chart-subtitle" id="incMethodDesc"></div>
          </div>
          ${inc.method ? `<span class="method-badge">${Utils.svgIcon('zap',12)} ${this._methodName(inc.method)}</span>` : ''}
          ${cmpInc && cmpInc.best_method ? `<span class="method-badge">Terbaik: ${this._methodName(cmpInc.best_method)}</span>` : ''}
        </div>
        ${this._statusBanner(inc)}
        <div class="chart-container" style="height:260px"><canvas id="incForecastChart"></canvas></div>
        ${inc.r2_score !== undefined && inc.r2_score !== null ? `<div style="font-size:11px;color:var(--text-muted);margin-top:8px;text-align:right">R² accuracy score: <span style="color:var(--emerald)">${(inc.r2_score*100).toFixed(1)}%</span></div>` : ''}
      </div>

      <!-- Expense Forecast -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div>
            <div class="chart-title">Expense Forecast</div>
            <div class="chart-subtitle"></div>
          </div>
          ${exp.method ? `<span class="method-badge">${Utils.svgIcon('zap',12)} ${this._methodName(exp.method)}</span>` : ''}
          ${cmpExp && cmpExp.best_method ? `<span class="method-badge">Terbaik: ${this._methodName(cmpExp.best_method)}</span>` : ''}
        </div>
        ${this._statusBanner(exp)}
        <div class="chart-container" style="height:260px"><canvas id="expForecastChart"></canvas></div>
      </div>

      <!-- Balance Forecast -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div class="chart-title">Balance Forecast</div>
        </div>
        ${this._statusBanner(bal)}
        <div class="chart-container" style="height:260px"><canvas id="balForecastChart"></canvas></div>
      </div>

      ${cmpInc || cmpExp ? `
      <!-- Method Comparison -->
      <div class="chart-wrap mb-4">
        <div class="chart-header"><div class="chart-title">Perbandingan Metode Prediksi</div></div>
        <div style="font-size:12px;color:var(--text-muted);padding:0 16px 12px">Satu garis data aktual + tiga garis putus-putus (satu per metode). Metode terbaik dipilih dari MAPE backtest terkecil.</div>
        ${cmpInc ? `
        <div style="padding:0 16px">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px">Income${cmpInc.best_method ? ` — Metode Terbaik: ${this._methodName(cmpInc.best_method)}` : ''}</div>
          <div class="chart-container" style="height:260px"><canvas id="cmpIncChart"></canvas></div>
          <div class="table-wrap" id="cmpIncTable" style="margin-top:12px"></div>
        </div>` : ''}
        ${cmpExp ? `
        <div style="padding:0 16px;margin-top:16px">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px">Expense${cmpExp.best_method ? ` — Metode Terbaik: ${this._methodName(cmpExp.best_method)}` : ''}</div>
          <div class="chart-container" style="height:260px"><canvas id="cmpExpChart"></canvas></div>
          <div class="table-wrap" id="cmpExpTable" style="margin-top:12px"></div>
        </div>` : ''}
      </div>` : ''}

      <!-- Forecast Table -->
      <div class="chart-wrap mb-4">
        <div class="chart-header"><div class="chart-title">Forecast Summary Table</div></div>
        <div class="table-wrap" id="forecastTable"></div>
      </div>

      <!-- Saving Goal Forecast -->
      ${goalForecast ? this._savingForecastHTML(goalForecast) : ''}

      <!-- Method Explanation -->
      <div class="chart-wrap">
        <div class="chart-header"><div class="chart-title">Method Explanation</div></div>
        <div class="row g-3 p-3">
          ${this._methodCards()}
        </div>
      </div>
    `;

    // Set method descriptions
    if (inc.method_description) {
      document.querySelectorAll('.chart-subtitle')[0]?.textContent && '';
    }

    if (inc.status === 'ok') this._renderForecastChart('incForecastChart', inc, '#10b981', 'Income');
    if (exp.status === 'ok') this._renderForecastChart('expForecastChart', exp, '#f43f5e', 'Expense');
    if (bal.status === 'ok') this._renderBalanceChart('balForecastChart', bal);
    if (inc.status === 'ok' && exp.status === 'ok') this._renderForecastTable(inc, exp);
    if (cmpInc) { this._renderCompareChart('cmpIncChart', cmpInc, '#10b981'); this._renderErrorTable('cmpIncTable', cmpInc); }
    if (cmpExp) { this._renderCompareChart('cmpExpChart', cmpExp, '#f43f5e'); this._renderErrorTable('cmpExpTable', cmpExp); }
    if (goalForecast && goalForecast.status === 'ok') this._renderSavingChart(goalForecast);
  },

  _statusBanner(data) {
    if (!data || data.status === 'ok') return '';
    return `<div class="alert-card warning" style="margin-bottom:12px">
      <div class="alert-icon">${Utils.svgIcon('alert-triangle',16)}</div>
      <div>
        <div style="font-weight:600;font-size:13px">Insufficient Data</div>
        <div style="font-size:12px;color:var(--text-muted)">${data.message || 'Need more transaction history for accurate predictions.'}</div>
      </div>
    </div>`;
  },

  _renderForecastChart(canvasId, data, color, label) {
    const histLabels = data.history?.map(h => h.label) || [];
    const histValues = data.history?.map(h => h.value) || [];
    const fLabels = data.forecast?.map(f => f.label) || [];
    const fValues = data.forecast?.map(f => f.value) || [];
    const fLower = data.forecast?.map(f => f.lower) || [];
    const fUpper = data.forecast?.map(f => f.upper) || [];

    const allLabels = [...histLabels, ...fLabels];
    const histPad = new Array(histLabels.length).fill(null);
    const histFull = [...histValues, ...new Array(fLabels.length).fill(null)];
    const forecastFull = [...histPad, ...fValues];

    Charts.lineChart(canvasId, allLabels, [
      { ...Charts.makeLineDataset(`${label} (Actual)`, histFull, color), tension: 0.4 },
      { ...Charts.makeLineDataset(`${label} (Forecast)`, forecastFull, color), borderDash: [6,3], pointStyle: 'triangle' },
    ], {
      plugins: {
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } }
      }
    });
  },

  _renderBalanceChart(canvasId, data) {
    const histLabels = data.history?.map(h => h.label) || [];
    const fLabels = data.forecast?.map(f => f.label) || [];
    const allLabels = [...histLabels, ...fLabels];

    const histBalance = data.history?.map(h => h.balance) || [];
    const pad = new Array(histLabels.length).fill(null);
    const fBalance = data.forecast?.map(f => f.balance) || [];

    Charts.lineChart(canvasId, allLabels, [
      { ...Charts.makeLineDataset('Balance (Actual)', [...histBalance, ...new Array(fLabels.length).fill(null)], '#3b82f6', true), fill: true, backgroundColor: 'rgba(59,130,246,0.12)' },
      { ...Charts.makeLineDataset('Balance (Forecast)', [...pad, ...fBalance], '#06b6d4'), borderDash: [6,3] },
    ], {
      plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } }
    });
  },

  _renderForecastTable(inc, exp) {
    const rows = inc.forecast?.map((f, i) => {
      const e = exp.forecast?.[i] || {};
      const net = (f.value || 0) - (e.value || 0);
      return `<tr>
        <td style="font-weight:600;color:var(--text-primary)">${f.label}</td>
        <td class="amount-income">${Utils.formatCurrencyFull(f.value)}</td>
        <td class="amount-expense">${Utils.formatCurrencyFull(e.value || 0)}</td>
        <td class="${net >= 0 ? 'amount-income' : 'amount-expense'}">${Utils.formatCurrencyFull(net)}</td>
        <td style="font-size:11px;color:var(--text-muted)">${inc.method ? this._methodName(inc.method) : '—'}</td>
      </tr>`;
    }) || [];

    document.getElementById('forecastTable').innerHTML = `
      <table class="fs-table">
        <thead><tr><th>Month</th><th>Forecasted Income</th><th>Forecasted Expense</th><th>Forecasted Net</th><th>Method</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  },

  _savingForecastHTML(data) {
    if (data.status !== 'ok') return '';
    return `
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div class="chart-title">Saving Goal Forecast: ${data.goal?.name}</div>
          <span class="method-badge">${Utils.svgIcon('zap',12)} Moving Average</span>
        </div>
        <div class="section-grid-2 mb-3 p-1">
          <div style="background:var(--bg-input);border-radius:8px;padding:14px">
            <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Avg Monthly Deposit</div>
            <div style="font-size:18px;font-weight:700;color:var(--emerald);margin-top:4px">${Utils.formatCurrencyFull(data.avg_deposit)}</div>
          </div>
          <div style="background:var(--bg-input);border-radius:8px;padding:14px">
            <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Estimated Completion</div>
            <div style="font-size:18px;font-weight:700;color:var(--cyan);margin-top:4px">${data.estimated_completion ? Utils.formatDate(data.estimated_completion) : '—'}</div>
            <div style="font-size:11px;color:var(--text-muted)">${data.months_needed} months needed</div>
          </div>
        </div>
        <div class="chart-container" style="height:220px"><canvas id="savingForecastChart"></canvas></div>
      </div>`;
  },

  _renderSavingChart(data) {
    const labels = data.projection?.map(p => p.label) || [];
    const amounts = data.projection?.map(p => p.amount) || [];
    const target = data.projection?.map(p => p.target) || [];
    Charts.lineChart('savingForecastChart', labels, [
      { ...Charts.makeLineDataset('Projected Savings', amounts, '#10b981', true), fill: true, backgroundColor: 'rgba(16,185,129,0.12)' },
      Charts.makeLineDataset('Target', target, '#f43f5e'),
    ], { plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } } });
  },

  _renderCompareChart(canvasId, cmp, color) {
    const histLabels = cmp.history?.map(h => h.label) || [];
    const histValues = cmp.history?.map(h => h.value) || [];
    const methods = cmp.methods || {};
    const order = ['moving_average', 'exponential_smoothing', 'linear_regression'];
    const colors = { moving_average: '#10b981', exponential_smoothing: '#8b5cf6', linear_regression: '#3b82f6' };

    // Label bulan forecast diambil dari metode pertama yang tersedia.
    const first = order.find(m => methods[m]?.forecast);
    const fLabels = first ? methods[first].forecast.map(f => f.label) : [];
    const allLabels = [...histLabels, ...fLabels];
    const pad = new Array(histLabels.length).fill(null);

    const datasets = [
      { ...Charts.makeLineDataset('Aktual', [...histValues, ...new Array(fLabels.length).fill(null)], color), tension: 0.4 },
      ...order.filter(m => methods[m]).map(m => ({
        ...Charts.makeLineDataset(this._methodName(m), [...pad, ...methods[m].forecast.map(f => f.value)], colors[m]),
        borderDash: [6, 3], pointStyle: 'triangle'
      }))
    ];

    Charts.lineChart(canvasId, allLabels, datasets, {
      plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } }
    });
  },

  _renderErrorTable(elId, cmp) {
    const el = document.getElementById(elId);
    if (!el) return;
    const order = ['moving_average', 'exponential_smoothing', 'linear_regression'];
    const rows = order.filter(m => cmp.methods?.[m]).map(m => {
      const err = cmp.methods[m].error;
      const isBest = cmp.best_method === m;
      return `<tr${isBest ? ' style="background:rgba(16,185,129,0.08)"' : ''}>
        <td style="font-weight:600;color:var(--text-primary)">${this._methodName(m)}${isBest ? ' <span style="color:var(--emerald);font-size:11px">Terbaik</span>' : ''}</td>
        <td>${err ? Utils.formatCurrencyFull(err.mae) : '—'}</td>
        <td>${err ? Utils.formatCurrencyFull(err.rmse) : '—'}</td>
        <td>${err ? err.mape.toFixed(2) + '%' : '—'}</td>
      </tr>`;
    }).join('');
    el.innerHTML = `
      <table class="fs-table">
        <thead><tr><th>Metode</th><th>MAE</th><th>RMSE</th><th>MAPE</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${!cmp.best_method ? `<div style="font-size:11px;color:var(--text-muted);padding:8px 4px">Error belum bisa dihitung: backtest butuh minimal 3 bulan data (saat ini ${cmp.data_points} bulan).</div>` : ''}`;
  },

  _methodName(m) {
    return { moving_average: 'Moving Average', linear_regression: 'Linear Regression', exponential_smoothing: 'Exp. Smoothing' }[m] || m;
  },

  _methodCards() {
    const methods = [
      { name: 'Moving Average', color: 'var(--emerald)', desc: 'Menghitung rata-rata nilai beberapa periode terakhir. Cocok untuk data tanpa tren yang kuat.' },
      { name: 'Linear Regression', color: 'var(--blue)', desc: 'Memodelkan tren linier menggunakan OLS. Paling akurat untuk data dengan pertumbuhan konsisten.' },
      { name: 'Exponential Smoothing', color: 'var(--violet)', desc: 'Memberikan bobot lebih besar pada data terkini. Adaptif terhadap perubahan pola.' },
    ];
    return methods.map(m => `
      <div class="col-md-4">
        <div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:16px;height:100%">
          <div style="font-size:13px;font-weight:700;color:${m.color};margin-bottom:8px">${m.name}</div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.6">${m.desc}</div>
        </div>
      </div>`).join('');
  }
};
