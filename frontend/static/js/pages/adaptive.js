// ===== ADAPTIVE INSIGHTS PAGE =====

const AdaptivePage = {
  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-adaptive">Adaptive Analytics</span>
        <button class="btn-secondary-fs" id="btnRefreshAdaptive">${Utils.svgIcon('refresh-cw',14)} Refresh Analysis</button>
      </div>

      <div class="insight-card info mb-4">
        <div class="insight-icon">${Utils.svgIcon('zap',16)}</div>
        <div>
          <div class="insight-title">Adaptive Financial Intelligence — BI Component</div>
          <div class="insight-body">Sistem ini secara otomatis mendeteksi perubahan pola keuangan, mengidentifikasi anomali, dan menghasilkan rekomendasi yang disesuaikan dengan kondisi finansial terkini.</div>
        </div>
      </div>

      <div id="adaptiveContent"><div class="loading-wrap" style="padding:80px"><div class="spinner"></div><span>Analyzing patterns...</span></div></div>
    `;

    document.getElementById('btnRefreshAdaptive')?.addEventListener('click', () => this._load());
    await this._load();
  },

  async _load() {
    const el = document.getElementById('adaptiveContent');
    el.innerHTML = `<div class="loading-wrap" style="padding:80px"><div class="spinner"></div><span>Analyzing patterns...</span></div>`;
    try {
      const [insights, alerts, anomalies] = await Promise.allSettled([
        API.getInsights(),
        API.getAlerts(),
        API.getAnomalies()
      ]);
      this._render(
        insights.status === 'fulfilled' ? insights.value : { insights: [] },
        alerts.status === 'fulfilled' ? alerts.value : { alerts: [] },
        anomalies.status === 'fulfilled' ? anomalies.value : []
      );
    } catch (e) {
      el.innerHTML = `<div class="empty-state"><p style="color:var(--rose)">${e.message}</p></div>`;
    }
  },

  _render(insightsData, alertsData, anomalies) {
    const insights = insightsData.insights || [];
    const alerts = alertsData.alerts || [];
    const summary = insightsData.summary || {};

    document.getElementById('adaptiveContent').innerHTML = `
      <!-- Current Month Summary -->
      <div class="kpi-grid mb-4">
        <div class="kpi-card income">
          <div class="kpi-icon">${Utils.svgIcon('trending-up',18)}</div>
          <div class="kpi-label">This Month Income</div>
          <div class="kpi-value">${Utils.formatCurrency(summary.cur_income||0)}</div>
        </div>
        <div class="kpi-card expense">
          <div class="kpi-icon">${Utils.svgIcon('trending-down',18)}</div>
          <div class="kpi-label">This Month Expense</div>
          <div class="kpi-value">${Utils.formatCurrency(summary.cur_expense||0)}</div>
        </div>
        <div class="kpi-card ratio">
          <div class="kpi-icon">${Utils.svgIcon('pie-chart',18)}</div>
          <div class="kpi-label">Expense Ratio</div>
          <div class="kpi-value" style="color:${(summary.expense_ratio||0)>80?'var(--rose)':(summary.expense_ratio||0)>60?'var(--amber)':'var(--emerald)'}">${(summary.expense_ratio||0).toFixed(1)}%</div>
        </div>
        <div class="kpi-card balance">
          <div class="kpi-icon">${Utils.svgIcon('target',18)}</div>
          <div class="kpi-label">Net This Month</div>
          <div class="kpi-value" style="color:${(summary.net||0)>=0?'var(--emerald)':'var(--rose)'}">${Utils.formatCurrency(summary.net||0)}</div>
        </div>
      </div>

      <div class="section-grid-2 mb-4">
        <!-- Alerts -->
        <div class="chart-wrap">
          <div class="chart-header">
            <div class="chart-title">
              ${Utils.svgIcon('alert-triangle',14)} Financial Alerts
              ${alerts.length ? `<span style="background:var(--rose);color:white;border-radius:10px;padding:1px 7px;font-size:11px;font-weight:700">${alerts.length}</span>` : ''}
            </div>
          </div>
          <div id="alertsList" style="padding:4px 0">
            ${alerts.length ? alerts.map(a => this._alertCard(a)).join('') : `<div class="empty-state" style="padding:32px"><div class="empty-icon">${Utils.svgIcon('check-circle',24)}</div><p class="mt-2" style="color:var(--emerald)">No alerts — finances look good!</p></div>`}
          </div>
        </div>

        <!-- Anomalies -->
        <div class="chart-wrap">
          <div class="chart-header">
            <div class="chart-title">${Utils.svgIcon('zap',14)} Spending Anomalies</div>
            <span style="font-size:11px;color:var(--text-muted)">vs 3-month average</span>
          </div>
          ${anomalies.length
            ? `<div class="chart-container" style="height:220px"><canvas id="anomalyChart"></canvas></div>
               <div class="table-wrap mt-2" id="anomalyTable"></div>`
            : `<div class="empty-state" style="padding:32px"><div class="empty-icon">${Utils.svgIcon('check-circle',24)}</div><p class="mt-2" style="color:var(--emerald)">No anomalies detected</p></div>`}
        </div>
      </div>

      <!-- Financial Insights -->
      <div class="chart-wrap">
        <div class="chart-header">
          <div class="chart-title">${Utils.svgIcon('pie-chart',14)} Financial Insights</div>
          <span style="font-size:11px;color:var(--text-muted)">AI-generated analysis</span>
        </div>
        <div class="p-2">
          ${insights.length
            ? `<div style="display:grid;gap:10px">${insights.map(ins => this._insightCard(ins)).join('')}</div>`
            : `<div class="empty-state" style="padding:32px"><p>No insights available yet. Add more transactions to generate analysis.</p></div>`}
        </div>
      </div>
    `;

    // Anomaly chart
    if (anomalies.length) {
      Charts.groupedBarChart('anomalyChart',
        anomalies.map(a => a.category),
        [
          Charts.makeBarDataset('Current Month', anomalies.map(a => a.current), '#f43f5e'),
          Charts.makeBarDataset('3-Month Avg', anomalies.map(a => a.avg_3m), '#3b82f6'),
        ],
        { plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } } }
      );

      document.getElementById('anomalyTable').innerHTML = `
        <table class="fs-table">
          <thead><tr><th>Category</th><th>This Month</th><th>3M Avg</th><th>Increase</th><th>Severity</th></tr></thead>
          <tbody>
            ${anomalies.map(a => `<tr>
              <td style="color:var(--text-primary);font-weight:500">
                <div style="display:flex;align-items:center;gap:6px">
                  <div style="width:10px;height:10px;border-radius:50%;background:${a.color}"></div>${a.category}
                </div>
              </td>
              <td class="amount-expense">${Utils.formatCurrencyFull(a.current)}</td>
              <td class="amount-mono">${Utils.formatCurrencyFull(a.avg_3m)}</td>
              <td style="color:var(--rose);font-weight:600">+${a.increase_pct}%</td>
              <td><span style="font-size:11px;font-weight:600;color:${a.severity==='high'?'var(--rose)':'var(--amber)'};background:${a.severity==='high'?'var(--rose-glow)':'rgba(245,158,11,0.1)'};padding:2px 8px;border-radius:10px">${a.severity}</span></td>
            </tr>`).join('')}
          </tbody>
        </table>`;
    }
  },

  _alertCard(a) {
    const typeMap = { danger: 'danger', warning: 'warning', info: 'info', critical: 'danger' };
    const t = typeMap[a.type] || 'warning';
    return `<div class="alert-card ${t}">
      <div class="alert-icon">${Utils.svgIcon(a.icon || 'alert-triangle', 16)}</div>
      <div>
        <div style="font-size:13px;font-weight:600;color:var(--text-primary);margin-bottom:2px">${a.title}</div>
        <div style="font-size:12px;color:var(--text-secondary)">${a.message}</div>
      </div>
    </div>`;
  },

  _insightCard(ins) {
    return `<div class="insight-card ${ins.type}">
      <div class="insight-icon">${Utils.svgIcon(ins.icon || 'info', 16)}</div>
      <div style="flex:1">
        <div class="insight-title">${ins.title}</div>
        <div class="insight-body">${ins.body}</div>
        ${ins.action ? `<div class="insight-action">${Utils.svgIcon('arrow-up',11)} ${ins.action}</div>` : ''}
      </div>
    </div>`;
  }
};
