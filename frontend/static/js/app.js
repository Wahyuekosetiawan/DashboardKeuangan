// ===== FINSIGHT MAIN APP =====

const App = {
  currentPage: null,

  pages: {
    overview: {
      title: 'Financial Overview',
      subtitle: 'Descriptive Analytics — Real-time financial snapshot',
      module: () => OverviewPage
    },
    transactions: {
      title: 'Transactions',
      subtitle: 'Manage and track all your transactions',
      module: () => TransactionsPage
    },
    reports: {
      title: 'Financial Reports',
      subtitle: 'Annual and monthly performance analysis',
      module: () => ReportsPage
    },
    'saving-goals': {
      title: 'Saving Goals',
      subtitle: 'Track progress toward your smartwatch purchase',
      module: () => SavingGoalsPage
    },
    predictive: {
      title: 'Predictive Analytics',
      subtitle: 'Forecast income, expenses, and balance using historical data',
      module: () => PredictivePage
    },
    optimization: {
      title: 'Financial Optimization',
      subtitle: 'Prescriptive Analytics — Scenario-based spending strategies',
      module: () => OptimizationPage
    },
    adaptive: {
      title: 'Adaptive Insights',
      subtitle: 'Adaptive Analytics — Real-time pattern detection & recommendations',
      module: () => AdaptivePage
    },
    'data-management': {
      title: 'Data Management',
      subtitle: 'Import, export, and manage your financial data',
      module: () => DataManagementPage
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure budgets, categories, and app preferences',
      module: () => SettingsPage
    }
  },

  async init() {
    // Set date in topbar
    const dateEl = document.getElementById('topbarDate');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
      });
    }

    // Load user name
    try {
      const settings = await API.getSettings();
      if (settings.user_name) {
        document.getElementById('sidebarUserName').textContent = settings.user_name;
      }
    } catch (e) {}

    // Nav click handler
    document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = link.dataset.page;
        this.navigate(page);
        // Close mobile sidebar
        document.getElementById('sidebar')?.classList.remove('open');
        document.getElementById('sidebarOverlay')?.classList.remove('show');
      });
    });

    // Mobile sidebar toggle
    document.getElementById('menuToggle')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.add('open');
      document.getElementById('sidebarOverlay')?.classList.add('show');
    });
    document.getElementById('sidebarClose')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebarOverlay')?.classList.remove('show');
    });
    document.getElementById('sidebarOverlay')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebarOverlay')?.classList.remove('show');
    });

    // Alert button
    document.getElementById('alertBtn')?.addEventListener('click', () => {
      this.navigate('adaptive');
    });

    // Load alerts badge
    this._loadAlertBadge();

    // Navigate to overview by default
    this.navigate('overview');
  },

  async navigate(page) {
    if (!this.pages[page]) page = 'overview';

    // Update nav active state
    document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === page);
    });

    // Update topbar
    const info = this.pages[page];
    document.getElementById('pageTitle').textContent = info.title;
    document.getElementById('pageSubtitle').textContent = info.subtitle;

    // Show loading
    document.getElementById('contentArea').innerHTML = `
      <div class="loading-wrap" style="padding:80px">
        <div class="spinner"></div>
        <span>Loading ${info.title}...</span>
      </div>`;

    this.currentPage = page;

    // Render page
    try {
      const module = info.module();
      await module.render();
    } catch (e) {
      console.error('Page render error:', e);
      document.getElementById('contentArea').innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${Utils.svgIcon('x-circle', 28)}</div>
          <p class="mt-3" style="color:var(--rose)">Error loading page: ${e.message}</p>
          <button class="btn-secondary-fs mt-3" onclick="App.navigate('${page}')">Retry</button>
        </div>`;
    }
  },

  async _loadAlertBadge() {
    try {
      const data = await API.getAlerts();
      const count = data.count || 0;
      const wrap = document.getElementById('alertBadgeWrap');
      if (wrap) wrap.style.display = count > 0 ? 'block' : 'none';
    } catch (e) {}
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
