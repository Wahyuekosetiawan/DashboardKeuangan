// ===== FINANCIAL REPORTS PAGE =====

const ReportsPage = {
  year: new Date().getFullYear(),

  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-descriptive">Descriptive Analytics</span>
        <div class="d-flex gap-2 align-items-center flex-wrap">
          <select class="form-select" id="reportYear" style="width:120px">
            ${[0,1,2].map(i => { const y = new Date().getFullYear()-i; return `<option value="${y}" ${y===this.year?'selected':''}>${y}</option>`; }).join('')}
          </select>
          <button class="btn-secondary-fs" id="btnExportXLSX">${Utils.svgIcon('download',14)} Export XLSX</button>
          <button class="btn-secondary-fs" id="btnExportCSV">${Utils.svgIcon('download',14)} Export CSV</button>
        </div>
      </div>

      <!-- Annual Summary Table -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div class="chart-title">Annual Summary <span id="reportYearLabel"></span></div>
        </div>
        <div class="table-wrap" id="summaryTable">
          <div class="loading-wrap"><div class="spinner"></div></div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="section-grid-2 mb-4">
        <div class="chart-wrap">
          <div class="chart-header">
            <div class="chart-title">Monthly Income vs Expense</div>
          </div>
          <div class="chart-container" style="height:260px"><canvas id="annualBarChart"></canvas></div>
        </div>
        <div class="chart-wrap">
          <div class="chart-header">
            <div class="chart-title">Monthly Net Balance</div>
          </div>
          <div class="chart-container" style="height:260px"><canvas id="netBalanceChart"></canvas></div>
        </div>
      </div>

      <!-- Savings chart -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div class="chart-title">Monthly Savings Deposited</div>
        </div>
        <div class="chart-container" style="height:200px"><canvas id="savingsChart"></canvas></div>
      </div>
    `;

    document.getElementById('reportYear')?.addEventListener('change', (e) => {
      this.year = parseInt(e.target.value);
      this._load();
    });
    document.getElementById('btnExportXLSX')?.addEventListener('click', () => API.exportXLSX({}));
    document.getElementById('btnExportCSV')?.addEventListener('click', () => API.exportCSV({}));

    await this._load();
  },

  async _load() {
    document.getElementById('reportYearLabel').textContent = this.year;
    const data = await API.getReportSummary({ year: this.year });
    this._renderTable(data.months);
    this._renderCharts(data.months);
  },

  _renderTable(months) {
    const totals = months.reduce((acc, m) => {
      acc.income += m.income; acc.expense += m.expense;
      acc.savings += m.savings; acc.net += m.net;
      return acc;
    }, { income: 0, expense: 0, savings: 0, net: 0 });

    document.getElementById('summaryTable').innerHTML = `
      <table class="fs-table">
        <thead><tr>
          <th>Month</th>
          <th>Income</th>
          <th>Expense</th>
          <th>Savings</th>
          <th>Net</th>
          <th>Expense Ratio</th>
        </tr></thead>
        <tbody>
          ${months.map(m => {
            const ratio = m.income > 0 ? (m.expense / m.income * 100) : 0;
            const noData = m.income === 0 && m.expense === 0;
            return `<tr style="${noData ? 'opacity:0.4' : ''}">
              <td style="font-weight:600;color:var(--text-primary)">${m.month_label}</td>
              <td class="amount-income">+ ${Utils.formatCurrencyFull(m.income)}</td>
              <td class="amount-expense">- ${Utils.formatCurrencyFull(m.expense)}</td>
              <td style="color:var(--violet);font-family:'JetBrains Mono',monospace">${Utils.formatCurrencyFull(m.savings)}</td>
              <td class="${m.net >= 0 ? 'amount-income' : 'amount-expense'}">${Utils.formatCurrencyFull(m.net)}</td>
              <td>
                <div class="d-flex align-items-center gap-2">
                  <div class="progress-bar-wrap" style="width:60px">
                    <div class="progress-bar-fill ${ratio > 80 ? 'rose' : ratio > 60 ? 'amber' : 'emerald'}" style="width:${Math.min(ratio,100)}%"></div>
                  </div>
                  <span style="font-size:12px;color:${ratio>80?'var(--rose)':ratio>60?'var(--amber)':'var(--emerald)'}">${ratio.toFixed(1)}%</span>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
        <tfoot>
          <tr style="border-top:2px solid var(--border-light);font-weight:700">
            <td style="color:var(--text-primary)">Total ${this.year}</td>
            <td class="amount-income">+ ${Utils.formatCurrencyFull(totals.income)}</td>
            <td class="amount-expense">- ${Utils.formatCurrencyFull(totals.expense)}</td>
            <td style="color:var(--violet);font-family:'JetBrains Mono',monospace">${Utils.formatCurrencyFull(totals.savings)}</td>
            <td class="${totals.net>=0?'amount-income':'amount-expense'}">${Utils.formatCurrencyFull(totals.net)}</td>
            <td style="color:var(--text-muted);font-size:12px">${totals.income>0?(totals.expense/totals.income*100).toFixed(1)+'%':'—'}</td>
          </tr>
        </tfoot>
      </table>
    `;
  },

  _renderCharts(months) {
    const labels = months.map(m => m.month_label);
    Charts.groupedBarChart('annualBarChart', labels, [
      Charts.makeBarDataset('Income', months.map(m => m.income), '#10b981'),
      Charts.makeBarDataset('Expense', months.map(m => m.expense), '#f43f5e'),
    ], { plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } } });

    Charts.lineChart('netBalanceChart', labels, [
      { ...Charts.makeLineDataset('Net Balance', months.map(m => m.net), '#3b82f6', true),
        fill: true,
        backgroundColor: (ctx) => {
          const chart = ctx.chart;
          const { ctx: c, chartArea } = chart;
          if (!chartArea) return 'transparent';
          const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, 'rgba(59,130,246,0.3)');
          gradient.addColorStop(1, 'rgba(59,130,246,0.02)');
          return gradient;
        }
      }
    ], { plugins: { tooltip: { callbacks: { label: ctx => ` Net: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } } });

    Charts.barChart('savingsChart', labels, [
      Charts.makeBarDataset('Savings', months.map(m => m.savings), '#8b5cf6'),
    ], { plugins: { tooltip: { callbacks: { label: ctx => ` Savings: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } } } });
  }
};
