// The Carbon Ledger — dashboard logic
// Loads pre-computed JSON (produced by /analysis/analysis.py) and renders
// the charts + tables. No build step, no framework.

const EMBER = '#E8923D';
const TEAL = '#4FB8A6';
const PALETTE = ['#E8923D', '#4FB8A6', '#7C93C9', '#C9587C', '#8CC96F', '#C98CE8', '#E8D25F', '#5FA8E8'];

Chart.defaults.font.family = "'IBM Plex Mono', monospace";
Chart.defaults.color = '#96A2C0';
Chart.defaults.borderColor = '#263252';

// Data is embedded via data/data.js (window.DASHBOARD_DATA) so the dashboard
// works when the file is opened directly in a browser — no server, no CORS
// issues with fetch() against file:// URLs.
function loadJSON(key) {
  const data = window.DASHBOARD_DATA && window.DASHBOARD_DATA[key];
  if (!data) throw new Error(`Missing dataset: ${key}`);
  return Promise.resolve(data);
}

function fmtNum(n, digits = 0) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

// ---------------------------------------------------------------- hero stats
async function renderHeroStats() {
  const s = await loadJSON('summary');
  document.getElementById('latest-year-label').textContent = s.latest_year;

  const stats = [
    { value: `${fmtNum(s.world_total_mt / 1000, 1)}B`, label: `tonnes of CO₂ emitted globally in ${s.latest_year}`, cls: '' },
    { value: `${s.change_since_1990_pct > 0 ? '+' : ''}${s.change_since_1990_pct}%`, label: `change in global emissions since 1990`, cls: '' },
    { value: `${s.top5_share_pct}%`, label: `of all emissions come from just 5 countries`, cls: 'stat__value--teal' },
  ];

  const wrap = document.getElementById('hero-stats');
  wrap.innerHTML = stats.map(st => `
    <div class="stat">
      <span class="stat__value ${st.cls}">${st.value}</span>
      <span class="stat__label">${st.label}</span>
    </div>
  `).join('');
}

// ---------------------------------------------------------------- global trend
async function renderTrendChart() {
  const data = await loadJSON('global_trend');
  const ctx = document.getElementById('chart-trend');

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(d => d.year),
      datasets: [{
        data: data.map(d => d.co2_mt),
        borderColor: EMBER,
        backgroundColor: 'rgba(232, 146, 61, 0.08)',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: EMBER,
        fill: true,
        tension: 0.15,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#17233B', borderColor: '#263252', borderWidth: 1,
          titleColor: '#E9EDF6', bodyColor: '#96A2C0', padding: 10,
          callbacks: { label: (c) => `${fmtNum(c.parsed.y)} Mt CO₂` }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } },
        y: { grid: { color: '#1B263F' }, ticks: { callback: (v) => `${fmtNum(v / 1000, 0)}B` } }
      }
    }
  });
}

// ---------------------------------------------------------------- top emitters
let emittersChart;
async function renderEmittersChart() {
  const data = await loadJSON('top_emitters');
  const countries = Object.keys(data.countries);
  const ctx = document.getElementById('chart-emitters');

  const datasets = countries.map((c, i) => {
    const series = data.countries[c];
    return {
      label: c,
      data: series.map(d => ({ x: d.year, y: d.co2_mt })),
      borderColor: PALETTE[i % PALETTE.length],
      backgroundColor: PALETTE[i % PALETTE.length],
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.1,
    };
  });

  emittersChart = new Chart(ctx, {
    type: 'line',
    data: { datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      parsing: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#17233B', borderColor: '#263252', borderWidth: 1,
          titleColor: '#E9EDF6', bodyColor: '#96A2C0', padding: 10,
          callbacks: { label: (c) => `${c.dataset.label}: ${fmtNum(c.parsed.y)} Mt` }
        }
      },
      scales: {
        x: { type: 'linear', grid: { display: false }, ticks: { stepSize: 10 } },
        y: { grid: { color: '#1B263F' }, ticks: { callback: (v) => fmtNum(v, 0) } }
      }
    }
  });

  const legend = document.getElementById('emitters-legend');
  legend.innerHTML = countries.map((c, i) => `
    <div class="legend__item" data-index="${i}">
      <span class="legend__swatch" style="background:${PALETTE[i % PALETTE.length]}"></span>
      ${c}
    </div>
  `).join('');

  legend.querySelectorAll('.legend__item').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.index);
      const meta = emittersChart.getDatasetMeta(idx);
      meta.hidden = meta.hidden === null ? !emittersChart.data.datasets[idx].hidden : !meta.hidden;
      el.classList.toggle('is-off', meta.hidden);
      emittersChart.update();
    });
  });
}

// ---------------------------------------------------------------- per-capita
async function renderPerCapitaChart() {
  const data = await loadJSON('per_capita_leaders');
  const ctx = document.getElementById('chart-percapita');

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.country),
      datasets: [{
        data: data.map(d => d.co2_per_capita),
        backgroundColor: data.map((_, i) => i < 3 ? EMBER : 'rgba(232, 146, 61, 0.45)'),
        borderRadius: 3,
        maxBarThickness: 28,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#17233B', borderColor: '#263252', borderWidth: 1,
          titleColor: '#E9EDF6', bodyColor: '#96A2C0', padding: 10,
          callbacks: { label: (c) => `${fmtNum(c.parsed.x, 1)} t CO₂ per person` }
        }
      },
      scales: {
        x: { grid: { color: '#1B263F' }, ticks: { callback: (v) => `${v}t` } },
        y: { grid: { display: false } }
      }
    }
  });
}

// ---------------------------------------------------------------- decoupling
async function renderDecouplingTable() {
  const data = await loadJSON('decoupling');
  document.getElementById('decoupling-count').textContent = data.countries.length;

  const top = data.countries.slice(0, 12);
  const maxCut = Math.abs(Math.min(...top.map(c => c.co2_per_capita_change_pct)));

  const wrap = document.getElementById('decoupling-table');
  const header = `
    <div class="dt-row dt-head">
      <span></span>
      <span>Country</span>
      <span style="text-align:right">GDP/capita</span>
      <span style="text-align:right">CO₂/capita</span>
    </div>`;

  const rows = top.map((c, i) => `
    <div class="dt-row">
      <span class="dt-rank">${String(i + 1).padStart(2, '0')}</span>
      <span class="dt-country">${c.country}</span>
      <span class="dt-metric dt-metric--up"><span class="dt-metric-label">gdp </span>+${c.gdp_per_capita_growth_pct}%</span>
      <span class="dt-metric dt-metric--down"><span class="dt-metric-label">co2 </span>${c.co2_per_capita_change_pct}%</span>
      <div class="dt-bar-wrap"><div class="dt-bar" style="width:${(Math.abs(c.co2_per_capita_change_pct) / maxCut * 100).toFixed(0)}%"></div></div>
    </div>
  `).join('');

  wrap.innerHTML = header + rows;
}

// ---------------------------------------------------------------- boot
(async function init() {
  try {
    await Promise.all([
      renderHeroStats(),
      renderTrendChart(),
      renderEmittersChart(),
      renderPerCapitaChart(),
      renderDecouplingTable(),
    ]);
  } catch (err) {
    console.error(err);
  }
})();
