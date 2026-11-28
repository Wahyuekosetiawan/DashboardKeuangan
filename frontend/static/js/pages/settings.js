// ===== SETTINGS PAGE =====

const SettingsPage = {
  categories: [],
  today: new Date(),

  async render() {
    const month = this.today.getMonth() + 1;
    const year = this.today.getFullYear();

    document.getElementById('contentArea').innerHTML = `
      <div class="mb-3"><span class="bi-component-badge bi-descriptive">Settings</span></div>

      <!-- General Settings -->
      <div class="chart-wrap mb-4">
        <div class="chart-header"><div class="chart-title">General Settings</div></div>
        <div id="generalSettings" class="p-1">
          <div class="loading-wrap"><div class="spinner" style="width:24px;height:24px;border-width:2px"></div></div>
        </div>
      </div>

      <!-- Budget Settings -->
      <div class="chart-wrap mb-4">
        <div class="chart-header">
          <div>
            <div class="chart-title">Monthly Budgets</div>
            <div class="chart-subtitle">Set spending limits per category for budget tracking</div>
          </div>
          <div class="d-flex gap-2 align-items-center">
            <select class="form-select" id="budgetMonth" style="width:130px">
              ${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${i+1===month?'selected':''}>${new Date(2024,i).toLocaleString('en',{month:'long'})}</option>`).join('')}
            </select>
            <select class="form-select" id="budgetYear" style="width:90px">
              ${[year, year-1].map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('')}
            </select>
            <button class="btn-primary-fs" id="btnAddBudget">${Utils.svgIcon('plus',13)} Add</button>
          </div>
        </div>
        <div id="budgetList" class="p-1">
          <div class="loading-wrap"><div class="spinner" style="width:24px;height:24px;border-width:2px"></div></div>
        </div>
      </div>

      <!-- BI Component Info -->
      <div class="chart-wrap">
        <div class="chart-header"><div class="chart-title">BI Components Overview</div></div>
        <div class="row g-3 p-3">
          ${this._biComponents()}
        </div>
      </div>
    `;

    this.categories = await API.getCategories();
    document.getElementById('budgetMonth')?.addEventListener('change', () => this._loadBudgets());
    document.getElementById('budgetYear')?.addEventListener('change', () => this._loadBudgets());
    document.getElementById('btnAddBudget')?.addEventListener('click', () => this._openAddBudget());

    await Promise.all([this._loadGeneralSettings(), this._loadBudgets()]);
  },

  async _loadGeneralSettings() {
    const settings = await API.getSettings();
    document.getElementById('generalSettings').innerHTML = `
      <div class="row g-3">
        <div class="col-md-4">
          <label class="form-label">Your Name</label>
          <input type="text" class="form-control" id="settingName" value="${settings.user_name || 'User'}">
        </div>
        <div class="col-md-4">
          <label class="form-label">Currency Symbol</label>
          <select class="form-select" id="settingCurrency">
            <option value="Rp" ${settings.currency_symbol==='Rp'?'selected':''}>Rp (Indonesian Rupiah)</option>
            <option value="$" ${settings.currency_symbol==='$'?'selected':''}>$ (USD)</option>
            <option value="€" ${settings.currency_symbol==='€'?'selected':''}>€ (EUR)</option>
          </select>
        </div>
        <div class="col-12">
          <button class="btn-primary-fs" onclick="SettingsPage._saveSettings()">${Utils.svgIcon('check',14)} Save Settings</button>
        </div>
      </div>
    `;
  },

  async _saveSettings() {
    const data = {
      user_name: document.getElementById('settingName')?.value.trim(),
      currency_symbol: document.getElementById('settingCurrency')?.value
    };
    await API.updateSettings(data);
    document.getElementById('sidebarUserName').textContent = data.user_name || 'User';
    Utils.showToast('Settings saved!', 'success');
  },

  async _loadBudgets() {
    const month = parseInt(document.getElementById('budgetMonth')?.value || this.today.getMonth() + 1);
    const year = parseInt(document.getElementById('budgetYear')?.value || this.today.getFullYear());
    const budgets = await API.getBudgets({ month, year });

    const el = document.getElementById('budgetList');
    if (!budgets.length) {
      el.innerHTML = `<div class="empty-state" style="padding:32px"><p style="font-size:13px">No budgets set for this month.</p></div>`;
      return;
    }

    el.innerHTML = `
      <div class="table-wrap">
        <table class="fs-table">
          <thead><tr><th>Category</th><th>Budget Amount</th><th>Actions</th></tr></thead>
          <tbody>
            ${budgets.map(b => `<tr>
              <td>
                <div style="display:flex;align-items:center;gap:8px">
                  <div style="width:10px;height:10px;border-radius:50%;background:${b.category_color}"></div>
                  <span style="color:var(--text-primary);font-weight:500">${b.category}</span>
                </div>
              </td>
              <td class="amount-mono">${Utils.formatCurrencyFull(b.amount)}</td>
              <td>
                <div class="d-flex gap-2">
                  <button class="btn-ghost" onclick="SettingsPage._editBudget(${b.id},${b.category_id},'${b.category}',${b.amount})">${Utils.svgIcon('edit',13)}</button>
                  <button class="btn-danger-fs" style="padding:4px 8px" onclick="SettingsPage._deleteBudget(${b.id})">${Utils.svgIcon('trash',13)}</button>
                </div>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  _openAddBudget() {
    const month = parseInt(document.getElementById('budgetMonth')?.value);
    const year = parseInt(document.getElementById('budgetYear')?.value);
    Utils.openModal('Add Budget', `
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">Category</label>
          <select class="form-select" id="budCat">
            ${this.categories.filter(c => c.type !== 'income').map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="col-12">
          <label class="form-label">Budget Amount (Rp)</label>
          <input type="number" class="form-control" id="budAmt" placeholder="e.g. 1000000" min="0">
        </div>
      </div>`,
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Cancel</button>
       <button class="btn-primary-fs" onclick="SettingsPage._saveBudget(null,${month},${year})">${Utils.svgIcon('check',14)} Save</button>`
    );
  },

  _editBudget(id, catId, catName, amount) {
    const month = parseInt(document.getElementById('budgetMonth')?.value);
    const year = parseInt(document.getElementById('budgetYear')?.value);
    Utils.openModal('Edit Budget', `
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">Category</label>
          <input type="text" class="form-control" value="${catName}" disabled>
        </div>
        <div class="col-12">
          <label class="form-label">Budget Amount (Rp)</label>
          <input type="number" class="form-control" id="budAmt" value="${amount}" min="0">
        </div>
      </div>`,
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Cancel</button>
       <button class="btn-primary-fs" onclick="SettingsPage._saveBudget(${catId},${month},${year})">${Utils.svgIcon('check',14)} Update</button>`
    );
  },

  async _saveBudget(catId, month, year) {
    const catIdVal = catId || parseInt(document.getElementById('budCat')?.value);
    const amount = parseFloat(document.getElementById('budAmt')?.value) || 0;
    if (!catIdVal || amount <= 0) { Utils.showToast('Fill in all fields', 'error'); return; }
    await API.upsertBudget({ category_id: catIdVal, amount, month, year });
    Utils.showToast('Budget saved!', 'success');
    Utils.closeModal();
    this._loadBudgets();
  },

  async _deleteBudget(id) {
    if (!confirm('Delete this budget?')) return;
    await API.deleteBudget(id);
    Utils.showToast('Deleted', 'success');
    this._loadBudgets();
  },

  _biComponents() {
    const components = [
      {
        type: 'Descriptive Analytics',
        badge: 'bi-descriptive',
        icon: 'pie-chart',
        pages: 'Overview, Transactions, Reports',
        desc: 'Menggambarkan kondisi keuangan melalui KPI, laporan, dan visualisasi historis. Menjawab pertanyaan: "Apa yang terjadi?"'
      },
      {
        type: 'Predictive Analytics',
        badge: 'bi-predictive',
        icon: 'trending-up',
        pages: 'Predictive Analytics',
        desc: 'Memprediksi pemasukan, pengeluaran, dan saldo menggunakan Moving Average, Linear Regression, dan Exponential Smoothing. Menjawab: "Apa yang akan terjadi?"'
      },
      {
        type: 'Prescriptive Analytics',
        badge: 'bi-prescriptive',
        icon: 'target',
        pages: 'Financial Optimization',
        desc: 'Memberikan rekomendasi strategi keuangan melalui simulasi tiga skenario (Conservative/Moderate/Aggressive). Menjawab: "Apa yang harus dilakukan?"'
      },
      {
        type: 'Adaptive Analytics',
        badge: 'bi-adaptive',
        icon: 'zap',
        pages: 'Adaptive Insights',
        desc: 'Menyesuaikan analisis secara otomatis berdasarkan perubahan pola keuangan, mendeteksi anomali, dan memperbarui rekomendasi real-time. Menjawab: "Bagaimana respons terhadap perubahan?"'
      }
    ];
    return components.map(c => `
      <div class="col-md-6">
        <div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:16px;height:100%">
          <div class="d-flex align-items-center gap-2 mb-2">
            <span class="bi-component-badge ${c.badge}">${Utils.svgIcon(c.icon,11)} ${c.type}</span>
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">Pages: ${c.pages}</div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.6">${c.desc}</div>
        </div>
      </div>`).join('');
  }
};
