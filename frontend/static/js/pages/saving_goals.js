// ===== SAVING GOALS PAGE =====

const SavingGoalsPage = {
  activeGoalId: null,

  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-descriptive">Saving Goal Tracker</span>
        <button class="btn-primary-fs" id="btnNewGoal">${Utils.svgIcon('plus',14)} New Goal</button>
      </div>
      <div id="goalsContainer"><div class="loading-wrap"><div class="spinner"></div></div></div>
    `;
    document.getElementById('btnNewGoal')?.addEventListener('click', () => this._openGoalModal());
    await this._load();
  },

  async _load() {
    const goals = await API.getSavingGoals();
    if (!goals.length) {
      document.getElementById('goalsContainer').innerHTML = `
        <div class="empty-state chart-wrap" style="padding:60px">
          <div class="empty-icon">${Utils.svgIcon('target',28)}</div>
          <p class="mt-3" style="font-size:14px;color:var(--text-secondary)">No saving goals yet.</p>
          <button class="btn-primary-fs mt-3" onclick="SavingGoalsPage._openGoalModal()">${Utils.svgIcon('plus',14)} Create Goal</button>
        </div>`;
      return;
    }
    document.getElementById('goalsContainer').innerHTML = goals.map(g => this._goalCardHTML(g)).join('');
    goals.forEach(g => this._loadGoalChart(g.id));
  },

  _goalCardHTML(g) {
    const pct = Math.min(g.progress_percent, 100);
    const daysLeft = g.target_date ? Math.ceil((new Date(g.target_date) - new Date()) / 86400000) : null;
    return `
      <div class="chart-wrap mb-4" id="goalCard_${g.id}">
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-4">
          <div>
            <div style="font-size:18px;font-weight:700;color:var(--text-primary)">${g.name}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:2px">
              ${g.target_date ? `Target: ${Utils.formatDate(g.target_date)}` : 'No target date'}
              ${daysLeft !== null ? ` · <span style="color:${daysLeft < 30 ? 'var(--rose)' : 'var(--text-muted)'}">${daysLeft > 0 ? daysLeft + ' days left' : 'Overdue'}</span>` : ''}
            </div>
          </div>
          <div class="d-flex gap-2">
            <button class="btn-secondary-fs" onclick="SavingGoalsPage._openDepositModal(${g.id})">${Utils.svgIcon('plus',13)} Add Deposit</button>
            <button class="btn-ghost" onclick="SavingGoalsPage._openGoalModal(${g.id})">${Utils.svgIcon('edit',13)}</button>
          </div>
        </div>

        <!-- KPI Row -->
        <div class="section-grid-4 mb-4">
          <div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:14px">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:4px">Target</div>
            <div style="font-size:16px;font-weight:700;color:var(--text-primary);font-family:'JetBrains Mono',monospace">${Utils.formatCurrency(g.target_amount)}</div>
          </div>
          <div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:14px">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:4px">Saved</div>
            <div style="font-size:16px;font-weight:700;color:var(--emerald);font-family:'JetBrains Mono',monospace">${Utils.formatCurrency(g.current_amount)}</div>
          </div>
          <div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:14px">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:4px">Remaining</div>
            <div style="font-size:16px;font-weight:700;color:var(--rose);font-family:'JetBrains Mono',monospace">${Utils.formatCurrency(g.remaining)}</div>
          </div>
          <div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:14px">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:4px">Avg Deposit</div>
            <div style="font-size:16px;font-weight:700;color:var(--blue);font-family:'JetBrains Mono',monospace">${g.avg_deposit ? Utils.formatCurrency(g.avg_deposit) : '—'}</div>
          </div>
        </div>

        <!-- Progress -->
        <div class="mb-4">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span style="font-size:13px;font-weight:600;color:var(--text-secondary)">Progress</span>
            <span style="font-size:20px;font-weight:700;color:${pct >= 100 ? 'var(--emerald)' : 'var(--blue)'}">${pct.toFixed(1)}%</span>
          </div>
          <div class="progress-bar-wrap" style="height:12px;border-radius:8px">
            <div class="progress-bar-fill ${pct >= 100 ? 'emerald' : 'blue'}" style="width:${pct}%"></div>
          </div>
          ${g.estimated_date ? `<div style="font-size:11px;color:var(--text-muted);margin-top:6px">Estimated completion: <span style="color:var(--cyan)">${Utils.formatDate(g.estimated_date)}</span></div>` : ''}
        </div>

        <!-- Chart + Deposits -->
        <div class="section-grid-2">
          <div>
            <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.8px">Saving Progress</div>
            <div class="chart-container" style="height:200px"><canvas id="goalChart_${g.id}"></canvas></div>
          </div>
          <div>
            <div class="d-flex justify-content-between align-items-center mb-2">
              <div style="font-size:12px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.8px">Deposit History</div>
              <span style="font-size:11px;color:var(--text-muted)">${g.deposit_count} deposits</span>
            </div>
            <div id="depositHistory_${g.id}" style="max-height:200px;overflow-y:auto">
              <div class="loading-wrap" style="padding:20px"><div class="spinner" style="width:24px;height:24px;border-width:2px"></div></div>
            </div>
          </div>
        </div>

        <!-- Simulation -->
        <div class="divider"></div>
        <div>
          <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.8px">Deposit Simulation</div>
          <div class="d-flex gap-3 flex-wrap align-items-end">
            <div>
              <label class="form-label">Monthly (Rp)</label>
              <input type="number" class="form-control" id="simMonthly_${g.id}" placeholder="e.g. 500000" style="width:150px">
            </div>
            <div>
              <label class="form-label">Weekly (Rp)</label>
              <input type="number" class="form-control" id="simWeekly_${g.id}" placeholder="e.g. 125000" style="width:150px">
            </div>
            <button class="btn-secondary-fs" onclick="SavingGoalsPage._runSimulation(${g.id})">${Utils.svgIcon('zap',13)} Simulate</button>
          </div>
          <div id="simResult_${g.id}" class="mt-3"></div>
        </div>
      </div>
    `;
  },

  async _loadGoalChart(goalId) {
    const data = await API.getSavingHistory(goalId);
    const labels = data.chart.map(d => Utils.formatDateShort(d.date));
    Charts.areaLine(`goalChart_${goalId}`, labels, [
      { ...Charts.makeLineDataset('Saved', data.chart.map(d => d.amount), '#10b981', true),
        fill: true, backgroundColor: 'rgba(16,185,129,0.15)' },
      Charts.makeLineDataset('Target', data.chart.map(() => data.target), '#3b82f6', false),
    ], {
      plugins: {
        legend: { display: true, labels: { color: '#94a3b8', font: { size: 11 } } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Utils.formatCurrencyFull(ctx.parsed.y)}` } }
      }
    });

    // Load deposit history
    const goalData = await API.getSavingGoal(goalId);
    const deposits = goalData.deposits || [];
    const histEl = document.getElementById(`depositHistory_${goalId}`);
    if (!histEl) return;
    if (!deposits.length) {
      histEl.innerHTML = `<div class="empty-state" style="padding:20px"><p style="font-size:12px">No deposits yet</p></div>`;
      return;
    }
    histEl.innerHTML = deposits.slice(0, 15).map(d => `
      <div class="d-flex justify-content-between align-items-center py-2" style="border-bottom:1px solid var(--border)">
        <div>
          <div style="font-size:13px;color:var(--emerald);font-weight:600;font-family:'JetBrains Mono',monospace">+ ${Utils.formatCurrencyFull(d.amount)}</div>
          <div style="font-size:11px;color:var(--text-muted)">${Utils.formatDate(d.date)}${d.notes ? ' · ' + d.notes : ''}</div>
        </div>
        <button class="btn-danger-fs" style="padding:3px 8px" onclick="SavingGoalsPage._deleteDeposit(${d.id},${goalId})">${Utils.svgIcon('trash',11)}</button>
      </div>
    `).join('');
  },

  async _runSimulation(goalId) {
    const monthly = parseFloat(document.getElementById(`simMonthly_${goalId}`)?.value) || 0;
    const weekly = parseFloat(document.getElementById(`simWeekly_${goalId}`)?.value) || 0;
    if (!monthly && !weekly) { Utils.showToast('Enter a deposit amount to simulate', 'info'); return; }

    const result = await API.simulateSaving(goalId, { monthly, weekly });
    const el = document.getElementById(`simResult_${goalId}`);
    if (!el) return;

    let html = `<div class="section-grid-2" style="gap:12px">`;
    if (result.monthly) {
      html += `<div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:14px">
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">MONTHLY ${Utils.formatCurrencyFull(result.monthly.deposit)}</div>
        <div style="font-size:15px;font-weight:700;color:var(--blue)">${result.monthly.months_needed} months</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:2px">to reach target</div>
      </div>`;
    }
    if (result.weekly) {
      html += `<div style="background:var(--bg-input);border-radius:var(--radius-sm);padding:14px">
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">WEEKLY ${Utils.formatCurrencyFull(result.weekly.deposit)}</div>
        <div style="font-size:15px;font-weight:700;color:var(--violet)">${result.weekly.weeks_needed} weeks (${result.weekly.months_needed} months)</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:2px">to reach target</div>
      </div>`;
    }
    html += `</div>`;
    el.innerHTML = html;
  },

  _openGoalModal(id = null) {
    Utils.openModal(id ? 'Edit Goal' : 'New Saving Goal', `
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">Goal Name *</label>
          <input type="text" class="form-control" id="gName" placeholder="e.g. Apple Watch Ultra 2">
        </div>
        <div class="col-6">
          <label class="form-label">Target Amount (Rp) *</label>
          <input type="number" class="form-control" id="gTarget" placeholder="e.g. 11999000" min="0">
        </div>
        <div class="col-6">
          <label class="form-label">Initial Savings (Rp)</label>
          <input type="number" class="form-control" id="gInitial" placeholder="e.g. 1000000" min="0">
        </div>
        <div class="col-12">
          <label class="form-label">Target Date</label>
          <input type="date" class="form-control" id="gDate">
        </div>
      </div>`,
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Cancel</button>
       <button class="btn-primary-fs" onclick="SavingGoalsPage._saveGoal(${id || 'null'})">${Utils.svgIcon('check',14)} Save</button>`
    );
  },

  async _saveGoal(id = null) {
    const data = {
      name: document.getElementById('gName')?.value.trim(),
      target_amount: parseFloat(document.getElementById('gTarget')?.value) || 0,
      initial_amount: parseFloat(document.getElementById('gInitial')?.value) || 0,
      target_date: document.getElementById('gDate')?.value || null
    };
    if (!data.name || data.target_amount <= 0) { Utils.showToast('Fill in name and target amount', 'error'); return; }
    try {
      if (id) await API.updateSavingGoal(id, data);
      else await API.createSavingGoal(data);
      Utils.showToast('Goal saved!', 'success');
      Utils.closeModal();
      this._load();
    } catch (e) { Utils.showToast('Error: ' + e.message, 'error'); }
  },

  _openDepositModal(goalId) {
    Utils.openModal('Add Deposit', `
      <div class="row g-3">
        <div class="col-6">
          <label class="form-label">Amount (Rp) *</label>
          <input type="number" class="form-control" id="dAmount" placeholder="e.g. 500000" min="0">
        </div>
        <div class="col-6">
          <label class="form-label">Date *</label>
          <input type="date" class="form-control" id="dDate" value="${Utils.today()}">
        </div>
        <div class="col-12">
          <label class="form-label">Notes</label>
          <input type="text" class="form-control" id="dNotes" placeholder="Optional">
        </div>
      </div>`,
      `<button class="btn-secondary-fs" data-bs-dismiss="modal">Cancel</button>
       <button class="btn-primary-fs" onclick="SavingGoalsPage._saveDeposit(${goalId})">${Utils.svgIcon('check',14)} Add Deposit</button>`
    );
  },

  async _saveDeposit(goalId) {
    const amount = parseFloat(document.getElementById('dAmount')?.value) || 0;
    const date = document.getElementById('dDate')?.value;
    const notes = document.getElementById('dNotes')?.value.trim();
    if (!amount || amount <= 0) { Utils.showToast('Enter a valid amount', 'error'); return; }
    try {
      await API.addDeposit(goalId, { amount, date, notes });
      Utils.showToast('Deposit added!', 'success');
      Utils.closeModal();
      this._load();
    } catch (e) { Utils.showToast('Error: ' + e.message, 'error'); }
  },

  async _deleteDeposit(depositId, goalId) {
    if (!confirm('Remove this deposit?')) return;
    await API.deleteDeposit(depositId);
    Utils.showToast('Deposit removed', 'success');
    this._load();
  }
};
