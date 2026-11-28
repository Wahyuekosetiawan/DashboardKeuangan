// ===== FINSIGHT UTILS =====

const Utils = {
  formatCurrency(amount, symbol = 'Rp') {
    if (amount === null || amount === undefined || isNaN(amount)) return symbol + ' 0';
    const abs = Math.abs(amount);
    let formatted;
    if (abs >= 1e9) formatted = (abs / 1e9).toFixed(1) + 'M';
    else if (abs >= 1e6) formatted = (abs / 1e6).toFixed(1) + 'jt';
    else if (abs >= 1e3) formatted = (abs / 1e3).toFixed(0) + 'rb';
    else formatted = abs.toLocaleString('id-ID');
    return (amount < 0 ? '- ' : '') + symbol + ' ' + formatted;
  },

  formatCurrencyFull(amount, symbol = 'Rp') {
    if (amount === null || amount === undefined || isNaN(amount)) return symbol + ' 0';
    return symbol + ' ' + Math.abs(amount).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  },

  formatDate(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  },

  formatDateShort(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  },

  formatPct(val) {
    return (val >= 0 ? '+' : '') + val.toFixed(1) + '%';
  },

  changeIndicator(pct, invert = false) {
    const up = invert ? pct < 0 : pct > 0;
    const cls = up ? 'positive' : (pct < 0 ? 'negative' : 'neutral');
    const arrow = pct > 0.1 ? '↑' : (pct < -0.1 ? '↓' : '→');
    return `<span class="kpi-change ${cls}">${arrow} ${Math.abs(pct).toFixed(1)}% vs prev</span>`;
  },

  today() {
    return new Date().toISOString().split('T')[0];
  },

  monthStart() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  },

  svgIcon(name, size = 16) {
    const icons = {
      'trending-up': `<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>`,
      'trending-down': `<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>`,
      'arrow-up': `<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>`,
      'arrow-down': `<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>`,
      'plus': `<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>`,
      'edit': `<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>`,
      'trash': `<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>`,
      'check': `<polyline points="20 6 9 17 4 12"/>`,
      'x': `<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>`,
      'download': `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>`,
      'upload': `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>`,
      'alert-triangle': `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>`,
      'info': `<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>`,
      'piggy-bank': `<path d="M19 9C19 10.5 17.5 12 16 12C14.5 12 13 10.5 13 9C13 7.5 14.5 6 16 6C17.5 6 19 7.5 19 9Z"/><path d="M2 9v3a9 9 0 0 0 18 0V9"/>`,
      'target': `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>`,
      'watch': `<circle cx="12" cy="12" r="6"/><polyline points="12 10 12 12 13 13"/><path d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05"/><path d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05"/>`,
      'zap': `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
      'pie-chart': `<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>`,
      'check-circle': `<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>`,
      'alert-circle': `<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>`,
      'x-circle': `<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>`,
      'refresh-cw': `<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>`,
    };
    const path = icons[name] || icons['info'];
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  },

  showToast(msg, type = 'info') {
    const toast = document.getElementById('mainToast');
    const body = document.getElementById('toastBody');
    if (!toast || !body) return;
    toast.className = `toast align-items-center border-0 ${type}`;
    body.textContent = msg;
    const bsToast = bootstrap.Toast.getOrCreateInstance(toast, { delay: 3500 });
    bsToast.show();
  },

  openModal(title, bodyHtml, footerHtml = '', size = '') {
    document.getElementById('mainModalTitle').textContent = title;
    document.getElementById('mainModalBody').innerHTML = bodyHtml;
    document.getElementById('mainModalFooter').innerHTML = footerHtml;
    const dialog = document.getElementById('mainModalDialog');
    dialog.className = `modal-dialog modal-dialog-centered ${size}`;
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('mainModal'));
    modal.show();
  },

  closeModal() {
    const modal = bootstrap.Modal.getInstance(document.getElementById('mainModal'));
    if (modal) modal.hide();
  },

  debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }
};
