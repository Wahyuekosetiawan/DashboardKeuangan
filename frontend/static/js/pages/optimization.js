// ===== FINANCIAL OPTIMIZATION PAGE =====
// File lengkap optimization.js — perbaikan warna Top Expense Categories.
// Cara pakai: timpa file lama di frontend/static/js/pages/optimization.js dengan file ini.
// Yang berubah: grafik donut "Top Expense Categories" sekarang pakai palet tetap
// per urutan (TOP_CAT_COLORS), bukan c.color dari database — karena semua kategori
// hasil import CSV warnanya sama (#6366f1), jadi semua segmen donut tadinya
// satu warna. Fungsi lain tidak diubah.

const OptimizationPage = {
  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-prescriptive">Prescriptive Analytics</span>
      </div>

      <div class="insight-card info mb-4">
        <div class="insight-icon">${Utils.svgIcon('info',16)}</div>
        <div>
          <div class="insight-title">Financial Optimization — Prescriptive Analytics</div>
          <div class="insight-body">Modul ini memberikan rekomendasi strategi keuangan melalui simulasi tiga skenario penghematan berdasarkan pola pengeluaran aktual. Semua rekomendasi memastikan saldo tidak negatif.</div>
        </div>
      </div>

      <div id="optContent"><div class="loading-wrap" style="padding:80px"><div class="spinner"></div><span>Analyzing finances...</span></div></div>
    `;
    await this._load();
  },

  async _load() {
    try {
      const [analysis, scenarios, budgetRec] = await Promise.allSettled([
        API.getOptimizationAnalysis(),
        API.getScenarios(),
        API.getBudgetRecommendation()
      ]);

      this._render(
        analysis.status === 'fulfilled' ? analysis.value : {},
        scenarios.status === 'fulfilled' ? scenarios.value : {},
        budgetRec.status === 'fulfilled' ? budgetRec.value : {}
      );
    } catch (e) {
      document.getElementById('optContent').innerHTML = `<div class="empty-state"><p style="color:var(--rose)">${e.message}</p></div>`;
    }
  },

  _render(analysis, scenarios, budgetRec) {
    document.getElementById('optContent').innerHTML = `
      <!-- Current State -->
      <div class="kpi-grid mb-4">
        <div class="kpi-card income">
          <div class="kpi-icon">${Utils.svgIcon('trending-up',18)}</div>
          <div class="kpi-label">Avg Monthly Income</div>
          <div class="kpi-value">${Utils.formatCurrency(analysis.avg_monthly_income||0)}</div>
          <span class="kpi-change neutral" style="font-size:11px">3-month average</span>
        </div>
        <div class="kpi-card expense">
          <div class="kpi-icon">${Utils.svgIcon('trending-down',18)}</div>
          <div class="kpi-label">Avg Monthly Expense</div>
          <div class="kpi-value">${Utils.formatCurrency(analysis.avg_monthly_expense||0)}</div>
        </div>
        <div class="kpi-card balance">
          <div class="kpi-icon">${Utils.svgIcon('target',18)}</div>
          <div class="kpi-label">Avg Monthly Net</div>
          <div class="kpi-value" style="color:${(analysis.avg_monthly_net||0)>=0?'var(--emerald)':'var(--rose)'}">${Utils.formatCurrency(analysis.avg_monthly_net||0)}</div>
        </div>
        <div class="kpi-card savings">
          <div class="kpi-icon">${Utils.svgIcon('piggy-bank',18)}</div>
          <div class="kpi-label">Current Savings Rate</div>
          <div class="kpi-value" style="color:${(analysis.savings_rate||0)>20?'var(--emerald)':(analysis.savings_rate||0)>10?'var(--amber)':'var(--rose)'}">${(analysis.savings_rate||0).toFixed(1)}%</div>
          <span class="kpi-change neutral" style="font-size:11px">Target: >20%</span>
        </div>
      </div>

      <!-- Top Categories + Opportunities -->
      <div class="section-grid-2 mb-4">
        <div class="chart-wrap">
          <div class="chart-header"><div class="chart-title">Top Expense Categories</div></div>
          <div class="chart-container" style="height:260px"><canvas id="topCatChart"></canvas></div>
        </div>
        <div class="chart-wrap">
          <div class="chart-header"><div class="chart-title">Savings Opportunities</div></div>
          <div id="opportunitiesTable"></div>
        </div>
      </div>

      <!-- Scenarios -->
      <div class="chart-header mb-3" style="background:transparent;border:none;padding:0">
        <div>
          <div class="chart-title" style="font-size:16px">Optimization Scenarios</div>
          <div class="chart-subtitle">Three strategies to optimize your finances and reach saving goals faster</div>
        </div>
      </div>
      <div class="section-grid-3 mb-4" id="scenariosGrid"></div>

      <!-- Scenario Comparison Chart -->
      <div class="chart-wrap mb-4">
        <div class="chart-header"><div class="chart-title">Scenario Comparison</div></div>
        <div class="chart-container" style="height:280px"><canvas id="scenarioCompareChart"></canvas></div>
      </div>

      <!-- Budget Recommendation -->
      <div class="chart-wrap">
        <div class="chart-header">
          <div>
            <div class="chart-title">Budget Recommendation (50/30/20 Rule)</div>
            <div class="chart-subtitle">Recommended monthly budget based on avg income of ${Utils.formatCurrencyFull(budgetRec.avg_income||0)}</div>
          </div>
          <div style="font-size:12px;color:var(--violet)">Recommended Savings: ${Utils.formatCurrencyFull(budgetRec.recommended_savings||0)}/month</div>
        </div>
        <div class="table-wrap" id="budgetRecTable"></div>
      </div>
    `;

    // Top categories chart
    // JANGAN pakai c.color: semua kategori hasil import CSV warnanya sama
    // (#6366f1, lihat routes/data_management.py), jadi donut tadinya satu warna.
    // Pakai palet tetap per urutan — top_categories maksimal 8, palet ada 8 warna.
    const TOP_CAT_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#f43f5e', '#06b6d4', '#ec4899', '#f97316'];
    const cats = analysis.top_categories || [];
    Charts.doughnutChart('topCatChart',
      cats.map(c => c.name),
      cats.map(c => c.monthly_avg),
      cats.map((c, i) => TOP_CAT_COLORS[i % TOP_CAT_COLORS.length])
    );

    // Opportunities
    const opps = analysis.savings_opportunities || [];
    document.getElementById('opportunitiesTable').innerHTML = opps.length ? `
      <table class="fs-table">
        <thead><tr><th>Category</th><th>Current Avg</th><th>Save 10%</th><th>Save 20%</th><th>Save 30%</th></tr></thead>
        <tbody>
          ${opps.map(o => `<tr>
            <td style="color:var(--text-primary);font-weight:500">${o.category}</td>
            <td class="amount-mono">${Utils.formatCurrencyFull(o.current)}</td>
            <td style="color:var(--emerald);font-family:'JetBrains Mono',monospace">${Utils.formatCurrencyFull(o.potential_savings_10pct)}</td>
            <td style="color:var(--cyan);font-family:'JetBrains Mono',monospace">${Utils.formatCurrencyFull(o.potential_savings_20pct)}</td>
            <td style="color:var(--blue);font-family:'JetBrains Mono',monospace">${Utils.formatCurrencyFull(o.potential_savings_30pct)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    ` : `<div class="empty-state" style="padding:40px"><p>No flexible expense categories found</p></div>`;

    // Scenario cards
    const sc = scenarios.scenarios || [];
    const scColors = ['conservative', 'moderate', 'aggressive'];
    document.getElementById('scenariosGrid').innerHTML = sc.map((s, i) => `
      <div class="scenario-card ${scColors[i]}">
        <div class="scenario-label">${s.scenario}</div>
        <div style="font-size:18px;font-weight:700;color:var(--text-primary);margin:6px 0">${s.reduction_pct}% reduction</div>
        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:16px">${s.description}</div>
        <div class="divider"></div>
        <div class="d-flex flex-column gap-2 mt-3">
          ${this._scenarioRow('Monthly Savings', Utils.formatCurrencyFull(s.total_monthly_savings), 'var(--emerald)')}
          ${this._scenarioRow('Total Expense', Utils.formatCurrencyFull(s.total_expense), 'var(--rose)')}
          ${this._scenarioRow('Saving Deposit', Utils.formatCurrencyFull(s.recommended_saving_deposit), 'var(--violet)')}
          ${this._scenarioRow('Net Remaining', Utils.formatCurrencyFull(s.remaining_balance), 'var(--blue)')}
          ${s.estimated_smartwatch_date ? this._scenarioRow('Smartwatch Est.', Utils.formatDate(s.estimated_smartwatch_date), 'var(--cyan)') : ''}
          ${s.months_to_smartwatch ? this._scenarioRow('Months to Goal', s.months_to_smartwatch + ' months', 'var(--amber)') : ''}
        </div>
        <div class="mt-3">
          <button class="btn-secondary-fs w-100" onclick="OptimizationPage._showBudgetBreakdown(${i})">${Utils.svgIcon('target',13)} View Budget Breakdown</button>
        </div>
      </div>
    `).join('');

    // Store for later
    this._scenarios = sc;

    // Comparison chart
    if (sc.length) {
      Charts.groupedBarChart('scenarioCompareChart', sc.map(s => s.scenario), [
        Charts.makeBarDataset('Total Expense', sc.map(s => s.total_expense), '#f43f5e'),
        Charts.makeBarDataset('Monthly Savings', sc.map(s => s.total_monthly_savings), '#10b981'),
        Charts.makeBarDataset('Net Remaining', sc.map(s => s.remaining_balance), '#3b82f6'),
      ], { plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } } });
    }

    // Budget rec table
    const recs = budgetRec.recommendations || [];
    document.getElementById('budgetRecTable').innerHTML = `
      <table class="fs-table">
        <thead><tr><th>Category</th><th>Current Avg</th><th>Recommended</th><th>Status</th></tr></thead>
        <tbody>
          ${recs.map(r => `<tr>
            <td style="color:var(--text-primary);font-weight:500">${r.category}</td>
            <td class="amount-mono">${Utils.formatCurrencyFull(r.current_avg)}</td>
            <td class="amount-mono">${Utils.formatCurrencyFull(r.recommended_budget)}</td>
            <td>${r.over_budget
              ? `<span style="color:var(--rose);font-size:12px;font-weight:600">${Utils.svgIcon('alert-triangle',12)} Over budget</span>`
              : `<span style="color:var(--emerald);font-size:12px;font-weight:600">${Utils.svgIcon('check',12)} On track</span>`}</td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  },

  _scenarioRow(label, value, color) {
    return `<div class="d-flex justify-content-between align-items-center">
      <span style="font-size:12px;color:var(--text-muted)">${label}</span>
      <span style="font-size:13px;font-weight:600;color:${color};font-family:'JetBrains Mono',monospace">${value}</span>
    </div>`;
  },

  _showBudgetBreakdown(idx) {
    const s = this._scenarios?.[idx];
    if (!s) return;
    const rows = s.budget_breakdown || [];
    Utils.openModal(`${s.scenario} Budget Breakdown`,
      `<table class="fs-table">
        <thead><tr><th>Category</th><th>Recommended Budget</th><th>Savings vs Current</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td style="color:var(--text-primary)">${r.category}</td>
            <td class="amount-mono">${Utils.formatCurrencyFull(r.budget)}</td>
            <td style="color:${r.saving>0?'var(--emerald)':'var(--text-muted)'};font-family:'JetBrains Mono',monospace">${r.saving>0?'Save '+Utils.formatCurrencyFull(r.saving):'—'}</td>
          </tr>`).join('')}
        </tbody>
      </table>`,
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Close</button>`,
      'modal-lg'
    );
  }
};
