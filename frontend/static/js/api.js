// ===== FINSIGHT API CLIENT =====

const API = {
  base: '/api',

  async _fetch(url, options = {}) {
    try {
      const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json', ...options.headers },
        ...options
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      return await res.json();
    } catch (e) {
      console.error('API Error:', url, e.message);
      throw e;
    }
  },

  get(path, params = {}) {
    const q = new URLSearchParams(params).toString();
    return this._fetch(`${this.base}${path}${q ? '?' + q : ''}`);
  },

  post(path, body) {
    return this._fetch(`${this.base}${path}`, { method: 'POST', body: JSON.stringify(body) });
  },

  put(path, body) {
    return this._fetch(`${this.base}${path}`, { method: 'PUT', body: JSON.stringify(body) });
  },

  delete(path) {
    return this._fetch(`${this.base}${path}`, { method: 'DELETE' });
  },

  // Overview
  getKPI: (params) => API.get('/overview/kpi', params),
  getDailyTrend: (params) => API.get('/overview/daily-trend', params),
  getCategoryExpense: (params) => API.get('/overview/category-expense', params),
  getWeeklyCashflow: (params) => API.get('/overview/weekly-cashflow', params),
  getTopExpenses: (params) => API.get('/overview/top-expenses', params),
  getMonthlyPerformance: () => API.get('/overview/monthly-performance'),
  getBudgetVsActual: (params) => API.get('/overview/budget-vs-actual', params),

  // Transactions
  getTransactions: (params) => API.get('/transactions/', params),
  getTransaction: (id) => API.get(`/transactions/${id}`),
  createTransaction: (data) => API.post('/transactions/', data),
  updateTransaction: (id, data) => API.put(`/transactions/${id}`, data),
  deleteTransaction: (id) => API.delete(`/transactions/${id}`),
  bulkDelete: (ids) => API.post('/transactions/bulk-delete', { ids }),

  // Categories
  getCategories: (params) => API.get('/categories/', params),
  createCategory: (data) => API.post('/categories/', data),
  updateCategory: (id, data) => API.put(`/categories/${id}`, data),
  deleteCategory: (id) => API.delete(`/categories/${id}`),

  // Saving Goals
  getSavingGoals: () => API.get('/saving-goals/'),
  getSavingGoal: (id) => API.get(`/saving-goals/${id}`),
  createSavingGoal: (data) => API.post('/saving-goals/', data),
  updateSavingGoal: (id, data) => API.put(`/saving-goals/${id}`, data),
  addDeposit: (goalId, data) => API.post(`/saving-goals/${goalId}/deposit`, data),
  deleteDeposit: (did) => API.delete(`/saving-goals/deposits/${did}`),
  simulateSaving: (goalId, params) => API.get(`/saving-goals/${goalId}/simulation`, params),
  getSavingHistory: (goalId) => API.get(`/saving-goals/${goalId}/history-chart`),

  // Predictive
  getForecast: (params) => API.get('/predictive/forecast', params),
  getCompare: (tipe, params) => API.get(`/predictive/compare/${tipe}`, params),
  getSavingForecast: (goalId) => API.get(`/predictive/saving-goal/${goalId}`),

  // Optimization
  getOptimizationAnalysis: () => API.get('/optimization/analysis'),
  getScenarios: () => API.get('/optimization/scenarios'),
  getBudgetRecommendation: () => API.get('/optimization/budget-recommendation'),

  // Adaptive
  getInsights: () => API.get('/adaptive/insights'),
  getAlerts: () => API.get('/adaptive/alerts'),
  getAnomalies: () => API.get('/adaptive/anomalies'),

  // Reports
  getReportSummary: (params) => API.get('/reports/summary', params),
  exportXLSX: (params) => {
    const q = new URLSearchParams(params).toString();
    window.location.href = `/api/reports/export/xlsx${q ? '?' + q : ''}`;
  },
  exportCSV: (params) => {
    const q = new URLSearchParams(params).toString();
    window.location.href = `/api/reports/export/csv${q ? '?' + q : ''}`;
  },
  downloadTemplateXLSX: () => { window.location.href = '/api/reports/template/xlsx'; },
  downloadTemplateCSV: () => { window.location.href = '/api/reports/template/csv'; },

  // Data Management
  getDataStats: () => API.get('/data/stats'),
  clearDemo: () => API.post('/data/clear-demo', {}),

  // Settings
  getSettings: () => API.get('/settings/'),
  updateSettings: (data) => API.put('/settings/', data),
  getBudgets: (params) => API.get('/settings/budgets', params),
  upsertBudget: (data) => API.post('/settings/budgets', data),
  deleteBudget: (id) => API.delete(`/settings/budgets/${id}`),
};
