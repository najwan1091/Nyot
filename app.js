/* ============================================================
   Duit Pelajar — logik aplikasi
   Tiada dependensi luaran. Data disimpan dalam localStorage.
   Fungsi tulen didedahkan pada window.DuitPelajar untuk ujian.
   ============================================================ */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'duit_pelajar_v1';
  const VERSION = 1;

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  const MONTHS_FULL = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];

  const PALETTE = ['#f59e0b', '#60a5fa', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#fb7185', '#22d3ee', '#94a3b8', '#c084fc'];
  const EMOJIS = ['🍜', '🚌', '📚', '🎮', '🧴', '💸', '💰', '🎁', '💼', '➕', '🏀', '🎧', '👕', '📱', '🍿', '✏️', '🏦', '💡', '🧋', '🎟️', '🏷️', '🎒', '🍔', '🚲', '🎨'];

  const DEFAULT_CATEGORIES = [
    { id: 'makan', name: 'Makanan & Minuman', icon: '🍜', color: '#f59e0b', type: 'out' },
    { id: 'transport', name: 'Pengangkutan', icon: '🚌', color: '#60a5fa', type: 'out' },
    { id: 'school', name: 'Alat Tulis & Sekolah', icon: '📚', color: '#a78bfa', type: 'out' },
    { id: 'fun', name: 'Hiburan & Rekreasi', icon: '🎮', color: '#f472b6', type: 'out' },
    { id: 'self', name: 'Diri & Kesihatan', icon: '🧴', color: '#34d399', type: 'out' },
    { id: 'other-out', name: 'Lain-lain', icon: '💸', color: '#94a3b8', type: 'out' },
    { id: 'elaun', name: 'Elaun', icon: '💰', color: '#34d399', type: 'in' },
    { id: 'hadiah', name: 'Hadiah', icon: '🎁', color: '#fbbf24', type: 'in' },
    { id: 'kerja', name: 'Kerja Sambilan', icon: '💼', color: '#60a5fa', type: 'in' },
    { id: 'other-in', name: 'Lain-lain', icon: '➕', color: '#94a3b8', type: 'in' }
  ];

  /* ============================================================
     Utiliti tulen
     ============================================================ */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function todayISO(date) {
    const d = date instanceof Date ? date : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function monthKey(dateStr) {
    return String(dateStr || '').slice(0, 7);
  }

  function isISODate(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const parts = str.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getFullYear() === parts[0] && d.getMonth() === parts[1] - 1 && d.getDate() === parts[2];
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function monthLabel(key) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(key || ''));
    if (!m) return String(key || '');
    const mi = Number(m[2]) - 1;
    if (mi < 0 || mi > 11) return String(key);
    return MONTHS_FULL[mi] + ' ' + m[1];
  }

  function formatNumber2(cents) {
    const abs = Math.abs(Math.round(Number(cents) || 0));
    const ringgit = Math.floor(abs / 100);
    const sen = abs % 100;
    let s = String(ringgit);
    let out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return s + out + '.' + pad2(sen);
  }

  function formatRM(cents, showSign) {
    const n = Math.round(Number(cents) || 0);
    const sign = n < 0 ? '-' : (showSign && n > 0 ? '+' : '');
    return sign + 'RM ' + formatNumber2(n);
  }

  function parseAmount(raw) {
    if (raw === null || raw === undefined) return null;
    let s = String(raw).trim().replace(/^rm/i, '').replace(/[\s,]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const parts = s.split('.');
    const ringgit = parseInt(parts[0], 10);
    const sen = parts[1] ? parseInt((parts[1] + '00').slice(0, 2), 10) : 0;
    const cents = ringgit * 100 + sen;
    return Number.isSafeInteger(cents) ? cents : null;
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateShort(dateStr) {
    if (!isISODate(dateStr)) return String(dateStr || '');
    const p = dateStr.split('-');
    return Number(p[2]) + ' ' + MONTHS_SHORT[Number(p[1]) - 1] + ' ' + p[0];
  }

  /* ============================================================
     Model data
     ============================================================ */

  function defaultState() {
    return {
      version: VERSION,
      profile: { name: '', theme: 'dark' },
      categories: clone(DEFAULT_CATEGORIES),
      transactions: [],
      budgets: { overall: 0, byCategory: {} },
      savings: [],
      wishlist: []
    };
  }

  function normalizeCategory(raw, seen) {
    if (!raw || typeof raw !== 'object') return null;
    let id = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!id) id = uid('cat');
    if (seen[id]) return null;
    let type = raw.type === 'in' ? 'in' : (raw.type === 'out' ? 'out' : null);
    if (!type) return null;
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 32) : (type === 'in' ? 'Pendapatan' : 'Perbelanjaan');
    const icon = typeof raw.icon === 'string' && raw.icon.trim() ? raw.icon.trim().slice(0, 4) : (type === 'in' ? '💰' : '💸');
    const color = typeof raw.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.color) ? raw.color : PALETTE[Object.keys(seen).length % PALETTE.length];
    seen[id] = true;
    return { id: id, name: name, icon: icon, color: color, type: type };
  }

  function normalizeState(raw) {
    const src = (typeof raw === 'string') ? (function () {
      try { return JSON.parse(raw); } catch (e) { return null; }
    })() : raw;

    const out = defaultState();
    if (!src || typeof src !== 'object' || Array.isArray(src)) return out;

    if (src.profile && typeof src.profile === 'object') {
      out.profile.name = typeof src.profile.name === 'string' ? src.profile.name.trim().slice(0, 40) : '';
      out.profile.theme = src.profile.theme === 'light' ? 'light' : 'dark';
    }

    // Kategori
    const cats = [];
    const seenCats = {};
    if (Array.isArray(src.categories)) {
      src.categories.forEach(function (c) {
        const n = normalizeCategory(c, seenCats);
        if (n) cats.push(n);
      });
    }
    if (cats.length === 0) {
      out.categories = clone(DEFAULT_CATEGORIES);
    } else {
      out.categories = cats;
    }
    const byId = {};
    out.categories.forEach(function (c) { byId[c.id] = c; });
    const fallbackOut = out.categories.filter(function (c) { return c.type === 'out'; })[0] || null;
    const fallbackIn = out.categories.filter(function (c) { return c.type === 'in'; })[0] || null;

    // Transaksi
    const txIds = {};
    if (Array.isArray(src.transactions)) {
      src.transactions.forEach(function (t) {
        if (!t || typeof t !== 'object') return;
        let type = t.type === 'in' ? 'in' : (t.type === 'out' ? 'out' : null);
        if (!type) return;
        let amount = t.amount;
        if (typeof amount === 'string') amount = parseAmount(amount);
        if (typeof amount !== 'number' || !Number.isFinite(amount)) return;
        amount = Math.round(amount);
        if (amount <= 0) return;
        let categoryId = typeof t.categoryId === 'string' ? t.categoryId : '';
        const cat = byId[categoryId];
        if (!cat || cat.type !== type) {
          const fb = type === 'in' ? fallbackIn : fallbackOut;
          if (!fb) return;
          categoryId = fb.id;
        }
        let id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : uid('tx');
        if (txIds[id]) id = uid('tx');
        txIds[id] = true;
        const date = isISODate(t.date) ? t.date : todayISO();
        const note = typeof t.note === 'string' ? t.note.trim().slice(0, 120) : '';
        out.transactions.push({ id: id, type: type, amount: amount, categoryId: categoryId, date: date, note: note });
      });
    }
    out.transactions.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.id < b.id ? 1 : (a.id > b.id ? -1 : 0);
    });

    // Bajet
    if (src.budgets && typeof src.budgets === 'object') {
      let overall = src.budgets.overall;
      if (typeof overall === 'string') overall = parseAmount(overall);
      if (typeof overall === 'number' && Number.isFinite(overall) && overall > 0) {
        out.budgets.overall = Math.round(overall);
      }
      if (src.budgets.byCategory && typeof src.budgets.byCategory === 'object') {
        Object.keys(src.budgets.byCategory).forEach(function (cid) {
          const cat = byId[cid];
          if (!cat || cat.type !== 'out') return;
          let v = src.budgets.byCategory[cid];
          if (typeof v === 'string') v = parseAmount(v);
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            out.budgets.byCategory[cid] = Math.round(v);
          }
        });
      }
    }

    // Simpanan
    if (Array.isArray(src.savings)) {
      const goalIds = {};
      src.savings.forEach(function (g) {
        if (!g || typeof g !== 'object') return;
        let id = typeof g.id === 'string' && g.id.trim() ? g.id.trim() : uid('goal');
        if (goalIds[id]) id = uid('goal');
        goalIds[id] = true;
        let target = g.target;
        if (typeof target === 'string') target = parseAmount(target);
        target = (typeof target === 'number' && Number.isFinite(target) && target > 0) ? Math.round(target) : 0;
        const name = typeof g.name === 'string' && g.name.trim() ? g.name.trim().slice(0, 50) : 'Simpanan';
        const targetDate = isISODate(g.targetDate) ? g.targetDate : '';
        const entries = [];
        const entryIds = {};
        if (Array.isArray(g.entries)) {
          g.entries.forEach(function (e) {
            if (!e || typeof e !== 'object') return;
            let amount = e.amount;
            if (typeof amount === 'string') amount = parseAmount(amount);
            if (typeof amount !== 'number' || !Number.isFinite(amount)) return;
            amount = Math.round(amount);
            if (amount === 0) return;
            let eid = typeof e.id === 'string' && e.id.trim() ? e.id.trim() : uid('se');
            if (entryIds[eid]) eid = uid('se');
            entryIds[eid] = true;
            entries.push({
              id: eid,
              amount: amount,
              date: isISODate(e.date) ? e.date : todayISO(),
              note: typeof e.note === 'string' ? e.note.trim().slice(0, 80) : ''
            });
          });
        }
        out.savings.push({ id: id, name: name, target: target, targetDate: targetDate, entries: entries });
      });
    }

    // Senarai hajat
    if (Array.isArray(src.wishlist)) {
      const wishIds = {};
      src.wishlist.forEach(function (w) {
        if (!w || typeof w !== 'object') return;
        let id = typeof w.id === 'string' && w.id.trim() ? w.id.trim() : uid('wish');
        if (wishIds[id]) id = uid('wish');
        wishIds[id] = true;
        let price = w.price;
        if (typeof price === 'string') price = parseAmount(price);
        price = (typeof price === 'number' && Number.isFinite(price) && price > 0) ? Math.round(price) : 0;
        const name = typeof w.name === 'string' && w.name.trim() ? w.name.trim().slice(0, 60) : 'Hajat';
        const priority = (w.priority === 'high' || w.priority === 'mid' || w.priority === 'low') ? w.priority : 'mid';
        out.wishlist.push({
          id: id,
          name: name,
          price: price,
          priority: priority,
          bought: w.bought === true,
          createdAt: typeof w.createdAt === 'string' && w.createdAt ? w.createdAt : todayISO()
        });
      });
    }

    out.version = VERSION;
    return out;
  }

  /* ============================================================
     Pengiraan tulen
     ============================================================ */

  function totals(state, now) {
    const d = now instanceof Date ? now : new Date();
    const mk = todayISO(d).slice(0, 7);
    let income = 0, expense = 0, monthIncome = 0, monthExpense = 0;
    state.transactions.forEach(function (t) {
      if (t.type === 'in') {
        income += t.amount;
        if (monthKey(t.date) === mk) monthIncome += t.amount;
      } else {
        expense += t.amount;
        if (monthKey(t.date) === mk) monthExpense += t.amount;
      }
    });
    return { income: income, expense: expense, balance: income - expense, monthIncome: monthIncome, monthExpense: monthExpense };
  }

  function categorySpent(state, mk) {
    const map = {};
    state.transactions.forEach(function (t) {
      if (t.type !== 'out') return;
      if (mk && monthKey(t.date) !== mk) return;
      map[t.categoryId] = (map[t.categoryId] || 0) + t.amount;
    });
    return map;
  }

  function monthlyBudgetStatus(state, mk, now) {
    const d = now instanceof Date ? now : new Date();
    const currentKey = todayISO(d).slice(0, 7);
    const limit = (state.budgets && state.budgets.overall > 0) ? state.budgets.overall : 0;
    const byCat = categorySpent(state, mk);
    let spent = 0;
    Object.keys(byCat).forEach(function (cid) { spent += byCat[cid]; });

    let year, monthIndex;
    if (/^\d{4}-\d{2}$/.test(mk)) {
      year = Number(mk.slice(0, 4));
      monthIndex = Number(mk.slice(5, 7)) - 1;
    } else {
      year = d.getFullYear();
      monthIndex = d.getMonth();
    }
    const totalDays = daysInMonth(year, monthIndex);
    let remainingDays = 0;
    if (mk === currentKey) remainingDays = totalDays - d.getDate() + 1;
    else if (mk > currentKey) remainingDays = totalDays;

    const remaining = Math.max(0, limit - spent);
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    const dailyLimit = remainingDays > 0 ? Math.floor(remaining / remainingDays) : 0;
    let todaySpent = 0;
    if (mk === currentKey) {
      const today = todayISO(d);
      state.transactions.forEach(function (t) {
        if (t.type === 'out' && t.date === today) todaySpent += t.amount;
      });
    }
    return {
      spent: spent,
      limit: limit,
      pct: pct,
      remaining: remaining,
      dailyLimit: dailyLimit,
      remainingDays: remainingDays,
      todaySpent: todaySpent
    };
  }

  function categoryBreakdown(state, mk) {
    const map = {};
    let total = 0;
    state.transactions.forEach(function (t) {
      if (t.type !== 'out') return;
      if (mk && monthKey(t.date) !== mk) return;
      map[t.categoryId] = (map[t.categoryId] || 0) + t.amount;
      total += t.amount;
    });
    const cats = {};
    state.categories.forEach(function (c) { cats[c.id] = c; });
    const rows = Object.keys(map).filter(function (cid) { return map[cid] > 0; }).map(function (cid) {
      const c = cats[cid];
      return {
        id: cid,
        name: c ? c.name : 'Lain-lain',
        icon: c ? c.icon : '🏷️',
        color: c ? c.color : '#94a3b8',
        amount: map[cid],
        pct: total > 0 ? (map[cid] / total) * 100 : 0
      };
    });
    rows.sort(function (a, b) { return b.amount - a.amount; });
    return rows;
  }

  function reportMonths(state, now) {
    const d = now instanceof Date ? now : new Date();
    const keys = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(d.getFullYear(), d.getMonth() - i, 1);
      keys.push({
        key: dt.getFullYear() + '-' + pad2(dt.getMonth() + 1),
        label: MONTHS_SHORT[dt.getMonth()],
        income: 0,
        expense: 0
      });
    }
    const index = {};
    keys.forEach(function (k, i) { index[k.key] = i; });
    state.transactions.forEach(function (t) {
      const idx = index[monthKey(t.date)];
      if (idx === undefined) return;
      if (t.type === 'in') keys[idx].income += t.amount;
      else keys[idx].expense += t.amount;
    });
    return keys;
  }

  function savingsTotal(goal) {
    if (!goal || !Array.isArray(goal.entries)) return 0;
    let total = 0;
    goal.entries.forEach(function (e) { total += Math.round(Number(e.amount) || 0); });
    return total;
  }

  /* ============================================================
     Keadaan aplikasi & DOM
     ============================================================ */

  let state = defaultState();
  let view = 'home';
  let txFilter = { q: '', type: 'all', month: 'all', category: 'all' };
  let pendingConfirm = null;
  let pendingImport = null;
  let toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function loadState() {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw));
    } catch (e) {
      return defaultState();
    }
  }

  function saveState() {
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Maaf, data tidak dapat disimpan pada peranti ini.');
    }
  }

  function getCategory(id) {
    for (let i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === id) return state.categories[i];
    }
    return null;
  }

  function catOf(tx) {
    return getCategory(tx.categoryId) || { id: '', name: 'Lain-lain', icon: '🏷️', color: '#94a3b8', type: tx.type };
  }

  function categoriesFor(type) {
    return state.categories.filter(function (c) { return c.type === type; });
  }

  function findTx(id) {
    for (let i = 0; i < state.transactions.length; i++) if (state.transactions[i].id === id) return state.transactions[i];
    return null;
  }

  function findGoal(id) {
    for (let i = 0; i < state.savings.length; i++) if (state.savings[i].id === id) return state.savings[i];
    return null;
  }

  function findWish(id) {
    for (let i = 0; i < state.wishlist.length; i++) if (state.wishlist[i].id === id) return state.wishlist[i];
    return null;
  }

  function applyTheme() {
    const theme = state.profile.theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f2f6fb' : '#0f1b2d');
    const btn = document.querySelector('[data-action="toggle-theme"]');
    if (btn) btn.textContent = theme === 'light' ? '☀️' : '🌙';
  }

  function toast(message) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function openSheet(html) {
    const overlay = $('sheetOverlay');
    const sheet = $('sheet');
    if (!overlay || !sheet) return;
    sheet.innerHTML = '<div class="sheet-handle"></div>' + html;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    const first = sheet.querySelector('input:not([type="hidden"]), select, textarea, button');
    if (first && first.focus) {
      try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); }
    }
  }

  function closeSheet() {
    const overlay = $('sheetOverlay');
    const sheet = $('sheet');
    if (overlay) overlay.hidden = true;
    if (sheet) sheet.innerHTML = '';
    document.body.style.overflow = '';
    pendingConfirm = null;
    pendingImport = null;
  }

  function sheetHead(title) {
    return '<div class="sheet-head"><h2 class="sheet-title" id="sheetTitle">' + esc(title) + '</h2>' +
      '<button type="button" class="sheet-close" data-action="close-sheet" aria-label="Tutup">✕</button></div>';
  }

  function confirmAction(message, title, onYes) {
    pendingConfirm = onYes;
    openSheet(
      sheetHead(title || 'Pengesahan') +
      '<p class="sheet-text">' + esc(message) + '</p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="confirm-no">Batal</button>' +
      '<button type="button" class="btn btn-danger" data-action="confirm-yes">Ya, teruskan</button>' +
      '</div>'
    );
  }

  function navigate(nextView) {
    view = nextView;
    closeSheet();
    render();
    const viewEl = $('view');
    if (viewEl) viewEl.focus({ preventScroll: true });
    try { window.scrollTo(0, 0); } catch (e) { /* abaikan */ }
  }

  function isModalOpen() {
    const overlay = $('sheetOverlay');
    return !!(overlay && !overlay.hidden);
  }

  /* ============================================================
     Render: komponen kecil
     ============================================================ */

  function txItemHtml(t) {
    const cat = catOf(t);
    const sign = t.type === 'in' ? '+' : '−';
    return '<button type="button" class="tx-item" data-action="edit-tx" data-id="' + esc(t.id) + '">' +
      '<span class="tx-icon ' + t.type + '" aria-hidden="true">' + esc(cat.icon) + '</span>' +
      '<span class="tx-main">' +
      '<span class="tx-title">' + esc(cat.name) + '</span>' +
      '<span class="tx-meta">' + formatDateShort(t.date) + (t.note ? ' • ' + esc(t.note) : '') + '</span>' +
      '</span>' +
      '<span class="tx-amount ' + t.type + '">' + sign + formatRM(t.amount) + '</span>' +
      '</button>';
  }

  function progressBar(pct) {
    const width = Math.max(0, Math.min(100, pct));
    const cls = pct >= 100 ? 'bar over' : (pct >= 80 ? 'bar warn' : 'bar');
    return '<div class="progress"><div class="' + cls + '" style="width:' + width.toFixed(1) + '%"></div></div>';
  }

  function budgetBadge(pct) {
    if (pct >= 100) return '<span class="badge over">Melebihi had</span>';
    if (pct >= 80) return '<span class="badge warn">Hampir had</span>';
    return '<span class="badge ok">Selamat</span>';
  }

  function priorityLabel(p) {
    if (p === 'high') return 'Tinggi';
    if (p === 'low') return 'Rendah';
    return 'Sederhana';
  }

  function dateLong(dateStr) {
    if (!isISODate(dateStr)) return String(dateStr || '');
    const p = dateStr.split('-');
    return Number(p[2]) + ' ' + MONTHS_FULL[Number(p[1]) - 1] + ' ' + p[0];
  }

  function categoryOptions(cats, selectedId) {
    let html = '<option value="">— Pilih kategori —</option>';
    cats.forEach(function (c) {
      html += '<option value="' + esc(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' +
        esc(c.icon + ' ' + c.name) + '</option>';
    });
    return html;
  }

  /* ============================================================
     Render: halaman
     ============================================================ */

  function render() {
    applyTheme();
    const navKey = (view === 'home' || view === 'tx' || view === 'report') ? view : 'more';
    const navButtons = document.querySelectorAll('[data-nav]');
    for (let i = 0; i < navButtons.length; i++) {
      navButtons[i].classList.toggle('active', navButtons[i].getAttribute('data-nav') === navKey);
    }
    const viewEl = $('view');
    if (!viewEl) return;
    let html = '';
    switch (view) {
      case 'home': html = renderHome(); break;
      case 'tx': html = renderTx(); break;
      case 'report': html = renderReport(); break;
      case 'more': html = renderMore(); break;
      case 'budget': html = renderBudget(); break;
      case 'savings': html = renderSavings(); break;
      case 'wishlist': html = renderWishlist(); break;
      case 'settings': html = renderSettings(); break;
      default: html = renderHome();
    }
    viewEl.innerHTML = html;
    if (view === 'tx') refreshTxList();
  }

  function renderHome() {
    const t = totals(state);
    const now = new Date();
    const mk = todayISO(now).slice(0, 7);
    const bs = monthlyBudgetStatus(state, mk, now);
    const name = state.profile.name;
    let html = '';

    html += '<section class="hero">' +
      '<div class="hero-greet">Hai' + (name ? ', ' + esc(name) : '') + '! 👋</div>' +
      '<div class="hero-balance-label">Baki keseluruhan</div>' +
      '<div class="hero-balance' + (t.balance < 0 ? ' neg' : '') + '">' + formatRM(t.balance) + '</div>' +
      '<div class="stat-row">' +
      '<div class="stat"><div class="stat-label">⬆️ Masuk bulan ini</div><div class="stat-value in">' + formatRM(t.monthIncome) + '</div></div>' +
      '<div class="stat"><div class="stat-label">⬇️ Keluar bulan ini</div><div class="stat-value out">' + formatRM(t.monthExpense) + '</div></div>' +
      '</div>' +
      '</section>';

    if (bs.limit > 0) {
      const left = bs.dailyLimit - bs.todaySpent;
      html += '<div class="daily-box">' +
        '<div><div class="small muted">Baki boleh belanja hari ini</div>' +
        '<div class="daily-amount' + (left < 0 ? ' out' : '') + '">' + formatRM(Math.max(0, left)) + '</div>' +
        '<div class="small muted">Had harian ' + formatRM(bs.dailyLimit) + ' • Habis hari ini ' + formatRM(bs.todaySpent) + '</div></div>' +
        '<button type="button" class="btn btn-sm" data-action="nav" data-view="budget">Bajet</button>' +
        '</div>';
    } else {
      html += '<div class="card flex-between">' +
        '<div><div class="goal-name">💡 Belum ada bajet</div><div class="goal-target">Tetapkan had bulanan supaya duit tidak habis awal.</div></div>' +
        '<button type="button" class="btn btn-sm btn-primary" data-action="nav" data-view="budget">Tetapkan</button>' +
        '</div>';
    }

    // Matlamat simpanan utama
    let topGoal = null, topPct = -1;
    state.savings.forEach(function (g) {
      const pct = g.target > 0 ? (savingsTotal(g) / g.target) * 100 : 0;
      if (pct > topPct) { topPct = pct; topGoal = g; }
    });
    if (topGoal) {
      const saved = savingsTotal(topGoal);
      const pct = topGoal.target > 0 ? (saved / topGoal.target) * 100 : 0;
      html += '<section>' +
        '<div class="section-head"><h2>🎯 Matlamat Simpanan</h2><button type="button" class="link-btn" data-action="nav" data-view="savings">Lihat semua</button></div>' +
        '<div class="card mt-8">' +
        '<div class="flex-between"><div><div class="goal-name">' + esc(topGoal.name) + '</div>' +
        '<div class="goal-target">' + formatRM(saved) + ' daripada ' + formatRM(topGoal.target) + '</div></div>' +
        '<span class="badge ' + (pct >= 100 ? 'ok' : '') + '">' + Math.round(pct) + '%</span></div>' +
        '<div class="mt-8">' + progressBar(pct) + '</div>' +
        '</div></section>';
    }

    // Transaksi terkini
    const recent = state.transactions.slice(0, 5);
    html += '<section>' +
      '<div class="section-head"><h2>🧾 Transaksi Terkini</h2>' +
      (state.transactions.length > 0 ? '<button type="button" class="link-btn" data-action="nav" data-view="tx">Lihat semua</button>' : '') +
      '</div>';
    if (recent.length === 0) {
      html += '<div class="empty mt-8"><span class="empty-emoji">🪙</span>Belum ada transaksi.<br>Tekan butang <strong>+</strong> untuk catat duit pertama kamu.</div>';
    } else {
      html += '<div class="tx-list mt-8">' + recent.map(txItemHtml).join('') + '</div>';
    }
    html += '</section>';

    return html;
  }

  function renderTx() {
    const months = {};
    state.transactions.forEach(function (t) { months[monthKey(t.date)] = true; });
    const monthKeys = Object.keys(months).sort(function (a, b) { return a < b ? 1 : -1; });

    let html = '<div><h1 class="page-title">Transaksi</h1><p class="page-sub">Catat dan semak setiap sen duit kamu.</p></div>';

    html += '<div class="card filters">' +
      '<div class="search-wrap"><span class="search-icon" aria-hidden="true">🔍</span>' +
      '<input class="input" id="txSearch" type="search" placeholder="Cari nota atau kategori…" value="' + esc(txFilter.q) + '" aria-label="Cari transaksi"></div>' +
      '<div class="chips" role="group" aria-label="Tapis mengikut jenis">' +
      '<button type="button" class="chip' + (txFilter.type === 'all' ? ' active' : '') + '" data-action="filter-type" data-type="all">Semua</button>' +
      '<button type="button" class="chip' + (txFilter.type === 'in' ? ' active' : '') + '" data-action="filter-type" data-type="in">➕ Masuk</button>' +
      '<button type="button" class="chip' + (txFilter.type === 'out' ? ' active' : '') + '" data-action="filter-type" data-type="out">➖ Keluar</button>' +
      '</div>' +
      '<div class="form-row">' +
      '<select class="input" id="txFilterMonth" aria-label="Tapis mengikut bulan">' +
      '<option value="all">Semua bulan</option>' +
      monthKeys.map(function (k) {
        return '<option value="' + esc(k) + '"' + (txFilter.month === k ? ' selected' : '') + '>' + esc(monthLabel(k)) + '</option>';
      }).join('') +
      '</select>' +
      '<select class="input" id="txFilterCategory" aria-label="Tapis mengikut kategori">' +
      '<option value="all">Semua kategori</option>' +
      state.categories.map(function (c) {
        return '<option value="' + esc(c.id) + '"' + (txFilter.category === c.id ? ' selected' : '') + '>' + esc(c.icon + ' ' + c.name) + '</option>';
      }).join('') +
      '</select>' +
      '</div>' +
      (hasActiveFilter() ? '<button type="button" class="link-btn" data-action="clear-filters">Kosongkan penapis</button>' : '') +
      '</div>';

    html += '<div id="txSummary"></div><div id="txList" class="tx-list"></div>';
    return html;
  }

  function hasActiveFilter() {
    return !!(txFilter.q || txFilter.type !== 'all' || txFilter.month !== 'all' || txFilter.category !== 'all');
  }

  function filteredTransactions() {
    const q = txFilter.q.trim().toLowerCase();
    return state.transactions.filter(function (t) {
      if (txFilter.type !== 'all' && t.type !== txFilter.type) return false;
      if (txFilter.month !== 'all' && monthKey(t.date) !== txFilter.month) return false;
      if (txFilter.category !== 'all' && t.categoryId !== txFilter.category) return false;
      if (q) {
        const cat = catOf(t);
        const hay = (cat.name + ' ' + (t.note || '') + ' ' + t.date).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function refreshTxList() {
    const listEl = $('txList');
    const sumEl = $('txSummary');
    if (!listEl || !sumEl) return;
    const rows = filteredTransactions();
    let inc = 0, out = 0;
    rows.forEach(function (t) { if (t.type === 'in') inc += t.amount; else out += t.amount; });
    sumEl.innerHTML = '<div class="card">' +
      '<div class="summary-line"><span>' + rows.length + ' transaksi</span><span>Masuk <strong class="in">' + formatRM(inc) + '</strong> • Keluar <strong class="out">' + formatRM(out) + '</strong></span></div>' +
      '</div>';
    if (rows.length === 0) {
      listEl.innerHTML = '<div class="empty"><span class="empty-emoji">🔎</span>' +
        (state.transactions.length === 0 ? 'Belum ada transaksi. Tekan <strong>+</strong> untuk mula.' : 'Tiada transaksi sepadan dengan penapis ini.') +
        '</div>';
    } else {
      listEl.innerHTML = rows.map(txItemHtml).join('');
    }
  }

  function renderReport() {
    const now = new Date();
    const mk = todayISO(now).slice(0, 7);
    const breakdown = categoryBreakdown(state, mk);
    const t = totals(state, now);
    const months = reportMonths(state, now);

    let html = '<div><h1 class="page-title">Laporan</h1><p class="page-sub">Lihat ke mana duit kamu pergi.</p></div>';

    html += '<div class="card">' +
      '<div class="flex-between"><h2 class="section-head" style="margin:0;font-size:15px">Perbelanjaan ' + esc(monthLabel(mk)) + '</h2></div>' +
      '<div class="stat-row">' +
      '<div class="stat"><div class="stat-label">⬆️ Masuk</div><div class="stat-value in">' + formatRM(t.monthIncome) + '</div></div>' +
      '<div class="stat"><div class="stat-label">⬇️ Keluar</div><div class="stat-value out">' + formatRM(t.monthExpense) + '</div></div>' +
      '</div>';

    if (breakdown.length === 0) {
      html += '<div class="empty mt-12"><span class="empty-emoji">📊</span>Belum ada perbelanjaan bulan ini.</div>';
    } else {
      let total = 0;
      breakdown.forEach(function (b) { total += b.amount; });
      const C = 2 * Math.PI * 58;
      let offset = 0;
      let circles = '';
      breakdown.forEach(function (b) {
        const len = total > 0 ? (b.amount / total) * C : 0;
        circles += '<circle cx="80" cy="80" r="58" fill="none" stroke="' + esc(b.color) + '" stroke-width="22" ' +
          'stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" ' +
          'stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 80 80)"></circle>';
        offset += len;
      });
      const legend = breakdown.map(function (b) {
        return '<div class="legend-row"><span class="legend-dot" style="background:' + esc(b.color) + '"></span>' +
          '<span class="legend-name">' + esc(b.icon + ' ' + b.name) + '</span>' +
          '<span class="legend-val">' + formatRM(b.amount) + ' • ' + Math.round(b.pct) + '%</span></div>';
      }).join('');
      html += '<div class="donut-wrap mt-12">' +
        '<svg class="donut-svg" width="170" height="170" viewBox="0 0 160 160" role="img" aria-label="Carta donat perbelanjaan mengikut kategori">' +
        '<circle cx="80" cy="80" r="58" fill="none" stroke="var(--surface-3)" stroke-width="22"></circle>' +
        circles +
        '<text x="80" y="76" class="donut-center-text">' + formatRM(total) + '</text>' +
        '<text x="80" y="92" class="donut-center-sub">JUMLAH KELUAR</text>' +
        '</svg>' +
        '<div class="legend">' + legend + '</div>' +
        '</div>';
    }
    html += '</div>';

    // Carta bar 6 bulan
    const W = 320, H = 170, baseY = 138, topY = 22, plotH = baseY - topY;
    let maxVal = 1;
    months.forEach(function (m) { maxVal = Math.max(maxVal, m.income, m.expense); });
    const groupW = 304 / 6;
    let bars = '';
    months.forEach(function (m, i) {
      const cx = 8 + groupW * i + groupW / 2;
      const hIn = Math.round((m.income / maxVal) * plotH);
      const hOut = Math.round((m.expense / maxVal) * plotH);
      const bw = 11;
      if (hIn > 0) bars += '<rect x="' + (cx - bw - 1.5) + '" y="' + (baseY - hIn) + '" width="' + bw + '" height="' + hIn + '" rx="3" fill="var(--income)"></rect>';
      if (hOut > 0) bars += '<rect x="' + (cx + 1.5) + '" y="' + (baseY - hOut) + '" width="' + bw + '" height="' + hOut + '" rx="3" fill="var(--expense)"></rect>';
      bars += '<text x="' + cx + '" y="' + (baseY + 16) + '" class="chart-label">' + esc(m.label) + '</text>';
    });
    const grid = [0, 0.5, 1].map(function (f) {
      const y = baseY - plotH * f;
      return '<line x1="8" y1="' + y + '" x2="312" y2="' + y + '" class="chart-grid"></line>';
    }).join('');

    html += '<div class="card">' +
      '<h2 style="font-size:15px;margin-bottom:8px">Enam Bulan Terakhir</h2>' +
      '<div class="chips" style="gap:14px;margin-bottom:6px">' +
      '<span class="small muted"><span class="legend-dot" style="display:inline-block;background:var(--income);margin-right:5px"></span>Masuk</span>' +
      '<span class="small muted"><span class="legend-dot" style="display:inline-block;background:var(--expense);margin-right:5px"></span>Keluar</span>' +
      '</div>' +
      '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Carta bar pendapatan dan perbelanjaan enam bulan terakhir">' +
      grid + bars +
      '</svg>' +
      '</div>';

    return html;
  }

  function renderMore() {
    let totalSaved = 0;
    state.savings.forEach(function (g) { totalSaved += Math.max(0, savingsTotal(g)); });
    const wishes = state.wishlist.filter(function (w) { return !w.bought; });
    let wishTotal = 0;
    wishes.forEach(function (w) { wishTotal += w.price; });

    let html = '<div><h1 class="page-title">Lagi</h1><p class="page-sub">Alat tambahan untuk urus duit kamu.</p></div>';

    html += '<div class="card"><div class="stat-row" style="margin-top:0">' +
      '<div class="stat"><div class="stat-label">🎯 Jumlah simpanan</div><div class="stat-value">' + formatRM(totalSaved) + '</div></div>' +
      '<div class="stat"><div class="stat-label">🛍️ Senarai hajat</div><div class="stat-value">' + formatRM(wishTotal) + '</div></div>' +
      '</div></div>';

    html += '<div class="menu-list">' +
      menuItem('budget', '📊', 'Bajet', 'Had bulanan & had belanja harian') +
      menuItem('savings', '🎯', 'Simpanan', 'Matlamat dan wang yang disimpan') +
      menuItem('wishlist', '🛍️', 'Senarai Hajat', 'Rancang pembelian yang diingini') +
      menuItem('settings', '⚙️', 'Tetapan', 'Profil, kategori, data & tema') +
      '</div>';

    html += '<div class="card about-box">' +
      '💡 <strong>Tip pelajar:</strong> catat belanja kecil setiap hari (seperti minuman atau tambang bas) supaya kamu tahu ke mana duit elaun pergi.' +
      '</div>';
    return html;
  }

  function menuItem(viewName, emoji, title, desc) {
    return '<button type="button" class="menu-item" data-action="nav" data-view="' + viewName + '">' +
      '<span class="menu-emoji" aria-hidden="true">' + emoji + '</span>' +
      '<span class="menu-text"><span class="menu-title">' + esc(title) + '</span><br><span class="menu-desc">' + esc(desc) + '</span></span>' +
      '<span class="menu-arrow" aria-hidden="true">›</span>' +
      '</button>';
  }

  function renderBudget() {
    const now = new Date();
    const mk = todayISO(now).slice(0, 7);
    const bs = monthlyBudgetStatus(state, mk, now);
    const catSpent = categorySpent(state, mk);
    const outCats = categoriesFor('out');

    let html = '<div><h1 class="page-title">Bajet</h1><p class="page-sub">' + esc(monthLabel(mk)) + '</p></div>';

    if (bs.limit > 0) {
      const left = bs.dailyLimit - bs.todaySpent;
      html += '<div class="daily-box">' +
        '<div><div class="small muted">Baki boleh belanja hari ini</div>' +
        '<div class="daily-amount' + (left < 0 ? ' out' : '') + '">' + formatRM(Math.max(0, left)) + '</div>' +
        '<div class="small muted">Had harian ' + formatRM(bs.dailyLimit) + ' • Habis hari ini ' + formatRM(bs.todaySpent) + '</div></div>' +
        (left < 0 ? '<span class="badge over">Lebih bajet</span>' : '') +
        '</div>';

      html += '<div class="card">' +
        '<div class="budget-top"><span class="budget-name">Jumlah keseluruhan</span>' + budgetBadge(bs.pct) + '</div>' +
        '<div class="budget-figures mt-8"><span>' + formatRM(bs.spent) + ' digunakan</span><span>Had ' + formatRM(bs.limit) + '</span></div>' +
        '<div class="mt-8">' + progressBar(bs.pct) + '</div>' +
        '<div class="small muted mt-8">Baki: ' + formatRM(bs.remaining) + ' • ' + bs.remainingDays + ' hari lagi</div>' +
        '</div>';
    } else {
      html += '<div class="empty"><span class="empty-emoji">📊</span>Belum ada had bajet bulanan.<br>Tetapkan di bawah untuk mula memantau perbelanjaan.</div>';
    }

    // Senarai bajet per kategori
    const budgeted = outCats.filter(function (c) {
      const lim = state.budgets.byCategory[c.id] || 0;
      return lim > 0 || (catSpent[c.id] || 0) > 0;
    });
    if (budgeted.length > 0) {
      html += '<div class="card"><h2 style="font-size:15px;margin-bottom:10px">Ikut Kategori</h2>';
      budgeted.forEach(function (c) {
        const lim = state.budgets.byCategory[c.id] || 0;
        const spent = catSpent[c.id] || 0;
        const pct = lim > 0 ? (spent / lim) * 100 : 0;
        html += '<div class="budget-cat">' +
          '<div class="budget-top"><span class="budget-name"><span class="dot" style="background:' + esc(c.color) + '"></span>' + esc(c.icon + ' ' + c.name) + '</span>' +
          (lim > 0 ? budgetBadge(pct) : '<span class="badge">Tiada had</span>') + '</div>' +
          '<div class="budget-figures"><span>' + formatRM(spent) + ' digunakan</span><span>' + (lim > 0 ? 'Had ' + formatRM(lim) : 'Tanpa had') + '</span></div>' +
          (lim > 0 ? '<div>' + progressBar(pct) + '</div>' : '') +
          '</div>';
      });
      html += '</div>';
    }

    // Borang tetapan bajet
    html += '<form class="card" id="budgetForm" novalidate>' +
      '<h2 style="font-size:15px;margin-bottom:12px">Tetapkan Had Bulanan</h2>' +
      '<div class="field"><label for="budgetOverall">Had keseluruhan (RM)</label>' +
      '<input class="input" id="budgetOverall" name="overall" inputmode="decimal" placeholder="0.00" value="' + (bs.limit > 0 ? (bs.limit / 100).toFixed(2) : '') + '"></div>';
    outCats.forEach(function (c) {
      const lim = state.budgets.byCategory[c.id] || 0;
      html += '<div class="field"><label for="catBudget_' + esc(c.id) + '">' + esc(c.icon + ' ' + c.name) + ' (RM)</label>' +
        '<input class="input" id="catBudget_' + esc(c.id) + '" name="cat_' + esc(c.id) + '" data-cat="' + esc(c.id) + '" inputmode="decimal" placeholder="0.00" value="' + (lim > 0 ? (lim / 100).toFixed(2) : '') + '"></div>';
    });
    html += '<p class="hint" style="margin-bottom:12px">Kosongkan atau isi 0 jika tiada had. Had harian dikira automatik daripada baki bajet keseluruhan.</p>' +
      '<p class="error-text" id="budgetError" role="alert" hidden></p>' +
      '<button type="submit" class="btn btn-primary btn-block">Simpan Bajet</button>' +
      '</form>';

    return html;
  }

  function renderSavings() {
    let html = '<div><div class="flex-between"><div><h1 class="page-title">Simpanan</h1><p class="page-sub">Kumpul duit untuk matlamat kamu.</p></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="add-goal">+ Matlamat</button></div></div>';

    if (state.savings.length === 0) {
      html += '<div class="empty"><span class="empty-emoji">🎯</span>Belum ada matlamat simpanan.<br>Contoh: “Beli telefon baharu” atau “Tabung buku”.</div>';
      return html;
    }

    html += state.savings.map(function (g) {
      const saved = savingsTotal(g);
      const pct = g.target > 0 ? (saved / g.target) * 100 : 0;
      const achieved = g.target > 0 && saved >= g.target;
      const late = !achieved && g.targetDate && g.targetDate < todayISO();
      let badge = '<span class="badge ' + (achieved ? 'ok' : (late ? 'over' : '')) + '">' + (achieved ? '✅ Tercapai' : (late ? 'Lewat' : Math.round(pct) + '%')) + '</span>';
      return '<div class="card goal">' +
        '<div class="goal-head"><div><div class="goal-name">' + esc(g.name) + '</div>' +
        '<div class="goal-target">Sasaran ' + formatRM(g.target) + (g.targetDate ? ' • ' + esc(dateLong(g.targetDate)) : '') + '</div></div>' + badge + '</div>' +
        '<div>' + progressBar(pct) + '</div>' +
        '<div class="goal-meta"><span>' + formatRM(saved) + ' terkumpul</span><span>' + formatRM(Math.max(0, g.target - saved)) + ' lagi</span></div>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-sm btn-primary" data-action="saving-add" data-id="' + esc(g.id) + '">+ Tambah</button>' +
        '<button type="button" class="btn btn-sm" data-action="saving-withdraw" data-id="' + esc(g.id) + '"' + (saved <= 0 ? ' disabled' : '') + '>− Keluar</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-action="delete-goal" data-id="' + esc(g.id) + '">Padam</button>' +
        '</div></div>';
    }).join('');

    return html;
  }

  function wishPriorityRank(p) {
    return p === 'high' ? 0 : (p === 'mid' ? 1 : 2);
  }

  function renderWishlist() {
    const rows = state.wishlist.slice().sort(function (a, b) {
      if (a.bought !== b.bought) return a.bought ? 1 : -1;
      const pr = wishPriorityRank(a.priority) - wishPriorityRank(b.priority);
      if (pr !== 0) return pr;
      return a.createdAt < b.createdAt ? 1 : (a.createdAt > b.createdAt ? -1 : 0);
    });
    let total = 0;
    rows.forEach(function (w) { if (!w.bought) total += w.price; });

    let html = '<div><h1 class="page-title">Senarai Hajat</h1><p class="page-sub">Rancang pembelian sebelum berbelanja.</p></div>' +
      '<div class="card"><div class="flex-between"><div><div class="small muted">Jumlah belum dibeli</div>' +
      '<div class="daily-amount">' + formatRM(total) + '</div></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="add-wish">+ Hajat</button></div></div>';

    if (rows.length === 0) {
      html += '<div class="empty"><span class="empty-emoji">🛍️</span>Senarai hajat kosong.<br>Tambahkan sesuatu yang kamu mahu beli dan fikirkan dahulu.</div>';
      return html;
    }

    html += '<div class="card">';
    rows.forEach(function (w) {
      html += '<div class="wish-item' + (w.bought ? ' bought' : '') + '">' +
        '<input type="checkbox" class="wish-check" data-action="toggle-wish" data-id="' + esc(w.id) + '"' + (w.bought ? ' checked' : '') + ' aria-label="Tanda ' + esc(w.name) + ' sudah dibeli">' +
        '<div class="wish-main"><div class="wish-name">' + esc(w.name) + '</div>' +
        '<div class="wish-price">' + (w.price > 0 ? formatRM(w.price) + ' • ' : '') +
        '<span class="badge ' + w.priority + '">' + esc(priorityLabel(w.priority)) + '</span></div></div>' +
        '<button type="button" class="btn btn-sm btn-danger" data-action="delete-wish" data-id="' + esc(w.id) + '" aria-label="Padam ' + esc(w.name) + '">✕</button>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderSettings() {
    let html = '<div><h1 class="page-title">Tetapan</h1><p class="page-sub">Ubah suai aplikasi mengikut citarasa kamu.</p></div>';

    html += '<form class="card" id="profileForm">' +
      '<h2 style="font-size:15px;margin-bottom:12px">Profil</h2>' +
      '<div class="field"><label for="profileName">Nama panggilan</label>' +
      '<input class="input" id="profileName" name="name" maxlength="40" placeholder="Contoh: Aiman" value="' + esc(state.profile.name) + '"></div>' +
      '<div class="field"><label for="profileTheme">Tema</label>' +
      '<select class="input" id="profileTheme" name="theme">' +
      '<option value="dark"' + (state.profile.theme !== 'light' ? ' selected' : '') + '>🌙 Gelap</option>' +
      '<option value="light"' + (state.profile.theme === 'light' ? ' selected' : '') + '>☀️ Cerah</option>' +
      '</select></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Simpan Profil</button>' +
      '</form>';

    // Kategori
    html += '<div class="card"><div class="flex-between" style="margin-bottom:8px"><h2 style="font-size:15px">Kategori</h2>' +
      '<button type="button" class="btn btn-sm btn-primary" data-action="add-category">+ Kategori</button></div>';
    ['out', 'in'].forEach(function (type) {
      const cats = categoriesFor(type);
      html += '<div class="small muted" style="margin:10px 0 4px;font-weight:700">' + (type === 'out' ? '➖ Perbelanjaan' : '➕ Pendapatan') + '</div>';
      if (cats.length === 0) {
        html += '<p class="hint">Tiada kategori.</p>';
      }
      cats.forEach(function (c) {
        html += '<div class="cat-row">' +
          '<span class="cat-emoji" aria-hidden="true">' + esc(c.icon) + '</span>' +
          '<span class="cat-main"><span class="cat-name">' + esc(c.name) + '</span><br><span class="cat-type">' + (type === 'out' ? 'Perbelanjaan' : 'Pendapatan') + '</span></span>' +
          '<span class="cat-actions">' +
          '<button type="button" class="icon-btn" data-action="edit-category" data-id="' + esc(c.id) + '" aria-label="Sunting ' + esc(c.name) + '" title="Sunting">✏️</button>' +
          '<button type="button" class="icon-btn" data-action="delete-category" data-id="' + esc(c.id) + '" aria-label="Padam ' + esc(c.name) + '" title="Padam">🗑️</button>' +
          '</span></div>';
      });
    });
    html += '</div>';

    // Data
    html += '<div class="card"><h2 style="font-size:15px;margin-bottom:10px">Data & Backup</h2>' +
      '<p class="hint" style="margin-bottom:12px">Semua data disimpan dalam pelayar peranti ini sahaja. Buat backup sebelum menukar telefon atau mengosongkan pelayar.</p>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn btn-sm" data-action="export-data">⬇️ Eksport JSON</button>' +
      '<button type="button" class="btn btn-sm" data-action="import-data">⬆️ Import JSON</button>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<button type="button" class="btn btn-danger btn-block btn-sm" data-action="reset-data">Padam Semua Data</button>' +
      '</div>';

    html += '<div class="card about-box">' +
      '<strong>Duit Pelajar</strong> • versi 1.0<br>' +
      'Aplikasi catat duit untuk pelajar sekolah menengah. Tiada akaun, tiada iklan, tiada data dihantar ke pelayan. ' +
      'Jumlah wang disimpan sebagai sen (integer) supaya pengiraan tepat.' +
      '</div>';

    return html;
  }

  /* ============================================================
     Sheet: transaksi
     ============================================================ */

  function openTxForm(tx) {
    const isEdit = !!tx;
    const type = tx ? tx.type : 'out';
    const cats = categoriesFor(type);
    const selectedCat = tx ? tx.categoryId : (cats[0] ? cats[0].id : '');

    openSheet(
      sheetHead(isEdit ? 'Sunting Transaksi' : 'Tambah Transaksi') +
      '<form id="txForm" novalidate>' +
      '<input type="hidden" id="txId" value="' + (tx ? esc(tx.id) : '') + '">' +
      '<div class="field"><span class="field-label">Jenis</span>' +
      '<div class="segmented">' +
      '<input type="radio" name="type" id="txTypeOut" value="out"' + (type === 'out' ? ' checked' : '') + '>' +
      '<label for="txTypeOut">➖ Keluar</label>' +
      '<input type="radio" name="type" id="txTypeIn" value="in"' + (type === 'in' ? ' checked' : '') + '>' +
      '<label for="txTypeIn">➕ Masuk</label>' +
      '</div></div>' +
      '<div class="field"><label for="txAmount">Jumlah (RM)</label>' +
      '<input class="input" id="txAmount" name="amount" inputmode="decimal" autocomplete="off" placeholder="0.00" value="' + (tx ? (tx.amount / 100).toFixed(2) : '') + '" required></div>' +
      '<div class="field"><label for="txCategory">Kategori</label>' +
      '<select class="input" id="txCategory" name="category">' + categoryOptions(cats, selectedCat) + '</select></div>' +
      '<div class="field"><label for="txDate">Tarikh</label>' +
      '<input class="input" type="date" id="txDate" name="date" value="' + (tx ? esc(tx.date) : todayISO()) + '" required></div>' +
      '<div class="field"><label for="txNote">Nota (pilihan)</label>' +
      '<input class="input" id="txNote" name="note" maxlength="120" placeholder="Contoh: Nasi lemak kantin" value="' + (tx ? esc(tx.note) : '') + '"></div>' +
      '<p class="error-text" id="txError" role="alert" hidden></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="close-sheet">Batal</button>' +
      '<button type="submit" class="btn btn-primary">' + (isEdit ? 'Simpan' : 'Tambah') + '</button>' +
      '</div>' +
      (isEdit ? '<button type="button" class="btn btn-danger btn-block mt-12" data-action="delete-tx" data-id="' + esc(tx.id) + '">Padam Transaksi</button>' : '') +
      '</form>'
    );
  }

  function submitTxForm(form) {
    const errEl = $('txError');
    function fail(msg) {
      if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    }
    if (errEl) errEl.hidden = true;

    const id = $('txId').value;
    const typeEl = form.querySelector('input[name="type"]:checked');
    const type = typeEl ? typeEl.value : '';
    if (type !== 'in' && type !== 'out') return fail('Sila pilih jenis transaksi.');

    const amount = parseAmount($('txAmount').value);
    if (amount === null || amount <= 0) return fail('Masukkan jumlah yang sah, contohnya 2.50.');

    const categoryId = $('txCategory').value;
    const cat = getCategory(categoryId);
    if (!cat || cat.type !== type) return fail('Sila pilih kategori yang sepadan dengan jenis transaksi.');

    const date = $('txDate').value;
    if (!isISODate(date)) return fail('Sila pilih tarikh yang sah.');

    const note = $('txNote').value.trim().slice(0, 120);

    if (id) {
      const tx = findTx(id);
      if (!tx) { closeSheet(); toast('Transaksi tidak dijumpai.'); return; }
      tx.type = type; tx.amount = amount; tx.categoryId = categoryId; tx.date = date; tx.note = note;
      toast('Transaksi dikemas kini.');
    } else {
      state.transactions.push({ id: uid('tx'), type: type, amount: amount, categoryId: categoryId, date: date, note: note });
      toast('Transaksi ditambah.');
    }
    state.transactions.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.id < b.id ? 1 : (a.id > b.id ? -1 : 0);
    });
    saveState();
    closeSheet();
    render();
  }

  /* ============================================================
     Sheet: bajet, simpanan, hajat, kategori
     ============================================================ */

  function submitBudgetForm(form) {
    const errEl = $('budgetError');
    if (errEl) errEl.hidden = true;

    function fail(msg) {
      if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    }

    const inputs = form.querySelectorAll('input');
    const values = [];
    for (let i = 0; i < inputs.length; i++) {
      const raw = inputs[i].value.trim();
      let cents = 0;
      if (raw !== '') {
        cents = parseAmount(raw);
        if (cents === null) return fail('Nilai bajet tidak sah: "' + raw + '". Gunakan nombor seperti 50 atau 12.50.');
      }
      values.push({ el: inputs[i], cents: cents });
    }

    const budgets = { overall: 0, byCategory: {} };
    values.forEach(function (v) {
      if (v.el.name === 'overall') budgets.overall = v.cents;
      else if (v.el.getAttribute('data-cat') && v.cents > 0) budgets.byCategory[v.el.getAttribute('data-cat')] = v.cents;
    });
    state.budgets = budgets;
    saveState();
    render();
    toast('Bajet disimpan.');
  }

  function openGoalForm(goal) {
    const isEdit = !!goal;
    openSheet(
      sheetHead(isEdit ? 'Sunting Matlamat' : 'Matlamat Baharu') +
      '<form id="goalForm" novalidate>' +
      '<input type="hidden" id="goalId" value="' + (goal ? esc(goal.id) : '') + '">' +
      '<div class="field"><label for="goalName">Nama matlamat</label>' +
      '<input class="input" id="goalName" name="name" maxlength="50" placeholder="Contoh: Beli telefon baharu" value="' + (goal ? esc(goal.name) : '') + '"></div>' +
      '<div class="field"><label for="goalTarget">Jumlah sasaran (RM)</label>' +
      '<input class="input" id="goalTarget" name="target" inputmode="decimal" placeholder="0.00" value="' + (goal ? (goal.target / 100).toFixed(2) : '') + '"></div>' +
      '<div class="field"><label for="goalDate">Tarikh sasaran (pilihan)</label>' +
      '<input class="input" type="date" id="goalDate" name="targetDate" value="' + (goal && goal.targetDate ? esc(goal.targetDate) : '') + '"></div>' +
      '<p class="error-text" id="goalError" role="alert" hidden></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="close-sheet">Batal</button>' +
      '<button type="submit" class="btn btn-primary">Simpan</button>' +
      '</div></form>'
    );
  }

  function submitGoalForm(form) {
    const errEl = $('goalError');
    function fail(msg) { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } }
    const id = $('goalId').value;
    const name = $('goalName').value.trim().slice(0, 50);
    if (!name) return fail('Sila masukkan nama matlamat.');
    const target = parseAmount($('goalTarget').value);
    if (target === null || target <= 0) return fail('Masukkan sasaran jumlah yang sah, contohnya 500.');
    const targetDate = $('goalDate').value;
    if (targetDate && !isISODate(targetDate)) return fail('Tarikh sasaran tidak sah.');
    if (targetDate && targetDate < todayISO()) return fail('Tarikh sasaran tidak boleh sebelum hari ini.');

    if (id) {
      const g = findGoal(id);
      if (!g) { closeSheet(); return; }
      g.name = name; g.target = target; g.targetDate = targetDate;
      toast('Matlamat dikemas kini.');
    } else {
      state.savings.push({ id: uid('goal'), name: name, target: target, targetDate: targetDate, entries: [] });
      toast('Matlamat ditambah.');
    }
    saveState();
    closeSheet();
    render();
  }

  function openSavingEntry(goalId, mode) {
    const g = findGoal(goalId);
    if (!g) return;
    const withdraw = mode === 'withdraw';
    const saved = savingsTotal(g);
    openSheet(
      sheetHead(withdraw ? 'Keluarkan Simpanan' : 'Tambah ke Simpanan') +
      '<p class="sheet-text">' + esc(g.name) + ' • Terkumpul: <strong>' + formatRM(saved) + '</strong></p>' +
      '<form id="savingEntryForm" novalidate>' +
      '<input type="hidden" id="seGoalId" value="' + esc(g.id) + '">' +
      '<input type="hidden" id="seMode" value="' + (withdraw ? 'withdraw' : 'add') + '">' +
      '<div class="field"><label for="seAmount">Jumlah (RM)</label>' +
      '<input class="input" id="seAmount" inputmode="decimal" placeholder="0.00"></div>' +
      '<div class="field"><label for="seNote">Nota (pilihan)</label>' +
      '<input class="input" id="seNote" maxlength="80" placeholder="Contoh: Simpanan minggu ini"></div>' +
      '<p class="error-text" id="seError" role="alert" hidden></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="close-sheet">Batal</button>' +
      '<button type="submit" class="btn btn-primary">' + (withdraw ? 'Keluarkan' : 'Tambah') + '</button>' +
      '</div></form>'
    );
  }

  function submitSavingEntry(form) {
    const errEl = $('seError');
    function fail(msg) { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } }
    const g = findGoal($('seGoalId').value);
    if (!g) { closeSheet(); return; }
    const mode = $('seMode').value === 'withdraw' ? 'withdraw' : 'add';
    const amount = parseAmount($('seAmount').value);
    if (amount === null || amount <= 0) return fail('Masukkan jumlah yang sah, contohnya 10.00.');
    if (mode === 'withdraw' && amount > savingsTotal(g)) return fail('Jumlah melebihi simpanan semasa (' + formatRM(savingsTotal(g)) + ').');
    const note = $('seNote').value.trim().slice(0, 80);
    g.entries.push({ id: uid('se'), amount: mode === 'withdraw' ? -amount : amount, date: todayISO(), note: note });
    saveState();
    closeSheet();
    render();
    toast(mode === 'withdraw' ? 'Wang dikeluarkan dari simpanan.' : 'Wang ditambah ke simpanan.');
  }

  function openWishForm() {
    openSheet(
      sheetHead('Hajat Baharu') +
      '<form id="wishForm" novalidate>' +
      '<div class="field"><label for="wishName">Nama barang</label>' +
      '<input class="input" id="wishName" maxlength="60" placeholder="Contoh: Topi bola sepak"></div>' +
      '<div class="field"><label for="wishPrice">Harga anggaran (RM)</label>' +
      '<input class="input" id="wishPrice" inputmode="decimal" placeholder="0.00"></div>' +
      '<div class="field"><label for="wishPriority">Keutamaan</label>' +
      '<select class="input" id="wishPriority">' +
      '<option value="high">Tinggi — saya sangat mahu</option>' +
      '<option value="mid" selected>Sederhana — boleh tunggu</option>' +
      '<option value="low">Rendah — kalau ada lebihan</option>' +
      '</select></div>' +
      '<p class="error-text" id="wishError" role="alert" hidden></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="close-sheet">Batal</button>' +
      '<button type="submit" class="btn btn-primary">Tambah</button>' +
      '</div></form>'
    );
  }

  function submitWishForm(form) {
    const errEl = $('wishError');
    function fail(msg) { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } }
    const name = $('wishName').value.trim().slice(0, 60);
    if (!name) return fail('Sila masukkan nama barang.');
    const rawPrice = $('wishPrice').value.trim();
    let price = 0;
    if (rawPrice !== '') {
      price = parseAmount(rawPrice);
      if (price === null) return fail('Harga tidak sah. Contoh: 25 atau 19.90.');
    }
    const priority = $('wishPriority').value;
    state.wishlist.push({
      id: uid('wish'),
      name: name,
      price: price,
      priority: (priority === 'high' || priority === 'low') ? priority : 'mid',
      bought: false,
      createdAt: todayISO()
    });
    saveState();
    closeSheet();
    render();
    toast('Hajat ditambah.');
  }

  function openCategoryForm(cat) {
    const isEdit = !!cat;
    const type = cat ? cat.type : 'out';
    const used = isEdit && state.transactions.some(function (t) { return t.categoryId === cat.id; });
    const emojiOptions = (EMOJIS.indexOf(cat && cat.icon) === -1 && cat ? [cat.icon].concat(EMOJIS) : EMOJIS).map(function (e) {
      return '<option value="' + esc(e) + '"' + (cat && cat.icon === e ? ' selected' : '') + '>' + esc(e) + '</option>';
    }).join('');
    const colors = (cat && PALETTE.indexOf(cat.color) === -1 ? [cat.color].concat(PALETTE) : PALETTE).map(function (c) {
      return '<option value="' + esc(c) + '"' + (cat && cat.color === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');

    openSheet(
      sheetHead(isEdit ? 'Sunting Kategori' : 'Kategori Baharu') +
      '<form id="categoryForm" novalidate>' +
      '<input type="hidden" id="catId" value="' + (cat ? esc(cat.id) : '') + '">' +
      '<div class="field"><span class="field-label">Jenis</span>' +
      '<div class="segmented">' +
      '<input type="radio" name="catType" id="catTypeOut" value="out"' + (type === 'out' ? ' checked' : '') + (isEdit ? ' disabled' : '') + '>' +
      '<label for="catTypeOut">➖ Keluar</label>' +
      '<input type="radio" name="catType" id="catTypeIn" value="in"' + (type === 'in' ? ' checked' : '') + (isEdit ? ' disabled' : '') + '>' +
      '<label for="catTypeIn">➕ Masuk</label>' +
      '</div>' + (isEdit ? '<span class="hint">Jenis kategori tidak boleh diubah selepas dicipta.</span>' : '') + '</div>' +
      '<div class="field"><label for="catName">Nama kategori</label>' +
      '<input class="input" id="catName" maxlength="32" value="' + (cat ? esc(cat.name) : '') + '" placeholder="Contoh: Kelas Tambahan"></div>' +
      '<div class="form-row">' +
      '<div class="field"><label for="catIcon">Ikon</label><select class="input" id="catIcon">' + emojiOptions + '</select></div>' +
      '<div class="field"><label for="catColor">Warna</label><select class="input" id="catColor">' + colors + '</select></div>' +
      '</div>' +
      (used ? '<p class="hint" style="margin-bottom:12px">Kategori ini sudah digunakan oleh transaksi. Nama, ikon dan warna masih boleh diubah.</p>' : '') +
      '<p class="error-text" id="catError" role="alert" hidden></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="close-sheet">Batal</button>' +
      '<button type="submit" class="btn btn-primary">Simpan</button>' +
      '</div></form>'
    );
  }

  function submitCategoryForm(form) {
    const errEl = $('catError');
    function fail(msg) { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } }
    const id = $('catId').value;
    const name = $('catName').value.trim().slice(0, 32);
    if (!name) return fail('Sila masukkan nama kategori.');
    const icon = $('catIcon').value || '🏷️';
    const color = $('catColor').value || '#94a3b8';

    if (id) {
      const c = getCategory(id);
      if (!c) { closeSheet(); return; }
      const dup = state.categories.some(function (x) { return x.id !== id && x.type === c.type && x.name.toLowerCase() === name.toLowerCase(); });
      if (dup) return fail('Nama kategori ini sudah wujud.');
      c.name = name; c.icon = icon; c.color = color;
      toast('Kategori dikemas kini.');
    } else {
      const typeEl = form.querySelector('input[name="catType"]:checked');
      const type = typeEl && typeEl.value === 'in' ? 'in' : 'out';
      const dup = state.categories.some(function (x) { return x.type === type && x.name.toLowerCase() === name.toLowerCase(); });
      if (dup) return fail('Nama kategori ini sudah wujud.');
      state.categories.push({ id: uid('cat'), name: name, icon: icon, color: color, type: type });
      toast('Kategori ditambah.');
    }
    saveState();
    closeSheet();
    render();
  }

  /* ============================================================
     Data: eksport, import, reset
     ============================================================ */

  function exportData() {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'duit-pelajar-backup-' + todayISO() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('Fail backup sedang dimuat turun.');
    } catch (e) {
      toast('Maaf, backup gagal dibuat.');
    }
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (e) {
        toast('Fail tidak dapat dibaca. Pastikan ia fail JSON yang sah.');
        return;
      }
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
        toast('Format fail tidak dikenali sebagai backup Duit Pelajar.');
        return;
      }
      const normalized = normalizeState(parsed);
      closeSheet();
      confirmAction(
        'Import akan menggantikan semua data semasa dengan ' + normalized.transactions.length + ' transaksi dan ' +
        normalized.categories.length + ' kategori daripada fail ini. Teruskan?',
        'Import Data',
        function () {
          state = normalized;
          saveState();
          navigate('home');
          toast('Data berjaya diimport.');
        }
      );
    };
    reader.onerror = function () { toast('Fail tidak dapat dibaca.'); };
    reader.readAsText(file);
  }

  /* ============================================================
     Pengendali acara
     ============================================================ */

  function onSubmit(e) {
    const form = e.target;
    if (!form || !form.id) return;
    if (form.id === 'txForm') {
      e.preventDefault();
      submitTxForm(form);
    } else if (form.id === 'budgetForm') {
      e.preventDefault();
      submitBudgetForm(form);
    } else if (form.id === 'goalForm') {
      e.preventDefault();
      submitGoalForm(form);
    } else if (form.id === 'savingEntryForm') {
      e.preventDefault();
      submitSavingEntry(form);
    } else if (form.id === 'wishForm') {
      e.preventDefault();
      submitWishForm(form);
    } else if (form.id === 'categoryForm') {
      e.preventDefault();
      submitCategoryForm(form);
    } else if (form.id === 'profileForm') {
      e.preventDefault();
      state.profile.name = $('profileName').value.trim().slice(0, 40);
      state.profile.theme = $('profileTheme').value === 'light' ? 'light' : 'dark';
      saveState();
      render();
      toast('Profil disimpan.');
    }
  }

  function onClick(e) {
    const overlay = $('sheetOverlay');
    if (overlay && e.target === overlay) { closeSheet(); return; }

    const el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    const action = el.getAttribute('data-action');
    const id = el.getAttribute('data-id');

    switch (action) {
      case 'nav':
        navigate(el.getAttribute('data-view'));
        break;

      case 'add-tx':
        openTxForm(null);
        break;

      case 'edit-tx': {
        const tx = findTx(id);
        if (tx) openTxForm(tx);
        break;
      }

      case 'delete-tx': {
        const tx = findTx(id);
        if (!tx) break;
        const cat = catOf(tx);
        confirmAction(
          'Padam transaksi ' + cat.name + ' sebanyak ' + formatRM(tx.amount) + ' pada ' + formatDateShort(tx.date) + '?',
          'Padam Transaksi',
          function () {
            state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
            saveState();
            closeSheet();
            render();
            toast('Transaksi dipadam.');
          }
        );
        break;
      }

      case 'confirm-yes': {
        const fn = pendingConfirm;
        pendingConfirm = null;
        closeSheet();
        if (fn) fn();
        break;
      }

      case 'confirm-no':
      case 'close-sheet':
        closeSheet();
        break;

      case 'toggle-theme':
        state.profile.theme = state.profile.theme === 'light' ? 'dark' : 'light';
        saveState();
        render();
        break;

      case 'filter-type':
        txFilter.type = el.getAttribute('data-type') || 'all';
        render();
        break;

      case 'clear-filters':
        txFilter = { q: '', type: 'all', month: 'all', category: 'all' };
        render();
        break;

      case 'add-goal':
        openGoalForm(null);
        break;

      case 'saving-add':
        openSavingEntry(id, 'add');
        break;

      case 'saving-withdraw':
        openSavingEntry(id, 'withdraw');
        break;

      case 'delete-goal': {
        const g = findGoal(id);
        if (!g) break;
        confirmAction(
          'Padam matlamat "' + g.name + '" berserta ' + formatRM(savingsTotal(g)) + ' rekod simpanan?',
          'Padam Matlamat',
          function () {
            state.savings = state.savings.filter(function (x) { return x.id !== id; });
            saveState();
            closeSheet();
            render();
            toast('Matlamat dipadam.');
          }
        );
        break;
      }

      case 'add-wish':
        openWishForm();
        break;

      case 'delete-wish': {
        const w = findWish(id);
        if (!w) break;
        confirmAction('Padam "' + w.name + '" daripada senarai hajat?', 'Padam Hajat', function () {
          state.wishlist = state.wishlist.filter(function (x) { return x.id !== id; });
          saveState();
          closeSheet();
          render();
          toast('Hajat dipadam.');
        });
        break;
      }

      case 'add-category':
        openCategoryForm(null);
        break;

      case 'edit-category': {
        const c = getCategory(id);
        if (c) openCategoryForm(c);
        break;
      }

      case 'delete-category': {
        const c = getCategory(id);
        if (!c) break;
        const usedCount = state.transactions.filter(function (t) { return t.categoryId === id; }).length;
        if (usedCount > 0) {
          toast('Kategori ini digunakan oleh ' + usedCount + ' transaksi. Padam atau tukar transaksi tersebut dahulu.');
          break;
        }
        const sameType = categoriesFor(c.type);
        if (sameType.length <= 1) {
          toast('Mesti ada sekurang-kurangnya satu kategori ' + (c.type === 'in' ? 'pendapatan' : 'perbelanjaan') + '.');
          break;
        }
        confirmAction('Padam kategori "' + c.name + '"?', 'Padam Kategori', function () {
          state.categories = state.categories.filter(function (x) { return x.id !== id; });
          if (state.budgets.byCategory[id]) delete state.budgets.byCategory[id];
          saveState();
          closeSheet();
          render();
          toast('Kategori dipadam.');
        });
        break;
      }

      case 'export-data':
        exportData();
        break;

      case 'import-data': {
        const input = $('importFile');
        if (input) { input.value = ''; input.click(); }
        break;
      }

      case 'reset-data': {
        confirmAction('Semua transaksi, bajet, simpanan, hajat dan tetapan akan dipadam dari peranti ini. Teruskan?', 'Padam Semua Data', function () {
          confirmAction('Betul-betul? Tindakan ini tidak boleh dibatalkan.', 'Pengesahan Kedua', function () {
            state = defaultState();
            saveState();
            closeSheet();
            navigate('home');
            toast('Semua data telah dipadam.');
          });
        });
        break;
      }

      default:
        break;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (!t) return;

    if (t.name === 'type' && t.closest && t.closest('#txForm')) {
      const type = t.value === 'in' ? 'in' : 'out';
      const select = $('txCategory');
      if (select) {
        const current = select.value;
        const cats = categoriesFor(type);
        const keep = cats.some(function (c) { return c.id === current; }) ? current : (cats[0] ? cats[0].id : '');
        select.innerHTML = categoryOptions(cats, keep);
      }
      return;
    }

    if (t.id === 'txFilterMonth') {
      txFilter.month = t.value;
      refreshTxList();
      return;
    }
    if (t.id === 'txFilterCategory') {
      txFilter.category = t.value;
      refreshTxList();
      return;
    }

    if (t.getAttribute && t.getAttribute('data-action') === 'toggle-wish') {
      const w = findWish(t.getAttribute('data-id'));
      if (w) {
        w.bought = !!t.checked;
        saveState();
        render();
        toast(w.bought ? 'Syabas! "' + w.name + '" ditanda sudah dibeli.' : 'Tanda dibeli dibatalkan.');
      }
      return;
    }

    if (t.id === 'importFile') {
      const file = t.files && t.files[0];
      if (file) handleImportFile(file);
      return;
    }
  }

  function onInput(e) {
    const t = e.target;
    if (t && t.id === 'txSearch') {
      txFilter.q = t.value;
      refreshTxList();
    }
  }

  function onKeydown(e) {
    if (e.key === 'Escape' && isModalOpen()) {
      e.preventDefault();
      closeSheet();
    }
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* PWA pilihan */ });
    });
  }

  function init() {
    state = loadState();
    applyTheme();
    render();
    const overlay = $('sheetOverlay');
    if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSheet(); });
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKeydown);
    registerServiceWorker();
    if (view === 'tx') refreshTxList();
  }

  /* ============================================================
     Eksport untuk ujian Node & aplikasi
     ============================================================ */

  const api = {
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    PALETTE: PALETTE,
    EMOJIS: EMOJIS,
    defaultState: defaultState,
    normalizeState: normalizeState,
    parseAmount: parseAmount,
    formatRM: formatRM,
    formatNumber2: formatNumber2,
    todayISO: todayISO,
    monthKey: monthKey,
    isISODate: isISODate,
    daysInMonth: daysInMonth,
    monthLabel: monthLabel,
    totals: totals,
    monthlyBudgetStatus: monthlyBudgetStatus,
    categorySpent: categorySpent,
    categoryBreakdown: categoryBreakdown,
    reportMonths: reportMonths,
    savingsTotal: savingsTotal,
    priorityLabel: priorityLabel
  };

  if (typeof global.DuitPelajar === 'undefined') global.DuitPelajar = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

})(typeof window !== 'undefined' ? window : globalThis);
