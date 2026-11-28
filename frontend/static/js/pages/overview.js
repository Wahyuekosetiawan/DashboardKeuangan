// ===== OVERVIEW PAGE =====

const OverviewPage = {
  period: 'this_month',

  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
        <div class="period-filter" id="periodFilter">
          ${['this_month','last_month','last_3_months','last_6_months','this_year','all'].map(p =>
            `<button class="period-btn ${p === this.period ? 'active' : ''}" data-period="${p}">${this._periodLabel(p)}</button>`
          ).join('')}
        </div>
        <span class="bi-component-badge bi-descriptive">Descriptive Analytics</span>
      </div>

      <!-- KPI -->
      <div class="kpi-grid" id="kpiGrid">
        ${this._kpiSkeleton()}
      </div>

      <!-- Row 1: Daily Trend + Category Expense -->
      <div class="section-grid-2 mb-4">
        <div class="chart-wrap">
          <div class="chart-header">
            <div>
              <div class="chart-title">Daily Transaction Trend</div>
              <div class="chart-subtitle">Income vs expense per day</div>
            </div>
          </div>
          <div class="chart-container" style="height:240px"><canvas id="dailyTrendChart"></canvas></div>
        </div>
        <div class="chart-wrap">
          <div class="chart-header">
            <div>
              <div class="chart-title">Expense by Category</div>
              <div class="chart-subtitle">Ranked by amount</div>
            </div>
          </div>
          <div class="chart-container" style="height:240px"><canvas id="categoryChart"></canvas></div>
        </div>
      </div>

      <!-- Row 2: Weekly Cashflow + Budget vs Actual -->
      <div class="section-grid-2 mb-4">
        <div class="chart-wrap">
          <div class="chart-header">
            <div>
              <div class="chart-title">Weekly Cash Flow</div>
              <div class="chart-subtitle">Income vs expense per week</div>
            </div>
          </div>
          <div class="chart-container" style="height:240px"><canvas id="weeklyCashflowChart"></canvas></div>
        </div>
        <div class="chart-wrap">
          <div class="chart-header">
            <div>
              <div class="chart-title">Budget vs Actual</div>
              <div class="chart-subtitle">Current month spending</div>
            </div>
          </div>
          <div class="chart-container" style="height:240px"><canvas id="budgetVsActualChart"></canvas></div>
        </div>
      </div>

      <!-- Row 3: Monthly Performance + Top Expenses -->
      <div class="section-grid-2 mb-4">
        <div class="chart-wrap">
          <div class="chart-header">
            <div>
              <div class="chart-title">Monthly Financial Performance</div>
              <div class="chart-subtitle">Last 6 months overview</div>
            </div>
          </div>
          <div class="chart-container" style="height:260px"><canvas id="monthlyPerfChart"></canvas></div>
        </div>
        <div class="chart-wrap">
          <div class="chart-header">
            <div>
              <div class="chart-title">Top 5 Expenses</div>
              <div class="chart-subtitle">Largest individual transactions</div>
            </div>
          </div>
          <div id="topExpensesTable"></div>
        </div>
      </div>
    `;

    this._bindPeriodFilter();
    await this._loadAll();
  },

  _periodLabel(p) {
    const map = { this_month: 'This Month', last_month: 'Last Month', last_3_months: '3 Months', last_6_months: '6 Months', this_year: 'This Year', all: 'All' };
    return map[p] || p;
  },

  _kpiSkeleton() {
    return ['income','expense','balance','savings','ratio'].map(k => `
      <div class="kpi-card ${k}">
        <div class="loading-skeleton" style="height:12px;width:60%;margin-bottom:12px"></div>
        <div class="loading-skeleton" style="height:28px;width:80%;margin-bottom:8px"></div>
        <div class="loading-skeleton" style="height:12px;width:50%"></div>
      </div>
    `).join('');
  },

  _bindPeriodFilter() {
    document.getElementById('periodFilter')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.period-btn');
      if (!btn) return;
      this.period = btn.dataset.period;
      document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      await this._loadAll();
    });
  },

  async _loadAll() {
    const params = { period: this.period };
    const [kpi, daily, cats, weekly, top, monthly, bva] = await Promise.allSettled([
      API.getKPI(params),
      API.getDailyTrend(params),
      API.getCategoryExpense(params),
      API.getWeeklyCashflow(params),
      API.getTopExpenses(params),
      API.getMonthlyPerformance(),
      API.getBudgetVsActual()
    ]);

    if (kpi.status === 'fulfilled') this._renderKPI(kpi.value);
    if (daily.status === 'fulfilled') this._renderDailyTrend(daily.value);
    if (cats.status === 'fulfilled') this._renderCategoryChart(cats.value);
    if (weekly.status === 'fulfilled') this._renderWeeklyCashflow(weekly.value);
    if (top.status === 'fulfilled') this._renderTopExpenses(top.value);
    if (monthly.status === 'fulfilled') this._renderMonthlyPerf(monthly.value);
    if (bva.status === 'fulfilled') this._renderBudgetVsActual(bva.value);
  },

  _renderKPI(data) {
    document.getElementById('kpiGrid').innerHTML = `
      <div class="kpi-card income">
        <div class="kpi-icon">${Utils.svgIcon('trending-up', 18)}</div>
        <div class="kpi-label">Total Income</div>
        <div class="kpi-value">${Utils.formatCurrency(data.income)}</div>
        ${Utils.changeIndicator(data.income_change)}
      </div>
      <div class="kpi-card expense">
        <div class="kpi-icon">${Utils.svgIcon('trending-down', 18)}</div>
        <div class="kpi-label">Total Expense</div>
        <div class="kpi-value">${Utils.formatCurrency(data.expense)}</div>
        ${Utils.changeIndicator(data.expense_change, true)}
      </div>
      <div class="kpi-card balance">
        <div class="kpi-icon">${Utils.svgIcon('target', 18)}</div>
        <div class="kpi-label">Net Balance</div>
        <div class="kpi-value" style="color:${data.net_balance >= 0 ? 'var(--emerald)' : 'var(--rose)'}">${Utils.formatCurrency(data.net_balance)}</div>
        <span class="kpi-change neutral" style="font-size:11px">After expenses & savings</span>
      </div>
      <div class="kpi-card savings">
        <div class="kpi-icon">${Utils.svgIcon('piggy-bank', 18)}</div>
        <div class="kpi-label">Savings Deposited</div>
        <div class="kpi-value text-violet">${Utils.formatCurrency(data.savings)}</div>
        <span class="kpi-change neutral" style="font-size:11px">Excluded from expenses</span>
      </div>
      <div class="kpi-card ratio">
        <div class="kpi-icon">${Utils.svgIcon('pie-chart', 18)}</div>
        <div class="kpi-label">Expense Ratio</div>
        <div class="kpi-value" style="color:${data.expense_ratio > 80 ? 'var(--rose)' : data.expense_ratio > 60 ? 'var(--amber)' : 'var(--emerald)'}">${data.expense_ratio.toFixed(1)}%</div>
        <span class="kpi-change neutral" style="font-size:11px">% of income spent</span>
      </div>
    `;
  },

  _renderDailyTrend(data) {
    const labels = data.map(d => Utils.formatDateShort(d.date));
    Charts.lineChart('dailyTrendChart', labels, [
      Charts.makeLineDataset('Income', data.map(d => d.income), '#10b981', true),
      Charts.makeLineDataset('Expense', data.map(d => d.expense), '#f43f5e', true),
    ], {
      plugins: {
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` }
        }
      }
    });
  },

  _renderCategoryChart(data) {
    const top8 = data.slice(0, 8);
    Charts.horizontalBarChart('categoryChart',
      top8.map(d => d.category),
      top8.map(d => d.amount),
      top8.map(d => d.color),
      {
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${Utils.formatCurrencyFull(ctx.parsed.x)} (${top8[ctx.dataIndex]?.percentage?.toFixed(1)}%)`
            }
          }
        }
      }
    );
  },

  _renderWeeklyCashflow(data) {
    Charts.groupedBarChart('weeklyCashflowChart', data.map(d => d.week), [
      Charts.makeBarDataset('Income', data.map(d => d.income), '#10b981'),
      Charts.makeBarDataset('Expense', data.map(d => d.expense), '#f43f5e'),
    ], {
      plugins: {
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } }
      }
    });
  },

  _renderTopExpenses(data) {
    if (!data.length) {
      document.getElementById('topExpensesTable').innerHTML = `<div class="empty-state"><div class="empty-icon">${Utils.svgIcon('info',24)}</div><p>No expenses found</p></div>`;
      return;
    }
    document.getElementById('topExpensesTable').innerHTML = `
      <div class="table-wrap">
        <table class="fs-table">
          <thead><tr>
            <th>Transaction</th><th>Date</th><th>Category</th><th>Amount</th>
          </tr></thead>
          <tbody>
            ${data.map(t => `
              <tr>
                <td class="fw-500" style="color:var(--text-primary)">${t.name}</td>
                <td>${Utils.formatDateShort(t.date)}</td>
                <td><span class="badge-category" style="border-color:${t.category_color}40;color:${t.category_color}">${t.category}</span></td>
                <td class="amount-expense">${Utils.formatCurrencyFull(t.amount)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  _renderMonthlyPerf(data) {
    Charts.areaLine('monthlyPerfChart', data.map(d => d.month_label), [
      Charts.makeLineDataset('Income', data.map(d => d.income), '#10b981', false),
      Charts.makeLineDataset('Expense', data.map(d => d.expense), '#f43f5e', false),
      Charts.makeLineDataset('Net Balance', data.map(d => d.balance), '#3b82f6', false),
    ], {
      plugins: {
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } }
      }
    });
  },

  _renderBudgetVsActual(data) {
    if (!data.length) {
      const ctx = document.getElementById('budgetVsActualChart');
      if (ctx) ctx.parentElement.innerHTML = `<div class="empty-state" style="height:240px"><div class="empty-icon">${Utils.svgIcon('info',24)}</div><p class="mt-2">No budget set for this month.<br><small>Go to Settings to add budgets.</small></p></div>`;
      return;
    }
    Charts.groupedBarChart('budgetVsActualChart', data.map(d => d.category), [
      Charts.makeBarDataset('Budget', data.map(d => d.budget), '#3b82f6'),
      Charts.makeBarDataset('Actual', data.map(d => d.actual), '#f59e0b'),
    ], {
      plugins: {
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } }
      }
    });
  }
};
