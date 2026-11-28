// ===== FINSIGHT CHART HELPERS =====

const CHART_DEFAULTS = {
  color: {
    emerald: '#10b981',
    blue: '#3b82f6',
    violet: '#8b5cf6',
    cyan: '#06b6d4',
    rose: '#f43f5e',
    amber: '#f59e0b',
    grid: 'rgba(30,45,66,0.6)',
    text: '#94a3b8',
  }
};

Chart.defaults.color = CHART_DEFAULTS.color.text;
Chart.defaults.borderColor = CHART_DEFAULTS.color.grid;
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 12;

const ChartRegistry = {};

function destroyChart(id) {
  if (ChartRegistry[id]) {
    ChartRegistry[id].destroy();
    delete ChartRegistry[id];
  }
}

function getCtx(id) {
  destroyChart(id);
  const canvas = document.getElementById(id);
  if (!canvas) return null;
  return canvas.getContext('2d');
}

const Charts = {
  baseOptions(type) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 500, easing: 'easeOutQuart' },
      plugins: {
        legend: {
          labels: {
            color: CHART_DEFAULTS.color.text,
            font: { size: 12 },
            boxWidth: 12,
            padding: 16
          }
        },
        tooltip: {
          backgroundColor: '#161f30',
          borderColor: '#1e2d42',
          borderWidth: 1,
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          padding: 12,
          callbacks: {}
        }
      }
    };
  },

  currencyCallback(label, value) {
    return `${label}: Rp ${Number(value).toLocaleString('id-ID')}`;
  },

  lineChart(id, labels, datasets, options = {}) {
    const ctx = getCtx(id);
    if (!ctx) return;
    const base = this.baseOptions('line');
    const chart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        ...base,
        scales: {
          x: {
            grid: { color: CHART_DEFAULTS.color.grid },
            ticks: { color: CHART_DEFAULTS.color.text, maxTicksLimit: 12 }
          },
          y: {
            grid: { color: CHART_DEFAULTS.color.grid },
            ticks: {
              color: CHART_DEFAULTS.color.text,
              callback: (v) => Utils.formatCurrency(v)
            }
          }
        },
        ...options
      }
    });
    ChartRegistry[id] = chart;
    return chart;
  },

  barChart(id, labels, datasets, options = {}) {
    const ctx = getCtx(id);
    if (!ctx) return;
    const base = this.baseOptions('bar');
    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets },
      options: {
        ...base,
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: CHART_DEFAULTS.color.text }
          },
          y: {
            grid: { color: CHART_DEFAULTS.color.grid },
            ticks: {
              color: CHART_DEFAULTS.color.text,
              callback: (v) => Utils.formatCurrency(v)
            }
          }
        },
        ...options
      }
    });
    ChartRegistry[id] = chart;
    return chart;
  },

  horizontalBarChart(id, labels, data, colors, options = {}) {
    const ctx = getCtx(id);
    if (!ctx) return;
    const base = this.baseOptions('bar');
    const chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors.map(c => c + '99'),
          borderColor: colors,
          borderWidth: 1,
          borderRadius: 4,
        }]
      },
      options: {
        ...base,
        indexAxis: 'y',
        plugins: { ...base.plugins, legend: { display: false } },
        scales: {
          x: {
            grid: { color: CHART_DEFAULTS.color.grid },
            ticks: { color: CHART_DEFAULTS.color.text, callback: (v) => Utils.formatCurrency(v) }
          },
          y: {
            grid: { display: false },
            ticks: { color: CHART_DEFAULTS.color.text }
          }
        },
        ...options
      }
    });
    ChartRegistry[id] = chart;
    return chart;
  },

  doughnutChart(id, labels, data, colors, options = {}) {
    const ctx = getCtx(id);
    if (!ctx) return;
    const base = this.baseOptions('doughnut');
    const chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors.map(c => c + 'bb'),
          borderColor: colors,
          borderWidth: 1,
          hoverOffset: 8
        }]
      },
      options: {
        ...base,
        cutout: '70%',
        plugins: {
          ...base.plugins,
          legend: {
            ...base.plugins.legend,
            position: 'right'
          },
          tooltip: {
            ...base.plugins.tooltip,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${Utils.formatCurrencyFull(ctx.parsed)}`
            }
          }
        },
        ...options
      }
    });
    ChartRegistry[id] = chart;
    return chart;
  },

  groupedBarChart(id, labels, datasets, options = {}) {
    return this.barChart(id, labels, datasets, options);
  },

  areaLine(id, labels, datasets, options = {}) {
    const ctx = getCtx(id);
    if (!ctx) return;
    const base = this.baseOptions('line');
    const chart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        ...base,
        scales: {
          x: {
            grid: { color: CHART_DEFAULTS.color.grid },
            ticks: { color: CHART_DEFAULTS.color.text, maxTicksLimit: 10 }
          },
          y: {
            grid: { color: CHART_DEFAULTS.color.grid },
            ticks: { color: CHART_DEFAULTS.color.text, callback: (v) => Utils.formatCurrency(v) }
          }
        },
        ...options
      }
    });
    ChartRegistry[id] = chart;
    return chart;
  },

  makeLineDataset(label, data, color, fill = false) {
    return {
      label,
      data,
      borderColor: color,
      backgroundColor: fill ? color + '22' : 'transparent',
      fill,
      tension: 0.4,
      pointRadius: 3,
      pointHoverRadius: 6,
      pointBackgroundColor: color,
      borderWidth: 2
    };
  },

  makeBarDataset(label, data, color) {
    return {
      label,
      data,
      backgroundColor: color + '99',
      borderColor: color,
      borderWidth: 1,
      borderRadius: 4,
    };
  }
};
