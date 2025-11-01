/* Expense Tracker script
   - Stores transactions in localStorage under key 'expense_transactions'
   - Provides add, delete, clear, CSV export, and a simple canvas bar chart by category
*/

const STORAGE_KEY = 'expense_transactions_v1';
const THEME_KEY = 'expense_theme_v1';
const CURRENCY_KEY = 'expense_currency_v1';

// DOM elements
const form = document.getElementById('transaction-form');
const descInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const dateInput = document.getElementById('date');
const categoryInput = document.getElementById('category');
const currencySelect = document.getElementById('currency-select');
const listEl = document.getElementById('transactions-list');
const totalEl = document.getElementById('total-amount');
const categoryTotalsEl = document.getElementById('category-totals');
const clearBtn = document.getElementById('clear-btn');
const downloadBtn = document.getElementById('download-btn');
const darkToggle = document.getElementById('dark-toggle');
const chartCanvas = document.getElementById('chart');

let transactions = [];

// Utility: format currency with two decimals
function formatCurrency(value){
  // Use selected currency saved in localStorage (fallback to USD)
  const cur = localStorage.getItem(CURRENCY_KEY) || 'USD';
  try{
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, minimumFractionDigits:2 }).format(value);
  }catch(e){
    return (cur === 'USD' ? '$' : '') + Number(value).toFixed(2);
  }
}

// Save to localStorage
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// Load from localStorage
function load(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){
    try{
      transactions = JSON.parse(raw);
    }catch(e){
      transactions = [];
    }
  }else{
    transactions = [];
  }
}

// Generate ID
function id(){
  return Date.now() + Math.floor(Math.random()*1000);
}

// Render the transactions list
function renderTransactions(){
  listEl.innerHTML = '';
  if(transactions.length === 0){
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="5" style="color:var(--muted);text-align:center">No transactions yet</td>';
    listEl.appendChild(tr);
    updateTotals();
    drawChart();
    return;
  }

  transactions.forEach(t => {
    const tr = document.createElement('tr');
    const amountClass = t.amount >= 0 ? 'amount-positive' : 'amount-negative';
    const dateStr = t.date ? (new Date(t.date)).toLocaleDateString() : '';
    tr.innerHTML = `
      <td>${escapeHtml(dateStr)}</td>
      <td>${escapeHtml(t.text)}</td>
      <td>${escapeHtml(t.category)}</td>
      <td class="amount-col ${amountClass}">${formatCurrency(t.amount)}</td>
      <td>
        <button class="del-btn" data-id="${t.id}" title="Delete" aria-label="Delete transaction">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M3 6h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M8 6v14a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M10 11v6M14 11v6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </td>
    `;
    listEl.appendChild(tr);
  });

  // attach delete handlers
  listEl.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tid = Number(e.currentTarget.dataset.id);
      deleteTransaction(tid);
    });
  });

  updateTotals();
  drawChart();
}

// Escape simple HTML
function escapeHtml(str){
  if(!str) return '';
  return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}

// Add transaction
function addTransaction(text, amount, category){
  const t = { id: id(), text: text.trim(), amount: Number(amount), category, date: (dateInput && dateInput.value) ? dateInput.value : new Date().toISOString().slice(0,10) };
  transactions.unshift(t); // newest first
  save();
  renderTransactions();
}

// Delete transaction
function deleteTransaction(tid){
  transactions = transactions.filter(t => t.id !== tid);
  save();
  renderTransactions();
}

// Clear all
function clearAll(){
  if(!confirm('Clear all transactions? This cannot be undone.')) return;
  transactions = [];
  save();
  renderTransactions();
}

// Update totals and category totals
function updateTotals(){
  const total = transactions.reduce((s,t)=> s + Number(t.amount),0);
  totalEl.textContent = formatCurrency(total);

  const categories = {};
  transactions.forEach(t => {
    categories[t.category] = (categories[t.category] || 0) + Number(t.amount);
  });

  categoryTotalsEl.innerHTML = '';
  for(const [cat,amt] of Object.entries(categories)){
    const div = document.createElement('div');
    div.className = 'category-item';
    div.innerHTML = `<span>${escapeHtml(cat)}</span><span>${formatCurrency(amt)}</span>`;
    categoryTotalsEl.appendChild(div);
  }
}

// Download CSV
function downloadCSV(){
  if(transactions.length === 0){ alert('No transactions to export'); return; }
  const header = ['id','date','text','amount','category'];
  const rows = transactions.map(t => [t.id, t.date || '', '"' + String(t.text).replace(/"/g,'""') + '"', t.amount, t.category]);
  const csv = [header.join(','), ...rows.map(r=>r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'expenses.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Simple bar chart by category using canvas
function drawChart(){
  if(!chartCanvas) return;
  const ctx = chartCanvas.getContext('2d');
  const w = chartCanvas.width;
  const h = chartCanvas.height;
  ctx.clearRect(0,0,w,h);

  const totals = {};
  transactions.forEach(t => { totals[t.category] = (totals[t.category]||0) + Math.max(0, Number(t.amount)); });
  const entries = Object.entries(totals);
  if(entries.length === 0){
    // draw placeholder
    ctx.fillStyle = '#e6eef8';
    ctx.fillRect(10,10,w-20,h-20);
    ctx.fillStyle = '#6b7280';
    ctx.font = '13px Poppins, Arial';
    ctx.fillText('No data', w/2 - 16, h/2);
    return;
  }
  const max = Math.max(...entries.map(e=>e[1]));
  const barWidth = (w - 20) / entries.length - 10;
  entries.forEach((e,i)=>{
    const x = 10 + i*(barWidth + 10);
    const barH = (e[1]/max) * (h - 40);
    const y = h - barH - 20;
    ctx.fillStyle = palette(i);
    ctx.fillRect(x,y,barWidth,barH);
    ctx.fillStyle = '#0f172a';
    ctx.font = '12px Poppins, Arial';
    ctx.fillText(e[0], x, h - 4);
  });
}

function palette(i){
  const colors = ['#6c5ce7','#00b894','#0984e3','#fd79a8','#e17055','#00cec9'];
  return colors[i % colors.length];
}

// Theme toggle
function loadTheme(){
  const t = localStorage.getItem(THEME_KEY);
  if(t === 'dark') document.body.classList.add('dark');
  updateThemeButton();
}
function toggleTheme(){
  document.body.classList.toggle('dark');
  localStorage.setItem(THEME_KEY, document.body.classList.contains('dark') ? 'dark' : 'light');
  updateThemeButton();
}
function updateThemeButton(){
  darkToggle.textContent = document.body.classList.contains('dark') ? '☀️ Light' : '🌙 Dark';
}

// Event listeners
form.addEventListener('submit', (e)=>{
  e.preventDefault();
  const text = descInput.value;
  const amount = parseFloat(amountInput.value);
  const category = categoryInput.value;
  if(!text || isNaN(amount)) return alert('Please enter description and a valid amount');
  addTransaction(text, amount, category);
  form.reset();
  // reset date to today after add
  if(dateInput) dateInput.value = (new Date()).toISOString().slice(0,10);
  descInput.focus();
});

clearBtn.addEventListener('click', clearAll);
downloadBtn.addEventListener('click', downloadCSV);
darkToggle.addEventListener('click', toggleTheme);

// init
load();
loadTheme();
renderTransactions();

// Expose for debugging (optional)
window.ExpenseTracker = { transactions, addTransaction, deleteTransaction, save };

// after initial load: set default date and init currency selector
if(dateInput) dateInput.value = (new Date()).toISOString().slice(0,10);
if(currencySelect){
  const saved = localStorage.getItem(CURRENCY_KEY) || 'USD';
  currencySelect.value = saved;
  currencySelect.addEventListener('change', (e)=>{
    localStorage.setItem(CURRENCY_KEY, e.target.value);
    renderTransactions();
    updateTotals();
  });
}
