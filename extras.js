/* extras.js — قوالب الأثاث + الكاميرا + الرسمة ثلاثية الأبعاد */
(function () {
'use strict';
function boot() {
var A = window.NJAPI;
var job = A.job, save = A.save, uid = A.uid, num = A.num, n1 = A.n1, el = A.el, esc = A.esc, toast = A.toast;
var $ = A.$, boardColors = A.boardColors, renderGrid = A.renderGrid, renderHeader = A.renderHeader;
var renderBacks = A.renderBacks, renderPieces = A.renderPieces, renderResult = A.renderResult;
function isResult() { return A.isResult(); }

/* ================= مكتبة قوالب الأثاث ================= */
var SHAPE_CATS = [
  { id: 'up', name: 'مطبخ علوي' },
  { id: 'low', name: 'مطبخ سفلي' },
  { id: 'bed', name: 'غرف نوم' }
];

function P(name, L, W, qty, e) {
  return { name: name, L: Math.round(L * 10) / 10, W: Math.round(W * 10) / 10, qty: Math.max(1, Math.round(qty)), edges: e || {} };
}
var EF = { front: true };
var EALL = { front: true, back: true, left: true, right: true };

function carcass(v, t, withDoors, withShelves, doors) {
  var out = [];
  var W = v.W, H = v.H, D = v.D;
  out.push(P('جنب', D, H, 2, EF));
  out.push(P('سقف', W - 2 * t, D, 1, EF));
  out.push(P('قاعدة', W - 2 * t, D, 1, EF));
  if (withShelves) out.push(P('رف', W - 2 * t - 0.4, D - 2, v.shelves || 0, EF));
  if (withDoors) {
    var dn = doors || v.doors || 2;
    if (dn === 1) out.push(P('باب', W - 0.4, H - 0.4, 1, EALL));
    else {
      var dw = Math.round(((W - 0.4 - 0.3 * (dn - 1)) / dn) * 10) / 10;
      out.push(P('باب', dw, H - 0.4, dn, EALL));
    }
  }
  return out;
}

function drawerParts(v, t, innerW, n) {
  var out = [];
  if (!(n > 0)) return out;
  var dh = Math.round(((v.H - 4) / n) * 10) / 10;
  out.push(P('أمام درج', innerW, dh - 0.3, n, EALL));
  out.push(P('جنب درج', v.D - 6, dh - 4, n * 2, {}));
  out.push(P('خلف درج', innerW - 3, dh - 4, n, {}));
  return out;
}

var SHAPES = [
  /* ---- مطبخ علوي ---- */
  { id: 'up1', cat: 'up', name: 'خزانة باب واحد', params: ['W', 'H', 'D', 'shelves'],
    make: function (v, t) { return { pieces: carcass(v, t, true, true, 1), backs: [P('ظهر', v.W, v.H, 1)] }; } },
  { id: 'up2', cat: 'up', name: 'خزانة بابين', params: ['W', 'H', 'D', 'shelves'],
    make: function (v, t) { return { pieces: carcass(v, t, true, true, 2), backs: [P('ظهر', v.W, v.H, 1)] }; } },
  { id: 'up3', cat: 'up', name: 'خزانة مفتوحة بلا أبواب', params: ['W', 'H', 'D', 'shelves'],
    make: function (v, t) { return { pieces: carcass(v, t, false, true), backs: [P('ظهر', v.W, v.H, 1)] }; } },

  /* ---- مطبخ سفلي ---- */
  { id: 'low1', cat: 'low', name: 'خزانة بابين', params: ['W', 'H', 'D', 'shelves'],
    make: function (v, t) { return { pieces: carcass(v, t, true, true, 2), backs: [P('ظهر', v.W, v.H, 1)] }; } },
  { id: 'low2', cat: 'low', name: 'خزانة أدراج', params: ['W', 'H', 'D', 'drawers'],
    make: function (v, t) {
      var base = carcass(v, t, false, false);
      return { pieces: base.concat(drawerParts(v, t, v.W - 2 * t - 1, v.drawers || 3)), backs: [P('ظهر', v.W, v.H, 1)] };
    } },
  { id: 'low3', cat: 'low', name: 'خزانة باب ودرج', params: ['W', 'H', 'D', 'drawers'],
    make: function (v, t) {
      var base = carcass(v, t, false, false);
      base.push(P('باب', v.W - 0.4, v.H * 0.62, 2, EALL));
      base.push(P('رف', v.W - 2 * t - 0.4, v.D - 2, 1, EF));
      return { pieces: base.concat(drawerParts({ H: v.H * 0.34, D: v.D }, t, v.W - 2 * t - 1, v.drawers || 2)), backs: [P('ظهر', v.W, v.H, 1)] };
    } },
  { id: 'low4', cat: 'low', name: 'خزانة تحت الحوض', params: ['W', 'H', 'D'],
    make: function (v, t) { return { pieces: carcass(v, t, true, false, 2), backs: [] }; } },

  /* ---- غرف نوم ---- */
  { id: 'bed1', cat: 'bed', name: 'كومودينة ٣ أدراج', params: ['W', 'H', 'D', 'drawers'],
    make: function (v, t) {
      var base = carcass(v, t, false, false);
      return { pieces: base.concat(drawerParts(v, t, v.W - 2 * t - 1, v.drawers || 3)), backs: [P('ظهر', v.W, v.H, 1)] };
    } },
  { id: 'bed2', cat: 'bed', name: 'كومودينة باب وأدراج', params: ['W', 'H', 'D', 'drawers'],
    make: function (v, t) {
      var base = carcass(v, t, false, false);
      base.push(P('باب', (v.W - 0.4) / 2 - 0.15, v.H * 0.55, 2, EALL));
      base.push(P('رف', v.W - 2 * t - 0.4, v.D - 2, 1, EF));
      return { pieces: base.concat(drawerParts({ H: v.H * 0.4, D: v.D }, t, v.W - 2 * t - 1, v.drawers || 2)), backs: [P('ظهر', v.W, v.H, 1)] };
    } },
  { id: 'bed3', cat: 'bed', name: 'شوفنيرة (تسريحة)', params: ['W', 'H', 'D', 'drawers'],
    make: function (v, t) {
      var base = carcass({ W: v.W, H: v.H * 0.72, D: v.D }, t, false, false);
      base.push(P('رف', v.W - 2 * t - 0.4, v.D - 2, 1, EF));
      var dr = drawerParts({ H: v.H * 0.7, D: v.D }, t, v.W - 2 * t - 1, v.drawers || 3);
      return { pieces: base.concat(dr), backs: [P('ظهر', v.W, v.H * 0.72, 1)] };
    } },
  { id: 'bed4', cat: 'bed', name: 'مرآة بإطار خشب', params: ['W', 'H'],
    make: function (v) {
      var f = 8;
      return { pieces: [P('إطار أفقي', v.W, f, 2, EALL), P('إطار عمودي', v.H - 2 * f, f, 2, EALL)], backs: [], note: 'الزجاج بيجي جاهز بمقاس ' + n1(v.W - 2 * f) + ' × ' + n1(v.H - 2 * f) + ' سم — مو من اللوح.' };
    } },
  { id: 'bed5', cat: 'bed', name: 'تخت (سرير)', params: ['W', 'H', 'D'],
    make: function (v) {
      var wm = v.W, lm = v.D;
      return { pieces: [
        P('جنب التخت', lm, 20, 2, EF),
        P('رأس التخت', wm + 4, v.H || 90, 1, EALL),
        P('نهاية التخت', wm + 4, 20, 1, EALL),
        P('عارضة', wm, 10, 2, {}),
        P('قائمة', 10, 10, 4, {})
      ], backs: [] };
    } },
  { id: 'bed6', cat: 'bed', name: 'دولاب بابين', params: ['W', 'H', 'D', 'shelves', 'doors'],
    make: function (v, t) {
      var base = carcass(v, t, true, true, v.doors || 2);
      if ((v.doors || 2) > 1) base.push(P('قاطع', v.D - 2, v.H - 2 * t, (v.doors || 2) - 1, EF));
      return { pieces: base, backs: [P('ظهر', v.W, v.H, 1)] };
    } }
];

var shapeCat = 'up', shapeId = 'up1', shapeVals = {};

function shapesInCat(cat) {
  return SHAPES.filter(function (s) { return s.cat === cat; });
}

function shapeById(id) {
  var out = null;
  SHAPES.forEach(function (s) { if (s.id === id) out = s; });
  return out;
}

var PARAM_LABEL = { W: 'العرض', H: 'الارتفاع', D: 'العمق/الطول', shelves: 'عدد الأرفف', drawers: 'عدد الأدراج', doors: 'عدد الأبواب' };
var PARAM_DEF = { W: 80, H: 70, D: 35, shelves: 1, drawers: 3, doors: 2 };

function renderShapes() {
  var catBox = $('shapeCats'), listBox = $('shapeList'), pBox = $('shapeParams');
  if (!catBox || !listBox || !pBox) return;
  catBox.innerHTML = '';
  SHAPE_CATS.forEach(function (c) {
    var b = el('button', 'varchip' + (c.id === shapeCat ? ' on' : ''), c.name);
    b.type = 'button';
    b.addEventListener('click', function () {
      shapeCat = c.id;
      var first = shapesInCat(c.id)[0];
      if (first) shapeId = first.id;
      renderShapes();
    });
    catBox.appendChild(b);
  });
  listBox.innerHTML = '';
  shapesInCat(shapeCat).forEach(function (s) {
    var b = el('button', 'varchip' + (s.id === shapeId ? ' on' : ''), s.name);
    b.type = 'button';
    b.addEventListener('click', function () { shapeId = s.id; renderShapes(); });
    listBox.appendChild(b);
  });
  pBox.innerHTML = '';
  var sh = shapeById(shapeId);
  if (!sh) return;
  sh.params.forEach(function (k) {
    var lab = el('label', 'pf');
    lab.appendChild(el('span', null, PARAM_LABEL[k] || k));
    var inp = el('input');
    inp.type = 'number'; inp.inputMode = 'decimal'; inp.min = '0'; inp.step = (k === 'shelves' || k === 'drawers' || k === 'doors') ? '1' : '0.1';
    var val = shapeVals[shapeId + '|' + k];
    inp.value = (val === undefined || val === null || val === '') ? (PARAM_DEF[k] || '') : val;
    inp.addEventListener('input', function () { shapeVals[shapeId + '|' + k] = inp.value; });
    lab.appendChild(inp);
    pBox.appendChild(lab);
  });
}

function shapeValues(sh) {
  var v = {};
  sh.params.forEach(function (k) {
    var raw = shapeVals[shapeId + '|' + k];
    var n = num(raw);
    v[k] = n > 0 ? n : (PARAM_DEF[k] || 0);
  });
  return v;
}

function addShapeToJob() {
  var sh = shapeById(shapeId);
  if (!sh) return;
  var v = shapeValues(sh);
  var j = job();
  var t = (j.settings && j.settings.thick) || 18;
  var res = sh.make(v, t);
  var color = (j.lastColor || (boardColors()[0] || '')).trim();
  var n = 0;
  (res.pieces || []).forEach(function (p) {
    if (!(p.L > 0) || !(p.W > 0)) return;
    j.pieces.push({ id: uid(), name: p.name, L: p.L, W: p.W, qty: p.qty, thick: t, color: color, grain: 'none', edges: p.edges || {}, on: true });
    n += p.qty;
  });
  (res.backs || []).forEach(function (b) {
    j.backs.push({ id: uid(), L: b.L, W: b.W, qty: b.qty, color: color });
  });
  j.updated = Date.now();
  save(); renderGrid(); renderHeader(); renderBacks(); renderPieces();
  if (isResult()) renderResult();
  toast('انضافت ' + n + ' قطعة من «' + sh.name + '»');
  if (res.note) toast(res.note);
}


/* ================= الكاميرا: صورة ورقة المقاسات + شاشة مراجعة ================= */
var camRows = [];

function camRowHtml(i, r) {
  return '<div class="camrow" data-i="' + i + '">' +
    '<input class="cL" inputmode="decimal" placeholder="الطول" value="' + (r.L || '') + '">' +
    '<input class="cW" inputmode="decimal" placeholder="العرض" value="' + (r.W || '') + '">' +
    '<input class="cQ" inputmode="numeric" placeholder="العدد" value="' + (r.qty || '') + '">' +
    '<input class="cN" placeholder="الاسم" value="' + (r.name || '') + '">' +
    '</div>';
}

function renderCamReview() {
  var box = $('camReview');
  if (!box) return;
  var rows = camRows.map(function (r, i) { return camRowHtml(i, r); }).join('');
  box.innerHTML = '<div class="rvtitle">راجع المقاسات من الصورة، صحّح أي رقم، وبعدها أضفها</div>' +
    '<div class="camrows">' + rows + '</div>' +
    '<div class="camact">' +
    '<button type="button" class="btn small" id="camMore">+ سطر</button>' +
    '<button type="button" class="btn primary small" id="camAdd">أضف المقاسات</button>' +
    '</div>';
  Array.prototype.forEach.call(box.querySelectorAll('.camrow'), function (rowEl) {
    var i = parseInt(rowEl.getAttribute('data-i'), 10);
    ['cL', 'cW', 'cQ', 'cN'].forEach(function (cls) {
      var inp = rowEl.querySelector('.' + cls);
      if (!inp) return;
      inp.addEventListener('input', function () {
        if (cls === 'cL') camRows[i].L = inp.value;
        if (cls === 'cW') camRows[i].W = inp.value;
        if (cls === 'cQ') camRows[i].qty = inp.value;
        if (cls === 'cN') camRows[i].name = inp.value;
      });
    });
  });
  var more = box.querySelector('#camMore');
  if (more) more.addEventListener('click', function () { camRows.push({ L: '', W: '', qty: '', name: '' }); renderCamReview(); });
  var add = box.querySelector('#camAdd');
  if (add) add.addEventListener('click', function () {
    var j = job(), n = 0;
    camRows.forEach(function (r) {
      var L = num(r.L), W = num(r.W), q = Math.round(num(r.qty)) || 1;
      if (!(L > 0) || !(W > 0)) return;
      j.pieces.push({ id: uid(), name: (r.name || '').trim() || 'قطعة', L: L, W: W, qty: q, thick: j.settings.thick || 18, color: (j.lastColor || ''), grain: 'none', edges: {}, on: true });
      n += q;
    });
    if (!n) { toast('ما في مقاسات صحيحة'); return; }
    save(); renderGrid(); renderHeader();
    $('camCard').style.display = 'none';
    camRows = [];
    toast('انضافت ' + n + ' قطعة');
    if (isResult()) renderResult();
  });
}

function openCam(dataUrl) {
  var card = $('camCard'), img = $('camImg'), rev = $('camReview');
  if (!card) return;
  card.style.display = 'block';
  if (img) img.src = dataUrl;
  if (!camRows.length) {
    camRows = [];
    for (var i = 0; i < 6; i++) camRows.push({ L: '', W: '', qty: '', name: '' });
  }
  renderCamReview();
  try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
}



/* ================= الرسمة ثلاثية الأبعاد (خزانة وحدة تدور) ================= */
var three3d = { yaw: -0.6, pitch: 0.28, drag: false, lx: 0, ly: 0, cfg: null };

function shade(hex, f) {
  var c = (hex || '#8a6a44').replace('#', '');
  if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  r = Math.max(0, Math.min(255, Math.round(r * f)));
  g = Math.max(0, Math.min(255, Math.round(g * f)));
  b = Math.max(0, Math.min(255, Math.round(b * f)));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function draw3D() {
  var cv = $('c3d');
  if (!cv) return;
  var cfg = three3d.cfg;
  var ctx = cv.getContext('2d');
  var w = cv.width, h = cv.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, w, h);
  if (!cfg) {
    ctx.fillStyle = '#8a7554';
    ctx.font = '16px Cairo, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('اختار شكل من فوق واضغط «شوف 3D»', w / 2, h / 2);
    return;
  }
  var W = cfg.W, H = cfg.H, D = cfg.D;
  var maxd = Math.max(W, H, D);
  var scale = Math.min(w, h) * 0.62 / maxd;
  var cx = w / 2, cy = h / 2;
  var cy0 = Math.cos(three3d.yaw), sy0 = Math.sin(three3d.yaw);
  var cp = Math.cos(three3d.pitch), sp = Math.sin(three3d.pitch);
  function proj(x, y, z) {
    var X = x - W / 2, Y = y - H / 2, Z = z - D / 2;
    var x1 = X * cy0 + Z * sy0;
    var z1 = -X * sy0 + Z * cy0;
    var y1 = Y * cp - z1 * sp;
    var z2 = Y * sp + z1 * cp;
    var persp = 1 / (1 + z2 / (maxd * 3.2));
    return { x: cx + x1 * scale * persp, y: cy - y1 * scale * persp, z: z2 };
  }
  var faces = [];
  function quad(pts, fill, stroke) {
    var pp = pts.map(function (p) { return proj(p[0], p[1], p[2]); });
    var depth = (pp[0].z + pp[1].z + pp[2].z + pp[3].z) / 4;
    faces.push({ pts: pp, fill: fill, stroke: stroke, depth: depth });
  }
  var wood = cfg.color || '#a9793f';
  var t = Math.max(1.2, Math.min(3, maxd * 0.012));
  // الخلف
  quad([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]], shade(wood, 0.55), shade(wood, 0.4));
  // الأرضية والسقف
  quad([[0, 0, 0], [W, 0, 0], [W, 0, D], [0, 0, D]], shade(wood, 0.75), shade(wood, 0.5));
  quad([[0, H, 0], [W, H, 0], [W, H, D], [0, H, D]], shade(wood, 1.15), shade(wood, 0.7));
  // الجوانب
  quad([[0, 0, 0], [0, 0, D], [0, H, D], [0, H, 0]], shade(wood, 0.85), shade(wood, 0.5));
  quad([[W, 0, 0], [W, 0, D], [W, H, D], [W, H, 0]], shade(wood, 0.95), shade(wood, 0.5));
  // الأرفف
  var n = Math.max(0, Math.round(cfg.shelves || 0));
  for (var i = 1; i <= n; i++) {
    var y = (H / (n + 1)) * i;
    quad([[t, y, t], [W - t, y, t], [W - t, y, Math.max(t, D - 7)], [t, y, Math.max(t, D - 7)]], shade(wood, 1.02), shade(wood, 0.6));
  }
  // الأبواب أو الأدراج على الوجه الأمامي
  var nd = Math.max(0, Math.round(cfg.doors || 0));
  var ndr = Math.max(0, Math.round(cfg.drawers || 0));
  if (ndr > 0) {
    var dh = (H - 4) / ndr;
    for (var k = 0; k < ndr; k++) {
      var y0 = 2 + k * dh;
      quad([[t, y0 + 0.6, D + 0.5], [W - t, y0 + 0.6, D + 0.5], [W - t, y0 + dh - 0.6, D + 0.5], [t, y0 + dh - 0.6, D + 0.5]], shade(wood, 1.1), shade(wood, 0.55));
    }
  } else if (nd > 0) {
    var dw = (W - 0.6) / nd;
    for (var j = 0; j < nd; j++) {
      var x0 = 0.3 + j * dw;
      quad([[x0 + 0.3, 0.6, D + 0.5], [x0 + dw - 0.3, 0.6, D + 0.5], [x0 + dw - 0.3, H - 0.6, D + 0.5], [x0 + 0.3, H - 0.6, D + 0.5]], shade(wood, 1.1), shade(wood, 0.55));
    }
  }
  faces.sort(function (a, b) { return a.depth - b.depth; });
  faces.forEach(function (f) {
    ctx.beginPath();
    ctx.moveTo(f.pts[0].x, f.pts[0].y);
    for (var i2 = 1; i2 < 4; i2++) ctx.lineTo(f.pts[i2].x, f.pts[i2].y);
    ctx.closePath();
    ctx.fillStyle = f.fill;
    ctx.fill();
    ctx.strokeStyle = f.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  ctx.fillStyle = '#43301f';
  ctx.font = 'bold 15px Cairo, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(n1(W) + ' × ' + n1(H) + ' × ' + n1(D) + ' سم', w / 2, h - 12);
}

function show3D() {
  var sh = shapeById(shapeId);
  if (!sh) return;
  var v = shapeValues(sh);
  three3d.cfg = {
    W: v.W || 80, H: v.H || 70, D: v.D || 35,
    shelves: sh.params.indexOf('shelves') >= 0 ? v.shelves : 0,
    doors: sh.params.indexOf('doors') >= 0 ? v.doors : (sh.cat === 'bed' ? 0 : (v.drawers ? 0 : 2)),
    drawers: sh.params.indexOf('drawers') >= 0 ? v.drawers : 0,
    color: (job().lastColor || boardColors()[0] || '#a9793f')
  };
  var card = $('c3dCard');
  if (card) card.style.display = 'block';
  var cv = $('c3d');
  if (cv) {
    var r = cv.getBoundingClientRect();
    if (r.width > 0) { cv.width = Math.round(r.width * 2); cv.height = Math.round(r.height * 2); }
  }
  try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  draw3D();
}

function init3D() {
  var cv = $('c3d');
  if (!cv) return;
  var fit = function () {
    var r = cv.getBoundingClientRect();
    cv.width = Math.round(r.width * 2);
    cv.height = Math.round(r.height * 2);
    draw3D();
  };
  window.addEventListener('resize', fit);
  setTimeout(fit, 200);
  var start = function (e) {
    three3d.drag = true;
    var p = e.touches ? e.touches[0] : e;
    three3d.lx = p.clientX; three3d.ly = p.clientY;
  };
  var move = function (e) {
    if (!three3d.drag) return;
    var p = e.touches ? e.touches[0] : e;
    three3d.yaw += (p.clientX - three3d.lx) * 0.012;
    three3d.pitch = Math.max(-0.5, Math.min(1.1, three3d.pitch + (p.clientY - three3d.ly) * 0.008));
    three3d.lx = p.clientX; three3d.ly = p.clientY;
    if (e.cancelable) e.preventDefault();
    draw3D();
  };
  var end = function () { three3d.drag = false; };
  cv.addEventListener('mousedown', start); cv.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);
  cv.addEventListener('touchstart', start, { passive: true });
  cv.addEventListener('touchmove', move, { passive: false });
  cv.addEventListener('touchend', end);
  if ($('c3dBtn')) $('c3dBtn').addEventListener('click', show3D);
  if ($('c3dClose')) $('c3dClose').addEventListener('click', function () { $('c3dCard').style.display = 'none'; });
}

window.NJX = {
  renderShapes: renderShapes,
  init: function () {
    if ($('shapeAdd')) $('shapeAdd').addEventListener('click', addShapeToJob);
    if ($('camBtn')) $('camBtn').addEventListener('click', function () { var f = $('camFile'); if (f) f.click(); });
    if ($('camFile')) {
      $('camFile').addEventListener('change', function () {
        var f = this.files && this.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { openCam(String(rd.result || '')); };
        rd.readAsDataURL(f);
        this.value = '';
      });
    }
    if ($('camImg')) $('camImg').addEventListener('click', function () { $('camImg').classList.toggle('zoomed'); });
  }
};
try { NJX.init(); } catch (e1) {}
try { renderShapes(); } catch (e2) {}
try { init3D(); } catch (e3) {}
}

function wait() {
  if (window.NJAPI) { try { boot(); } catch (e) { } return; }
  setTimeout(wait, 60);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wait);
else wait();
})();
