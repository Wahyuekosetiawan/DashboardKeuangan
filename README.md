# FinSight — Personal Finance Intelligence Dashboard

**Mata Kuliah:** Kecerdasan Bisnis  
**Deskripsi:** Aplikasi web Business Intelligence untuk pengelolaan dan analisis keuangan pribadi berbasis empat komponen BI: Descriptive, Predictive, Prescriptive, dan Adaptive Analytics.

---

## Teknologi

| Layer | Stack |
|-------|-------|
| Backend | Python Flask |
| Database | SQLite (via Flask-SQLAlchemy) |
| Frontend | HTML, CSS, JavaScript, Bootstrap 5 |
| Visualisasi | Chart.js 4 |
| Data Processing | Pandas, NumPy |
| Machine Learning | Scikit-learn (Linear Regression) |
| Excel Processing | OpenPyXL |

---

## Struktur Folder

```
DashboardKeuangan/
├── app.py                    # Entry point Flask
├── requirements.txt          # Python dependencies
├── database/
│   ├── models.py             # SQLAlchemy models
│   └── seed.py               # Demo data (6 bulan)
├── routes/
│   ├── overview.py           # KPI & chart data APIs
│   ├── transactions.py       # CRUD transaksi
│   ├── categories.py         # CRUD kategori
│   ├── saving_goals.py       # Tabungan & setoran
│   ├── predictive.py         # Forecast API
│   ├── optimization.py       # Scenario API
│   ├── adaptive.py           # Insights & alerts API
│   ├── reports.py            # Export XLSX/CSV
│   ├── data_management.py    # Import XLSX/CSV
│   ├── settings.py           # Pengaturan & budget
│   └── pages.py              # HTML routes
├── analytics/
│   ├── predictive_engine.py  # Moving Avg, LinReg, Exp.Smoothing
│   ├── optimization_engine.py # Scenario generation
│   └── adaptive_engine.py    # Anomaly & insight detection
├── frontend/
│   ├── templates/
│   │   └── index.html        # SPA template
│   └── static/
│       ├── css/main.css      # Dark theme UI
│       └── js/
│           ├── utils.js      # Helpers
│           ├── api.js        # API client
│           ├── charts.js     # Chart wrappers
│           ├── app.js        # Router
│           └── pages/        # Page modules
└── uploads/                  # Temporary upload folder
```

---

## Instalasi & Menjalankan

### 1. Buat Virtual Environment

```bash
cd DashboardKeuangan
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Jalankan Aplikasi

```bash
python app.py
```

Buka browser: **http://localhost:5000**

> Database SQLite (`finsight.db`) dibuat otomatis saat pertama kali dijalankan.  
> Data demo 6 bulan di-seed otomatis jika database kosong.

---

## Fitur Utama

### 1. Financial Overview
- KPI: Total Pemasukan, Pengeluaran, Saldo Bersih, Tabungan, Rasio Pengeluaran
- 6 visualisasi interaktif: Daily Trend, Category Expense, Weekly Cashflow, Budget vs Actual, Monthly Performance, Top 5 Expenses
- Filter periode: This Month, Last Month, 3/6 Months, This Year

### 2. Transaction Management
- CRUD lengkap dengan search, filter, sort, pagination
- Bulk delete
- Manajemen kategori kustom dengan color picker
- Flag `is_saving_deposit` untuk memisahkan tabungan dari pengeluaran konsumtif

### 3. Financial Reports
- Summary tahunan per bulan dengan rasio pengeluaran
- Chart: Income vs Expense, Net Balance, Savings
- Export ke XLSX & CSV

### 4. Saving Goals (Smartwatch)
- Target nama, harga, tanggal
- Riwayat setoran dengan delete
- Progress bar & estimasi tanggal pencapaian
- Simulasi setoran mingguan/bulanan
- Chart progres tabungan

### 5. Predictive Analytics
- Forecast pemasukan, pengeluaran, saldo
- Metode otomatis: Moving Average, Linear Regression, Exponential Smoothing
- Horizon 1/3/6 bulan
- R² accuracy score (Linear Regression)
- Confidence intervals (±1 std deviation)
- Forecast tabungan smartwatch

### 6. Financial Optimization
- Analisis kategori pengeluaran terbesar
- Potensi penghematan per kategori
- 3 Skenario: Conservative (10%), Moderate (20%), Aggressive (35%)
- Budget recommendation (50/30/20 rule)
- Estimasi tanggal pembelian smartwatch per skenario

### 7. Adaptive Insights
- Financial alerts (income drop, expense spike, deficit)
- Anomaly detection (vs rata-rata 3 bulan)
- AI-generated financial insights
- Real-time refresh

### 8. Data Management
- Import XLSX & CSV dengan column mapping
- Preview data sebelum import
- Validasi & duplicate check
- Export dengan filter tanggal
- Download template file
- Clear demo data

---

## BI Components

| Component | Halaman | Deskripsi |
|-----------|---------|-----------|
| **Descriptive** | Overview, Transactions, Reports | "Apa yang terjadi?" — KPI, laporan historis, visualisasi |
| **Predictive** | Predictive Analytics | "Apa yang akan terjadi?" — Forecast berbasis data historis |
| **Prescriptive** | Financial Optimization | "Apa yang harus dilakukan?" — Simulasi skenario & rekomendasi |
| **Adaptive** | Adaptive Insights | "Bagaimana respons terhadap perubahan?" — Deteksi anomali & adaptasi |

---

## Demo Data

Data demo otomatis dibuat untuk 6 bulan terakhir:
- Transaksi harian realistis (makanan, transportasi, hiburan, dll.)
- Pemasukan bulanan (gaji + freelance)
- Goal tabungan: Apple Watch Ultra 2 (Rp 11.999.000)
- Budget per kategori untuk bulan ini

Untuk menghapus data demo: **Data Management → Clear All Transactions**

---

## Catatan Penting

- **Saldo tidak dihitung ganda**: Setoran tabungan menggunakan flag `is_saving_deposit=True` sehingga tidak dihitung sebagai pengeluaran konsumtif di KPI.
- **Prediksi tidak acak**: Jika data kurang dari 2 bulan, sistem menampilkan pesan "insufficient data" alih-alih hasil palsu.
- **Semua chart real-time**: Semua visualisasi menggunakan data aktual dari database SQLite.
