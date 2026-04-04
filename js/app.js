// ── State ──────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'budget_txs';
const LIMIT_KEY   = 'budget_limit';
const THEME_KEY   = 'budget_theme';

let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let currentType   = 'expense';
let currentFilter = 'all';
let currentSort   = 'date';
let spendingLimit = JSON.parse(localStorage.getItem(LIMIT_KEY) || 'null');

// ── Theme ──────────────────────────────────────────────────────────────────
function toggleTheme() {
  const isLight = document.body.classList.toggle('light');
  document.getElementById('theme-toggle').textContent = isLight ? '☀️' : '🌙';
  localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark');
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light') {
    document.body.classList.add('light');
    document.getElementById('theme-toggle').textContent = '☀️';
  }
}

// ── Category config ────────────────────────────────────────────────────────
const CATS = {
  food:          { label: 'Food',          icon: '🍔', color: '#ff6584' },
  transport:     { label: 'Transport',     icon: '🚗', color: '#43e97b' },
  shopping:      { label: 'Shopping',      icon: '🛍️', color: '#6c63ff' },
  health:        { label: 'Health',        icon: '💊', color: '#f7971e' },
  entertainment: { label: 'Entertainment', icon: '🎮', color: '#00c6ff' },
  bills:         { label: 'Bills',         icon: '📄', color: '#f953c6' },
  other:         { label: 'Other',         icon: '📦', color: '#8b8fa8' },
  income:        { label: 'Income',        icon: '💰', color: '#43e97b' },
};

// ── Type toggle ────────────────────────────────────────────────────────────
function setType(type) {
  currentType = type;
  document.getElementById('btn-expense').className = 'type-btn' + (type === 'expense' ? ' active-expense' : '');
  document.getElementById('btn-income').className  = 'type-btn' + (type === 'income'  ? ' active-income'  : '');
  document.getElementById('cat-wrap').style.display = type === 'income' ? 'none' : '';
}

// ── Form submit ────────────────────────────────────────────────────────────
document.getElementById('tx-form').addEventListener('submit', e => {
  e.preventDefault();
  const amount = parseInt(document.getElementById('tx-amount').value, 10);
  const desc   = document.getElementById('tx-desc').value.trim() || (currentType === 'income' ? 'Income' : 'Expense');
  const cat    = currentType === 'income' ? 'income' : document.getElementById('tx-category').value;

  if (!amount || amount <= 0) return;

  transactions.unshift({ id: Date.now(), type: currentType, amount, category: cat, description: desc, date: new Date().toISOString() });
  save();
  render();
  e.target.reset();
  document.getElementById('tx-amount').focus();
  toast(currentType === 'income' ? '💰 Income added' : '✅ Expense added');
});

// ── Filter ─────────────────────────────────────────────────────────────────
function setFilter(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderList();
}

// ── Sort ───────────────────────────────────────────────────────────────────
function setSort(sort, btn) {
  currentSort = sort;
  document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderList();
}

// ── Spending Limit ─────────────────────────────────────────────────────────
function setLimit() {
  const amount = parseInt(document.getElementById('limit-amount').value, 10);
  const cat    = document.getElementById('limit-category').value;
  if (!amount || amount <= 0) { toast('⚠️ Enter a valid limit amount'); return; }
  spendingLimit = { amount, category: cat };
  localStorage.setItem(LIMIT_KEY, JSON.stringify(spendingLimit));
  renderLimitStatus();
  renderList();
  toast('🎯 Spending limit set');
}

function renderLimitStatus() {
  const el = document.getElementById('limit-status');
  if (!spendingLimit) { el.textContent = ''; return; }

  const relevant = transactions.filter(t =>
    t.type === 'expense' && (spendingLimit.category === 'all' || t.category === spendingLimit.category)
  );
  const total = relevant.reduce((s, t) => s + t.amount, 0);
  const over  = total > spendingLimit.amount;
  const catLabel = spendingLimit.category === 'all' ? 'All Expenses' : (CATS[spendingLimit.category]?.label || spendingLimit.category);

  el.style.color = over ? '#ff453a' : '#30d158';
  el.textContent = `${catLabel}: ${fmt(total)} / ${fmt(spendingLimit.amount)} ${over ? '⚠️ Over limit!' : '✓ Within limit'}`;
}

// ── Delete ─────────────────────────────────────────────────────────────────
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  save();
  render();
  toast('🗑️ Transaction removed');
}

// ── Persist ────────────────────────────────────────────────────────────────
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// ── Render all ─────────────────────────────────────────────────────────────
function render() {
  renderSummary();
  renderChart();
  renderList();
  renderLimitStatus();
}

// ── Summary ────────────────────────────────────────────────────────────────
function renderSummary() {
  const income   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance  = income - expenses;

  const balEl = document.getElementById('balance-display');
  balEl.textContent = fmt(balance);
  balEl.style.color = balance < 0 ? '#ff453a' : balance > 0 ? '#30d158' : '#ffffff';

  document.getElementById('total-income').textContent   = fmt(income);
  document.getElementById('total-expenses').textContent = fmt(expenses);
}

// ── Donut chart ────────────────────────────────────────────────────────────
function renderChart() {
  const wrap = document.getElementById('chart-wrap');
  const expenses = transactions.filter(t => t.type === 'expense');

  if (!expenses.length) {
    wrap.innerHTML = '<div class="chart-empty">No expense data yet</div>';
    return;
  }

  // Aggregate by category
  const totals = {};
  expenses.forEach(t => { totals[t.category] = (totals[t.category] || 0) + t.amount; });
  const total   = Object.values(totals).reduce((a, b) => a + b, 0);
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  // Build canvas + legend — canvas size adapts to card width
  const size = Math.min(130, Math.floor(document.getElementById('chart-wrap').offsetWidth * 0.38));
  wrap.innerHTML = `<canvas id="donut-canvas" width="${size}" height="${size}"></canvas><div class="legend" id="legend"></div>`;
  const ctx = document.getElementById('donut-canvas').getContext('2d');

  const cx = size / 2, cy = size / 2, r = 52, inner = 32;
  let angle = -Math.PI / 2;

  entries.forEach(([cat, val]) => {
    const slice = (val / total) * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = CATS[cat]?.color || '#8b8fa8';
    ctx.fill();
    angle += slice;
  });

  // Donut hole
  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, 2 * Math.PI);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--hole-fill').trim() || 'rgba(10,10,26,0.75)';
  ctx.fill();

  // Center label
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fmt(total), cx, cy);

  // Legend
  document.getElementById('legend').innerHTML = entries.map(([cat, val]) => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${CATS[cat]?.color || '#8b8fa8'}"></div>
      <span class="legend-label">${CATS[cat]?.label || cat}</span>
      <span class="legend-pct">${Math.round(val / total * 100)}%</span>
    </div>
  `).join('');
}

// ── Transaction list ───────────────────────────────────────────────────────
function renderList() {
  const list     = document.getElementById('tx-list');
  let filtered   = transactions.filter(t => currentFilter === 'all' || t.type === currentFilter);

  // Sort
  if (currentSort === 'amount') {
    filtered = [...filtered].sort((a, b) => b.amount - a.amount);
  } else if (currentSort === 'category') {
    filtered = [...filtered].sort((a, b) => {
      const ca = a.type === 'income' ? 'income' : a.category;
      const cb = b.type === 'income' ? 'income' : b.category;
      return ca.localeCompare(cb);
    });
  }
  // default: date (already newest-first from unshift)

  if (!filtered.length) {
    list.innerHTML = '<div class="tx-empty">No transactions yet</div>';
    return;
  }

  list.innerHTML = filtered.map(t => {
    const cat     = t.type === 'income' ? 'income' : t.category;
    const info    = CATS[cat] || CATS.other;
    const sign    = t.type === 'income' ? '+' : '-';
    const color   = t.type === 'income' ? '#30d158' : '#ff453a';
    const dateStr = new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    // Over-limit check
    const isOverLimit = spendingLimit && t.type === 'expense' &&
      (spendingLimit.category === 'all' || spendingLimit.category === t.category) &&
      t.amount > spendingLimit.amount;

    return `
      <div class="tx-item${isOverLimit ? ' over-limit' : ''}">
        <div class="tx-icon cat-${cat}">${info.icon}</div>
        <div class="tx-info">
          <div class="tx-desc">${esc(t.description)}</div>
          <div class="tx-meta">${info.label} · ${dateStr}</div>
        </div>
        <div class="tx-right">
          <div class="tx-amount" style="color:${color}">${sign}${fmt(t.amount)}</div>
        </div>
        ${isOverLimit ? '<span class="over-limit-badge">⚠️ Over</span>' : ''}
        <button class="tx-delete" onclick="deleteTransaction(${t.id})" aria-label="Delete transaction">✕</button>
      </div>
    `;
  }).join('');
}

// ── Helpers ────────────────────────────────────────────────────────────────
function fmt(n) {
  return 'Rp ' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function esc(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ── Init ───────────────────────────────────────────────────────────────────
document.getElementById('copy-year').textContent = new Date().getFullYear();
initTheme();
setType('expense');
render();

// Restore limit UI if saved
if (spendingLimit) {
  document.getElementById('limit-amount').value = spendingLimit.amount;
  document.getElementById('limit-category').value = spendingLimit.category;
}
