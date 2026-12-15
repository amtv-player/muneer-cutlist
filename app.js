/* قائمة القطع — تطبيق ورشة منير ديكور */
(function () {
'use strict';

var KEY = 'muneer_cutlist_v3';
var APP_VERSION = 28;
var DEFAULTS = { sheetW: 210, sheetH: 280, thick: 18, kerf: 3, trim: 1, mode: 'simple', labels: true, oneSheet: false };
var DEFAULT_STOCKS = [{ L: 210, W: 280, qty: 10 }];

var store = { jobs: [], activeId: null, colors: [], names: [] };
var editId = null;      // piece being edited
var formState = { grain: 'none', edges: { front: false, back: false, left: false, right: false }, nums: { L: '', W: '', Q: '' }, slot: 'L' };

/* ---------------- storage ---------------- */
function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }

function load() {
  var raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  try {
    if (raw) {
      var d = JSON.parse(raw);
      if (d && Array.isArray(d.jobs)) store = d;
    }
  } catch (e) { /* ignore */ }
  if (!store.jobs.length) {
    try {
      var bak = localStorage.getItem(KEY + '_bak');
      if (bak) {
        var b = JSON.parse(bak);
        if (b && Array.isArray(b.jobs) && b.jobs.length) store = b;
      }
    } catch (e2) {}
  }
  try { if (raw) localStorage.setItem(KEY + '_bak', raw); } catch (e3) {}
  if (!store.jobs.length) store.jobs.push(makeJob('وظيفة جديدة'));
  if (!store.activeId || !getJob(store.activeId)) store.activeId = store.jobs[0].id;
  if (store.draft && typeof store.draft === 'object') draft = { L: store.draft.L || '', W: store.draft.W || '', qty: store.draft.qty || '' };
  store.colors = store.colors || [];
  store.names = store.names || [];
  store.inv = Array.isArray(store.inv) ? store.inv : [];
  if (!store.neat3) {
    store.jobs.forEach(function (j) {
      if (!j.settings) return;
      j.settings.mode = 'simple';
      j.settings.variant = 0;
    });
    store.neat3 = 1;
    try { save(); } catch (e4) {}
  }
  store.jobs.forEach(function (j) {
    if (!Array.isArray(j.backs)) j.backs = [];
    if (!Array.isArray(j.leftovers)) j.leftovers = [];
    if (!Array.isArray(j.stocks) || !j.stocks.length) {
      var s0 = j.settings || DEFAULTS;
      j.stocks = [{ id: uid(), L: s0.sheetW || 210, W: s0.sheetH || 280, qty: 10 }];
    }
  });
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
}

function makeJob(name) {
  return {
    id: uid(), name: name || 'وظيفة جديدة', created: Date.now(), updated: Date.now(),
    settings: Object.assign({}, DEFAULTS),
    stocks: DEFAULT_STOCKS.map(function (x) { return { id: uid(), L: x.L, W: x.W, qty: x.qty }; }),
    pieces: [], backs: [], leftovers: [], hardware: defaultHardware()
  };
}

function defaultHardware() {
  return [
    { id: uid(), name: 'قضبان (قضيب تعليق)', qty: 0 },
    { id: uid(), name: 'حمالات', qty: 0 },
    { id: uid(), name: 'مجاري', qty: 0 },
    { id: uid(), name: 'مفصلات', qty: 0 },
    { id: uid(), name: 'مقابض', qty: 0 }
  ];
}

function getJob(id) {
  for (var i = 0; i < store.jobs.length; i++) if (store.jobs[i].id === id) return store.jobs[i];
  return null;
}
function job() { return getJob(store.activeId); }

/* ---------------- ui helpers ---------------- */
function $(id) { return document.getElementById(id); }
function el(tag, cls, html) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
var toastTimer = null;
function toast(msg) {
  var t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
}
function undoToast(msg, fn) {
  var t = $('toast');
  t.innerHTML = '<span>' + esc(msg) + '</span> <button type="button" class="undobtn">تراجع</button>';
  t.classList.add('show');
  var btn = t.querySelector('.undobtn');
  var done = false;
  btn.addEventListener('click', function () {
    if (done) return;
    done = true;
    t.classList.remove('show');
    fn();
  });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 5000);
}

function num(v) {
  if (v === null || v === undefined) return NaN;
  var s = String(v);
  s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
  s = s.replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  s = s.replace(/[\u066B\u066C\u060C,\s]/g, '.');
  s = s.replace(/[^0-9.]/g, '');
  var m = s.match(/\d*\.?\d+/);
  return m ? parseFloat(m[0]) : NaN;
}

function n1(v) {
  var r = Math.round(v * 10) / 10;
  return (Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : r.toFixed(1));
}

/* ---------------- tabs ---------------- */
var currentTab = 'pieces';
function showTab(name) {
  currentTab = name;
  ['pieces', 'result', 'jobs', 'settings'].forEach(function (t) {
    $('tab-' + t).classList.toggle('hidden', t !== name);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.tabbar .tb'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-tab') === name);
  });
  if (name === 'result') renderResult();
  window.scrollTo(0, 0);
}

/* ---------------- piece grid (table entry) ---------------- */
var AR_NUM = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
var EDGE_NAMES = { front: 'أمامي', back: 'خلفي', left: 'يسار', right: 'يمين' };
var EDGE_ORDER = ['front', 'back', 'left', 'right'];
var openRow = null;          // id of the row whose panel is open
var draft = { name: '', L: '', W: '', qty: '' };

function bandCounts(p) {
  var e = (p && p.edges) || {};
  return { L: (e.front ? 1 : 0) + (e.back ? 1 : 0), W: (e.left ? 1 : 0) + (e.right ? 1 : 0) };
}

function setBandCount(p, dir, n) {
  p.edges = p.edges || {};
  n = Math.max(0, Math.min(2, n | 0));
  if (dir === 'L') {
    p.edges.front = n >= 1;
    p.edges.back = n >= 2;
  } else {
    p.edges.right = n >= 1;
    p.edges.left = n >= 2;
  }
}

function bandLabel(e) {
  var c = bandCounts({ edges: e });
  var parts = [];
  if (c.L) parts.push('طولي ×' + c.L);
  if (c.W) parts.push('عرضي ×' + c.W);
  if (!parts.length) return 'بلا';
  return parts.join(' + ');
}

function hasBand(e) { var c = bandCounts({ edges: e }); return !!(c.L || c.W); }
function bandIcon(e) {
  var d = el('div', 'emini');
  EDGE_ORDER.forEach(function (k) {
    if (e && e[k]) d.appendChild(el('div', 'mb ' + k.charAt(0)));
  });
  return d;
}

function defs() {
  var j = job();
  return {
    color: ($('defColor') && $('defColor').value || '').trim() || (j.lastColor || store.colors[0] || ''),
    thick: parseFloat($('defThick') && $('defThick').value) || j.settings.thick,
    grain: ($('defGrain') && $('defGrain').value) || 'none'
  };
}

function renderGrid() {
  var j = job();
  var g = $('pieceGrid');
  g.innerHTML = '';

  var head = el('div', 'grow ghead');
  [['القطعة', 'c0'], ['الطول', 'c1'], ['العرض', 'c2'], ['العدد', 'c3'], ['الحرف', 'c4'], ['', 'c5']].forEach(function (c) {
    head.appendChild(el('div', 'gcell ' + c[1], c[0]));
  });
  g.appendChild(head);

  j.pieces.forEach(function (p, i) {
    var r = el('div', 'grow' + (p.on === false ? ' off' : ''));
    r.appendChild(cellInput(p, 'name', i, 'c0'));
    r.appendChild(cellInput(p, 'L', i, 'c1'));
    r.appendChild(cellInput(p, 'W', i, 'c2'));
    r.appendChild(cellInput(p, 'qty', i, 'c3'));

    var b = el('button', 'gband c4' + (hasBand(p.edges) ? ' on' : ''));
    b.type = 'button';
    b.appendChild(bandIcon(p.edges));
    b.addEventListener('click', function () { openRow = openRow === p.id ? null : p.id; renderGrid(); });
    r.appendChild(b);

    var m = el('button', 'gmenu c5', '⋯');
    m.type = 'button';
    m.addEventListener('click', function () { openRow = openRow === p.id ? null : p.id; renderGrid(); });
    r.appendChild(m);
    g.appendChild(r);

    if (openRow === p.id) g.appendChild(rowPanel(p, i));
  });

  // draft row
  var dr = el('div', 'grow draft');
  var nameInp = el('input');
  nameInp.type = 'text';
  nameInp.className = 'cellinput c0';
  nameInp.dataset.draft = '1';
  nameInp.dataset.f = 'name';
  nameInp.setAttribute('list', 'nameList');
  nameInp.placeholder = 'القطعة';
  nameInp.value = draft.name || '';
  nameInp.addEventListener('input', function () { draft.name = nameInp.value; store.draft = draft; save(); });
  nameInp.addEventListener('focus', function () { lastCell = nameInp; });
  nameInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nameInp.blur(); nextCell(); } });
  dr.appendChild(nameInp);
  ['L', 'W', 'qty'].forEach(function (f, idx) {
    var inp = el('input');
    inp.type = 'text';
    inp.inputMode = f === 'qty' ? 'numeric' : 'decimal';
    inp.setAttribute('enterkeyhint', f === 'qty' ? 'done' : 'next');
    inp.setAttribute('pattern', f === 'qty' ? '[0-9]*' : '[0-9.,]*');
    inp.setAttribute('autocomplete', 'off');
    inp.className = 'cellinput c' + (idx + 1);
    inp.dataset.draft = '1';
    inp.dataset.f = f;
    inp.value = draft[f] || '';
    inp.placeholder = '';
    inp.addEventListener('input', function () { draft[f] = inp.value; store.draft = draft; save(); });
    inp.addEventListener('focus', function () { lastCell = inp; try { inp.select(); } catch (e) {} });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); inp.blur(); nextCell(); }
    });
    dr.appendChild(inp);
  });
  var db = el('button', 'gband c4', ''); db.type = 'button'; db.disabled = true; dr.appendChild(db);
  var dm = el('button', 'gmenu c5', '+');
  dm.type = 'button';
  dm.addEventListener('click', function () { commitDraft(); });
  dr.appendChild(dm);
  g.appendChild(dr);
  g.appendChild(el('div', 'ghint', 'اكتب بالكيبورد تحت · التالي بينقلك للخانة اللي بعدها، وآخر خانة بتفتح صف جديد'));

  var onCount = j.pieces.filter(function (p) { return p.on !== false; }).length;
  $('piecesCount').textContent = onCount + (onCount !== j.pieces.length ? ' / ' + j.pieces.length : '');
}

function cellInput(p, f, i, cls) {
  var inp = el('input');
  inp.type = 'text';
  inp.inputMode = f === 'name' ? 'text' : (f === 'qty' ? 'numeric' : 'decimal');
  inp.setAttribute('enterkeyhint', 'next');
  if (f !== 'name') inp.setAttribute('pattern', f === 'qty' ? '[0-9]*' : '[0-9.,]*');
  if (f === 'name') { inp.setAttribute('list', 'nameList'); inp.placeholder = 'جنب، رف…'; }
  inp.setAttribute('autocomplete', 'off');
  inp.className = 'cellinput ' + cls;
  inp.dataset.i = String(i);
  inp.dataset.f = f;
  inp.value = p[f];
  inp.addEventListener('focus', function () {
    lastCell = inp;
    try { inp.select(); } catch (e) {}
  });
  inp.addEventListener('input', function () {
    if (f === 'name') { p.name = inp.value; p.updated = Date.now(); save(); return; }
    var v = num(inp.value);
    if (v > 0) {
      p[f] = f === 'qty' ? Math.round(v) : v;
      p.updated = Date.now();
      save(); renderHeader();
    }
  });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); inp.blur(); nextCell(); }
  });
  return inp;
}

function boardColors() {
  var j = job(), out = [];
  (j.stocks || []).forEach(function (st) {
    var c = (st.color || '').trim();
    if (c && out.indexOf(c) < 0) out.push(c);
  });
  return out;
}

function rowPanel(p, i) {
  var j = job();
  var panel = el('div', 'gpanel');

  var doneBtn = el('button', 'btn primary small donebtn', 'تم ✓');
  doneBtn.type = 'button';
  doneBtn.addEventListener('click', function () {
    openRow = null;
    var isLast = (i === job().pieces.length - 1);
    renderGrid();
    setTimeout(function () { focusRowStart(isLast ? null : i + 1); }, 30);
  });

  var edges = el('div', 'bandcounts');
  [['L', 'بنط طولي'], ['W', 'بنط عرضي']].forEach(function (row) {
    var c = bandCounts(p);
    var wrap = el('div', 'bcrow');
    wrap.appendChild(el('div', 'bclbl', row[1]));
    var seg = el('div', 'bcseg');
    [0, 1, 2].forEach(function (n) {
      var b = el('button', 'bcbtn' + (c[row[0]] === n ? ' on' : ''), String(n));
      b.type = 'button';
      b.addEventListener('click', function () {
        setBandCount(p, row[0], n);
        p.updated = Date.now();
        save(); renderGrid(); renderHeader();
      });
      seg.appendChild(b);
    });
    wrap.appendChild(seg);
    edges.appendChild(wrap);
  });
  var ph = el('div', 'phead');
  ph.appendChild(el('div', 'plabel2', 'الحرف: كم بنط طولي وكم عرضي؟'));
  ph.appendChild(doneBtn);
  panel.appendChild(ph);
  panel.appendChild(edges);

  var row1 = el('div', 'pfields');
  var nameW = el('label', 'pf'); nameW.appendChild(el('span', null, 'الاسم'));
  var nameI = el('input'); nameI.type = 'text'; nameI.value = p.name || ''; nameI.placeholder = 'جنب، رف، قاطع';
  nameI.setAttribute('list', 'nameList');
  nameI.addEventListener('change', function () { p.name = nameI.value.trim(); save(); renderGrid(); });
  nameW.appendChild(nameI); row1.appendChild(nameW);

  var showColor = boardColors().length > 1 || !!(p.color || '').trim();
  var colW = el('label', 'pf'); colW.appendChild(el('span', null, 'اللون'));
  var colSel = document.createElement('select');
  var opts = boardColors();
  if (p.color && opts.indexOf(p.color) < 0) opts.unshift(p.color);
  var noneOpt = document.createElement('option');
  noneOpt.value = ''; noneOpt.textContent = 'بلا لون';
  colSel.appendChild(noneOpt);
  opts.forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c;
    if ((p.color || '') === c) o.selected = true;
    colSel.appendChild(o);
  });
  if (!p.color) noneOpt.selected = true;
  colSel.addEventListener('change', function () {
    p.color = colSel.value;
    job().lastColor = p.color;
    save(); renderGrid(); renderHeader();
    if (currentTab === 'result') renderResult();
  });
  if (showColor) { colW.appendChild(colSel); row1.appendChild(colW); }
  panel.appendChild(row1);

  var avail = invAvailable(p);
  if (avail > 0) {
    var rowS = el('div', 'pfields');
    var stW = el('label', 'pf'); stW.appendChild(el('span', null, 'من المخزون (عندك ' + avail + ')'));
    var stI = el('input'); stI.type = 'number'; stI.inputMode = 'numeric'; stI.min = 0; stI.max = Math.min(avail, p.qty);
    stI.value = p.fromStock || 0;
    stI.addEventListener('change', function () {
      var v = Math.round(num(stI.value)) || 0;
      p.fromStock = Math.max(0, Math.min(Math.min(avail, p.qty), v));
      stI.value = p.fromStock;
      save(); renderGrid(); renderHeader();
      if (currentTab === 'result') renderResult();
    });
    stW.appendChild(stI);
    rowS.appendChild(stW);
    panel.appendChild(rowS);
  }
  var row2 = el('div', 'pfields');
  var thW = el('label', 'pf'); thW.appendChild(el('span', null, 'السماكة مم'));
  var thI = el('input'); thI.type = 'number'; thI.inputMode = 'numeric'; thI.value = p.thick;
  thI.addEventListener('change', function () { p.thick = parseFloat(thI.value) || j.settings.thick; save(); renderGrid(); });
  thW.appendChild(thI); row2.appendChild(thW);

  var grW = el('label', 'pf'); grW.appendChild(el('span', null, 'اتجاه العرق'));
  var gr = el('select');
  [['length', '↕ بالطول'], ['width', '↔ بالعرض'], ['none', '★ حر']].forEach(function (o) {
    var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1];
    if ((p.grain || 'none') === o[0]) op.selected = true;
    gr.appendChild(op);
  });
  gr.addEventListener('change', function () { p.grain = gr.value; save(); renderGrid(); });
  if (j.settings.pattern) { grW.appendChild(gr); row2.appendChild(grW); }
  panel.appendChild(row2);

  var acts = el('div', 'pacts');
  var dup = el('button', 'btn ghost small', 'تكرار');
  dup.type = 'button';
  dup.addEventListener('click', function () {
    var copy = JSON.parse(JSON.stringify(p));
    copy.id = uid();
    var idx = j.pieces.indexOf(p);
    j.pieces.splice(idx + 1, 0, copy);
    save(); renderGrid(); renderHeader();
  });
  acts.appendChild(dup);
  var tog = el('button', 'btn ghost small', p.on === false ? 'احتساب القطعة' : 'استثناء من الحساب');
  tog.type = 'button';
  tog.addEventListener('click', function () { p.on = p.on === false; save(); renderGrid(); renderHeader(); });
  var del = el('button', 'btn danger small', 'حذف');
  del.type = 'button';
  del.addEventListener('click', function () {
    var idx = j.pieces.indexOf(p);
    var backup = j.pieces.slice();
    j.pieces = j.pieces.filter(function (x) { return x.id !== p.id; });
    openRow = null; save(); renderGrid(); renderHeader();
    undoToast('انحذفت «' + (p.name || 'قطعة') + '»', function () {
      j.pieces = backup; save(); renderGrid(); renderHeader();
    });
  });
  acts.appendChild(tog); acts.appendChild(del);
  panel.appendChild(acts);
  return panel;
}

var lastCell = null;

function orderedCells() {
  var out = [];
  var rows = document.querySelectorAll('#pieceGrid .grow');
  Array.prototype.forEach.call(rows, function (r) {
    if (r.classList.contains('ghead')) return;
    Array.prototype.forEach.call(r.querySelectorAll('.cellinput'), function (c) { out.push(c); });
    var band = r.querySelector('.gband');
    if (band && !band.disabled) out.push(band);
  });
  return out;
}

function nextCell() {
  var cells = orderedCells();
  if (!cells.length) return;
  var idx = lastCell ? cells.indexOf(lastCell) : -1;
  var next = cells[idx + 1];
  if (!next) { commitDraft(); return; }
  lastCell = next;
  if (next.classList.contains('gband')) {
    next.click();                     // يفتح لوحة الحرف لهذا الصف
    return;
  }
  next.focus();
}

function focusRowStart(i) {
  var cells = document.querySelectorAll('#pieceGrid .cellinput[data-f="L"]');
  var target = null;
  Array.prototype.forEach.call(cells, function (c) {
    if (c.dataset.draft === '1') { if (i === null) target = c; }
    else if (String(i) === c.dataset.i) target = c;
  });
  if (target) { lastCell = target; target.focus(); }
}

function commitDraft() {
  var j = job();
  var L = num(draft.L), W = num(draft.W);
  if (!(L > 0) || !(W > 0)) { toast('اكتب الطول والعرض'); return; }
  var q = Math.round(num(draft.qty));
  if (!(q > 0)) q = 1;
  var d = defs();
  j.pieces.push({
    id: uid(), name: (draft.name || '').trim(), L: L, W: W, qty: q, thick: d.thick, color: d.color,
    grain: d.grain, edges: { front: false, back: false, left: false, right: false }, on: true
  });
  if (d.color && store.colors.indexOf(d.color) < 0) store.colors.push(d.color);
  j.lastColor = d.color;
  var newId = j.pieces[j.pieces.length - 1].id;
  draft = { name: '', L: '', W: '', qty: '' };
  openRow = newId;                       // افتح لوحة الحرف للقطعة الجديدة
  save(); renderDatalists(); renderGrid(); renderHeader();
  var panel = document.querySelector('.gpanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  lastCell = null;
}

function deletePiece(id) {
  var j = job();
  j.pieces = j.pieces.filter(function (x) { return x.id !== id; });
  j.updated = Date.now();
  save(); renderGrid(); renderHeader();
}

function renderPieces() { renderGrid(); }

/* ---------------- header ---------------- */
function renderHeader() {
  var j = job();
  $('hdrJob').textContent = j.name || 'وظيفة جديدة';
  var pieces = j.pieces.reduce(function (a, p) { return a + p.qty; }, 0);
  var s = j.settings;
  var st = (j.stocks && j.stocks[0]) ? (j.stocks[0].L + '×' + j.stocks[0].W) : (s.sheetW + '×' + s.sheetH);
  $('hdrMeta').textContent = 'لوح ' + st + ' سم · منشار ' + s.kerf + ' مم · تنظيف ' + n1(s.trim) + ' سم · ' + pieces + ' قطعة';
}

/* ---------------- jobs ---------------- */
function renderJobs() {
  var box = $('jobList');
  box.innerHTML = '';
  var list = store.jobs.slice().sort(function (a, b) { return b.updated - a.updated; });
  list.forEach(function (j) {
    var it = el('div', 'jobitem' + (j.id === store.activeId ? ' active' : ''));
    var info = el('div', 'ji');
    info.appendChild(el('div', 'jn', esc(j.name || 'بدون اسم')));
    var n = j.pieces.reduce(function (a, p) { return a + p.qty; }, 0);
    var d = new Date(j.updated);
    info.appendChild(el('div', 'jm', n + ' قطعة · ' + d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })));
    var dup = el('button', 'iconbtn', '⧉'); dup.type = 'button';
    dup.title = 'تكرار الوظيفة';
    dup.addEventListener('click', function () {
      var copy = JSON.parse(JSON.stringify(j));
      copy.id = uid(); copy.name = (j.name || 'وظيفة') + ' — نسخة'; copy.updated = Date.now();
      copy.pieces.forEach(function (x) { x.id = uid(); });
      (copy.backs || []).forEach(function (x) { x.id = uid(); });
      (copy.stocks || []).forEach(function (x) { x.id = uid(); });
      store.jobs.push(copy); store.activeId = copy.id;
      save(); renderAll(); showTab('pieces');
    });
    it.appendChild(dup);
    var open = el('button', 'btn', j.id === store.activeId ? 'مفتوحة' : 'افتح');
    open.type = 'button';
    open.addEventListener('click', function () {
      store.activeId = j.id; save(); renderAll(); showTab('pieces');
    });
    var del = el('button', 'iconbtn', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      if (store.jobs.length < 2) { toast('لازم تبقى وظيفة واحدة على الأقل'); return; }
      if (!confirm('أحذف وظيفة «' + (j.name || 'بدون اسم') + '» نهائيًا؟')) return;
      store.jobs = store.jobs.filter(function (x) { return x.id !== j.id; });
      if (store.activeId === j.id) store.activeId = store.jobs[0].id;
      save(); renderAll();
    });
    it.appendChild(info); it.appendChild(open); it.appendChild(del);
    box.appendChild(it);
  });
}

function newJob() {
  var j = makeJob('وظيفة جديدة');
  store.jobs.push(j);
  store.activeId = j.id;
  save(); renderAll(); showTab('settings');
  setTimeout(function () { $('sJobName').focus(); }, 150);
}

/* ---------------- settings ---------------- */
var THEMES = ['brown', 'olive', 'sea', 'rose', 'charcoal'];
function applyTheme(name) {
  var t = THEMES.indexOf(name) >= 0 ? name : 'brown';
  if (t === 'brown') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  store.theme = t;
  Array.prototype.forEach.call(document.querySelectorAll('#themeRow .themebtn'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-theme') === t);
  });
}

function setTheme(name) {
  applyTheme(name);
  try { save(); } catch (e) {}
}

function renderSettings() {
  var j = job(), s = j.settings;
  $('sJobName').value = j.name || '';
  $('sThick').value = s.thick;
  $('sLabels').checked = s.labels !== false;
  $('sOneSheet').checked = !!s.oneSheet;
  renderStocks();
  renderInv();
  if (window.NJX && NJX.renderShapes) NJX.renderShapes();
  Array.prototype.forEach.call(document.querySelectorAll('#themeRow .themebtn'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-theme') === (store.theme || 'brown'));
  });
  Array.prototype.forEach.call(document.querySelectorAll('#kerfSeg button'), function (b) {
    b.classList.toggle('on', parseFloat(b.getAttribute('data-kerf')) === s.kerf);
  });
  Array.prototype.forEach.call(document.querySelectorAll('#trimSeg button'), function (b) {
    b.classList.toggle('on', parseFloat(b.getAttribute('data-trim')) === s.trim);
  });
  Array.prototype.forEach.call(document.querySelectorAll('#modeSeg button'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-mode') === s.mode);
  });
  renderHardware();
}

function setSetting(k, v) {
  var j = job();
  j.settings[k] = v;
  j.updated = Date.now();
  save(); renderHeader();
}

function renderBacks() {
  var j = job();
  var box = $('backList');
  if (!box) return;
  box.innerHTML = '';
  if (!j.backs.length) {
    box.appendChild(el('div', 'empty', 'ما في ظهر بعد. اكتب مقاسه فوق واضغط «أضف».'));
    return;
  }
  j.backs.forEach(function (b) {
    var row = el('div', 'pitem');
    var info = el('div', 'pinfo');
    info.appendChild(el('div', 'pname', 'ظهر 3 مم'));
    info.appendChild(el('div', 'pdim', n1(b.L) + ' × ' + n1(b.W) + ' سم — ' + b.qty + ' قطعة'));
    var del = el('button', 'iconbtn', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      j.backs = j.backs.filter(function (x) { return x.id !== b.id; });
      save(); renderBacks(); renderHeader();
    });
    row.appendChild(info); row.appendChild(del);
    box.appendChild(row);
  });
}

function renderLeftovers() {
  var j = job();
  var box = $('leftoverList');
  if (!box) return;
  box.innerHTML = '';
  if (!j.leftovers.length) {
    box.appendChild(el('div', 'empty', 'ما في بقايا مسجّلة.'));
  }
  j.leftovers.forEach(function (lo) {
    var row = el('div', 'hwrow');
    row.appendChild(el('div', 'n', n1(lo.L) + ' × ' + n1(lo.W) + ' سم · ' + n1(lo.thick || 18) + ' مم · ' + esc(lo.color || 'بدون لون')));
    var q = el('input'); q.type = 'number'; q.value = lo.qty; q.min = 0; q.step = 1;
    q.className = 'hw-qty'; q.inputMode = 'numeric';
    q.addEventListener('change', function () { lo.qty = parseInt(q.value, 10) || 0; save(); });
    var del = el('button', 'iconbtn', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      j.leftovers = j.leftovers.filter(function (x) { return x.id !== lo.id; });
      save(); renderLeftovers();
    });
    row.appendChild(q); row.appendChild(del);
    box.appendChild(row);
  });
}

function renderStocks() {
  var j = job();
  var box = $('stockList');
  if (!box) return;
  box.innerHTML = '';
  (j.stocks || []).forEach(function (st) {
    var row = el('div', 'hwrow');
    var nm = el('input'); nm.type = 'text'; nm.value = st.L + ' × ' + st.W;
    nm.className = 'hw-name';
    nm.addEventListener('change', function () {
      var m = nm.value.replace(/[×xX*]/g, ' ').trim().split(/\s+/);
      var L = parseFloat(m[0]), W = parseFloat(m[1]);
      if (L > 0 && W > 0) { st.L = L; st.W = W; save(); renderStocks(); }
    });
    var q = el('input'); q.type = 'number'; q.value = st.qty; q.min = 0; q.step = 1;
    q.className = 'hw-qty'; q.inputMode = 'numeric';
    q.addEventListener('change', function () { st.qty = parseInt(q.value, 10) || 0; save(); });
    var del = el('button', 'iconbtn', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      if (j.stocks.length < 2) { toast('خلي لوح واحد على الأقل'); return; }
      j.stocks = j.stocks.filter(function (x) { return x.id !== st.id; });
      save(); renderStocks();
    });
    row.appendChild(nm); row.appendChild(q); row.appendChild(del);
    box.appendChild(row);
  });
}

function invFind(L, W, thick, color) {
  var out = null;
  (store.inv || []).forEach(function (it) {
    if (n1(it.L) === n1(L) && n1(it.W) === n1(W) && n1(it.thick || 18) === n1(thick || 18) && (it.color || '') === (color || '')) out = it;
  });
  return out;
}

function invAvailable(p) {
  var it = invFind(p.L, p.W, p.thick, p.color || '');
  return it ? (it.qty || 0) : 0;
}

function renderInv() {
  var box = $('invList');
  if (!box) return;
  box.innerHTML = '';
  store.inv = store.inv || [];
  if (!store.inv.length) {
    box.appendChild(el('div', 'empty', 'المخزون فاضي. أضف قطعة جاهزة تحت.'));
    return;
  }
  store.inv.forEach(function (it) {
    var row = el('div', 'pitem');
    var info = el('div', 'pinfo');
    info.appendChild(el('div', 'pname', (it.name || 'قطعة')));
    info.appendChild(el('div', 'pdim', n1(it.L) + ' × ' + n1(it.W) + ' سم · ' + (it.color || 'بلا لون') + ' · ' + n1(it.thick || 18) + ' مم'));
    row.appendChild(info);
    var q = el('input'); q.type = 'number'; q.inputMode = 'numeric'; q.value = it.qty; q.min = 0; q.step = 1;
    q.className = 'hw-qty';
    q.addEventListener('change', function () { it.qty = Math.max(0, Math.round(num(q.value))); save(); renderInv(); });
    row.appendChild(q);
    var del = el('button', 'iconbtn', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      store.inv = store.inv.filter(function (x) { return x.id !== it.id; });
      save(); renderInv(); toast('انحذفت من المخزون');
    });
    row.appendChild(del);
    box.appendChild(row);
  });
}


function renderHardware() {
  var j = job();
  var box = $('hwList');
  box.innerHTML = '';
  j.hardware.forEach(function (h) {
    var row = el('div', 'hwrow');
    var nm = el('input'); nm.type = 'text'; nm.value = h.name;
    nm.className = 'hw-name';
    nm.addEventListener('change', function () { h.name = nm.value; save(); });
    var q = el('input'); q.type = 'number'; q.value = h.qty; q.min = 0; q.step = 1;
    q.className = 'hw-qty'; q.inputMode = 'numeric';
    q.addEventListener('change', function () { h.qty = parseInt(q.value, 10) || 0; save(); });
    var del = el('button', 'iconbtn', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      j.hardware = j.hardware.filter(function (x) { return x.id !== h.id; });
      save(); renderHardware();
    });
    row.appendChild(nm); row.appendChild(q); row.appendChild(del);
    box.appendChild(row);
  });
}

/* ---------------- colour / name lists ---------------- */
function renderDatalists() {
  var cl = $('colorList'); cl.innerHTML = '';
  store.colors.forEach(function (c) { var o = document.createElement('option'); o.value = c; cl.appendChild(o); });
  var nl = $('nameList'); nl.innerHTML = '';
  store.names.forEach(function (c) { var o = document.createElement('option'); o.value = c; nl.appendChild(o); });
}

/* ================= packing ================= */
var PATTERN = false;
var ORIENT = 'L';
function orients(p, ignoreGrain) {
  if (!ignoreGrain && PATTERN) {
    var alongH = ORIENT !== 'W';
    if (p.grain === 'length') return alongH ? [{ w: p.W, h: p.L }] : [{ w: p.L, h: p.W }];
    if (p.grain === 'width') return alongH ? [{ w: p.L, h: p.W }] : [{ w: p.W, h: p.L }];
  }
  return [{ w: p.W, h: p.L }, { w: p.L, h: p.W }];
}

function buildInstances(pieces) {
  var out = [];
  pieces.forEach(function (p) {
    for (var k = 0; k < p.qty; k++) out.push({ p: p, num: 0 });
  });
  return out;
}

function areaOf(p) { return p.L * p.W; }

var ORDERS = [
  function (a, b) { return areaOf(b.p) - areaOf(a.p); },
  function (a, b) { return Math.max(b.p.L, b.p.W) - Math.max(a.p.L, a.p.W); },
  function (a, b) { return Math.min(b.p.L, b.p.W) - Math.min(a.p.L, a.p.W); },
  function (a, b) { return b.p.L - a.p.L || b.p.W - a.p.W; },
  function (a, b) { return b.p.W - a.p.W || b.p.L - a.p.L; }
];

function metrics(sheetPieces, uw, uh) {
  var used = 0;
  sheetPieces.forEach(function (p) { used += p.w * p.h; });
  var area = uw * uh;
  return { used: used, area: area, wastePct: area > 0 ? Math.max(0, (1 - used / area) * 100) : 0 };
}

/* ---- قص متقدم: توزيع حر بقصّات مستقيمة (guillotine) ---- */
function packAdvancedCore(insts, S, ignoreGrain, orderIdx, preferRot, perm) {
  var kerf = S.kerf / 10, trim = S.trim;
  var uw = S.sheetW - 2 * trim, uh = S.sheetH - 2 * trim;
  var list = perm ? perm.map(function (i) { return insts[i]; }) : insts.slice().sort(ORDERS[orderIdx]);
  var sheets = [];

  function newSheet() { var s = { pieces: [], free: [{ x: trim, y: trim, w: uw, h: uh }] }; sheets.push(s); return s; }

  list.forEach(function (it) {
    var opts = orients(it.p, ignoreGrain);
    if (opts.length === 2 && preferRot) opts = [opts[1], opts[0]];
    var best = null;
    for (var si = 0; si < sheets.length; si++) {
      var fr = sheets[si].free;
      for (var ri = 0; ri < fr.length; ri++) {
        var r = fr[ri];
        for (var oi = 0; oi < opts.length; oi++) {
          var o = opts[oi];
          if (o.w <= r.w + 1e-9 && o.h <= r.h + 1e-9) {
            var s1 = Math.min(r.w - o.w, r.h - o.h);
            var l1 = Math.max(r.w - o.w, r.h - o.h);
            var score = s1 * 1000 + l1 + oi * 0.5;
            if (!best || score < best.score) best = { si: si, ri: ri, w: o.w, h: o.h, score: score };
          }
        }
      }
    }
    var sh, rect, w, h;
    if (!best) {
      sh = newSheet();
      rect = sh.free[0];
      var o0 = opts[0];
      if (!(o0.w <= rect.w + 1e-9 && o0.h <= rect.h + 1e-9) && opts[1]) o0 = opts[1];
      w = o0.w; h = o0.h;
      sh.free.splice(0, 1);
    } else {
      sh = sheets[best.si]; rect = sh.free[best.ri];
      w = best.w; h = best.h;
      sh.free.splice(best.ri, 1);
    }
    sh.pieces.push({ num: it.num, x: rect.x, y: rect.y, w: w, h: h, p: it.p });
    var rw = rect.w - w - kerf, rh = rect.h - h - kerf;
    if (rw > rh) {
      if (rw > 0.5) sh.free.push({ x: rect.x + w + kerf, y: rect.y, w: rw, h: rect.h });
      if (rh > 0.5) sh.free.push({ x: rect.x, y: rect.y + h + kerf, w: w, h: rh });
    } else {
      if (rh > 0.5) sh.free.push({ x: rect.x, y: rect.y + h + kerf, w: rect.w, h: rh });
      if (rw > 0.5) sh.free.push({ x: rect.x + w + kerf, y: rect.y, w: rw, h: h });
    }
  });

  return sheets.map(function (s) {
    var bestFree = null;
    s.free.forEach(function (r) {
      if (!bestFree || Math.min(r.w, r.h) > Math.min(bestFree.w, bestFree.h)) bestFree = r;
    });
    var m = metrics(s.pieces, uw, uh);
    return { pieces: s.pieces, free: s.free, bestFree: bestFree, trim: trim, uw: uw, uh: uh, used: m.used, wastePct: m.wastePct };
  });
}

/* ---- قص مبسط: شرائح بعرض ثابت بطول اللوح، والقطع الصغيرة تنزل بفراغ الشريحة ---- */
function packSimpleCore(insts, S, ignoreGrain, orderIdx, perm) {
  var kerf = S.kerf / 10, trim = S.trim;
  var uw = S.sheetW - 2 * trim, uh = S.sheetH - 2 * trim;
  var list = (perm ? perm.map(function (i) { return insts[i]; }) : insts.slice().sort(ORDERS[orderIdx])).map(function (it) {
    var all = orients(it.p, ignoreGrain);
    var fit = all.filter(function (o) { return o.w <= uw + 1e-9 && o.h <= uh + 1e-9; });
    if (!fit.length) fit = [all[0]];
    return { it: it, opts: fit };
  });
  var sheets = [];

  function newSheet() { var s = { strips: [], usedH: 0 }; sheets.push(s); return s; }

  list.forEach(function (item) {
    // 1) حطها بذيل شريحة موجودة إذا بتضبط، بأي اتجاه يسمح به العرق
    var best = null;
    sheets.forEach(function (s, si) {
      s.strips.forEach(function (st) {
        item.opts.forEach(function (o) {
          if (o.h <= st.h + 1e-9 && st.usedW + o.w <= uw + 1e-9) {
            var score = (st.h - o.h) * 1000 + (uw - st.usedW - o.w);
            if (!best || score < best.score) best = { st: st, score: score, w: o.w, h: o.h };
          }
        });
      });
    });
    if (best) {
      var pc1 = { it: item.it, w: best.w, h: best.h, x: best.st.usedW, strip: best.st };
      best.st.items.push(pc1); best.st.usedW += best.w + kerf;
      return;
    }
    // 2) افتح شريحة جديدة: أنسب ورقة وأفضل اتجاه (أقل فراغ يضيع)
    var target = null;
    sheets.forEach(function (s) {
      var free = uh - s.usedH;
      item.opts.forEach(function (o) {
        if (o.h <= free + 1e-9) {
          var score = (free - o.h) * 1000 + (uw - o.w);
          if (!target || score < target.score) target = { s: s, free: free, score: score, w: o.w, h: o.h };
        }
      });
    });
    if (!target) {
      var ns = newSheet();
      var o0 = item.opts[0];
      target = { s: ns, free: uh, w: o0.w, h: o0.h };
    }
    var st = { h: target.h, items: [], usedW: 0, y: target.s.usedH };
    target.s.strips.push(st);
    target.s.usedH = st.y + target.h;
    var pc2 = { it: item.it, w: target.w, h: target.h, x: 0, strip: st };
    st.items.push(pc2); st.usedW = target.w + kerf;
  });

  return sheets.map(function (s) {
    var pieces = [];
    s.strips.forEach(function (st) {
      st.items.forEach(function (o) {
        pieces.push({ num: o.it.num, x: trim + o.x, y: trim + st.y, w: o.w, h: st.h, ph: o.h, p: o.it.p });
      });
    });
    var m = metrics(pieces.map(function (p) { return { w: p.w, h: p.ph }; }), uw, uh);
    var freeH = uh - s.usedH;
    var off = freeH > 3 ? { x: trim, y: trim + s.usedH, w: uw, h: freeH } : null;
    return { pieces: pieces, strips: s.strips, trim: trim, uw: uw, uh: uh, usedH: s.usedH, bestFree: off, used: m.used, wastePct: m.wastePct };
  });
}

/* ---- MaxRects: أفضل ملاءمة مع تفتيت الفراغ وتنظيفه ---- */
function mrScore(hIdx, r, w, h, x, y, sh, trim, uw, uh) {
  if (hIdx === 0) return Math.min(r.w - w, r.h - h) * 1000 + Math.max(r.w - w, r.h - h);
  if (hIdx === 1) return (r.w * r.h - w * h) * 10 + Math.min(r.w - w, r.h - h);
  if (hIdx === 2) return (y - trim) * 3000 + (x - trim) * 3 + Math.min(r.w - w, r.h - h);
  var c = 0;
  function ov(a1, a2, b1, b2) { return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1)); }
  if (x <= trim + 1e-6) c += h;
  if (y <= trim + 1e-6) c += w;
  if (Math.abs(x + w - (trim + uw)) < 1e-6) c += h;
  if (Math.abs(y + h - (trim + uh)) < 1e-6) c += w;
  sh.pieces.forEach(function (q) {
    if (Math.abs(q.x + q.w - x) < 1e-6 || Math.abs(x + w - q.x) < 1e-6) c += ov(y, y + h, q.y, q.y + q.h);
    if (Math.abs(q.y + q.h - y) < 1e-6 || Math.abs(y + h - q.y) < 1e-6) c += ov(x, x + w, q.x, q.x + q.w);
  });
  return -c * 1000 + Math.min(r.w - w, r.h - h);
}

function packFreeCore(insts, S, ignoreGrain, orderIdx, hIdx, perm, rnd, topK) {
  var kerf = S.kerf / 10, trim = S.trim;
  var uw = S.sheetW - 2 * trim, uh = S.sheetH - 2 * trim;
  var list;
  if (perm) list = perm.map(function (i) { return insts[i]; });
  else {
    list = insts.slice().sort(ORDERS[orderIdx]);
    if (rnd) {
      for (var q = list.length - 1; q > 0; q--) {
        var j = Math.floor(rnd() * (q + 1));
        var t = list[q]; list[q] = list[j]; list[j] = t;
      }
    }
  }
  var sheets = [];
  function newSheet() { var s = { pieces: [], free: [{ x: trim, y: trim, w: uw, h: uh }] }; sheets.push(s); return s; }
  function prune(fr) {
    for (var i = fr.length - 1; i >= 0; i--) {
      var A = fr[i];
      if (A.w < 0.6 || A.h < 0.6) { fr.splice(i, 1); continue; }
      for (var k = fr.length - 1; k >= 0; k--) {
        if (k === i) continue;
        var B = fr[k];
        if (A.x >= B.x - 1e-6 && A.y >= B.y - 1e-6 && A.x + A.w <= B.x + B.w + 1e-6 && A.y + A.h <= B.y + B.h + 1e-6 && A.w * A.h <= B.w * B.h) {
          fr.splice(i, 1);
          break;
        }
      }
    }
  }
  list.forEach(function (it) {
    var opts = orients(it.p, ignoreGrain);
    var cands = [];
    for (var si = 0; si < sheets.length; si++) {
      var sh = sheets[si], fr = sh.free;
      for (var ri = 0; ri < fr.length; ri++) {
        var r = fr[ri];
        for (var oi = 0; oi < opts.length; oi++) {
          var o = opts[oi];
          if (o.w <= r.w + 1e-9 && o.h <= r.h + 1e-9) {
            cands.push({ si: si, ri: ri, w: o.w, h: o.h, x: r.x, y: r.y, score: mrScore(hIdx, r, o.w, o.h, r.x, r.y, sh, trim, uw, uh) + oi * 0.01 });
          }
        }
      }
    }
    var best = null;
    if (cands.length) {
      if (rnd && topK > 1) {
        cands.sort(function (a, b) { return a.score - b.score; });
        var kk = Math.min(topK, cands.length);
        best = cands[Math.floor(rnd() * kk)];
      } else {
        cands.forEach(function (c) { if (!best || c.score < best.score) best = c; });
      }
    }
    var sh2, x, y, w, h;
    if (!best) {
      sh2 = newSheet();
      var o0 = opts[0];
      if (!(o0.w <= uw + 1e-9 && o0.h <= uh + 1e-9) && opts[1]) o0 = opts[1];
      x = trim; y = trim; w = o0.w; h = o0.h;
    } else {
      sh2 = sheets[best.si]; x = best.x; y = best.y; w = best.w; h = best.h;
    }
    sh2.pieces.push({ num: it.num, x: x, y: y, w: w, h: h, p: it.p });
    var P = { x: x, y: y, w: w + kerf, h: h + kerf };
    var next = [];
    sh2.free.forEach(function (Q) {
      var ix = Math.max(0, Math.min(Q.x + Q.w, P.x + P.w) - Math.max(Q.x, P.x));
      var iy = Math.max(0, Math.min(Q.y + Q.h, P.y + P.h) - Math.max(Q.y, P.y));
      if (ix <= 1e-9 || iy <= 1e-9) { next.push(Q); return; }
      if (P.x > Q.x + 1e-9) next.push({ x: Q.x, y: Q.y, w: P.x - Q.x, h: Q.h });
      if (P.x + P.w < Q.x + Q.w - 1e-9) next.push({ x: P.x + P.w, y: Q.y, w: Q.x + Q.w - (P.x + P.w), h: Q.h });
      if (P.y > Q.y + 1e-9) next.push({ x: Q.x, y: Q.y, w: Q.w, h: P.y - Q.y });
      if (P.y + P.h < Q.y + Q.h - 1e-9) next.push({ x: Q.x, y: P.y + P.h, w: Q.w, h: Q.y + Q.h - (P.y + P.h) });
    });
    sh2.free = next;
    prune(sh2.free);
  });
  return sheets.map(function (s) {
    var bestFree = null;
    s.free.forEach(function (r) {
      if (!bestFree || r.w * r.h > bestFree.w * bestFree.h) bestFree = r;
    });
    var m = metrics(s.pieces, uw, uh);
    return { pieces: s.pieces, free: s.free, bestFree: bestFree, trim: trim, uw: uw, uh: uh, used: m.used, wastePct: m.wastePct };
  });
}

function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function packFreeAll(insts, S, ignoreGrain) {
  var list = [], seen = {};
  var orders = [0, 1, 3];
  orders.forEach(function (oi) {
    for (var h = 0; h < 4; h++) {
      var r = packFreeCore(insts, S, ignoreGrain, oi, h);
      var sig = r.length + ':' + totalWaste(r).toFixed(2) + ':' + r.map(function (sh) {
        return sh.pieces.map(function (x) { return x.num; }).join('-');
      }).join('|');
      if (seen[sig]) continue;
      seen[sig] = 1;
      list.push(r);
    }
  });
  seededPerms(insts.length, 6).forEach(function (perm) {
    [0, 3].forEach(function (h) {
      var r2 = packFreeCore(insts, S, ignoreGrain, 0, h, perm);
      var sig2 = r2.length + ':' + totalWaste(r2).toFixed(2) + ':' + r2.map(function (sh) {
        return sh.pieces.map(function (x) { return x.num; }).join('-');
      }).join('|');
      if (seen[sig2]) return;
      seen[sig2] = 1;
      list.push(r2);
    });
  });
  // بحث عشوائي موجّه: ترتيب مخلوط واختيار من أفضل ثلاثة مواضع
  var iters = Math.max(18, Math.min(48, Math.round(420 / Math.max(4, insts.length))));
  for (var it2 = 0; it2 < iters; it2++) {
    var rnd = mulberry(7919 * (it2 + 1) + 13);
    var rr = packFreeCore(insts, S, ignoreGrain, 0, it2 % 4, null, rnd, 3);
    var sg = rr.length + ':' + totalWaste(rr).toFixed(2) + ':' + rr.map(function (sh) {
      return sh.pieces.map(function (x) { return x.num; }).join('-');
    }).join('|');
    if (!seen[sg]) { seen[sg] = 1; list.push(rr); }
  }
  // إعادة الترتيب حسب ترتيب أفضل حل وجد
  if (list.length) {
    list.sort(function (a, b) {
      if (a.length !== b.length) return a.length - b.length;
      return totalWaste(a) - totalWaste(b);
    });
    var bestSoFar = list[0];
    var order = [];
    var seenN = {};
    bestSoFar.forEach(function (sh) { sh.pieces.forEach(function (pc) { if (!seenN[pc.num]) { seenN[pc.num] = 1; order.push(pc.num); } }); });
    if (order.length === insts.length) {
      var byNum = {};
      insts.forEach(function (x, i) { byNum[x.num] = i; });
      var perm2 = order.map(function (n) { return byNum[n]; });
      [0, 1, 3].forEach(function (h) {
        var r3 = packFreeCore(insts, S, ignoreGrain, 0, h, perm2);
        var s3 = r3.length + ':' + totalWaste(r3).toFixed(2) + ':' + r3.map(function (sh) {
          return sh.pieces.map(function (x) { return x.num; }).join('-');
        }).join('|');
        if (!seen[s3]) { seen[s3] = 1; list.push(r3); }
      });
    }
  }
  list.sort(function (a, b) {
    if (a.length !== b.length) return a.length - b.length;
    return totalWaste(a) - totalWaste(b);
  });
  return list.length ? list : [[]];
}

/* ---- مجمع المرشحين: MaxRects + قص مستقيم + شرائح، والأفضل يفوز ---- */
function packCandidatesAll(insts, S, ignoreGrain, mode) {
  var fams = [];
  function add(fn, tag) {
    try { var r = fn(); if (r && r.length && r[0] && r[0].length) fams.push({ res: r, tag: tag }); } catch (e) {}
  }
  if (mode === 'simple') {
    add(function () { return packSimpleAll(insts, S, ignoreGrain); }, 'simple');
    add(function () { return packFreeAll(insts, S, ignoreGrain); }, 'advanced');
    add(function () { return packAdvancedAll(insts, S, ignoreGrain); }, 'advanced');
  } else {
    add(function () { return packFreeAll(insts, S, ignoreGrain); }, 'advanced');
    add(function () { return packAdvancedAll(insts, S, ignoreGrain); }, 'advanced');
    add(function () { return packSimpleAll(insts, S, ignoreGrain); }, 'simple');
  }
  var out = [], seen = {};
  fams.forEach(function (f) {
    f.res.forEach(function (r) {
      var sig = r.length + ':' + r.map(function (sh) {
        return sh.pieces.map(function (x) { return x.num + '@' + Math.round(x.x) + ',' + Math.round(x.y) + ':' + Math.round(x.w) + 'x' + Math.round(x.h); }).join('-');
      }).join('|');
      if (seen[sig]) return;
      seen[sig] = 1;
      out.push({ r: r, tag: f.tag });
    });
  });
  var pref = mode === 'simple' ? 'simple' : 'advanced';
  out.sort(function (A, B) {
    var pa = A.tag === pref ? 0 : 1, pb = B.tag === pref ? 0 : 1;
    if (pa !== pb) return pa - pb;
    var a = A.r, b = B.r;
    if (a.length !== b.length) return a.length - b.length;
    return totalWaste(a) - totalWaste(b);
  });
  out.forEach(function (x) { x.r.__fam = x.tag; });
  // الأول: أفضل ترتيب من العائلة المختارة، التاني: أفضل ترتيب من العائلة التانية، وبعدها الباقي
  var bestPref = null, bestOther = null;
  out.forEach(function (x) {
    if (x.tag === pref) { if (!bestPref) bestPref = x; }
    else if (!bestOther) bestOther = x;
  });
  var res = [];
  if (bestPref) res.push(bestPref.r);
  if (bestOther) res.push(bestOther.r);
  out.forEach(function (x) { if (x !== bestPref && x !== bestOther) res.push(x.r); });
  return res.length ? res : [[]];
}

function totalWaste(res) {
  var w = 0;
  res.forEach(function (s) { w += s.wastePct; });
  return res.length ? w / res.length : 0;
}

function layoutSimilarity(res) {
  if (!res.length) return 0;
  var total = 0;
  res.forEach(function (sh) {
    var areas = sh.pieces.map(function (p) { return p.w * p.h; });
    if (areas.length < 2) return;
    var mean = areas.reduce(function (a, b) { return a + b; }, 0) / areas.length;
    if (!mean) return;
    var dev = areas.reduce(function (a, b) { return a + Math.abs(b - mean); }, 0) / areas.length;
    total += dev / mean;
  });
  return total / res.length;
}

function betterPack(a, b) {
  if (!b) return true;
  if (a.length !== b.length) return a.length < b.length;
  return totalWaste(a) < totalWaste(b) - 1e-9;
}

function seededPerms(n, count) {
  var out = [];
  var seed = 12345;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  for (var c = 0; c < count; c++) {
    var p = [];
    for (var i = 0; i < n; i++) p.push(i);
    for (var i2 = n - 1; i2 > 0; i2--) {
      var j = Math.floor(rnd() * (i2 + 1));
      var t = p[i2]; p[i2] = p[j]; p[j] = t;
    }
    out.push(p);
  }
  return out;
}

function packAdvancedAll(insts, S, ignoreGrain) {
  var list = [];
  var seen = {};
  for (var oi = 0; oi < ORDERS.length; oi++) {
    for (var pr = 0; pr < 2; pr++) {
      var r = packAdvancedCore(insts, S, ignoreGrain, oi, pr === 1);
      var sig = r.length + ':' + totalWaste(r).toFixed(1) + ':' + r.map(function (sh) {
        return sh.pieces.map(function (x) { return x.num; }).join('-');
      }).join('|');
      if (seen[sig]) continue;
      seen[sig] = 1;
      list.push(r);
    }
  }
  seededPerms(insts.length, 6).forEach(function (perm) {
    var r2 = packAdvancedCore(insts, S, ignoreGrain, 0, false, perm);
    var sig2 = r2.length + ':' + totalWaste(r2).toFixed(1) + ':' + r2.map(function (sh) {
      return sh.pieces.map(function (x) { return x.num; }).join('-');
    }).join('|');
    if (seen[sig2]) return;
    seen[sig2] = 1;
    list.push(r2);
  });
  list.sort(function (a, b) {
    if (a.length !== b.length) return a.length - b.length;
    var dw = totalWaste(a) - totalWaste(b);
    if (Math.abs(dw) > 0.6) return dw;
    return layoutSimilarity(a) - layoutSimilarity(b);
  });
  return list.length ? list : [[]];
}

function packAdvanced(insts, S, ignoreGrain) {
  return packAdvancedAll(insts, S, ignoreGrain)[0];
}

function packSimpleAll(insts, S, ignoreGrain) {
  var list = [];
  var seen = {};
  for (var oi = 0; oi < ORDERS.length; oi++) {
    var r = packSimpleCore(insts, S, ignoreGrain, oi);
    var sig = r.length + ':' + totalWaste(r).toFixed(1);
    if (seen[sig]) continue;
    seen[sig] = 1;
    list.push(r);
  }
  seededPerms(insts.length, 6).forEach(function (perm) {
    var r2 = packSimpleCore(insts, S, ignoreGrain, 0, perm);
    var sig2 = r2.length + ':' + totalWaste(r2).toFixed(1) + ':' + r2.map(function (sh) {
      return sh.pieces.map(function (x) { return x.num + ':' + x.x + ':' + x.y; }).join('-');
    }).join('|');
    if (seen[sig2]) return;
    seen[sig2] = 1;
    list.push(r2);
  });
  list.sort(function (a, b) {
    if (a.length !== b.length) return a.length - b.length;
    var dw = totalWaste(a) - totalWaste(b);
    if (Math.abs(dw) > 0.6) return dw;
    return layoutSimilarity(a) - layoutSimilarity(b);
  });
  return list.length ? list : [[]];
}

function packSimple(insts, S, ignoreGrain) {
  return packSimpleAll(insts, S, ignoreGrain)[0];
}

function packGroup(pieces, S, mode, ignoreGrain, stock) {
  var insts = buildInstances(pieces);
  var num = 1;
  insts.forEach(function (it) { it.num = num++; });
  var Sx = stock ? Object.assign({}, S, { sheetW: stock.L, sheetH: stock.W }) : S;
  return packCandidatesAll(insts, Sx, ignoreGrain, mode)[0];
}

function packCandidates(pieces, S, mode, stock) {
  var insts = buildInstances(pieces);
  var num = 1;
  insts.forEach(function (it) { it.num = num++; });
  var Sx = stock ? Object.assign({}, S, { sheetW: stock.L, sheetH: stock.W }) : S;
  return packCandidatesAll(insts, Sx, false, mode);
}

/* ================= job math ================= */
function bandedLengthCm(p) {
  var L = 0;
  if (p.edges && p.edges.front) L += p.L;
  if (p.edges && p.edges.back) L += p.L;
  if (p.edges && p.edges.left) L += p.W;
  if (p.edges && p.edges.right) L += p.W;
  return L;
}

function fitsLeftover(p, lo, S) {
  var t = 2 * S.trim;
  var ok = function (w, h) { return w <= lo.L - t + 1e-9 && h <= lo.W - t + 1e-9; };
  if (p.grain === 'length') return ok(p.W, p.L);
  if (p.grain === 'width') return ok(p.L, p.W);
  return ok(p.W, p.L) || ok(p.L, p.W);
}

function placeInLeftovers(pieces, leftovers, S) {
  var remaining = pieces.slice();
  var placed = [];
  var usedCount = 0;
  (leftovers || []).forEach(function (lo) {
    for (var k = 0; k < (lo.qty || 1); k++) {
      if (!remaining.length) break;
      var pool = remaining.filter(function (p) { return fitsLeftover(p, lo, S); });
      if (!pool.length) continue;
      var insts = pool.map(function (p, i) { return { p: p, num: i }; });
      var sheets = packAdvanced(insts, Object.assign({}, S, { sheetW: lo.L, sheetH: lo.W }), false);
      if (!sheets.length) continue;
      var usedIdx = sheets[0].pieces.map(function (x) { return x.num; });
      if (!usedIdx.length) continue;
      usedIdx.forEach(function (i) { placed.push({ piece: pool[i], leftover: lo }); });
      remaining = remaining.filter(function (p) { return pool.indexOf(p) < 0 || usedIdx.indexOf(pool.indexOf(p)) < 0; });
      usedCount++;
    }
  });
  return { remaining: remaining, placed: placed, usedCount: usedCount };
}

function computeJob(j) {
  var S = j.settings;
  PATTERN = !!S.pattern;
  ORIENT = S.orient === 'W' ? 'W' : 'L';
  var stocks = (j.stocks && j.stocks.length) ? j.stocks : [{ L: S.sheetW, W: S.sheetH, qty: 99 }];
  var groups = {}, order = [];
  var stockTaken = [];
  var fromStock = j.pieces.filter(function (p) { return p.on !== false; }).map(function (p) {
    var take = Math.min(p.qty, Math.max(0, parseInt(p.fromStock, 10) || 0));
    if (!take) return p;
    stockTaken.push({ name: p.name || '', L: p.L, W: p.W, qty: take, color: p.color || '', thick: p.thick });
    return Object.assign({}, p, { qty: p.qty - take });
  }).filter(function (p) { return p.qty > 0; });
  var allPieces = fromStock.concat((j.backs || []).map(function (b) {
    return { id: b.id, name: 'ظهر', L: b.L, W: b.W, qty: b.qty, thick: 3, color: b.color || '', grain: 'none', edges: {}, isBack: true };
  }));
  allPieces.forEach(function (p) {
    var c = (p.color || '').trim() || 'بدون لون';
    var key = n1(p.thick || S.thick) + '|' + c;
    if (!groups[key]) { groups[key] = []; order.push(key); }
    groups[key].push(p);
  });

  var out = {
    groups: [], totalBoards: 0, altBoards: 0, totalTape: 0, totalPieces: 0,
    totalArea: 0, colorCount: order.length, wastePct: 0, shortStock: [], mode: S.mode,
    variants: [], variant: 0, variantCount: 1, backs: [], leftoverUse: [], stockTaken: stockTaken
  };

  var built = [];
  order.forEach(function (key) {
    var pieces = groups[key];
    var c = key.split('|')[1];
    var thick = parseFloat(key.split('|')[0]);
    var mode = S.mode;

    var los = (j.leftovers || []).filter(function (lo) {
      return n1(lo.thick || S.thick) === n1(thick) && ((lo.color || '').trim() || 'بدون لون') === c;
    });
    var loRes = placeInLeftovers(pieces, los, S);
    if (loRes.placed.length) {
      out.leftoverUse.push({ color: c, thick: thick, pieces: loRes.placed.length, sheets: loRes.usedCount });
      pieces = loRes.remaining;
    }
    if (!pieces.length) {
      built.push({ color: c, thick: thick, isBack: false, pieces: [], cands: [[]], stock: stocks[0], tape: 0, count: 0, area: 0, usable: 1, altBoards: 0, freeBoards: 0, fromLeftovers: loRes.placed.length });
      return;
    }

    var best = null;
    stocks.forEach(function (st) {
      var cands = packCandidates(pieces, S, mode, st);
      var material = cands[0].length * st.L * st.W;
      var score = material;
      if (st.qty && cands[0].length > st.qty) score += 1e9;
      if (!best || score < best.score) best = { stock: st, cands: cands, score: score };
    });
    var st = best.stock;
    var cands = best.cands;
    if (st.qty && cands[0].length > st.qty) {
      out.shortStock.push(c + ' ' + n1(thick) + ' مم: بدك ' + cands[0].length + ' لوح من ' + st.L + '×' + st.W + ' وعندك ' + st.qty);
    }
    var alt = packGroup(pieces, S, mode === 'simple' ? 'advanced' : 'simple', false, st);
    var free = packGroup(pieces, S, mode, true, st);
    var tape = 0, count = 0, area = 0;
    pieces.forEach(function (p) {
      tape += bandedLengthCm(p) * p.qty / 100;
      count += p.qty;
      area += p.L * p.W * p.qty / 10000;
    });
    var usable = Math.max(0, (st.L - 2 * S.trim)) * Math.max(0, (st.W - 2 * S.trim)) / 10000;
    built.push({
      color: c, thick: thick, isBack: !!(pieces[0] && pieces[0].isBack), pieces: pieces,
      cands: cands, stock: st, altBoards: alt.length, freeBoards: free.length,
      tape: tape, count: count, area: area, usable: usable
    });
  });

  // variants: index i takes the i-th (or last) candidate of every group
  var maxC = 1;
  built.forEach(function (g) { maxC = Math.max(maxC, g.cands.length); });
  maxC = Math.min(maxC, 6);

  for (var v = 0; v < maxC; v++) {
    var gs = [], boards = 0, areaAll = 0, usableAll = 0, tapeAll = 0, countAll = 0;
    built.forEach(function (g) {
      var sheets = g.cands[Math.min(v, g.cands.length - 1)] || [];
      var usable = g.usable;
      var gWaste = sheets.length ? Math.max(0, (1 - g.area / (sheets.length * usable)) * 100) : 0;
      var copy = Object.assign({}, g, { sheets: sheets, boards: sheets.length, wastePct: gWaste, family: sheets.__fam || (sheets[0] && sheets[0].strips ? 'simple' : 'advanced') });
      delete copy.cands;
      gs.push(copy);
      if (!g.isBack) {
        boards += sheets.length;
        areaAll += g.area;
        usableAll += usable * sheets.length;
        tapeAll += g.tape;
        countAll += g.count;
      }
    });
    var famAll = gs.filter(function (g) { return !g.isBack && g.family; });
    out.variants.push({ groups: gs, boards: boards, wastePct: usableAll ? Math.max(0, (1 - areaAll / usableAll) * 100) : 0, tape: tapeAll, pieces: countAll, area: areaAll, family: famAll.length && famAll.every(function (g) { return g.family === 'simple'; }) ? 'simple' : 'advanced' });
  }
  out.variantCount = out.variants.length;
  out.variant = Math.min(Math.max(0, S.variant || 0), out.variantCount - 1);

  var chosen = out.variants[out.variant] || { groups: [], boards: 0, wastePct: 0, tape: 0, pieces: 0, area: 0 };
  out.groups = chosen.groups;
  out.backs = out.groups.filter(function (g) { return g.isBack; });
  out.groups = out.groups.filter(function (g) { return !g.isBack; });
  out.backBoards = out.backs.reduce(function (a, g) { return a + g.boards; }, 0);
  out.backArea = out.backs.reduce(function (a, g) { return a + g.area; }, 0);
  out.totalBoards = out.groups.reduce(function (a, g) { return a + g.boards; }, 0);
  out.altBoards = out.groups.reduce(function (a, g) { return a + (g.altBoards || 0); }, 0);
  out.totalTape = out.groups.reduce(function (a, g) { return a + g.tape; }, 0);
  out.totalPieces = out.groups.reduce(function (a, g) { return a + g.count; }, 0);
  out.totalArea = out.groups.reduce(function (a, g) { return a + g.area; }, 0);

  out.byThick = [];
  var tmap = {};
  out.groups.forEach(function (g) {
    var k = n1(g.thick);
    if (!tmap[k]) { tmap[k] = { thick: g.thick, boards: 0, area: 0, pieces: 0, usable: 0 }; out.byThick.push(tmap[k]); }
    tmap[k].boards += g.boards; tmap[k].area += g.area; tmap[k].pieces += g.count; tmap[k].usable += g.usable * g.boards;
  });
  out.byThick.sort(function (a, b) { return b.thick - a.thick; });

  var usableTotal = 0;
  out.groups.forEach(function (g) { usableTotal += g.usable * g.boards; });
  out.wastePct = usableTotal ? Math.max(0, (1 - out.totalArea / usableTotal) * 100) : 0;
  return out;
}

/* ================= render: result ================= */
function exportCard(big) {
  var box = el('div', 'exportcard' + (big ? ' big' : ''));
  var b1 = el('button', 'btn primary wide exportbig', '⬇ تصدير PDF');
  b1.type = 'button';
  b1.addEventListener('click', function () { savePDF(); });
  box.appendChild(b1);
  var b2 = el('button', 'btn wide', 'حفظ صورة (PNG)');
  b2.type = 'button';
  b2.addEventListener('click', function () { saveImage(); });
  box.appendChild(b2);
  box.appendChild(el('div', 'hint', 'ملف الـ PDF فيه كل المقاسات جواه. على التلفون التاني: افتح التطبيق ← «استيراد وظيفة من ملف PDF» ← اختر نفس الملف، وبتنفتح الوظيفة كاملة.'));
  return box;
}

function validateJob(j) {
  var S = j.settings || {};
  var t = 2 * (S.trim || 0);
  var boards = (j.stocks || []).map(function (s) { return { L: s.L, W: s.W, c: (s.color || '').trim() }; });
  if (!boards.length) boards = [{ L: S.sheetW || 210, W: S.sheetH || 280, c: '' }];
  var seen = {}, out = [];
  function add(msg) { if (!seen[msg]) { seen[msg] = 1; out.push(msg); } }
  var colorList = boards.map(function (b) { return b.c; }).filter(Boolean);
  (j.pieces || []).forEach(function (p) {
    if (p.on === false) return;
    var nm = (p.name || '').trim();
    var fits = boards.some(function (b) {
      var uw = b.L - t, uh = b.W - t;
      return (p.L <= uw + 1e-9 && p.W <= uh + 1e-9) || (p.W <= uw + 1e-9 && p.L <= uh + 1e-9);
    });
    if (!fits) add('«' + (nm || 'قطعة بلا اسم') + '» ' + n1(p.L) + '×' + n1(p.W) + ' أكبر من كل الألواح — ما بتنقص من ولا لوح.');
    if (!(p.qty > 0)) add('«' + (nm || 'قطعة بلا اسم') + '» عددها صفر.');
    if (!nm) add('في قطعة بلا اسم — سمّيها حتى تلاقيها على اللوح.');
    if ((p.color || '').trim() && colorList.length && colorList.indexOf(p.color.trim()) < 0) {
      add('«' + (nm || 'قطعة') + '» لونها «' + p.color + '» مو من ألوان الألواح — بتنحسب على لوح لحالها.');
    }
  });
  if (!(j.pieces || []).length) add('ما في قطع بعد — اكتب المقاسات أول.');
  return out;
}

function shoppingList(R) {
  var out = [];
  R.groups.forEach(function (g) {
    if (!(g.boards > 0)) return;
    out.push({ color: g.color, thick: g.thick, boards: g.boards, L: g.stock ? g.stock.L : 0, W: g.stock ? g.stock.W : 0, name: (g.stock && g.stock.name) || '' });
  });
  return out;
}

function boardsWord(n) {
  if (n === 1) return 'لوح واحد';
  if (n === 2) return 'لوحان';
  return n + ' ألواح';
}

function cutSignature(j) {
  var parts = (j.pieces || []).map(function (p) {
    return [p.name || '', n1(p.L), n1(p.W), p.qty, (p.color || ''), n1(p.thick)].join('/');
  });
  var backs = (j.backs || []).map(function (b) { return 'B' + n1(b.L) + '/' + n1(b.W) + '/' + b.qty; });
  var cols = (j.stocks || []).map(function (s) { return (s.color || '') + n1(s.L) + n1(s.W); });
  return parts.concat(backs).concat(cols).join(';');
}

function renderResult() {
  var j = job();
  var out = $('resultOut');
  out.innerHTML = '';
  if (!j.pieces.length) {
    out.appendChild(el('div', 'empty', 'ما في قطع بعد. روح لتبويب «القطع» وأضف القطع، وبعدها ترجع لهون.'));
    return;
  }
  var R = computeJob(j);
  var S = j.settings;
  var modeName = S.mode === 'advanced' ? 'قص اقتصادي' : 'قص مرتب';
  var sig = cutSignature(j);
  if (j.cutSig !== sig) { j.cut = {}; j.cutSig = sig; save(); }

  /* --- head --- */
  out.appendChild(el('div', 'doc-h1', 'قائمة القطع وخريطة الحرف'));
  var sub = el('div', 'doc-sub');
  sub.innerHTML = (j.name ? '<b>' + esc(j.name) + '</b><br>' : '') + n1(R.totalPieces) + ' قطعة · ' + R.colorCount + ' لون';
  out.appendChild(sub);
  var warns = validateJob(j);
  if (warns.length) {
    var wbox = el('div', 'note-box warn');
    wbox.innerHTML = '<b>تحقق قبل القص (' + warns.length + '):</b><br>' + warns.map(esc).join('<br>');
    out.appendChild(wbox);
  }
  out.appendChild(exportCard(true));
  var st = el('div', 'settings-line');
  st.innerHTML = 'ألواح المخزون: ' + (j.stocks || []).map(function (x) { return x.L + '×' + x.W + ' ×' + x.qty; }).join(' · ') +
    '<br>سماكة اللوح ' + n1(S.thick) + ' مم · المنشار ' + S.kerf + ' مم · تنظيف الحواف ' + n1(S.trim) + ' سم · ' + modeName;
  out.appendChild(st);

  /* --- summary --- */
  var sec1 = el('div', 'doc-sec');
  sec1.appendChild(el('h3', null, '١. الملخص'));
  var sum = el('div', 'sum');
  sum.appendChild(cell('عدد الألواح المطلوبة', R.totalBoards, 'لوح'));
  sum.appendChild(cell('طول شريط الحرف', n1(R.totalTape), 'متر'));
  sum.appendChild(cell('عدد القطع', n1(R.totalPieces), 'قطعة'));
  sum.appendChild(cell('مساحة القطع', n1(R.totalArea), 'م²'));
  sum.appendChild(cell('الهدر (فراغ الألواح)', n1(R.wastePct), '%'));
  sec1.appendChild(sum);

  if (R.groups.length) {
    var perC = el('div', 'note-box');
    perC.innerHTML = '<b>عدد الألواح حسب اللون:</b> ' + R.groups.map(function (g) {
      return '<b>' + boardsWord(g.boards) + ' ' + esc(g.color) + '</b>' + (R.byThick.length > 1 ? ' (' + n1(g.thick) + ' مم)' : '');
    }).join(' · ') + '<br>' + R.groups.map(function (g) {
      return esc(g.color) + ': ' + g.count + ' قطعة · ' + n1(g.area) + ' م² · حرف ' + n1(g.tape) + ' م · هدر ' + n1(g.wastePct) + '%';
    }).join('<br>');
    sec1.appendChild(perC);
  }

  if (R.variantCount > 1) {
    var vb = el('div', 'varbar');
    vb.appendChild(el('div', 'varlabel', 'ترتيب القص:'));
    var chips = el('div', 'varchips');
    R.variants.forEach(function (vv, i) {
      var famName = vv.family === 'simple' ? 'مرتب' : 'اقتصادي';
      var chip = el('button', 'varchip' + (i === R.variant ? ' on' : ''), (i + 1) + ') ' + famName + ' — ' + vv.boards + ' لوح · هدر ' + n1(vv.wastePct) + '%');
      chip.type = 'button';
      chip.addEventListener('click', function () {
        setSetting('variant', i);
        renderResult();
      });
      chips.appendChild(chip);
    });
    vb.appendChild(chips);
    var nb = el('button', 'btn primary small', 'ترتيب آخر ◀');
    nb.type = 'button';
    nb.addEventListener('click', function () {
      setSetting('variant', (R.variant + 1) % R.variantCount);
      renderResult();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    vb.appendChild(nb);
    sec1.appendChild(vb);
  }

  var cmp = el('div', 'note-box');
  var neatV = null, tightV = null;
  R.variants.forEach(function (vv) { if (vv.family === 'simple' && !neatV) neatV = vv; if (vv.family !== 'simple' && !tightV) tightV = vv; });
  var cmpTxt = '<b>الترتيب مرتب أولًا:</b> القص بشرائح مستقيمة على المنشار، كل شريحة من طرف اللوح للطرف التاني.';
  if (neatV && tightV && tightV.boards < neatV.boards) {
    cmpTxt += '<br>الترتيب الاقتصادي بيوفّر ' + (neatV.boards - tightV.boards) + ' لوح (' + tightV.boards + ' بدل ' + neatV.boards + '، هدر ' + n1(tightV.wastePct) + '% بدل ' + n1(neatV.wastePct) + '%) بس القص فيه أدقّ وأبطأ — اختاره من الأزرار فوق إذا بدك توفّر لوح.';
  } else if (neatV && tightV) {
    cmpTxt += '<br>الترتيب الاقتصادي بنفس عدد الألواح (' + tightV.boards + ') — ما في داعي تدوّر عليه.';
  }
  cmpTxt += '<br>المخططات تحت محسوبة بـ<b>' + modeName + '</b>.';
  cmp.innerHTML = cmpTxt;
  sec1.appendChild(cmp);

  if (R.stockTaken && R.stockTaken.length) {
    var stkBox = el('div', 'note-box');
    stkBox.innerHTML = '<b>من المخزون (ما بتنقص):</b><br>' + R.stockTaken.map(function (x) {
      return x.qty + ' × ' + (x.name || 'قطعة') + ' ' + n1(x.L) + '×' + n1(x.W) + (x.color ? ' ' + esc(x.color) : '');
    }).join('<br>');
    var deduct = el('button', 'btn small', 'خصم من المخزون');
    deduct.type = 'button';
    deduct.style.marginTop = '8px';
    deduct.addEventListener('click', function () {
      var done = 0;
      R.stockTaken.forEach(function (x) {
        var it = invFind(x.L, x.W, x.thick, x.color);
        if (!it) return;
        var take = Math.min(it.qty, x.qty);
        it.qty -= take; done += take;
      });
      store.inv = (store.inv || []).filter(function (it) { return it.qty > 0; });
      job().pieces.forEach(function (p) { p.fromStock = 0; });
      save(); renderInv(); renderResult();
      toast('انخصم ' + done + ' قطعة من المخزون');
    });
    stkBox.appendChild(deduct);
    sec1.appendChild(stkBox);
  }
  var shop = shoppingList(R);
  if (shop.length) {
    var shBox = el('div', 'note-box');
    shBox.innerHTML = '<b>قائمة الألواح للشراء:</b><br>' + shop.map(function (x) {
      return boardsWord(x.boards) + ' ' + esc(x.color) + ' — ' + n1(x.thick) + ' مم' + (x.L ? ' — ' + n1(x.L) + '×' + n1(x.W) + ' سم' : '') + (x.name ? ' (' + esc(x.name) + ')' : '');
    }).join('<br>');
    sec1.appendChild(shBox);
  }
  if (R.leftoverUse && R.leftoverUse.length) {
    var lu = el('div', 'note-box');
    lu.innerHTML = '<b>من البقايا:</b> ' + R.leftoverUse.map(function (x) {
      return esc(x.color) + ' ' + n1(x.thick) + ' مم: ' + x.pieces + ' قطعة على ' + x.sheets + ' بقية';
    }).join(' · ') + ' — ما انحسب لها لوح جديد.';
    sec1.appendChild(lu);
  }
  if (R.backs.length) {
    var bsum = el('div', 'note-box');
    bsum.innerHTML = '<b>الظهر (3 مم):</b> ' + R.backs.map(function (g) {
      return g.boards + ' لوح · ' + g.count + ' قطعة · ' + n1(g.area) + ' م²';
    }).join(' · ') + ' — محسوب لحاله خارج ألواح 18 مم.';
    sec1.appendChild(bsum);
  }
  if (R.byThick.length > 1) {
    var tt = el('div', 'note-box');
    tt.innerHTML = '<b>حسب السماكة:</b> ' + R.byThick.map(function (t) {
      var w = t.usable ? Math.max(0, (1 - t.area / t.usable) * 100) : 0;
      var cols = R.groups.filter(function (g) { return n1(g.thick) === n1(t.thick); }).map(function (g) {
        return esc(g.color) + ' ' + g.boards;
      }).join(' · ');
      return 'سماكة ' + n1(t.thick) + ' مم: ' + t.boards + ' لوح · ' + t.pieces + ' قطعة · ' + n1(t.area) + ' م² · هدر ' + n1(w) + '%' + (cols ? '<br>&nbsp;&nbsp;' + cols : '');
    }).join('<br>') + '<br>الألواح الرقيقة (ظهر، قواطع درج) محسوبة لحالها، ما بتنخلط مع ألواح 18 مم.';
    sec1.appendChild(tt);
  }
  if (R.shortStock.length) {
    var sq = el('div', 'note-box warn');
    sq.innerHTML = '<b>المخزون ما بيكفي:</b><br>' + R.shortStock.map(esc).join('<br>');
    sec1.appendChild(sq);
  }
  if (S.oneSheet) {
    var one = el('div', 'note-box');
    var lines = R.groups.map(function (g) {
      var first = g.sheets[0] ? g.sheets[0].pieces.length : 0;
      return esc(g.color) + ': أول لوح يشيل ' + first + ' قطعة من ' + g.count + ' — الباقي بدو ' + Math.max(0, g.boards - 1) + ' لوح';
    });
    one.innerHTML = '<b>لوح واحد فقط (تجربة):</b><br>' + lines.join('<br>');
    sec1.appendChild(one);
  }
  R.groups.forEach(function (g) {
    if (g.freeBoards > g.boards) {
      var w = el('div', 'note-box warn');
      w.innerHTML = '<b>اتجاه العرق في «' + esc(g.color) + '»:</b> لو كان بدون قيد العرق كان يكفي ' + g.freeBoards + ' لوح، لكن العرق يرفعه إلى ' + g.boards + ' لوح. القطع اللي عرقها بطولها لازم تنقص بطول اللوح.';
      sec1.appendChild(w);
    }
  });
  out.appendChild(sec1);

  /* --- cutting list --- */
  var sec2 = el('div', 'doc-sec');
  sec2.appendChild(el('h3', null, '٢. قائمة القطع'));
  var tbl = el('table', 'cl');
  tbl.innerHTML = '<thead><tr><th>#</th><th>القطعة</th><th>الطول والعرض، سم</th><th>العدد</th><th>الحرف</th><th>العرق</th><th>المادة</th></tr></thead>';
  var tb = el('tbody');
  R.groups.forEach(function (g) {
    var head = el('tr', 'crow');
    var td = el('td', null, esc(g.color) + ' — ' + n1(g.thick) + ' مم — ' + g.boards + ' لوح · ' + n1(g.tape) + ' م حرف');
    td.colSpan = 7;
    head.appendChild(td); tb.appendChild(head);
    var rowNo = 0;
    g.pieces.forEach(function (p) {
      var tr = el('tr');
      tr.appendChild(el('td', 'numcell', String(++rowNo)));
      tr.appendChild(el('td', 'nm', esc(p.name || 'بدون اسم')));
      tr.appendChild(el('td', null, n1(p.L) + ' × ' + n1(p.W)));
      tr.appendChild(el('td', null, String(p.qty)));
      tr.appendChild(el('td', 'bandcell', bandLabel(p.edges)));
      tr.appendChild(el('td', null, p.grain === 'length' ? '↕ بالطول' : p.grain === 'width' ? '↔ بالعرض' : '★ حر'));
      tr.appendChild(el('td', null, n1(p.thick) + ' مم'));
      tb.appendChild(tr);
    });
  });
  tbl.appendChild(tb);
  sec2.appendChild(tbl);
  out.appendChild(sec2);

  /* --- edge map --- */
  var sec3 = el('div', 'doc-sec');
  sec3.appendChild(el('h3', null, '٣. خريطة الحرف'));
  var legend = el('div', 'note-box');
  legend.innerHTML = 'الخط الثقيل = حافة عليها حرف · الخط الخفيف = بدون حرف · ↕ / ↔ = اتجاه العرق';
  sec3.appendChild(legend);
  R.groups.forEach(function (g) {
    var gh = el('div', 'hint', '<b>' + esc(g.color) + ' — ' + n1(g.thick) + ' مم</b>');
    gh.style.marginTop = '10px';
    sec3.appendChild(gh);
    var grid = el('div', 'mapgrid');
    uniquePieces(g.pieces).forEach(function (u) {
      grid.appendChild(edgeItem(u));
    });
    sec3.appendChild(grid);
  });
  out.appendChild(sec3);

  /* --- nesting --- */
  var sec4 = el('div', 'doc-sec');
  sec4.appendChild(el('h3', null, '٤. توزيع القص على ألواح ' + S.sheetW + ' × ' + S.sheetH + ' سم'));
  var totalNote = el('div', 'settings-line');
  totalNote.innerHTML = 'عدد الألواح: <b>' + R.totalBoards + '</b> — ' + R.groups.map(function (g) {
    return '<b>' + boardsWord(g.boards) + ' ' + esc(g.color) + '</b>';
  }).join(' · ') + (R.byThick.length > 1 ? '<br>' + R.byThick.map(function (t) {
    return 'سماكة ' + n1(t.thick) + ' مم: ' + t.boards + ' لوح';
  }).join(' · ') : '');
  sec4.appendChild(totalNote);
  var zrow = el('div', 'zoomrow');
  zrow.appendChild(el('div', 'zoomlbl', 'تكبير الرسم'));
  var zout = el('button', 'zbtn', '−'); zout.type = 'button';
  var zin = el('button', 'zbtn', '+'); zin.type = 'button';
  var zval = el('div', 'zval', Math.round((parseFloat(S.drawZoom) || 1) * 100) + '%');
  var setZoom = function (v) {
    var jj = job();
    jj.settings.drawZoom = Math.max(0.7, Math.min(2.5, Math.round(v * 10) / 10));
    save(); renderResult();
  };
  zout.addEventListener('click', function () { setZoom((parseFloat(S.drawZoom) || 1) - 0.2); });
  zin.addEventListener('click', function () { setZoom((parseFloat(S.drawZoom) || 1) + 0.2); });
  zrow.appendChild(zout); zrow.appendChild(zval); zrow.appendChild(zin);
  sec4.appendChild(zrow);
  var boardNo = 0;
  R.groups.forEach(function (g) {
    var gh = el('div', 'hint', '<b>' + esc(g.color) + ' — ' + n1(g.thick) + ' مم</b> — ' + g.boards + ' لوح');
    gh.style.marginTop = '12px';
    sec4.appendChild(gh);
    g.sheets.forEach(function (s) {
      boardNo += 1;
      sec4.appendChild(sheetBlock(s, S, boardNo, g.color, j, g, R.colorCount, g.stock));
    });
  });
  out.appendChild(sec4);
  setTimeout(fitLabels, 30);

  /* --- labels --- */
  var secNo0 = 4;
  var labelItems = [];
  R.groups.forEach(function (g) {
    g.sheets.forEach(function (sh) {
      sh.pieces.forEach(function (pc) { labelItems.push({ num: pc.num, p: pc.p, color: g.color, thick: g.thick }); });
    });
  });
  if (labelItems.length) {
    secNo0++;
    var secL = el('div', 'doc-sec');
    secL.appendChild(el('h3', null, AR_NUM[secNo0] + '. ملصقات القطع'));
    secL.appendChild(el('div', 'settings-line', 'ملصق لكل قطعة: الرقم مثل ما هو على اللوح، الاسم والمقاس والحرف. اطبعها ولسّقها على القطع.'));
    var lg = el('div', 'labels');
    labelItems.sort(function (a, b) { return a.num - b.num; }).forEach(function (it) {
      var lb = el('div', 'lbl');
      lb.appendChild(el('div', 'lnum', String(it.num)));
      var body = el('div', 'lbody');
      body.appendChild(el('div', 'lname', esc(it.p.name || 'قطعة')));
      body.appendChild(el('div', 'ldim', n1(it.p.L) + ' × ' + n1(it.p.W) + ' سم'));
      body.appendChild(el('div', 'ledge', 'حرف: ' + bandLabel(it.p.edges)));
      body.appendChild(el('div', 'lcol', esc(it.color) + ' · ' + n1(it.thick) + ' مم' + (it.p.grain && it.p.grain !== 'none' ? ' · عرق ' + (it.p.grain === 'length' ? 'طول' : 'عرض') : '')));
      lb.appendChild(body);
      lg.appendChild(lb);
    });
    secL.appendChild(lg);
    out.appendChild(secL);
    var labelsNo = secNo0;
  }

  /* --- back panels --- */
  var secNo = (typeof labelsNo !== 'undefined' && labelsNo) ? labelsNo : 4;
  if (R.backs.length) {
    secNo++;
    var secB = el('div', 'doc-sec');
    secB.appendChild(el('h3', null, AR_NUM[secNo] + '. الظهر — 3 مم'));
    var bn = el('div', 'settings-line');
    bn.innerHTML = 'الظهر محسوب لحاله على لوح 3 مم: <b>' + R.backBoards + '</b> لوح — ما بينحسب مع ألواح 18 مم ولا بينخلط معها.';
    secB.appendChild(bn);
    var bt = el('table', 'cl');
    bt.innerHTML = '<thead><tr><th>القطعة</th><th>الطول والعرض، سم</th><th>العدد</th><th>المادة</th></tr></thead>';
    var btb = el('tbody');
    R.backs.forEach(function (g) {
      g.pieces.forEach(function (p) {
        var tr = el('tr');
        tr.appendChild(el('td', 'nm', esc(p.name || 'ظهر')));
        tr.appendChild(el('td', null, n1(p.L) + ' × ' + n1(p.W)));
        tr.appendChild(el('td', null, String(p.qty)));
        tr.appendChild(el('td', null, '3 مم'));
        btb.appendChild(tr);
      });
    });
    bt.appendChild(btb);
    secB.appendChild(bt);
    R.backs.forEach(function (g) {
      g.sheets.forEach(function (s2, i2) {
        secB.appendChild(sheetBlock(s2, S, i2 + 1, 'ظهر 3 مم', j, g, R.colorCount, g.stock));
      });
    });
    out.appendChild(secB);
  }

  /* --- hardware --- */
  var sec5 = el('div', 'doc-sec');
  sec5.appendChild(el('h3', null, AR_NUM[++secNo] + '. العتاد'));
  var any = j.hardware.filter(function (h) { return (h.name || '').trim(); });
  if (!any.length) {
    sec5.appendChild(el('div', 'empty', 'ما في عتاد مكتوب. تكتبه من تبويب «الإعدادات».'));
  } else {
    any.forEach(function (h) {
      var row = el('div', 'hwrow');
      row.appendChild(el('div', 'n', esc(h.name)));
      row.appendChild(el('div', 'q', h.qty ? n1(h.qty) : '—'));
      sec5.appendChild(row);
    });
  }
  out.appendChild(sec5);

  /* --- notes --- */
  var sec6 = el('div', 'doc-sec');
  sec6.appendChild(el('h3', null, AR_NUM[++secNo] + '. ملاحظات'));
  var ul = el('ul', 'doc-notes');
  var notes = [
    'القياسات بالسنتيمتر، وكل قص يأخذ سماكة المنشار ' + S.kerf + ' مم.',
    'مساحة التنظيف ' + n1(S.trim) + ' سم من كل حافة، فالقطع ما توصل لحرف اللوح.',
    'الحرف على نفس لون التشطيب، والقطع اللي عليها «بلا» عرق تنقص بأي اتجاه.',
    'الألواح مفصولة حسب اللون — لا تُخلط ألواح ألوان مختلفة في نفس التوزيع.'
  ];
  if (R.groups.some(function (g) { return g.freeBoards > g.boards; })) {
    notes.push('العرق زاد عدد الألواح في بعض الألوان — راجع الملاحظة الحمراء فوق.');
  }
  notes.forEach(function (t) { ul.appendChild(el('li', null, t)); });
  sec6.appendChild(ul);
  var close = el('div', 'doc-sub');
  close.style.marginTop = '14px';
  close.textContent = 'منير ديكور — ورشة الأثاث والديكور';
  sec6.appendChild(close);
  out.appendChild(sec6);
  out.appendChild(exportCard(false));
}

function cell(k, v, unit) {
  var c = el('div', 'cell');
  c.appendChild(el('div', 'k', k));
  c.appendChild(el('div', 'v', n1(v) + ' <small>' + unit + '</small>'));
  return c;
}

function uniquePieces(pieces) {
  var map = {}, out = [];
  pieces.forEach(function (p) {
    var key = [p.name || '', p.L, p.W, p.grain || 'none',
      EDGE_ORDER.map(function (k) { return p.edges && p.edges[k] ? 1 : 0; }).join('')].join('|');
    if (!map[key]) { map[key] = Object.assign({}, p, { qty: 0 }); out.push(map[key]); }
    map[key].qty += p.qty;
  });
  return out;
}

function edgeItem(p) {
  var it = el('div', 'mitem');
  it.appendChild(el('div', 'mtitle', esc(p.name || 'قطعة')));
  var maxSide = Math.max(p.L, p.W);
  var bw = Math.max(34, Math.round(104 * p.W / maxSide));
  var bh = Math.max(34, Math.round(104 * p.L / maxSide));
  var d = el('div', 'mdraw');
  d.style.width = bw + 'px';
  d.style.height = bh + 'px';
  EDGE_ORDER.forEach(function (k) {
    if (p.edges && p.edges[k]) d.appendChild(el('div', 'bd ' + k.charAt(0)));
  });
  if (p.grain && p.grain !== 'none') {
    d.appendChild(el('div', 'grain', p.grain === 'length' ? '↕' : '↔'));
  }
  it.appendChild(d);
  it.appendChild(el('div', 'mdim', n1(p.L) + ' × ' + n1(p.W) + ' سم'));
  it.appendChild(el('div', 'mqty', 'العدد ' + p.qty + ' · حرف: ' + bandLabel(p.edges)));
  return it;
}

function sheetReason(s, S, group, colorCount) {
  if (s.wastePct < 30) return '';
  var uw = s.uw, uh = s.uh;
  var big = s.pieces.some(function (p) { return p.w * p.h > 0.35 * uw * uh; });
  if (big) return 'في قطعة كبيرة ما بتتقاسم اللوح مع غيرها.';
  var grain = (group.pieces || []).some(function (p) { return p.grain && p.grain !== 'none'; });
  if (grain) return 'قيد العرق: القطع ما بتدور، فما لقينا قطعة تناسب الفراغ.';
  if (colorCount > 1) return 'اللون مفصول: كل لون على ألواحه، وما بقي قطعة من نفس اللون تنزل بالفراغ.';
  return 'ما بقي قطعة بمقاس يناسب الفراغ.';
}

var SIZE_COLORS = ['#ffe08a', '#a8d5a2', '#f6a6a6', '#9ec9f0', '#c9b3ea', '#ffc08a', '#8fd6cc', '#d6e07a', '#f4a6cf', '#c9b48a', '#b8c4f0', '#ffd0b0'];

function contrastInk(hex) {
  try {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? '#1f1a12' : '#ffffff';
  } catch (e) { return '#1f1a12'; }
}

function colorHex(name) {
  var n = String(name || '').trim();
  if (!n) return '#fbf7ee';
  var map = [
    [/هلو|بيج|cream|beige/i, '#f6ecd2'],
    [/أبيض|ابيض|white/i, '#fbfbf7'],
    [/أزرق|ازرق|blue/i, '#dbe8f5'],
    [/أخضر|اخضر|green/i, '#dcecd9'],
    [/أحمر|احمر|red/i, '#f6dcd9'],
    [/رمادي|gray|grey/i, '#e6e6e3'],
    [/بني|wood|brown/i, '#e8d6bd'],
    [/أسود|اسود|black/i, '#d9d9d6'],
    [/أصفر|اصفر|yellow/i, '#f8efc4'],
    [/وردي|pink/i, '#f8dde6'],
    [/بنفسج|purple/i, '#e6dcf4']
  ];
  for (var i = 0; i < map.length; i++) if (map[i][0].test(n)) return map[i][1];
  var h = 0;
  for (var k = 0; k < n.length; k++) h = (h * 31 + n.charCodeAt(k)) % 360;
  return 'hsl(' + h + ', 42%, 88%)';
}

function fitLabels() {
  var spans = document.querySelectorAll('.sheet .p span');
  Array.prototype.forEach.call(spans, function (sp) {
    sp.style.transform = '';
    var host = sp.parentNode;
    var availW = host.clientWidth - 3;
    var availH = host.clientHeight - 2;
    var w = sp.scrollWidth || 1;
    var h = sp.scrollHeight || 1;
    var k = Math.min(1, availW / w, availH / h);
    if (k < 1) sp.style.transform = 'scale(' + Math.max(0.45, k) + ')';
  });
}

function sheetBlock(s, S, index, color, j, group, colorCount, stock) {
  var wrap = el('div', 'sheetwrap');
  var stk = stock || { L: S.sheetW, W: S.sheetH };
  var sn = el('div', 'sname');
  var chip = el('span', 'scolor');
  chip.style.background = colorHex(color);
  sn.appendChild(chip);
  var bname = (stk.name || '').trim();
  sn.appendChild(document.createTextNode('لوح ' + index + (bname ? ' — ' + esc(bname) : ' — ' + esc(color)) + ' — ' + stk.L + '×' + stk.W + ' سم'));
  var ckey = n1((group && group.thick) || S.thick) + '|' + ((group && group.color) || color || '') + '|' + index;
  var isCut = !!(j && j.cut && j.cut[ckey]);
  var tick = el('button', 'cutbtn' + (isCut ? ' on' : ''), isCut ? 'تم القص ✓' : 'تم القص');
  tick.type = 'button';
  sn.appendChild(tick);
  var badge = null;
  if (isCut) { wrap.classList.add('board-done'); }
  tick.addEventListener('click', function () {
    var jj = job();
    if (!jj.cut) jj.cut = {};
    if (jj.cut[ckey]) delete jj.cut[ckey]; else jj.cut[ckey] = Date.now();
    save();
    var on = !!jj.cut[ckey];
    tick.className = 'cutbtn' + (on ? ' on' : '');
    tick.textContent = on ? 'تم القص ✓' : 'تم القص';
    wrap.classList.toggle('board-done', on);
    if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
    badge = null;
    if (on) { badge = el('div', 'cutbadge', 'تم القص ✓'); wrap.appendChild(badge); }
  });
  wrap.appendChild(sn);
  if (isCut) { badge = el('div', 'cutbadge', 'تم القص ✓'); wrap.appendChild(badge); }
  var zoom = Math.max(0.7, Math.min(2.5, parseFloat(S.drawZoom) || 1));
  var sh = el('div', 'sheet');
  sh.style.background = colorHex(color);
  var bw = Math.round(316 * zoom);
  sh.style.width = bw + 'px';
  sh.style.maxWidth = 'none';
  sh.style.height = Math.round(bw * (stk.W / stk.L)) + 'px';
  sh.style.paddingBottom = '0';
  var sheetRow = el('div', 'sheetrow');
  sheetRow.appendChild(el('div', 'dimleft', n1(stk.W) + ' سم'));
  wrap.appendChild(el('div', 'dimtop', n1(stk.L) + ' سم'));
  var inner = el('div', 'sheetinner');
  inner.style.fontSize = (Math.round(9.5 * zoom * 10) / 10) + 'px';
  sh.appendChild(inner);
  var W = stk.L, H = stk.W;
  function pct(v, total) { return (v / total * 100) + '%'; }

  var sizeMap = {}, sizeIdx = 0;
  ((group && group.pieces) || []).forEach(function (pp) {
    var k = n1(pp.L) + 'x' + n1(pp.W);
    if (!(k in sizeMap)) { sizeMap[k] = sizeIdx++; }
  });

  s.pieces.forEach(function (pc, i) {
    var d = el('div', 'p');
    var sk = pc.p ? (n1(pc.p.L) + 'x' + n1(pc.p.W)) : '';
    var pieceBg = null;
    if (sk && sk in sizeMap) { pieceBg = SIZE_COLORS[sizeMap[sk] % SIZE_COLORS.length]; d.style.background = pieceBg; d.style.color = contrastInk(pieceBg); }
    d.style.left = pct(pc.x, W);
    d.style.top = pct(pc.y, H);
    d.style.width = pct(pc.w, W);
    d.style.height = pct(pc.h, H);
    if (S.labels !== false) {
      var nm = pc.p && pc.p.name ? pc.p.name : '';
      var dim = n1(pc.p ? pc.p.L : pc.w) + '×' + n1(pc.p ? pc.p.W : pc.h);
      var gdir = pc.p ? (pc.p.grain === 'length' ? '↕' : pc.p.grain === 'width' ? '↔' : '★') : '';
      if (pc.w >= 14 && pc.h >= 11) {
        d.appendChild(el('span', 'plabel', '<b>' + pc.num + '</b>' + (nm ? ' ' + esc(nm) : '') + (gdir ? '<em class="dir">' + gdir + '</em>' : '') + '<i>' + dim + '</i>'));
      } else if (pc.w >= 7 && pc.h >= 4.5) {
        d.appendChild(el('span', 'plabel small', (gdir ? '<em class="dir">' + gdir + '</em>' : '') + '<i>' + dim + '</i>'));
      } else {
        d.appendChild(el('span', 'plabel tiny', '<i>' + dim + '</i>'));
      }
    } else if (pc.w > 7 && pc.h > 4) {
      d.appendChild(el('span', null, String(pc.num)));
    }
    inner.appendChild(d);
  });

  // offcut
  var off = null;
  if (s.bestFree && s.bestFree.w > 4 && s.bestFree.h > 4) off = s.bestFree;
  else if (s.usedH != null) {
    var uh = s.uh, y = s.trim + s.usedH;
    var h = uh - s.usedH;
    if (h > 3) off = { x: s.trim, y: y, w: s.uw, h: h };
  }
  if (off) {
    var o = el('div', 'off');
    o.style.left = pct(off.x, W);
    o.style.top = pct(off.y, H);
    o.style.width = pct(off.w, W);
    o.style.height = pct(off.h, H);
    if (off.w > 12 && off.h > 6) {
      o.appendChild(el('span', 'offlbl', '<i>' + n1(off.w) + '×' + n1(off.h) + '</i>'));
    }
    inner.appendChild(o);
  }
  sheetRow.appendChild(sh);
  wrap.appendChild(sheetRow);
  var note = el('div', 'offnote');
  var usedM2 = (s.used || 0) / 10000;
  var areaM2 = ((s.uw || 0) * (s.uh || 0)) / 10000;
  note.innerHTML = (off ? ('الباقي: ' + n1(off.w) + ' × ' + n1(off.h) + ' سم · ') : '') +
    'المستخدم ' + n1(usedM2) + ' من ' + n1(areaM2) + ' م² — هدر ' + n1(s.wastePct || 0) + '%';
  wrap.appendChild(note);
  var why = sheetReason(s, S, group || { pieces: [] }, colorCount || 1);
  if (why) {
    var w2 = el('div', 'note-box warn');
    w2.style.marginTop = '4px';
    w2.textContent = why;
    wrap.appendChild(w2);
  }

  if (s.strips && s.strips.length) {
    var steps = el('div', 'steps');
    var n = 0;
    var html = '<b>خطوات القص على هذا اللوح:</b><br>' +
      '<span class="stepnote">ابدأ من طرف اللوح. كل شريحة بتفصل عن اللي بعدها، وبعدها بتقص قطع الشريحة.</span><br>';
    s.strips.filter(function (st) { return st.items.length; }).forEach(function (st) {
      n += 1;
      html += '<b>' + n + ')</b> قِس ' + n1(st.h) + ' سم على جهة الطول (' + n1(stk.W) + ' سم) وارسم خط بعرض اللوح كامل، واقصص الشريحة.<br>';
      var parts = {}, order = [];
      st.items.forEach(function (o) {
        var k = n1(o.w);
        if (!(k in parts)) { parts[k] = 0; order.push(k); }
        parts[k] += 1;
      });
      var txt = order.map(function (k) { return (parts[k] > 1 ? parts[k] + ' × ' : '') + k; }).join(' · ');
      n += 1;
      html += '<b>' + n + ')</b> من هالشريحة اقصص: ' + txt + ' سم (المجموع ' + n1(st.usedW ? st.usedW - (S.kerf / 10) : 0) + ' سم).<br>';
      var tail = (s.uw || 0) - (st.usedW - (S.kerf / 10));
      if (tail > 3) html += '<span class="stepnote">باقي بالشريحة ' + n1(tail) + ' × ' + n1(st.h) + ' سم — خليه بالبقايا.</span><br>';
    });
    steps.innerHTML = html;
    wrap.appendChild(steps);
  }
  return wrap;
}

/* ================= export ================= */
function capture() {
  var node = $('resultOut');
  var blocks = Array.prototype.map.call(node.children, function (c) {
    return { top: c.offsetTop, bottom: c.offsetTop + c.offsetHeight };
  });
  document.body.classList.add('capture');
  return html2canvas(node, { backgroundColor: '#fffdf8', scale: 2, logging: false })
    .then(function (c) {
      document.body.classList.remove('capture');
      var k = c.width / node.offsetWidth;
      return { canvas: c, blocks: blocks, k: k };
    }, function (err) {
      document.body.classList.remove('capture');
      throw err;
    });
}

function fileName(ext) {
  var d = new Date();
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  // أسماء ملفات لاتينية: كروم يتجاهل الاسم العربي أحيانًا ويحفظ الملف باسم download
  return 'najjar-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.' + ext;
}

function downloadBlob(blob, name) {
  if (window.AndroidSave && window.AndroidSave.save) {
    try {
      var reader = new FileReader();
      reader.onloadend = function () {
        try {
          var b64 = String(reader.result).split(',')[1];
          var res = window.AndroidSave.save(b64, name, blob.type || 'application/octet-stream');
          toast(res === 'ok' ? 'انحفظ بالتنزيلات' : 'ما زبط الحفظ');
        } catch (e) { toast('ما زبط الحفظ'); }
      };
      reader.readAsDataURL(blob);
    } catch (e) { toast('ما زبط الحفظ'); }
    return;
  }
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
}

function backupAll() {
  var data = { app: 'najjar', kind: 'backup', v: 1, at: Date.now(), theme: store.theme || 'brown', jobs: store.jobs, colors: store.colors, names: store.names };
  var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  downloadBlob(blob, fileName('json'));
  toast('انحفظت نسخة من ' + store.jobs.length + ' وظيفة');
}

function restoreAll(txt) {
  var d;
  try { d = JSON.parse(txt); } catch (e) { toast('الملف مو نسخة صحيحة'); return false; }
  if (!d || !Array.isArray(d.jobs) || !d.jobs.length) { toast('الملف ما فيه وظائف'); return false; }
  var ids = {};
  store.jobs.forEach(function (j) { ids[j.id] = 1; });
  var added = 0;
  d.jobs.forEach(function (j) {
    if (!j || !j.id) return;
    if (ids[j.id]) { j.id = uid(); (j.pieces || []).forEach(function (p) { p.id = uid(); }); }
    ids[j.id] = 1;
    if (!Array.isArray(j.pieces)) j.pieces = [];
    if (!Array.isArray(j.backs)) j.backs = [];
    if (!Array.isArray(j.leftovers)) j.leftovers = [];
    if (!Array.isArray(j.stocks) || !j.stocks.length) j.stocks = [{ id: uid(), L: 210, W: 280, qty: 10 }];
    if (!j.settings) j.settings = Object.assign({}, DEFAULTS);
    if (!Array.isArray(j.hardware)) j.hardware = defaultHardware();
    store.jobs.push(j);
    added++;
  });
  if (d.colors) d.colors.forEach(function (c) { if (store.colors.indexOf(c) < 0) store.colors.push(c); });
  if (d.names) d.names.forEach(function (c) { if (store.names.indexOf(c) < 0) store.names.push(c); });
  save(); renderAll();
  toast('انرجعت ' + added + ' وظيفة');
  return true;
}

function saveImage() {
  toast('جاري تجهيز الصورة…');
  capture().then(function (r) {
    r.canvas.toBlob(function (b) {
      downloadBlob(b, fileName('png'));
      toast('نُزّلت الصورة');
    }, 'image/png');
  }).catch(function () { toast('ما زبطت الصورة، جرّب مرة ثانية'); });
}

function b64ToBytes(b64) {
  var bin = atob(b64);
  var arr = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

function jobPayload() {
  var j = job();
  var slim = {
    name: j.name || '',
    settings: j.settings || {},
    stocks: (j.stocks || []).map(function (s) { return { name: s.name || '', L: s.L, W: s.W, qty: s.qty, color: s.color || '' }; }),
    pieces: (j.pieces || []).map(function (p) {
      return { name: p.name || '', L: p.L, W: p.W, qty: p.qty, thick: p.thick, color: p.color || '', grain: p.grain || 'none', edges: p.edges || {}, on: p.on !== false };
    }),
    backs: (j.backs || []).map(function (b) { return { L: b.L, W: b.W, qty: b.qty, color: b.color || '' }; }),
    leftovers: (j.leftovers || []).map(function (l) { return { L: l.L, W: l.W, qty: l.qty, thick: l.thick, color: l.color || '' }; }),
    hardware: (j.hardware || []).map(function (h) { return { name: h.name, qty: h.qty }; })
  };
  var txt = JSON.stringify({ app: 'najjar', v: 1, job: slim });
  return btoa(unescape(encodeURIComponent(txt)));
}

function importFromText(txt) {
  var m = txt && txt.match(/%NAJJAR1:([A-Za-z0-9+/=]+)/);
  if (!m) return false;
  var data;
  try { data = JSON.parse(decodeURIComponent(escape(atob(m[1])))); } catch (e) { return false; }
  if (!data || !data.job) return false;
  var src = data.job;
  var nj = makeJob(src.name || 'وظيفة مستوردة');
  nj.settings = Object.assign({}, DEFAULTS, src.settings || {});
  nj.stocks = (src.stocks && src.stocks.length ? src.stocks : [{ L: 210, W: 280, qty: 10 }]).map(function (s) {
    return { id: uid(), name: s.name || '', L: s.L, W: s.W, qty: s.qty, color: s.color || '' };
  });
  nj.pieces = (src.pieces || []).map(function (p) {
    return { id: uid(), name: p.name || '', L: p.L, W: p.W, qty: p.qty, thick: p.thick || nj.settings.thick,
      color: p.color || '', grain: p.grain || 'none', edges: p.edges || { front: false, back: false, left: false, right: false }, on: true };
  });
  nj.backs = (src.backs || []).map(function (b) { return { id: uid(), L: b.L, W: b.W, qty: b.qty, color: b.color || '' }; });
  nj.leftovers = (src.leftovers || []).map(function (l) { return { id: uid(), L: l.L, W: l.W, qty: l.qty, thick: l.thick, color: l.color || '' }; });
  if (src.hardware && src.hardware.length) nj.hardware = src.hardware.map(function (h) { return { id: uid(), name: h.name, qty: h.qty }; });
  store.jobs.push(nj);
  store.activeId = nj.id;
  save(); renderAll(); showTab('pieces');
  return true;
}

function makePDF(pages) {
  var enc = new TextEncoder();
  var out = [], total = 0;
  function w(x) {
    var b = (x instanceof Uint8Array) ? x : enc.encode(x);
    out.push(b); total += b.length;
  }
  w('%PDF-1.4\n');
  try { w('%NAJJAR1:' + jobPayload() + '\n'); } catch (e) {}
  var offsets = [];
  var objNum = 0;
  var ids = { catalog: ++objNum, pages: ++objNum };
  var pageIds = [];
  pages.forEach(function () {
    pageIds.push({ page: ++objNum, content: ++objNum, image: ++objNum });
  });
  function obj(n, body) { offsets[n] = total; w(n + ' 0 obj\n' + body + '\nendobj\n'); }

  obj(ids.catalog, '<< /Type /Catalog /Pages ' + ids.pages + ' 0 R >>');
  obj(ids.pages, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' +
    pageIds.map(function (p) { return p.page + ' 0 R'; }).join(' ') + '] >>');

  pages.forEach(function (pg, i) {
    var p = pageIds[i];
    var content = 'q\n' + pg.dw + ' 0 0 ' + pg.dh + ' ' + pg.dx + ' ' + pg.dy + ' cm\n/Im0 Do\nQ\n';
    obj(p.page, '<< /Type /Page /Parent ' + ids.pages + ' 0 R /MediaBox [0 0 595.28 841.89] ' +
      '/Resources << /XObject << /Im0 ' + p.image + ' 0 R >> >> /Contents ' + p.content + ' 0 R >>');
    obj(p.content, '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
    offsets[p.image] = total;
    w(p.image + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + pg.pw + ' /Height ' + pg.ph +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpeg.length + ' >>\nstream\n');
    w(pg.jpeg);
    w('\nendstream\nendobj\n');
  });

  var xref = total;
  var maxObj = objNum + 1;
  var x = 'xref\n0 ' + maxObj + '\n0000000000 65535 f \n';
  for (var n = 1; n < maxObj; n++) {
    x += String(offsets[n] || 0).padStart(10, '0') + ' 00000 n \n';
  }
  x += 'trailer\n<< /Size ' + maxObj + ' /Root ' + ids.catalog + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  w(x);
  return new Blob(out, { type: 'application/pdf' });
}

function savePDF() {
  toast('جاري تجهيز الـ PDF…');
  capture().then(function (r) {
    var c = r.canvas;
    var M = 24, pageW = 595.28, pageH = 841.89;
    var imgW = pageW - M * 2;
    var scale = imgW / c.width;              // px → pt
    var sliceH = Math.floor((pageH - M * 2) / scale);
    var bounds = r.blocks.map(function (b) { return { top: Math.round(b.top * r.k), bottom: Math.round(b.bottom * r.k) }; })
      .filter(function (b) { return b.bottom > b.top; });
    var pages = [];
    var y0 = 0;
    while (y0 < c.height) {
      var limit = Math.min(y0 + sliceH, c.height);
      var y1 = limit;
      if (limit < c.height) {
        // snap to a block boundary when one sits inside the lower 45% of the page
        var cand = 0;
        bounds.forEach(function (b) {
          if (b.bottom > y0 + sliceH * 0.45 && b.bottom <= limit) cand = Math.max(cand, b.bottom);
        });
        if (cand) y1 = cand;
      }
      var h = y1 - y0;
      if (h <= 0) break;
      var tmp = document.createElement('canvas');
      tmp.width = c.width; tmp.height = h;
      var ctx = tmp.getContext('2d');
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(c, 0, y0, c.width, h, 0, 0, c.width, h);
      var b64 = tmp.toDataURL('image/jpeg', 0.92).split(',')[1];
      pages.push({
        jpeg: b64ToBytes(b64), pw: tmp.width, ph: tmp.height,
        dw: imgW, dh: h * scale, dx: M, dy: pageH - M - h * scale
      });
      y0 = y1;
    }
    var blob = makePDF(pages);
    downloadBlob(blob, fileName('pdf'));
    toast('نُزّل الـ PDF (' + pages.length + ' صفحة)');
  }).catch(function (e) {
    console.error(e);
    toast('ما زبط الـ PDF، جرّب مرة ثانية');
  });
}

function shareResult() {
  toast('جاري التجهيز…');
  capture().then(function (r) {
    r.canvas.toBlob(function (b) {
      var f = new File([b], fileName('png'), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], title: 'قائمة القطع' }).catch(function () {});
      } else {
        downloadBlob(b, fileName('png'));
        toast('المشاركة مو مدعومة — نُزّلت الصورة');
      }
    }, 'image/png');
  }).catch(function () { toast('ما زبطت المشاركة'); });
}


/* ================= update + demo ================= */
function updateUrl() {
  var base = location.pathname.indexOf('/muneer-cutlist') >= 0
    ? location.origin + '/muneer-cutlist/'
    : 'https://amtv-player.github.io/muneer-cutlist/';
  return base;
}

function showUpdateBar(v) {
  var bar = $('updBar');
  if (!bar) return;
  bar.style.display = 'flex';
  bar.setAttribute('data-v', v);
  var btn = $('updGo');
  if (btn) btn.onclick = function () {
    var u = updateUrl() + 'get.html#auto';
    if (window.AndroidSave && window.AndroidSave.openUrl) { try { AndroidSave.openUrl(u); return; } catch (e) {} }
    location.href = u;
  };
  var x = $('updX');
  if (x) x.onclick = function () { bar.style.display = 'none'; try { localStorage.setItem('updSkip', v); } catch (e) {} };
}

function checkUpdate() {
  var url = updateUrl() + 'version.json?_=' + Date.now();
  var apply = function (txt) {
    window.__updDone = true;
    var d = null;
    try { d = JSON.parse(txt); } catch (e) { return; }
    var v = parseInt(d && d.v, 10);
    if (!(v > APP_VERSION)) return;
    var inApp = !!(window.AndroidSave && window.AndroidSave.openUrl);
    var skipped = 0;
    try { skipped = parseInt(localStorage.getItem('updSkip') || '0', 10); } catch (e) {}
    if (inApp) { if (skipped !== v) showUpdateBar(v); return; }
    if (sessionStorage.getItem('upd' + v)) return;
    sessionStorage.setItem('upd' + v, '1');
    try { store.draft = draft; save(); } catch (e) {}
    var done = function () { location.reload(); };
    if (window.caches && caches.keys) {
      caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return caches.delete(k); }));
      }).then(done).catch(done);
    } else done();
  };
  var viaFetch = function () {
    try { fetch(url, { cache: 'no-store' }).then(function (r) { return r.text(); }).then(apply).catch(function () {}); } catch (e) {}
  };
  window.__najjarUpd = apply;
  try {
    if (window.AndroidSave && window.AndroidSave.fetchJson) {
      AndroidSave.fetchJson(url, '__najjarUpd');
      setTimeout(function () { if (!window.__updDone) viaFetch(); }, 4000);
      return;
    }
    if (window.AndroidSave && window.AndroidSave.getJson) {
      var txt = AndroidSave.getJson(url);
      if (txt) { apply(txt); return; }
    }
    viaFetch();
  } catch (e) { viaFetch(); }
}

function registerSW() {
  try {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  } catch (e) {}
}

function seedDemo() {
  var j = job();
  j.name = 'خزانة غرفة نوم — مثال';
  j.settings = { sheetW: 210, sheetH: 280, thick: 18, kerf: 3, trim: 1, mode: 'simple' };
  var E = function (f, b, l, r) { return { front: !!f, back: !!b, left: !!l, right: !!r }; };
  var P = function (name, L, W, qty, edges, grain, thick) {
    return { id: uid(), name: name, L: L, W: W, qty: qty, thick: thick || 18, color: 'هلو ياس', grain: grain || 'length', edges: edges };
  };
  j.pieces = [
    P('جنب يمين', 200, 50, 1, E(1, 0, 0, 1)),
    P('جنب شمال', 200, 50, 1, E(1, 0, 1, 0)),
    P('سقف', 196.4, 50, 1, E(1, 1, 0, 0)),
    P('أرضية', 196.4, 50, 1, E(1, 1, 0, 0)),
    P('رف علوي متواصل', 196.4, 50, 1, E(1, 1, 0, 0)),
    P('قاطع راسي', 176.6, 50, 3, E(1, 1, 0, 0)),
    P('قاع درج', 48, 44.5, 2, E(0, 0, 0, 0), 'none', 8),
    P('رفوف عمود 2', 43.4, 50, 5, E(1, 0, 0, 0), 'width'),
    P('رفوف عمود 3', 43.4, 50, 5, E(1, 0, 0, 0), 'width'),
    P('وجه درج', 51.1, 19.7, 2, E(1, 1, 1, 1), 'none')
  ];
  j.backs = [
    { id: uid(), L: 200, W: 200, qty: 1 },
    { id: uid(), L: 98, W: 200, qty: 2 }
  ];
  j.hardware = [
    { id: uid(), name: 'قضبان (قضيب تعليق)', qty: 2 },
    { id: uid(), name: 'حمالات', qty: 6 },
    { id: uid(), name: 'مجاري', qty: 4 },
    { id: uid(), name: 'مفصلات', qty: 4 },
    { id: uid(), name: 'مقابض', qty: 2 }
  ];
  if (store.colors.indexOf('هلو ياس') < 0) store.colors.push('هلو ياس');
  save();
}

/* ================= init ================= */
function renderSheetBox() {
  var j = job(), st = (j.stocks && j.stocks[0]) || { L: 280, W: 210 };
  var l = $('szL'), w = $('szW');
  if (!l || !w) return;
  if (document.activeElement !== l) l.value = st.L;
  if (document.activeElement !== w) w.value = st.W;
  Array.prototype.forEach.call(document.querySelectorAll('#szPresets button'), function (b) {
    var p = (b.getAttribute('data-sz') || '').split(',');
    b.classList.toggle('on', parseFloat(p[0]) === st.L && parseFloat(p[1]) === st.W);
  });
}

function setSheetSize(L, W) {
  if (!(L > 0) || !(W > 0)) { toast('اكتب طول وعرض اللوح'); return; }
  var j = job();
  if (!Array.isArray(j.stocks) || !j.stocks.length) j.stocks = [{ id: uid(), L: L, W: W, qty: 10 }];
  j.stocks[0].L = L; j.stocks[0].W = W;
  j.settings.sheetW = L; j.settings.sheetH = W;
  save(); renderSheetBox(); renderHeader();
  if (currentTab === 'result') renderResult();
}

function renderBoards() {
  var j = job(), box = $('boardRows');
  if (!box) return;
  if (!Array.isArray(j.stocks) || !j.stocks.length) j.stocks = [{ id: uid(), L: j.settings.sheetW || 210, W: j.settings.sheetH || 280, qty: 10, color: '' }];
  box.innerHTML = '';
  j.stocks.forEach(function (st, idx) {
    var row = el('div', 'brow');
    var mk = function (val, ph, numeric, step) {
      var i = el('input'); i.type = numeric ? 'number' : 'text';
      if (numeric) { i.inputMode = 'decimal'; i.step = step || '0.1'; i.min = '1'; }
      i.value = val === undefined || val === null ? '' : val;
      if (ph) i.placeholder = ph;
      return i;
    };
    var N = mk(st.name || '', 'اسم اللوح', false);
    var L = mk(st.L), W = mk(st.W), C = mk(st.color || '', 'اللون', false), Q = mk(st.qty, '1', true, '1');
    Q.step = '1'; Q.min = '1';
    var commit = function () {
      var l = num(L.value), w = num(W.value), q = Math.round(num(Q.value));
      if (!(l > 0) || !(w > 0)) { toast('اكتب طول وعرض اللوح'); return; }
      st.L = l; st.W = w; st.qty = q > 0 ? q : 1; st.color = (C.value || '').trim(); st.name = (N.value || '').trim();
      if (idx === 0) { j.settings.sheetW = l; j.settings.sheetH = w; }
      save(); renderHeader(); renderBoards(); renderGrid();
      if (currentTab === 'result') renderResult();
    };
    [N, L, W, C, Q].forEach(function (i) { i.addEventListener('change', commit); });
    var del = el('button', 'bx', '✕'); del.type = 'button';
    del.addEventListener('click', function () {
      if (j.stocks.length < 2) { toast('خلي لوح واحد على الأقل'); return; }
      j.stocks = j.stocks.filter(function (x) { return x.id !== st.id; });
      save(); renderBoards(); renderHeader();
      if (currentTab === 'result') renderResult();
    });
    row.appendChild(N); row.appendChild(L); row.appendChild(W); row.appendChild(C); row.appendChild(Q); row.appendChild(del);
    box.appendChild(row);
  });
  Array.prototype.forEach.call(document.querySelectorAll('#szPresets button'), function (b) {
    var p = (b.getAttribute('data-sz') || '').split(',');
    var s0 = j.stocks[0] || {};
    b.classList.toggle('on', parseFloat(p[0]) === s0.L && parseFloat(p[1]) === s0.W);
  });
}

var BOARD_COLORS = ['بني', 'أبيض', 'كريم', 'أسود'];

function addBoardColor(c) {
  var j = job(), s0 = j.stocks[0] || { L: 210, W: 280 };
  j.stocks.push({ id: uid(), L: s0.L, W: s0.W, qty: 1, color: c });
  if (c && store.colors.indexOf(c) < 0) store.colors.push(c);
  save(); renderBoards(); renderHeader(); renderColorChips();
  toast('لوح ' + c);
}

function renderColorChips() {
  var box = $('colorChips');
  if (!box) return;
  box.innerHTML = '';
  var seen = {};
  var list = BOARD_COLORS.concat((store.colors || []).filter(function (c) {
    return c && BOARD_COLORS.indexOf(c) < 0;
  }));
  list.forEach(function (c) {
    if (seen[c]) return;
    seen[c] = 1;
    var b = el('button', 'cchip', c);
    b.type = 'button';
    b.style.background = colorHex(c);
    b.addEventListener('click', function () { addBoardColor(c); });
    box.appendChild(b);
  });
  var add = el('button', 'cchip cadd', '+ لون');
  add.type = 'button';
  add.addEventListener('click', function () {
    var row = $('colorNewRow');
    if (row) row.style.display = row.style.display === 'none' ? 'flex' : 'none';
  });
  box.appendChild(add);
  var row = $('colorNewRow');
  if (!row) {
    row = el('div', 'colornew');
    row.id = 'colorNewRow';
    var inp = el('input');
    inp.type = 'text';
    inp.id = 'colorNewName';
    inp.placeholder = 'اسم لونك: جوزي، رمادي…';
    var ok = el('button', 'btn', 'أضف');
    ok.type = 'button';
    var commit = function () {
      var v = (inp.value || '').trim();
      if (!v) return;
      addBoardColor(v);
      inp.value = '';
      row.style.display = 'none';
    };
    ok.addEventListener('click', commit);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    row.appendChild(inp); row.appendChild(ok);
    row.style.display = 'none';
    box.parentNode.insertBefore(row, box.nextSibling);
  }
}

function renderAll() {
  renderHeader();
  renderPieces();
  renderBacks();
  renderSettings();
  renderDatalists();
  renderBoards();
  renderColorChips();
  if (currentTab === 'result') renderResult();
  if (currentTab === 'jobs') renderJobs();
}

function init() {
  load();
  try { applyTheme(store.theme || 'brown'); } catch (e0) {}
  var isDemo = false;
  try {
    var q = location.search;
    isDemo = q.indexOf('demo=1') >= 0;
    if (isDemo) seedDemo();
  } catch (e) {}

  // لا نفتح وظيفة فاضية: نرجّع نفس الوظيفة اللي كان يشتغل عليها، حتى بعد تحديث أو إعادة تحميل
  if (!isDemo) {
    try {
      var cur = job();
      var had = cur && ((cur.pieces && cur.pieces.length) || (cur.backs && cur.backS && false) || (cur.leftovers && cur.leftovers.length));
      if (cur && cur.pieces && cur.pieces.length) {
        if (!cur.name || cur.name === 'وظيفة جديدة') {
          var d = new Date(cur.updated || Date.now());
          var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
          cur.name = 'وظيفة ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
        }
        if (store.v !== APP_VERSION) {
          setTimeout(function () { toast('وظيفتك محفوظة ورجعت متل ما كانت'); }, 400);
        }
      }
      store.v = APP_VERSION;
      save();
    } catch (e) {}
  }

  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  window.addEventListener('blur', save);
  renderGrid();
  registerSW();
  checkUpdate();

  Array.prototype.forEach.call(document.querySelectorAll('.tabbar .tb'), function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
  });

  $('kNext').addEventListener('click', function () { nextCell(); });

  var ql = $('quickLine');
  var addQuick = function () {
    var raw = (ql.value || '').replace(/,/g, '.');
    var nums = (raw.match(/\d+(\.\d+)?/g) || []).map(parseFloat);
    if (nums.length < 2) { toast('اكتب الطول والعرض'); return; }
    var d = defs();
    var j = job();
    var q = nums.length > 2 ? Math.max(1, Math.round(nums[2])) : 1;
    j.pieces.push({
      id: uid(), name: '', L: nums[0], W: nums[1], qty: q, thick: d.thick, color: d.color,
      grain: d.grain, edges: { front: false, back: false, left: false, right: false }, on: true
    });
    if (d.color && store.colors.indexOf(d.color) < 0) store.colors.push(d.color);
    j.lastColor = d.color;
    save(); renderDatalists(); renderGrid(); renderHeader();
    ql.value = '';
    ql.focus();
  };
  if (ql && $('quickAdd')) {
    ql.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addQuick(); }
    });
    $('quickAdd').addEventListener('click', addQuick);
  }

  ['defColor', 'defThick', 'defGrain'].forEach(function (id) {
    var n = $(id);
    if (n) n.addEventListener('change', function () {
      var d = defs();
      var j = job();
      j.lastColor = d.color;
      j.settings.thick = d.thick;
      save();
    });
  });

  $('sJobName').addEventListener('input', function () {
    var j = job(); j.name = this.value; j.updated = Date.now(); save(); renderHeader();
  });
  $('sLabels').addEventListener('change', function () { setSetting('labels', this.checked); if (currentTab === 'result') renderResult(); });
  $('sOneSheet').addEventListener('change', function () { setSetting('oneSheet', this.checked); if (currentTab === 'result') renderResult(); });
  $('loAdd').addEventListener('click', function () {
    var L = num($('loL').value), W = num($('loW').value), q = Math.round(num($('loQty').value)) || 1;
    if (!(L > 0) || !(W > 0)) { toast('اكتب طول وعرض البقية'); return; }
    var d = defs();
    job().leftovers.push({ id: uid(), L: L, W: W, qty: q, color: d.color, thick: d.thick });
    $('loL').value = ''; $('loW').value = ''; $('loQty').value = '1';
    save(); renderLeftovers();
  });
  $('bkAdd').addEventListener('click', function () {
    var L = num($('bkL').value), W = num($('bkW').value), q = Math.round(num($('bkQty').value)) || 1;
    if (!(L > 0) || !(W > 0)) { toast('اكتب طول وعرض الظهر'); return; }
    job().backs.push({ id: uid(), L: L, W: W, qty: q });
    $('bkL').value = ''; $('bkW').value = ''; $('bkQty').value = '1';
    save(); renderBacks(); renderHeader();
  });
  if ($('orientSeg')) {
    var paintOrient = function () {
      var s = job().settings;
      Array.prototype.forEach.call(document.querySelectorAll('#orientSeg button'), function (b) {
        b.classList.toggle('on', (b.getAttribute('data-o') || 'L') === (s.orient || 'L'));
      });
      Array.prototype.forEach.call(document.querySelectorAll('#patternSeg button'), function (b) {
        b.classList.toggle('on', (b.getAttribute('data-p') === '1') === !!s.pattern);
      });
      if ($('patHint')) $('patHint').style.display = s.pattern ? 'block' : 'none';
    };
    paintOrient();
    Array.prototype.forEach.call(document.querySelectorAll('#orientSeg button'), function (b) {
      b.addEventListener('click', function () {
        var j = job(); j.settings.orient = b.getAttribute('data-o') || 'L'; save(); paintOrient(); renderHeader();
        if (currentTab === 'result') renderResult();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#patternSeg button'), function (b) {
      b.addEventListener('click', function () {
        var j = job(); j.settings.pattern = b.getAttribute('data-p') === '1'; save(); paintOrient(); renderGrid();
        if (currentTab === 'result') renderResult();
      });
    });
  }
  if ($('boardAdd')) {
    $('boardAdd').addEventListener('click', function () {
      var j = job(), s0 = j.stocks[0] || { L: 210, W: 280, color: '' };
      j.stocks.push({ id: uid(), L: s0.L, W: s0.W, qty: 1, color: '' });
      save(); renderBoards();
    });
    Array.prototype.forEach.call(document.querySelectorAll('#szPresets button'), function (b) {
      b.addEventListener('click', function () {
        var p = (b.getAttribute('data-sz') || '').split(',');
        var j = job();
        if (!j.stocks.length) j.stocks = [{ id: uid(), L: 210, W: 280, qty: 10, color: '' }];
        j.stocks[0].L = parseFloat(p[0]); j.stocks[0].W = parseFloat(p[1]);
        j.settings.sheetW = j.stocks[0].L; j.settings.sheetH = j.stocks[0].W;
        save(); renderBoards(); renderHeader();
        if (currentTab === 'result') renderResult();
      });
    });
  }
  if ($('btnStart')) $('btnStart').addEventListener('click', function () { showTab('result'); window.scrollTo(0, 0); });
  if ($('btnPaste')) {
    $('btnPaste').addEventListener('click', function () {
      var c = $('pasteCard');
      c.style.display = c.style.display === 'none' ? 'block' : 'none';
      if (c.style.display === 'block') { try { $('pasteBox').focus(); } catch (e) {} }
    });
    $('pasteGo').addEventListener('click', function () {
      var txt = ($('pasteBox').value || '');
      var lines = txt.split(/\r?\n/);
      var parsed = [];
      lines.forEach(function (ln) {
        var g = /(\d+(?:[.,\u066B]\d+)?)\s*[xX×*]\s*(\d+(?:[.,\u066B]\d+)?)/g;
        var pair = null, mm;
        while ((mm = g.exec(ln))) {
          var a1 = num(mm[1]), a2 = num(mm[2]);
          if (a1 >= 10 && a2 >= 10) { pair = mm; break; }
        }
        var L = NaN, W = NaN, rest = ln;
        if (pair) {
          L = num(pair[1]); W = num(pair[2]);
          rest = ln.replace(pair[0], ' ');
        } else {
          var all = (ln.match(/\d+(?:[.,\u066B]\d+)?/g) || []).map(function (x) { return num(x); }).filter(function (v) { return v >= 10; });
          if (all.length < 2) return;
          L = all[0]; W = all[1];
        }
        if (!(L > 0) || !(W > 0)) return;
        var q = 1;
        var afterTxt = pair ? ln.slice(pair.index + pair[0].length) : rest;
        var qm = (afterTxt.match(/(?:^|\s)(\d{1,3})(?:\s|$)/g) || [])
          .map(function (s) { return parseInt(s.replace(/\D/g, ''), 10); })
          .filter(function (v) { return v > 0 && v < 100; });
        if (qm.length) q = qm[qm.length - 1];
        parsed.push({ L: L, W: W, qty: q });
      });
      var box = $('pasteReview');
      if (!parsed.length) { box.style.display = 'none'; toast('ما لقيت مقاسات باللصقة'); return; }
      box.innerHTML = '';
      box.appendChild(el('div', 'rvtitle', 'راجع المقاسات قبل ما تنضاف (' + parsed.length + ' سطر)'));
      parsed.forEach(function (r, i) {
        var row = el('div', 'rvrow');
        var mkIn = function (val, w) {
          var inp = document.createElement('input');
          inp.type = 'text'; inp.inputMode = 'decimal'; inp.value = val; inp.className = w;
          return inp;
        };
        var lI = mkIn(r.L, 'rvL'), wI = mkIn(r.W, 'rvW'), qI = mkIn(r.qty, 'rvQ');
        var del = el('button', 'iconbtn', '✕'); del.type = 'button';
        del.addEventListener('click', function () { row.remove(); });
        row.appendChild(lI); row.appendChild(el('span', 'rvx', '×')); row.appendChild(wI);
        row.appendChild(el('span', 'rvx', '×')); row.appendChild(qI); row.appendChild(del);
        row._vals = function () { return { L: num(lI.value), W: num(wI.value), qty: Math.max(1, Math.round(num(qI.value)) || 1) }; };
        box.appendChild(row);
      });
      var ok = el('button', 'btn primary wide', 'أضف ' + parsed.length + ' قطعة');
      ok.type = 'button';
      ok.addEventListener('click', function () {
        var d = defs(), j = job(), n = 0;
        Array.prototype.forEach.call(box.querySelectorAll('.rvrow'), function (row) {
          if (!row._vals) return;
          var v = row._vals();
          if (!(v.L > 0) || !(v.W > 0)) return;
          j.pieces.push({ id: uid(), name: '', L: v.L, W: v.W, qty: v.qty, thick: d.thick, color: d.color,
            grain: d.grain, edges: { front: false, back: false, left: false, right: false }, on: true });
          n += 1;
        });
        if (!n) { toast('ما في سطر صالح'); return; }
        save(); renderGrid(); renderHeader();
        $('pasteBox').value = '';
        box.style.display = 'none';
        $('pasteCard').style.display = 'none';
        toast('انضاف ' + n + ' قطعة');
      });
      box.appendChild(ok);
      box.style.display = 'block';
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#themeRow .themebtn'), function (b) {
    b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme')); });
  });
  if ($('invAdd')) $('invAdd').addEventListener('click', function () {
    var L = num($('invL').value), W = num($('invW').value), q = Math.round(num($('invQty').value)) || 1;
    if (!(L > 0) || !(W > 0)) { toast('اكتب طول وعرض القطعة'); return; }
    store.inv = store.inv || [];
    store.inv.push({ id: uid(), name: ($('invName').value || '').trim() || 'قطعة', L: L, W: W, qty: q, color: ($('invColor').value || '').trim(), thick: (job().settings.thick || 18) });
    save(); renderInv(); renderGrid();
    $('invName').value = ''; $('invL').value = ''; $('invW').value = ''; $('invColor').value = ''; $('invQty').value = '1';
    toast('انضافت للمخزون');
  });
  if (window.NJX && NJX.init) NJX.init();
  if ($('btnBackup')) $('btnBackup').addEventListener('click', backupAll);
  if ($('btnRestore')) $('btnRestore').addEventListener('click', function () { var f = $('restoreFile'); if (f) f.click(); });
  if ($('restoreFile')) {
    $('restoreFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { restoreAll(String(rd.result || '')); };
      rd.readAsText(f);
      this.value = '';
    });
  }
  if ($('impBtn')) $('impBtn').addEventListener('click', function () { var f = $('impFile'); if (f) f.click(); });
  if ($('impFile')) {
    $('impFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var txt = String(rd.result || '');
        var ok = importFromText(txt);
        if (!ok) {
          if (txt.indexOf('%PDF') < 0) toast('هذا مو ملف PDF');
          else toast('الملف ما فيه بيانات — غالبًا مصدّر من نسخة قديمة من التطبيق. حدّث الصفحة أو نزّل آخر نسخة وجرّب التصدير من جديد');
        }
      };
      rd.readAsText(f);
      this.value = '';
    });
  }
  if ($('btnUpdNow')) $('btnUpdNow').addEventListener('click', function () {
    var u = updateUrl() + 'get.html#auto';
    if (window.AndroidSave && window.AndroidSave.openUrl) { try { AndroidSave.openUrl(u); return; } catch (e) {} }
    location.href = u;
  });
  if ($('btnSave')) $('btnSave').addEventListener('click', function () {
    var j = job();
    j.updated = Date.now();
    if (!j.name || j.name === 'وظيفة جديدة') {
      var d = new Date();
      j.name = 'وظيفة ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    save(); renderHeader(); renderJobs();
    toast('تم الحفظ');
  });
  if ($('szL')) {
    ['szL', 'szW'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        setSheetSize(num($('szL').value), num($('szW').value));
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#szPresets button'), function (b) {
      b.addEventListener('click', function () {
        var p = (b.getAttribute('data-sz') || '').split(',');
        setSheetSize(parseFloat(p[0]), parseFloat(p[1]));
      });
    });
  }
  $('stAdd').addEventListener('click', function () {
    var L = num($('stL').value), W = num($('stW').value), q = Math.round(num($('stQty').value)) || 1;
    if (!(L > 0) || !(W > 0)) { toast('اكتب طول وعرض اللوح'); return; }
    job().stocks.push({ id: uid(), L: L, W: W, qty: q });
    $('stL').value = ''; $('stW').value = '';
    save(); renderStocks();
  });
  $('sThick').addEventListener('change', function () { setSetting('thick', parseFloat(this.value) || 18); });

  Array.prototype.forEach.call(document.querySelectorAll('#kerfSeg button'), function (b) {
    b.addEventListener('click', function () {
      setSetting('kerf', parseFloat(b.getAttribute('data-kerf')));
      Array.prototype.forEach.call(document.querySelectorAll('#kerfSeg button'), function (x) { x.classList.toggle('on', x === b); });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#trimSeg button'), function (b) {
    b.addEventListener('click', function () {
      setSetting('trim', parseFloat(b.getAttribute('data-trim')));
      Array.prototype.forEach.call(document.querySelectorAll('#trimSeg button'), function (x) { x.classList.toggle('on', x === b); });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#modeSeg button'), function (b) {
    b.addEventListener('click', function () {
      setSetting('mode', b.getAttribute('data-mode'));
      Array.prototype.forEach.call(document.querySelectorAll('#modeSeg button'), function (x) { x.classList.toggle('on', x === b); });
      if (currentTab === 'result') renderResult();
    });
  });

  $('hwAdd').addEventListener('click', function () {
    var nm = $('hwName').value.trim();
    if (!nm) { toast('اكتب اسم العتاد'); return; }
    var q = Math.round(num($('hwQty').value)) || 1;
    job().hardware.push({ id: uid(), name: nm, qty: q });
    $('hwName').value = ''; $('hwQty').value = '1';
    save(); renderHardware();
  });

  $('btnNewJob').addEventListener('click', newJob);
  $('btnDeleteJob').addEventListener('click', function () {
    if (store.jobs.length < 2) { toast('لازم تبقى وظيفة واحدة على الأقل'); return; }
    var j = job();
    if (!confirm('أحذف وظيفة «' + (j.name || 'بدون اسم') + '» نهائيًا؟')) return;
    store.jobs = store.jobs.filter(function (x) { return x.id !== j.id; });
    store.activeId = store.jobs[0].id;
    save(); renderAll(); showTab('jobs');
  });

  $('btnPdf').addEventListener('click', savePDF);
  $('btnImg').addEventListener('click', saveImage);
  $('btnShare').addEventListener('click', shareResult);

  renderAll();
  var h = (location.hash || '').replace('#', '');
  showTab(h === 'result' || h === 'jobs' || h === 'settings' ? h : 'pieces');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();


/* واجهة للملفات الإضافية (extras.js): القوالب والكاميرا والرسمة ثلاثية الأبعاد */
window.NJAPI = {
  job: job, save: save, uid: uid, num: num, n1: n1, el: el, esc: esc, toast: toast,
  $: $, boardColors: boardColors, renderGrid: renderGrid, renderHeader: renderHeader,
  renderBacks: renderBacks, renderPieces: renderPieces, renderResult: renderResult,
  renderAll: renderAll, isResult: function () { return currentTab === 'result'; }
};
})();
