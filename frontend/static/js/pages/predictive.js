// ===== PREDICTIVE ANALYTICS PAGE =====
// File lengkap predictive.js v2 — pilih metode prediksi di grafik.
// Cara pakai: timpa file lama di frontend/static/js/pages/predictive.js dengan file ini.
// Yang baru di v2: selector "Metode prediksi" (Otomatis / Moving Average /
// Exp. Smoothing / Linear Regression) di atas grafik. Pilih salah satu, grafik
// Income, Expense, Balance + tabel langsung ikut metode itu (datanya dari
// /compare, tanpa ubah backend). Default: Otomatis (metode pilihan sistem).
// v1 (blok perbandingan + tabel error) tetap ada di bawah.

const PredictivePage = {
  horizon: 3,
  selectedMethod: 'auto', // 'auto' | 'moving_average' | 'exponential_smoothing' | 'linear_regression'
  _lastData: null,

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

    // Simpan data terakhir supaya ganti metode tidak perlu fetch ulang.
    this._lastData = { inc, exp, bal, cmpInc, cmpExp };

    document.getElementById('predictiveContent').innerHTML = `
      ${(cmpInc || cmpExp) ? `
      <!-- Method Selector -->
      <div class="chart-wrap mb-4" style="padding:14px 16px">
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <span style="font-size:12px;font-weight:700;color:var(--text-primary)">Metode prediksi:</span>
          <div class="period-filter" id="methodSelector">
            <button class="period-btn" data-method="auto">Otomatis</button>
            <button class="period-btn" data-method="moving_average">Moving Average</button>
            <button class="period-btn" data-method="exponential_smoothing">Exp. Smoothing</button>
            <button class="period-btn" data-method="linear_regression">Linear Regression</button>
          </div>
          <span style="font-size:11px;color:var(--text-muted)">Grafik Income, Expense, Balance & tabel ikut metode yang dipilih.</span>
        </div>
      </div>` : `
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:16px">Pemilihan metode belum tersedia: data perbandingan belum bisa dihitung (tambah histori transaksi dulu).</div>`}

      <!-- Income Forecast -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div>
            <div class="chart-title">Income Forecast</div>
            <div class="chart-subtitle" id="incMethodDesc"></div>
          </div>
          <span class="method-badge" id="incMethodBadge" style="display:none"></span>
          ${cmpInc && cmpInc.best_method ? `<span class="method-badge">Terbaik: ${this._methodName(cmpInc.best_method)}</span>` : ''}
        </div>
        ${this._statusBanner(inc)}
        <div class="chart-container" style="height:260px"><canvas id="incForecastChart"></canvas></div>
        <div id="incR2Line" style="font-size:11px;color:var(--text-muted);margin-top:8px;text-align:right;display:none"></div>
      </div>

      <!-- Expense Forecast -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div>
            <div class="chart-title">Expense Forecast</div>
            <div class="chart-subtitle"></div>
          </div>
          <span class="method-badge" id="expMethodBadge" style="display:none"></span>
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

    // Klik tombol metode: ganti pilihan, gambar ulang grafik + tabel (tanpa fetch ulang).
    document.querySelectorAll('#methodSelector [data-method]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.selectedMethod = btn.dataset.method;
        this._applyMethod();
      });
    });

    if (cmpInc) { this._renderCompareChart('cmpIncChart', cmpInc, '#10b981'); this._renderErrorTable('cmpIncTable', cmpInc); }
    if (cmpExp) { this._renderCompareChart('cmpExpChart', cmpExp, '#f43f5e'); this._renderErrorTable('cmpExpTable', cmpExp); }
    if (goalForecast && goalForecast.status === 'ok') this._renderSavingChart(goalForecast);
    this._applyMethod();
  },

  // Ambil data tampilan untuk satu sisi (income/expense) sesuai metode terpilih.
  // 'auto' atau kalau data /compare tidak ada -> pakai hasil /forecast apa adanya.
  _viewData(autoObj, cmp, method) {
    if (!method || method === 'auto' || !cmp || !cmp.methods || !cmp.methods[method] || !cmp.methods[method].forecast) return autoObj || {};
    return { status: 'ok', method, history: cmp.history || [], forecast: cmp.methods[method].forecast };
  },

  // Saldo = income - expense per bulan, dihitung dari forecast metode terpilih.
  // Histori saldo tetap dari /forecast (data aktual, tidak berubah).
  _balanceView(balAuto, incView, expView, method) {
    if (!method || method === 'auto' || !incView.forecast || !expView.forecast) return balAuto || {};
    const forecast = incView.forecast.map((f, i) => ({
      label: f.label,
      balance: (f.value || 0) - ((expView.forecast[i] && expView.forecast[i].value) || 0)
    }));
    return { status: 'ok', history: (balAuto && balAuto.history) || [], forecast };
  },

  // Gambar ulang grafik Income/Expense/Balance + tabel + badge sesuai metode terpilih.
  _applyMethod() {
    const d = this._lastData;
    if (!d) return;
    const method = this.selectedMethod || 'auto';
    const incView = this._viewData(d.inc, d.cmpInc, method);
    const expView = this._viewData(d.exp, d.cmpExp, method);
    const balView = this._balanceView(d.bal, incView, expView, method);

    // Status aktif tombol selector
    document.querySelectorAll('#methodSelector [data-method]').forEach(b => {
      b.classList.toggle('active', b.dataset.method === method);
    });

    // Badge metode di kartu Income / Expense
    const incBadge = document.getElementById('incMethodBadge');
    if (incBadge) {
      if (incView.method) {
        incBadge.style.display = '';
        incBadge.innerHTML = `${Utils.svgIcon('zap',12)} ${this._methodName(incView.method)}`;
      } else incBadge.style.display = 'none';
    }
    const expBadge = document.getElementById('expMethodBadge');
    if (expBadge) {
      if (expView.method) {
        expBadge.style.display = '';
        expBadge.innerHTML = `${Utils.svgIcon('zap',12)} ${this._methodName(expView.method)}`;
      } else expBadge.style.display = 'none';
    }

    // Skor R² hanya ada di hasil /forecast (Linear Regression); sembunyikan kalau tidak ada.
    const r2 = document.getElementById('incR2Line');
    if (r2) {
      if (incView.r2_score !== undefined && incView.r2_score !== null) {
        r2.style.display = '';
        r2.innerHTML = `R² accuracy score: <span style="color:var(--emerald)">${(incView.r2_score*100).toFixed(1)}%</span>`;
      } else { r2.style.display = 'none'; r2.innerHTML = ''; }
    }

    if (incView.status === 'ok') this._renderForecastChart('incForecastChart', incView, '#10b981', 'Income');
    if (expView.status === 'ok') this._renderForecastChart('expForecastChart', expView, '#f43f5e', 'Expense');
    if (balView.status === 'ok') this._renderBalanceChart('balForecastChart', balView);
    if (incView.status === 'ok' && expView.status === 'ok') this._renderForecastTable(incView, expView);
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
