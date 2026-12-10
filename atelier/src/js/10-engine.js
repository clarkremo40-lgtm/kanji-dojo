/* ===== Engine: document, layers, compositor, view, history ===== */
const BLENDS = [
  ['Normal', 'source-over'], ['Multiply', 'multiply'], ['Screen', 'screen'], ['Overlay', 'overlay'], ['Darken', 'darken'], ['Lighten', 'lighten'],
  ['Color Dodge', 'color-dodge'], ['Color Burn', 'color-burn'], ['Hard Light', 'hard-light'], ['Soft Light', 'soft-light'],
  ['Difference', 'difference'], ['Exclusion', 'exclusion'], ['Add', 'lighter'], ['Hue', 'hue'], ['Saturation', 'saturation'], ['Color', 'color'], ['Luminosity', 'luminosity']
];
let doc = null;
const V = { // view state
  canvas: null, ctx: null, w: 0, h: 0, dpr: 1, scale: 1, rot: 0, tx: 0, ty: 0, flip: false,
  full: null, fullDirty: true, below: null, activeComp: null, raf: 0, need: true, gray: false
};

class Layer {
  constructor(w, h, name) {
    this.id = uid(); this.name = name || 'Layer'; this.canvas = mk(w, h); this.ctx = this.canvas.getContext('2d');
    this.opacity = 1; this.blend = 'source-over'; this.visible = true; this.locked = false; this.alphaLock = false; this.clip = false;
    this.role = 'normal'; this.hold = 1; this.ref = false; this.lineRef = false; this.dirty = true; this.thumbDirty = true; this.ghost = null;
  }
  meta() { return { id: this.id, name: this.name, opacity: this.opacity, blend: this.blend, visible: this.visible, locked: this.locked, alphaLock: this.alphaLock, clip: this.clip, role: this.role, hold: this.hold, ref: this.ref, lineRef: this.lineRef }; }
}

function newDoc(w, h, name, opts = {}) {
  doc = {
    id: uid(), name: name || 'Untitled', w, h, layers: [], cur: null, created: Date.now(), modified: Date.now(),
    bg: { color: opts.bg || '#ffffff', visible: opts.transparent ? false : true },
    anim: { on: false, fps: 12, loop: 'loop', onionPrev: 2, onionNext: 1, onionOp: .38, onion: true, frame: 0 },
    guide: null, dirtyMeta: true
  };
  const l = new Layer(w, h, 'Layer 1'); doc.layers.push(l); doc.cur = l.id;
  H.reset(); V.fullDirty = true; setupBuffers(); fitView(); bus.emit('doc'); requestRender();
  return doc;
}
const curLayer = () => doc.layers.find(l => l.id === doc.cur) || doc.layers[0];
const layerIdx = l => doc.layers.indexOf(l);
function setupBuffers() {
  V.full = mk(doc.w, doc.h); V.below = mk(doc.w, doc.h); V.activeComp = mk(doc.w, doc.h); V.comp = null; V.above = null; V.ghostKey = '';
  V.fullCtx = V.full.getContext('2d'); V.belowCtx = V.below.getContext('2d'); V.actCtx = V.activeComp.getContext('2d'); V.compCtx = null;
  sel.mask = null; sel.active = false; sel.bounds = null; sel.over = null;
}
function touch(l, silent) { if (l) { l.dirty = true; l.thumbDirty = true; l.ver = (l.ver || 0) + 1; } doc.modified = Date.now(); V.fullDirty = true; requestRender(); if (!silent) bus.emit('touch', l); }

/* frames (animation) */
const frames = () => doc.layers.filter(l => l.role === 'frame');
function curFrameLayer() { const f = frames(); return f[clamp(doc.anim.frame, 0, f.length - 1)] || null; }
function setFrame(i) {
  const f = frames(); if (!f.length) return; i = clamp(i, 0, f.length - 1); doc.anim.frame = i;
  doc.cur = f[i].id; V.fullDirty = true; requestRender(); bus.emit('frame'); bus.emit('layers');
}

/* ===== compositor ===== */
const _tmpC = {};
function tmpCanvas(k, w, h) { let c = _tmpC[k]; if (!c || c.width !== w || c.height !== h) { c = _tmpC[k] = mk(w, h); } return c; }
function defaultShow(l) {
  if (!l.visible || l.ref && V.hideRef) return false;
  if (doc.anim.on && l.role === 'frame') { return V.playFrame ? l === V.playFrame : l === curFrameLayer(); }
  return true;
}
function drawOne(ctx, l, src, op) {
  ctx.globalAlpha = (op == null ? l.opacity : op); ctx.globalCompositeOperation = l.blend; ctx.drawImage(src, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
/* draws layers [from,to) with doc-space coordinates in ctx's current transform */
function drawStack(ctx, o = {}) {
  const L = doc.layers, show = o.show || defaultShow, from = o.from || 0, to = o.to == null ? L.length : o.to, repl = o.repl, ghosts = !o.noGhost && doc.anim.on && doc.anim.onion && !V.playFrame && !o.export;
  let i = from;
  while (i < to) {
    const l = L[i]; let j = i + 1; while (j < to && L[j].clip) j++;
    if (ghosts && l.role === 'frame' && l.ghost) { ctx.globalAlpha = l.ghost.a; ctx.drawImage(l.ghost.c, 0, 0); ctx.globalAlpha = 1; }
    if (!show(l)) { i = j; continue; }
    const src = repl && repl.get(l) || l.canvas;
    if (j === i + 1) drawOne(ctx, l, src);
    else {
      const t = tmpCanvas('clipT', doc.w, doc.h), tc = t.getContext('2d'), m = tmpCanvas('clipM', doc.w, doc.h), mc = m.getContext('2d');
      tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, doc.w, doc.h); tc.drawImage(src, 0, 0);
      for (let k = i + 1; k < j; k++) {
        if (!show(L[k])) continue; const s2 = repl && repl.get(L[k]) || L[k].canvas;
        mc.globalCompositeOperation = 'source-over'; mc.clearRect(0, 0, doc.w, doc.h); mc.drawImage(s2, 0, 0); mc.globalCompositeOperation = 'destination-in'; mc.drawImage(src, 0, 0);
        tc.globalAlpha = L[k].opacity; tc.globalCompositeOperation = L[k].blend; tc.drawImage(m, 0, 0);
      }
      tc.globalAlpha = 1; tc.globalCompositeOperation = 'source-over'; drawOne(ctx, l, t);
    }
    i = j;
  }
}
function drawPaper(ctx) { if (doc.bg.visible) { ctx.fillStyle = doc.bg.color; ctx.fillRect(0, 0, doc.w, doc.h); } }
function updateGhosts() {
  const f = frames(), a = doc.anim, cur = f.indexOf(curFrameLayer());
  let key = a.on + '|' + a.onion + '|' + cur + '|' + a.onionPrev + '|' + a.onionNext + '|' + a.onionOp;
  if (a.on && a.onion) for (let d = -a.onionPrev; d <= a.onionNext; d++) { const l = f[cur + d]; if (l && d) key += '|' + l.id + ':' + (l.ver || 0) + (l.visible ? '' : 'h'); }
  if (key === V.ghostKey) return; V.ghostKey = key;
  f.forEach(l => l.ghost = null); if (!a.on || !a.onion) return;
  const mkG = (l, col, alpha) => {
    if (!l || !l.visible) return;
    const c = tmpCanvas('gh' + f.indexOf(l), doc.w, doc.h), x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, doc.w, doc.h); x.drawImage(l.canvas, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.globalAlpha = .85; x.fillRect(0, 0, doc.w, doc.h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    l.ghost = { c, a: alpha };
  };
  for (let d = 1; d <= a.onionPrev; d++) mkG(f[cur - d], '#ff4d6d', a.onionOp * (1 - (d - 1) / (a.onionPrev + .5)));
  for (let d = 1; d <= a.onionNext; d++) mkG(f[cur + d], '#27d3a2', a.onionOp * (1 - (d - 1) / (a.onionNext + .5)));
}
function ensureFull() {
  if (!V.fullDirty) return; V.fullDirty = false;
  updateGhosts();
  const c = V.fullCtx; c.clearRect(0, 0, doc.w, doc.h); drawPaper(c); drawStack(c);
}
/* flat render for export/thumbs: opts.frameLayer selects an animation frame */
function renderFlat(w, h, o = {}) {
  const out = mk(w, h), c = out.getContext('2d'); c.imageSmoothingQuality = 'high';
  const tmp = tmpCanvas('flat', doc.w, doc.h), t = tmp.getContext('2d'); t.clearRect(0, 0, doc.w, doc.h);
  if (o.paper !== false) drawPaper(t);
  const prevHide = V.hideRef, prevPlay = V.playFrame; V.hideRef = true; if (o.frameLayer) V.playFrame = o.frameLayer;
  const wasAnim = doc.anim.on; if (o.noAnim) doc.anim.on = false;
  drawStack(t, { export: true, show: o.show }); V.hideRef = prevHide; V.playFrame = prevPlay; doc.anim.on = wasAnim;
  c.drawImage(tmp, 0, 0, w, h); return out;
}

/* ===== view transform ===== */
function viewMatrix() { const s = V.scale; return [Math.cos(V.rot) * s * (V.flip ? -1 : 1), Math.sin(V.rot) * s * (V.flip ? -1 : 1), -Math.sin(V.rot) * s, Math.cos(V.rot) * s, V.tx, V.ty]; }
function toDoc(sx, sy) { // screen css px -> doc
  const [a, b, c, d, e, f] = viewMatrix(), det = a * d - b * c, x = sx - e, y = sy - f;
  return [(d * x - c * y) / det, (-b * x + a * y) / det];
}
function toScreen(x, y) { const [a, b, c, d, e, f] = viewMatrix(); return [a * x + c * y + e, b * x + d * y + f]; }
function fitView(pad = 0) {
  if (!doc || !V.w) return; const m = 14 + pad, sw = V.w - m * 2, sh = V.h - m * 2 - 70;
  V.scale = Math.min(sw / doc.w, sh / doc.h); V.rot = 0; V.tx = V.w / 2 - doc.w * V.scale / 2; V.ty = (V.h + 56) / 2 - doc.h * V.scale / 2 - 10; V.flip = false; requestRender();
}
function zoomAt(sx, sy, f) {
  const [dx, dy] = toDoc(sx, sy); V.scale = clamp(V.scale * f, .05, 64);
  const [nx, ny] = toScreen(dx, dy); V.tx += sx - nx; V.ty += sy - ny; requestRender();
}
function requestRender() { V.need = true; }
function resizeView() {
  const r = $('#stage').getBoundingClientRect(); V.rect = r; V.dpr = Math.min(window.devicePixelRatio || 1, 2); V.w = r.width; V.h = r.height;
  for (const c of [V.canvas, V.ui]) { c.width = Math.round(r.width * V.dpr); c.height = Math.round(r.height * V.dpr); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; }
  requestRender();
}
const renderHooks = []; // overlay painters (ctx in screen px)
/* cheap soft paper shadow (a few translucent rects instead of a per-frame shadowBlur) */
function drawPaperShadow(c) {
  const s = 1 / V.scale; c.fillStyle = 'rgba(0,0,0,.13)';
  for (let k = 1; k <= 4; k++) { const e = k * 4.5 * s; c.fillRect(-e, -e + 5 * s, doc.w + e * 2, doc.h + e * 2); }
}
function renderView() {
  if (!doc) return; const c = V.ctx, d = V.dpr;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#09090f'; c.fillRect(0, 0, V.canvas.width, V.canvas.height);
  const m = viewMatrix(); c.setTransform(m[0] * d, m[1] * d, m[2] * d, m[3] * d, m[4] * d, m[5] * d);
  // while drawing / navigating use cheap bilinear sampling; a quality pass is drawn when idle
  const busy = (stroke && stroke.live) || In.gest || (typeof Anim !== 'undefined' && Anim.playing);
  c.imageSmoothingEnabled = V.scale < 3; c.imageSmoothingQuality = busy ? 'low' : 'medium';
  V.hq = !busy;
  drawPaperShadow(c);
  if (!doc.bg.visible) { drawChecker(c); }
  const st = stroke && stroke.live ? stroke : null, fl = (Float.active || Float.prev) ? Float : null;
  if (st && st.fast) {
    const l = st.layer; c.drawImage(V.below, 0, 0); drawOne(c, l, st.direct ? l.canvas : V.activeComp);
    if (st.above === 'cache') c.drawImage(V.above, 0, 0); else if (st.above !== 'none') drawStack(c, { from: layerIdx(l) + 1 });
  } else if ((st && !st.direct) || fl) {
    const l = st ? st.layer : Float.layer; const repl = new Map(); repl.set(l, V.activeComp);
    if (!V.comp) { V.comp = mk(doc.w, doc.h); V.compCtx = V.comp.getContext('2d'); }
    updateGhosts(); V.compCtx.clearRect(0, 0, doc.w, doc.h); drawPaper(V.compCtx); drawStack(V.compCtx, { repl }); c.drawImage(V.comp, 0, 0);
  } else { ensureFull(); c.drawImage(V.full, 0, 0); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  // UI overlay
  const u = V.uictx; u.setTransform(1, 0, 0, 1, 0, 0); u.clearRect(0, 0, V.ui.width, V.ui.height); u.setTransform(d, 0, 0, d, 0, 0);
  for (const f of renderHooks) f(u);
}
function drawChecker(c) {
  c.save(); c.beginPath(); c.rect(0, 0, doc.w, doc.h); c.clip(); const s = Math.max(8, 16 / V.scale);
  c.fillStyle = '#d9d9e0'; c.fillRect(0, 0, doc.w, doc.h); c.fillStyle = '#f4f4f8';
  for (let y = 0; y * s < doc.h; y++) for (let x = 0; x * s < doc.w; x++) if ((x + y) & 1) c.fillRect(x * s, y * s, s, s);
  c.restore();
}
function loop() {
  if (V.need) { V.need = false; if (stroke && stroke.live) stroke.flush(); renderView(); }
  else if (doc && V.hq === false && !(stroke && stroke.live) && !In.gest && !Anim.playing && $('#studio').classList.contains('on')) renderView(); // final high-quality pass after interaction
  V.raf = requestAnimationFrame(loop);
}

/* ===== history ===== */
const H = {
  stack: [], idx: 0, bytes: 0, MAX: 280 * 1024 * 1024,
  reset() { this.stack = []; this.idx = 0; this.bytes = 0; bus.emit('hist'); },
  push(e) {
    this.stack.length = this.idx; this.stack.push(e); this.idx = this.stack.length; this.bytes = this.stack.reduce((a, x) => a + (x.bytes || 0), 0);
    while (this.stack.length > 2 && (this.bytes > this.MAX || this.stack.length > 120)) { const o = this.stack.shift(); this.bytes -= o.bytes || 0; this.idx--; }
    doc.modified = Date.now(); bus.emit('hist'); scheduleSave();
  },
  undo() { if (this.idx > 0) { Float.active && Float.cancel(); this.stack[--this.idx].undo(); afterHist(); } },
  redo() { if (this.idx < this.stack.length) { Float.active && Float.cancel(); this.stack[this.idx++].redo(); afterHist(); } }
};
function afterHist() { V.ghostKey = ''; doc.layers.forEach(l => l.thumbDirty = true); V.fullDirty = true; requestRender(); bus.emit('hist'); bus.emit('layers'); scheduleSave(); }
function grab(l, bb) { const c = mk(bb.w, bb.h); c.getContext('2d').drawImage(l.canvas, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h); return c; }
function putPatch(l, bb, src) { l.ver = (l.ver || 0) + 1; l.ctx.save(); l.ctx.globalCompositeOperation = 'source-over'; l.ctx.clearRect(bb.x, bb.y, bb.w, bb.h); l.ctx.drawImage(src, bb.x, bb.y); l.ctx.restore(); l.dirty = true; l.thumbDirty = true; }
/* push an undoable pixel patch; `before` must be grabbed before modifying */
function pushPatch(l, bb, before) {
  const after = grab(l, bb);
  H.push({ bytes: bb.w * bb.h * 8, undo() { putPatch(l, bb, before); }, redo() { putPatch(l, bb, after); } });
}
function fullBB() { return { x: 0, y: 0, w: doc.w, h: doc.h }; }
function clipBB(bb) { const x = clamp(Math.floor(bb.x), 0, doc.w), y = clamp(Math.floor(bb.y), 0, doc.h), x2 = clamp(Math.ceil(bb.x + bb.w), 0, doc.w), y2 = clamp(Math.ceil(bb.y + bb.h), 0, doc.h); return { x, y, w: x2 - x, h: y2 - y }; }
/* run fn(l) as one undoable full-layer operation */
function withUndo(l, fn, bb) { bb = bb || fullBB(); const before = grab(l, bb); fn(l); touch(l); pushPatch(l, bb, before); }
function cmd(name, undo, redo, bytes = 0) { H.push({ name, undo, redo, bytes }); }

/* ===== layer operations ===== */
function addLayer(name, at) {
  const l = new Layer(doc.w, doc.h, name || 'Layer ' + (doc.layers.length + 1)); const prevCur = doc.cur;
  const i = at == null ? layerIdx(curLayer()) + 1 : at; doc.layers.splice(i, 0, l); doc.cur = l.id;
  cmd('add layer', () => { doc.layers.splice(doc.layers.indexOf(l), 1); doc.cur = prevCur; layersChanged(); }, () => { doc.layers.splice(i, 0, l); doc.cur = l.id; layersChanged(); });
  layersChanged(); return l;
}
function layersChanged() { V.ghostKey = ''; V.fullDirty = true; requestRender(); bus.emit('layers'); scheduleSave(); }
function deleteLayer(l) {
  if (doc.layers.length < 2) { toast('Need at least one layer'); return; }
  const i = layerIdx(l), prev = doc.cur; doc.layers.splice(i, 1); doc.cur = doc.layers[Math.max(0, i - 1)].id;
  cmd('del layer', () => { doc.layers.splice(i, 0, l); doc.cur = prev; layersChanged(); }, () => { doc.layers.splice(doc.layers.indexOf(l), 1); doc.cur = doc.layers[Math.max(0, i - 1)].id; layersChanged(); }, doc.w * doc.h * 4);
  layersChanged();
}
function duplicateLayer(l) {
  const n = new Layer(doc.w, doc.h, l.name + ' copy'); n.ctx.drawImage(l.canvas, 0, 0); Object.assign(n, { opacity: l.opacity, blend: l.blend, clip: l.clip, role: l.role, hold: l.hold, alphaLock: l.alphaLock });
  const i = layerIdx(l) + 1, prev = doc.cur; doc.layers.splice(i, 0, n); doc.cur = n.id;
  cmd('dup layer', () => { doc.layers.splice(doc.layers.indexOf(n), 1); doc.cur = prev; layersChanged(); }, () => { doc.layers.splice(i, 0, n); doc.cur = n.id; layersChanged(); }, doc.w * doc.h * 4);
  layersChanged(); return n;
}
function moveLayer(l, to) {
  const i = layerIdx(l); to = clamp(to, 0, doc.layers.length - 1); if (i === to) return;
  doc.layers.splice(i, 1); doc.layers.splice(to, 0, l);
  cmd('move layer', () => { doc.layers.splice(doc.layers.indexOf(l), 1); doc.layers.splice(i, 0, l); layersChanged(); }, () => { doc.layers.splice(doc.layers.indexOf(l), 1); doc.layers.splice(to, 0, l); layersChanged(); });
  layersChanged();
}
function mergeDown(l) {
  const i = layerIdx(l); if (i < 1) return; const b = doc.layers[i - 1], before = grab(b, fullBB());
  const lbefore = grab(l, fullBB()), lmeta = l.meta(), prev = doc.cur;
  b.ctx.globalAlpha = l.opacity; b.ctx.globalCompositeOperation = l.blend; b.ctx.drawImage(l.canvas, 0, 0); b.ctx.globalAlpha = 1; b.ctx.globalCompositeOperation = 'source-over';
  const after = grab(b, fullBB()); doc.layers.splice(i, 1); doc.cur = b.id; b.dirty = true; b.thumbDirty = true;
  cmd('merge', () => { putPatch(b, fullBB(), before); doc.layers.splice(i, 0, l); doc.cur = prev; layersChanged(); }, () => { putPatch(b, fullBB(), after); doc.layers.splice(doc.layers.indexOf(l), 1); doc.cur = b.id; layersChanged(); }, doc.w * doc.h * 12);
  layersChanged();
}
function setLayerProp(l, k, v, quiet) {
  const old = l[k]; if (old === v) return; l[k] = v;
  if (!quiet) cmd('prop', () => { l[k] = old; layersChanged(); }, () => { l[k] = v; layersChanged(); });
  l.dirty = true; doc.dirtyMeta = true; layersChanged();
}
function flattenVisible() {
  const c = renderFlat(doc.w, doc.h, { paper: false, noAnim: true }); return c;
}

/* ===== selection state ===== */
const sel = { mask: null, active: false, bounds: null, over: null, path: null };
function selClear(record = true) {
  if (!sel.active) return; const prev = { m: sel.mask, b: sel.bounds }; sel.mask = null; sel.active = false; sel.bounds = null; sel.over = null; sel.path = null; requestRender(); bus.emit('sel');
  if (record) cmd('desel', () => { sel.mask = prev.m; sel.bounds = prev.b; sel.active = true; selOverlay(); bus.emit('sel'); }, () => { sel.mask = null; sel.active = false; sel.bounds = null; sel.over = null; requestRender(); bus.emit('sel'); });
}
function selSet(maskCanvas, record = true) {
  const prev = { m: sel.mask, b: sel.bounds, a: sel.active };
  sel.mask = maskCanvas; sel.active = !!maskCanvas; sel.path = null; computeBounds(); selOverlay(); bus.emit('sel');
  const nm = sel.mask, nb = sel.bounds;
  if (record) cmd('select', () => { sel.mask = prev.m; sel.bounds = prev.b; sel.active = prev.a; selOverlay(); bus.emit('sel'); }, () => { sel.mask = nm; sel.bounds = nb; sel.active = !!nm; selOverlay(); bus.emit('sel'); }, doc.w * doc.h * 4);
}
function computeBounds() {
  if (!sel.mask) { sel.bounds = null; return; }
  const w = sel.mask.width, hh = sel.mask.height, d = sel.mask.getContext('2d').getImageData(0, 0, w, hh).data; let x0 = w, y0 = hh, x1 = -1, y1 = -1;
  for (let y = 0; y < hh; y++) { const r = y * w * 4; for (let x = 0; x < w; x++) if (d[r + x * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
  if (x1 < 0) { sel.active = false; sel.mask = null; sel.bounds = null; return; }
  sel.bounds = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
let _stripe = null;
function selOverlay() {
  if (!sel.active || !sel.mask) { sel.over = null; requestRender(); return; }
  if (!_stripe) { const s = mk(12, 12), x = s.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.fillStyle = 'rgba(20,16,40,.28)'; x.fillRect(0, 0, 12, 12); x.beginPath(); x.moveTo(-2, 14); x.lineTo(14, -2); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(10, 14); x.lineTo(14, 10); x.stroke(); _stripe = s; }
  const o = sel.over && sel.over.width === doc.w && sel.over.height === doc.h ? sel.over : mk(doc.w, doc.h), x = o.getContext('2d');
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, doc.w, doc.h); x.fillStyle = x.createPattern(_stripe, 'repeat'); x.fillRect(0, 0, doc.w, doc.h);
  x.globalCompositeOperation = 'destination-out'; x.drawImage(sel.mask, 0, 0); x.globalCompositeOperation = 'source-over'; sel.over = o; requestRender();
}
/* apply selection mask to a canvas region content (keeps only selected pixels) */
function maskTo(c, bbox) { if (!sel.active) return; const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(sel.mask, bbox ? -bbox.x : 0, bbox ? -bbox.y : 0); x.globalCompositeOperation = 'source-over'; }
renderHooks.push(u => {
  if (!doc || !sel.over) return; const m = viewMatrix(), d = 1; u.save(); u.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); u.imageSmoothingEnabled = V.scale < 3; u.drawImage(sel.over, 0, 0); u.restore();
});
