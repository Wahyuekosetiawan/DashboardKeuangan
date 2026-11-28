// ===== DATA MANAGEMENT PAGE =====

const DataManagementPage = {
  previewData: null,
  previewColumns: [],
  _selectedFile: null,

  async render() {
    document.getElementById('contentArea').innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <span class="bi-component-badge bi-descriptive">Data Management</span>
      </div>

      <!-- Stats -->
      <div id="dataStats" class="kpi-grid mb-4">
        <div class="loading-skeleton" style="height:80px;border-radius:12px"></div>
        <div class="loading-skeleton" style="height:80px;border-radius:12px"></div>
        <div class="loading-skeleton" style="height:80px;border-radius:12px"></div>
      </div>

      <div class="section-grid-2 mb-4">
        <!-- Import -->
        <div class="chart-wrap">
          <div class="chart-header">
            <div class="chart-title">${Utils.svgIcon('upload',14)} Import Data</div>
          </div>
          <div class="p-1">
            <div class="drop-zone" id="dropZone">
              <div style="margin-bottom:12px;opacity:0.5">${Utils.svgIcon('upload',32)}</div>
              <div style="font-size:14px;font-weight:600;color:var(--text-secondary)">Drop file here or click to browse</div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:6px">Supports .xlsx and .csv files</div>
            </div>
            <input type="file" id="fileInput" accept=".xlsx,.csv" style="display:none">
            <div id="previewSection" style="display:none" class="mt-3">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <div style="font-size:13px;font-weight:600;color:var(--text-primary)" id="previewTitle">Preview</div>
                <button class="btn-ghost" onclick="DataManagementPage._resetUpload()">${Utils.svgIcon('x',13)} Reset</button>
              </div>
              <div class="table-wrap" id="previewTable"></div>
              <div class="mt-3" id="columnMapping"></div>
              <div class="d-flex gap-2 mt-3">
                <button class="btn-primary-fs" id="btnConfirmImport">${Utils.svgIcon('download',14)} Import Data</button>
              </div>
            </div>
            <div id="importResult" class="mt-3"></div>
          </div>
        </div>

        <!-- Export & Templates -->
        <div class="chart-wrap">
          <div class="chart-header">
            <div class="chart-title">${Utils.svgIcon('download',14)} Export & Templates</div>
          </div>
          <div class="p-1">
            <div style="margin-bottom:20px">
              <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.8px">Export Transactions</div>
              <div class="d-flex gap-2 flex-wrap mb-3">
                <div>
                  <label class="form-label">From Date</label>
                  <input type="date" class="form-control" id="expFrom">
                </div>
                <div>
                  <label class="form-label">To Date</label>
                  <input type="date" class="form-control" id="expTo">
                </div>
              </div>
              <div class="d-flex gap-2">
                <button class="btn-primary-fs" id="btnExportXLSX">${Utils.svgIcon('download',14)} Export XLSX</button>
                <button class="btn-secondary-fs" id="btnExportCSV">${Utils.svgIcon('download',14)} Export CSV</button>
              </div>
            </div>

            <div class="divider"></div>

            <div>
              <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.8px">Download Templates</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px">Use these templates to format your data for import.</div>
              <div class="d-flex gap-2">
                <button class="btn-secondary-fs" onclick="API.downloadTemplateXLSX()">${Utils.svgIcon('download',14)} XLSX Template</button>
                <button class="btn-secondary-fs" onclick="API.downloadTemplateCSV()">${Utils.svgIcon('download',14)} CSV Template</button>
              </div>
            </div>

            <div class="divider"></div>

            <div>
              <div style="font-size:12px;font-weight:600;color:var(--rose);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.8px">Danger Zone</div>
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px">Clear all transaction data (keeps categories and goals).</div>
              <button class="btn-danger-fs" id="btnClearDemo">${Utils.svgIcon('trash',13)} Clear All Transactions</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Import Instructions -->
      <div class="chart-wrap">
        <div class="chart-header"><div class="chart-title">${Utils.svgIcon('info',14)} Import Guide</div></div>
        <div class="row g-3 p-3">
          <div class="col-md-4">
            <div style="background:var(--bg-input);border-radius:8px;padding:14px">
              <div style="font-size:13px;font-weight:700;color:var(--emerald);margin-bottom:8px">1. Prepare File</div>
              <div style="font-size:12px;color:var(--text-secondary)">Download the template and fill in your transaction data. Required columns: Date, Name, Type (income/expense), Category, Amount.</div>
            </div>
          </div>
          <div class="col-md-4">
            <div style="background:var(--bg-input);border-radius:8px;padding:14px">
              <div style="font-size:13px;font-weight:700;color:var(--blue);margin-bottom:8px">2. Upload & Preview</div>
              <div style="font-size:12px;color:var(--text-secondary)">Drop your file into the upload zone. A preview will appear for verification. Map columns if needed.</div>
            </div>
          </div>
          <div class="col-md-4">
            <div style="background:var(--bg-input);border-radius:8px;padding:14px">
              <div style="font-size:13px;font-weight:700;color:var(--violet);margin-bottom:8px">3. Import</div>
              <div style="font-size:12px;color:var(--text-secondary)">Confirm the import. Duplicates are automatically skipped. All analytics will update with new data.</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this._bindEvents();
    this._loadStats();
  },

  async _loadStats() {
    const stats = await API.getDataStats();
    document.getElementById('dataStats').innerHTML = `
      <div class="kpi-card income">
        <div class="kpi-icon">${Utils.svgIcon('trending-up',18)}</div>
        <div class="kpi-label">Transactions</div>
        <div class="kpi-value">${stats.transactions.toLocaleString()}</div>
      </div>
      <div class="kpi-card balance">
        <div class="kpi-icon">${Utils.svgIcon('target',18)}</div>
        <div class="kpi-label">Categories</div>
        <div class="kpi-value">${stats.categories}</div>
      </div>
      <div class="kpi-card savings">
        <div class="kpi-icon">${Utils.svgIcon('piggy-bank',18)}</div>
        <div class="kpi-label">Saving Deposits</div>
        <div class="kpi-value">${stats.saving_deposits}</div>
      </div>
    `;
  },

  _bindEvents() {
    const dz = document.getElementById('dropZone');
    const fi = document.getElementById('fileInput');

    dz?.addEventListener('click', () => fi?.click());
    dz?.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag-over'); });
    dz?.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
    dz?.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file) this._handleFile(file);
    });
    fi?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) this._handleFile(file);
    });

    document.getElementById('btnConfirmImport')?.addEventListener('click', () => this._confirmImport());
    document.getElementById('btnExportXLSX')?.addEventListener('click', () => {
      API.exportXLSX({ start_date: document.getElementById('expFrom')?.value, end_date: document.getElementById('expTo')?.value });
    });
    document.getElementById('btnExportCSV')?.addEventListener('click', () => {
      API.exportCSV({ start_date: document.getElementById('expFrom')?.value, end_date: document.getElementById('expTo')?.value });
    });
    document.getElementById('btnClearDemo')?.addEventListener('click', async () => {
      if (!confirm('This will delete ALL transactions. This cannot be undone. Continue?')) return;
      await API.clearDemo();
      Utils.showToast('All transactions cleared', 'success');
      this._loadStats();
    });
  },

  async _handleFile(file) {
    // Simpan referensi file di instance
    this._selectedFile = file;

    const dz = document.getElementById('dropZone');
    if (dz) dz.innerHTML = `<div class="loading-wrap" style="padding:16px"><div class="spinner" style="width:24px;height:24px;border-width:2px"></div><span>Reading file...</span></div>`;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/data/upload/preview', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      this.previewData = data;
      this.previewColumns = data.columns;
      this._showPreview(data, file.name);
    } catch (e) {
      if (dz) dz.innerHTML = `<div style="color:var(--rose);padding:16px;text-align:center">${Utils.svgIcon('x-circle',24)}<br>${e.message}</div>`;
      this._selectedFile = null;
      setTimeout(() => this._resetUpload(), 3000);
    }
  },

  _showPreview(data, filename) {
    document.getElementById('dropZone').style.display = 'none';
    document.getElementById('previewSection').style.display = 'block';
    document.getElementById('previewTitle').textContent = `Preview: ${filename} (${data.total_rows} rows)`;

    // Preview table
    const cols = data.columns;
    document.getElementById('previewTable').innerHTML = `
      <table class="fs-table">
        <thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
        <tbody>
          ${data.preview.slice(0, 5).map(row => `<tr>${cols.map(c => `<td style="font-size:12px">${row[c] ?? ''}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
      ${data.total_rows > 5 ? `<div style="font-size:11px;color:var(--text-muted);padding:8px 14px">... and ${data.total_rows - 5} more rows</div>` : ''}
    `;

    // Column mapping dengan auto-detect nama kolom Indonesia
    const stdCols = ['date', 'name', 'type', 'category', 'amount', 'payment_method', 'notes'];
    const stdLabels = ['Date / Tanggal', 'Name / Judul', 'Type / Jenis', 'Category / Kategori', 'Amount / Jumlah', 'Payment Method / Akun', 'Notes'];
    // keyword hints per field untuk auto-match
    const hints = {
      date: ['date','tanggal','tgl','waktu'],
      name: ['name','judul','nama','keterangan','description','desc'],
      type: ['type','jenis','tipe'],
      category: ['category','kategori','kat'],
      amount: ['amount','jumlah','nominal','nilai'],
      payment_method: ['payment','akun','account','metode','bank'],
      notes: ['notes','catatan','note','keterangan']
    };
    document.getElementById('columnMapping').innerHTML = `
      <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.8px">Column Mapping</div>
      <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px">Auto-detected from column names. Adjust if needed.</div>
      <div class="row g-2">
        ${stdCols.map((sc, i) => {
          const autoMatch = cols.find(c => {
            const cl = c.toLowerCase();
            return hints[sc]?.some(h => cl.includes(h));
          }) || '';
          return `<div class="col-6 col-md-4">
            <label class="form-label">${stdLabels[i]}</label>
            <select class="form-select" id="map_${sc}" style="font-size:12px">
              <option value="">— skip —</option>
              ${cols.map(c => `<option value="${c}" ${c === autoMatch ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>`;
        }).join('')}
      </div>
      <div style="font-size:11px;color:var(--cyan);margin-top:10px;padding:8px;background:var(--bg-input);border-radius:6px">
        💡 Tip: Kolom <b>jenis</b> mendukung nilai <b>Pengeluaran / Pemasukan</b> secara otomatis. Kolom <b>notes</b> boleh dikosongkan.
      </div>
    `;
  },

  async _confirmImport() {
    // Gunakan file yang tersimpan di instance, bukan dari DOM
    if (!this._selectedFile) {
      Utils.showToast('No file selected. Please upload a file first.', 'error');
      return;
    }

    const btn = document.getElementById('btnConfirmImport');
    if (btn) { btn.disabled = true; btn.innerHTML = Utils.svgIcon('refresh-cw',14) + ' Importing...'; }

    const formData = new FormData();
    formData.append('file', this._selectedFile);

    const colMap = ['date', 'name', 'type', 'category', 'amount', 'payment_method', 'notes'];
    colMap.forEach(k => {
      const val = document.getElementById(`map_${k}`)?.value;
      if (val) formData.append(k, val);
    });

    try {
      const res = await fetch('/api/data/upload/import', { method: 'POST', body: formData });
      const result = await res.json();

      document.getElementById('importResult').innerHTML = `
        <div style="background:var(--bg-input);border-radius:8px;padding:16px">
          <div style="font-size:14px;font-weight:700;color:var(--emerald);margin-bottom:8px">${Utils.svgIcon('check',16)} Import Complete</div>
          <div style="font-size:13px;color:var(--text-secondary)">✅ Imported: <strong style="color:var(--emerald)">${result.imported}</strong></div>
          <div style="font-size:13px;color:var(--text-secondary)">⏭ Skipped (duplicates/invalid): <strong style="color:var(--amber)">${result.skipped}</strong></div>
          ${result.errors?.length ? `<div style="font-size:11px;color:var(--rose);margin-top:8px">${result.errors.slice(0,5).join('<br>')}</div>` : ''}
        </div>`;

      Utils.showToast(`Imported ${result.imported} transactions`, 'success');
      this._selectedFile = null;
      this._loadStats();
    } catch (e) {
      Utils.showToast('Import failed: ' + e.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = Utils.svgIcon('download',14) + ' Import Data'; }
    }
  },

  _resetUpload() {
    this._selectedFile = null;
    this.previewData = null;

    const dz = document.getElementById('dropZone');
    if (dz) {
      dz.style.display = 'block';
      dz.innerHTML = `
        <div style="margin-bottom:12px;opacity:0.5">${Utils.svgIcon('upload',32)}</div>
        <div style="font-size:14px;font-weight:600;color:var(--text-secondary)">Drop file here or click to browse</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:6px">Supports .xlsx and .csv files</div>
      `;
      // Re-attach click to existing fileInput (jangan buat baru)
      dz.onclick = () => document.getElementById('fileInput')?.click();
    }

    const fi = document.getElementById('fileInput');
    if (fi) fi.value = ''; // Reset input agar bisa pilih file yang sama lagi

    const ps = document.getElementById('previewSection');
    if (ps) ps.style.display = 'none';
    const ir = document.getElementById('importResult');
    if (ir) ir.innerHTML = '';
  }
};
