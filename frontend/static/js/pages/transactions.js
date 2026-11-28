// ===== TRANSACTIONS PAGE =====

const TransactionsPage = {
  page: 1,
  perPage: 20,
  filters: {},
  sort: { by: 'date', dir: 'desc' },
  categories: [],

  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-descriptive">Descriptive Analytics</span>
        <div class="d-flex gap-2">
          <button class="btn-primary-fs" id="btnAddTx">${Utils.svgIcon('plus',14)} Add Transaction</button>
          <button class="btn-secondary-fs" id="btnManageCats">${Utils.svgIcon('target',14)} Categories</button>
        </div>
      </div>

      <!-- Filters -->
      <div class="chart-wrap mb-3">
        <div class="d-flex gap-2 flex-wrap align-items-end">
          <div style="flex:2;min-width:180px">
            <div class="form-label">Search</div>
            <input type="text" class="form-control" id="txSearch" placeholder="Search transactions...">
          </div>
          <div style="flex:1;min-width:130px">
            <div class="form-label">Type</div>
            <select class="form-select" id="txTypeFilter">
              <option value="">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div style="flex:1;min-width:130px">
            <div class="form-label">Category</div>
            <select class="form-select" id="txCatFilter"><option value="">All Categories</option></select>
          </div>
          <div style="flex:1;min-width:130px">
            <div class="form-label">From</div>
            <input type="date" class="form-control" id="txDateFrom">
          </div>
          <div style="flex:1;min-width:130px">
            <div class="form-label">To</div>
            <input type="date" class="form-control" id="txDateTo">
          </div>
          <button class="btn-secondary-fs" id="btnResetFilter">Reset</button>
        </div>
      </div>

      <!-- Table -->
      <div class="chart-wrap">
        <div class="table-wrap">
          <table class="fs-table" id="txTable">
            <thead>
              <tr>
                <th style="width:40px"><input type="checkbox" id="selectAll" class="form-check-input" style="background:transparent;border-color:var(--border-light)"></th>
                <th data-sort="date">Date ${Utils.svgIcon('arrow-down',10)}</th>
                <th>Name</th>
                <th>Type</th>
                <th>Category</th>
                <th data-sort="amount">Amount ${Utils.svgIcon('arrow-down',10)}</th>
                <th>Payment</th>
                <th style="width:80px">Actions</th>
              </tr>
            </thead>
            <tbody id="txBody">
              <tr><td colspan="8"><div class="loading-wrap"><div class="spinner"></div><span>Loading...</span></div></td></tr>
            </tbody>
          </table>
        </div>
        <div class="pagination-wrap" id="txPagination"></div>
      </div>

      <div id="bulkActions" style="display:none" class="d-flex gap-2 mt-2 align-items-center">
        <span class="text-muted-fs fs-12" id="selectedCount">0 selected</span>
        <button class="btn-danger-fs" id="btnBulkDelete">${Utils.svgIcon('trash',13)} Delete Selected</button>
      </div>
    `;

    this.categories = await API.getCategories();
    this._populateCategoryFilter();
    this._bindEvents();
    await this._loadTransactions();
  },

  _populateCategoryFilter() {
    const sel = document.getElementById('txCatFilter');
    if (!sel) return;
    this.categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      sel.appendChild(opt);
    });
  },

  _bindEvents() {
    const search = document.getElementById('txSearch');
    if (search) search.addEventListener('input', Utils.debounce(() => { this.page = 1; this._applyFilters(); }, 400));

    ['txTypeFilter', 'txCatFilter', 'txDateFrom', 'txDateTo'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => { this.page = 1; this._applyFilters(); });
    });

    document.getElementById('btnResetFilter')?.addEventListener('click', () => {
      ['txSearch','txTypeFilter','txCatFilter','txDateFrom','txDateTo'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      this.filters = {};
      this.page = 1;
      this._loadTransactions();
    });

    document.getElementById('btnAddTx')?.addEventListener('click', () => this._openTransactionModal());
    document.getElementById('btnManageCats')?.addEventListener('click', () => this._openCategoryModal());

    document.querySelectorAll('#txTable th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const col = th.dataset.sort;
        if (this.sort.by === col) this.sort.dir = this.sort.dir === 'asc' ? 'desc' : 'asc';
        else { this.sort.by = col; this.sort.dir = 'desc'; }
        this._loadTransactions();
      });
    });

    document.getElementById('selectAll')?.addEventListener('change', (e) => {
      document.querySelectorAll('.tx-check').forEach(cb => cb.checked = e.target.checked);
      this._updateBulkActions();
    });

    document.getElementById('btnBulkDelete')?.addEventListener('click', async () => {
      const ids = [...document.querySelectorAll('.tx-check:checked')].map(cb => Number(cb.dataset.id));
      if (!ids.length) return;
      if (!confirm(`Delete ${ids.length} transaction(s)?`)) return;
      await API.bulkDelete(ids);
      Utils.showToast(`Deleted ${ids.length} transactions`, 'success');
      this._loadTransactions();
    });
  },

  _applyFilters() {
    this.filters = {};
    const s = document.getElementById('txSearch')?.value.trim();
    const t = document.getElementById('txTypeFilter')?.value;
    const c = document.getElementById('txCatFilter')?.value;
    const df = document.getElementById('txDateFrom')?.value;
    const dt = document.getElementById('txDateTo')?.value;
    if (s) this.filters.search = s;
    if (t) this.filters.type = t;
    if (c) this.filters.category_id = c;
    if (df) this.filters.start_date = df;
    if (dt) this.filters.end_date = dt;
    this._loadTransactions();
  },

  async _loadTransactions() {
    const tbody = document.getElementById('txBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="8"><div class="loading-wrap"><div class="spinner"></div></div></td></tr>`;

    const params = {
      page: this.page,
      per_page: this.perPage,
      sort_by: this.sort.by,
      sort_dir: this.sort.dir,
      ...this.filters
    };

    const data = await API.getTransactions(params);
    this._renderTable(data.transactions);
    this._renderPagination(data.total, data.pages);
  },

  _renderTable(transactions) {
    const tbody = document.getElementById('txBody');
    if (!tbody) return;
    if (!transactions.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">${Utils.svgIcon('info',24)}</div><p class="mt-2">No transactions found</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = transactions.map(t => `
      <tr>
        <td><input type="checkbox" class="form-check-input tx-check" data-id="${t.id}" style="background:transparent;border-color:var(--border-light)" onchange="TransactionsPage._updateBulkActions()"></td>
        <td class="fw-mono" style="font-size:12px">${Utils.formatDate(t.date)}</td>
        <td style="color:var(--text-primary);font-weight:500;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${t.name}">${t.name}</td>
        <td><span class="badge-type badge-${t.type}">${t.type}</span></td>
        <td><span class="badge-category" style="border-color:${t.category_color}40;color:${t.category_color}">${t.category}</span></td>
        <td class="${t.type === 'income' ? 'amount-income' : 'amount-expense'}">${t.type === 'income' ? '+' : '-'} ${Utils.formatCurrencyFull(t.amount)}</td>
        <td style="font-size:12px;color:var(--text-muted)">${t.payment_method}</td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn-ghost" style="padding:4px 8px" onclick="TransactionsPage._editTransaction(${t.id})" title="Edit">${Utils.svgIcon('edit',13)}</button>
            <button class="btn-danger-fs" style="padding:4px 8px" onclick="TransactionsPage._deleteTransaction(${t.id})" title="Delete">${Utils.svgIcon('trash',13)}</button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  _renderPagination(total, pages) {
    const el = document.getElementById('txPagination');
    if (!el) return;
    const start = (this.page - 1) * this.perPage + 1;
    const end = Math.min(this.page * this.perPage, total);
    el.innerHTML = `
      <span>Showing ${start}–${end} of ${total}</span>
      <div class="pagination-btns">
        <button class="page-btn" onclick="TransactionsPage._goPage(${this.page - 1})" ${this.page <= 1 ? 'disabled' : ''}>‹</button>
        ${Array.from({length: Math.min(pages, 7)}, (_, i) => {
          const p = i + 1;
          return `<button class="page-btn ${p === this.page ? 'active' : ''}" onclick="TransactionsPage._goPage(${p})">${p}</button>`;
        }).join('')}
        <button class="page-btn" onclick="TransactionsPage._goPage(${this.page + 1})" ${this.page >= pages ? 'disabled' : ''}>›</button>
      </div>
    `;
  },

  _goPage(p) {
    if (p < 1) return;
    this.page = p;
    this._loadTransactions();
  },

  _updateBulkActions() {
    const checked = document.querySelectorAll('.tx-check:checked');
    const wrap = document.getElementById('bulkActions');
    const cnt = document.getElementById('selectedCount');
    if (wrap) wrap.style.display = checked.length > 0 ? 'flex' : 'none';
    if (cnt) cnt.textContent = `${checked.length} selected`;
  },

  _transactionFormHTML(t = null) {
    const cats = this.categories;
    const isEdit = !!t;
    return `
      <div class="row g-3">
        <div class="col-6">
          <label class="form-label">Date *</label>
          <input type="date" class="form-control" id="fDate" value="${isEdit ? t.date : Utils.today()}" required>
        </div>
        <div class="col-6">
          <label class="form-label">Type *</label>
          <select class="form-select" id="fType" onchange="TransactionsPage._filterCatsOnType()">
            <option value="income" ${isEdit && t.type==='income' ? 'selected' : ''}>Income</option>
            <option value="expense" ${isEdit && t.type==='expense' ? 'selected' : ''}>Expense</option>
          </select>
        </div>
        <div class="col-12">
          <label class="form-label">Name *</label>
          <input type="text" class="form-control" id="fName" value="${isEdit ? t.name : ''}" placeholder="e.g. Monthly Salary" required>
        </div>
        <div class="col-6">
          <label class="form-label">Category *</label>
          <select class="form-select" id="fCategory">
            ${cats.map(c => `<option value="${c.id}" ${isEdit && t.category_id===c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">Amount (Rp) *</label>
          <input type="number" class="form-control" id="fAmount" value="${isEdit ? t.amount : ''}" placeholder="e.g. 5000000" min="0" required>
        </div>
        <div class="col-6">
          <label class="form-label">Payment Method</label>
          <select class="form-select" id="fPayment">
            ${['Cash','Bank Transfer','Credit Card','Debit Card','Digital Wallet','Insurance','Other'].map(p =>
              `<option value="${p}" ${isEdit && t.payment_method===p ? 'selected' : ''}>${p}</option>`
            ).join('')}
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">Is Saving Deposit?</label>
          <select class="form-select" id="fIsSaving">
            <option value="false" ${isEdit && !t.is_saving_deposit ? 'selected' : ''}>No</option>
            <option value="true" ${isEdit && t.is_saving_deposit ? 'selected' : ''}>Yes (excluded from expense)</option>
          </select>
        </div>
        <div class="col-12">
          <label class="form-label">Notes</label>
          <textarea class="form-control" id="fNotes" rows="2" placeholder="Optional notes">${isEdit ? t.notes || '' : ''}</textarea>
        </div>
      </div>
    `;
  },

  _openTransactionModal(t = null) {
    const isEdit = !!t;
    Utils.openModal(
      isEdit ? 'Edit Transaction' : 'Add Transaction',
      this._transactionFormHTML(t),
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Cancel</button>
       <button class="btn-primary-fs" onclick="TransactionsPage._saveTransaction(${isEdit ? t.id : 'null'})">${Utils.svgIcon('check',14)} ${isEdit ? 'Update' : 'Save'}</button>`,
      'modal-lg'
    );
  },

  _filterCatsOnType() {
    // Could filter category dropdown by type — keeping simple for now
  },

  async _saveTransaction(id = null) {
    const data = {
      date: document.getElementById('fDate').value,
      name: document.getElementById('fName').value.trim(),
      type: document.getElementById('fType').value,
      category_id: document.getElementById('fCategory').value,
      amount: parseFloat(document.getElementById('fAmount').value),
      payment_method: document.getElementById('fPayment').value,
      notes: document.getElementById('fNotes').value.trim(),
      is_saving_deposit: document.getElementById('fIsSaving').value === 'true'
    };

    if (!data.name || !data.amount || isNaN(data.amount) || data.amount <= 0) {
      Utils.showToast('Please fill in all required fields correctly.', 'error');
      return;
    }

    try {
      if (id) {
        await API.updateTransaction(id, data);
        Utils.showToast('Transaction updated!', 'success');
      } else {
        await API.createTransaction(data);
        Utils.showToast('Transaction added!', 'success');
      }
      Utils.closeModal();
      this._loadTransactions();
    } catch (e) {
      Utils.showToast('Error: ' + e.message, 'error');
    }
  },

  async _editTransaction(id) {
    const t = await API.getTransaction(id);
    this._openTransactionModal(t);
  },

  async _deleteTransaction(id) {
    if (!confirm('Delete this transaction?')) return;
    await API.deleteTransaction(id);
    Utils.showToast('Deleted', 'success');
    this._loadTransactions();
  },

  async _openCategoryModal() {
    const cats = await API.getCategories();
    Utils.openModal('Manage Categories',
      `<div id="catList" class="mb-3">
        ${cats.map(c => `
          <div class="d-flex align-items-center gap-2 mb-2 p-2 rounded" style="background:var(--bg-input)">
            <div style="width:12px;height:12px;border-radius:50%;background:${c.color};flex-shrink:0"></div>
            <span style="flex:1;font-size:13px">${c.name}</span>
            <span class="badge-type" style="font-size:10px;background:transparent;border:1px solid var(--border)">${c.type}</span>
            <button class="btn-danger-fs" style="padding:3px 8px;font-size:11px" onclick="TransactionsPage._deleteCat(${c.id})">${Utils.svgIcon('trash',12)}</button>
          </div>
        `).join('')}
      </div>
      <div class="divider"></div>
      <div class="row g-2">
        <div class="col-5"><input class="form-control" id="newCatName" placeholder="Category name"></div>
        <div class="col-3">
          <select class="form-select" id="newCatType">
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="both">Both</option>
          </select>
        </div>
        <div class="col-2"><input type="color" class="form-control form-control-color w-100" id="newCatColor" value="#10b981"></div>
        <div class="col-2"><button class="btn-primary-fs w-100" onclick="TransactionsPage._addCat()">${Utils.svgIcon('plus',13)}</button></div>
      </div>`,
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Close</button>`
    );
  },

  async _addCat() {
    const name = document.getElementById('newCatName')?.value.trim();
    const type = document.getElementById('newCatType')?.value;
    const color = document.getElementById('newCatColor')?.value;
    if (!name) return;
    await API.createCategory({ name, type, color });
    this.categories = await API.getCategories();
    Utils.showToast('Category added!', 'success');
    this._openCategoryModal();
  },

  async _deleteCat(id) {
    if (!confirm('Delete this category? Transactions using it may be affected.')) return;
    try {
      await API.deleteCategory(id);
      this.categories = await API.getCategories();
      Utils.showToast('Category deleted', 'success');
      this._openCategoryModal();
    } catch (e) {
      Utils.showToast('Cannot delete: category has transactions', 'error');
    }
  }
};
