/* ===== Tools: flood fill, auto flats, selection, transform, gradient, text, liquify, adjustments ===== */

/* ---------- binary mask helpers ---------- */
function boxMorph(a, w, h, r, erode) { // square-kernel erode/dilate via prefix sums (separable)
  if (r <= 0) return a; const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h), full = 2 * r + 1;
  const pre = new Int32Array(Math.max(w, h) + 1);
  for (let y = 0; y < h; y++) { const o = y * w; pre[0] = 0; for (let x = 0; x < w; x++) pre[x + 1] = pre[x] + a[o + x]; for (let x = 0; x < w; x++) { const lo = Math.max(0, x - r), hi = Math.min(w, x + r + 1), s = pre[hi] - pre[lo]; tmp[o + x] = erode ? (s === hi - lo && (hi - lo === full || true) ? 1 : 0) : (s > 0 ? 1 : 0); } }
  for (let x = 0; x < w; x++) { pre[0] = 0; for (let y = 0; y < h; y++) pre[y + 1] = pre[y] + tmp[y * w + x]; for (let y = 0; y < h; y++) { const lo = Math.max(0, y - r), hi = Math.min(h, y + r + 1), s = pre[hi] - pre[lo]; out[y * w + x] = erode ? (s === hi - lo ? 1 : 0) : (s > 0 ? 1 : 0); } }
  return out;
}
function floodFrom(reg, w, h, sx, sy) { // 4-connected scanline flood inside reg (Uint8) -> Uint8 mask
  const out = new Uint8Array(w * h); if (sx < 0 || sy < 0 || sx >= w || sy >= h || !reg[sy * w + sx]) return out;
  const st = [sx, sy];
  while (st.length) {
    const y = st.pop(), x0 = st.pop(); let x = x0; const row = y * w;
    while (x >= 0 && reg[row + x] && !out[row + x]) x--; x++;
    let upA = false, dnA = false;
    while (x < w && reg[row + x] && !out[row + x]) {
      out[row + x] = 1;
      if (y > 0) { const i = row - w + x; if (reg[i] && !out[i]) { if (!upA) { st.push(x, y - 1); upA = true; } } else upA = false; }
      if (y < h - 1) { const i = row + w + x; if (reg[i] && !out[i]) { if (!dnA) { st.push(x, y + 1); dnA = true; } } else dnA = false; }
      x++;
    }
  }
  return out;
}
function regionMask(src, sx, sy, tol, gap) { // returns {m, w, h}
  const w = doc.w, h = doc.h, d = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const si = (sy * w + sx) * 4, r0 = d[si], g0 = d[si + 1], b0 = d[si + 2], a0 = d[si + 3], reg = new Uint8Array(w * h), t = tol * 2.55;
  for (let i = 0, p = 0; p < reg.length; p++, i += 4) {
    const da = Math.abs(d[i + 3] - a0); let dm = da;
    if (a0 > 0 || d[i + 3] > 0) { const ka = d[i + 3] / 255, k0 = a0 / 255; dm = Math.max(da, Math.abs(d[i] * ka - r0 * k0), Math.abs(d[i + 1] * ka - g0 * k0), Math.abs(d[i + 2] * ka - b0 * k0)); }
    reg[p] = dm <= t ? 1 : 0;
  }
  let core;
  if (gap > 0) { const er = boxMorph(reg, w, h, gap, true); core = floodFrom(er, w, h, sx, sy); if (!core[sy * w + sx]) core = floodFrom(reg, w, h, sx, sy); else { const dl = boxMorph(core, w, h, gap + 1, false); for (let i = 0; i < dl.length; i++) dl[i] = dl[i] & reg[i]; core = dl; } }
  else core = floodFrom(reg, w, h, sx, sy);
  return core;
}
function maskToCanvas(m, color, expand) {
  const w = doc.w, h = doc.h; if (expand > 0) m = boxMorph(m, w, h, expand, false);
  const [r, g, b] = color ? hex2rgb(color) : [255, 255, 255], c = mk(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), o = id.data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let p = 0, i = 0; p < m.length; p++, i += 4) if (m[p]) { o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255; const yy = (p / w) | 0, xx = p - yy * w; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
  x.putImageData(id, 0, 0); return { c, bb: x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}
function fillSource() {
  const f = S.fill.sample;
  if (f === 'ref') { const r = doc.layers.find(l => l.lineRef); if (r) return r.canvas; toast('No reference layer set — using merged'); }
  if (f === 'layer') return curLayer().canvas;
  ensureFull(); const c = mk(doc.w, doc.h); c.getContext('2d').drawImage(V.full, 0, 0); return c;
}
function paintMaskOnLayer(l, mc, bb, composite) {
  bb = clipBB({ x: bb.x - 1, y: bb.y - 1, w: bb.w + 2, h: bb.h + 2 }); const before = grab(l, bb);
  if (sel.active) maskTo(mc);
  l.ctx.globalCompositeOperation = composite || (l.alphaLock ? 'source-atop' : 'source-over'); l.ctx.drawImage(mc, 0, 0); l.ctx.globalCompositeOperation = 'source-over';
  touch(l); pushPatch(l, bb, before);
}
const Fill = {
  at(x, y) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) return;
    const l = curLayer(); const t0 = performance.now();
    const m = regionMask(fillSource(), x, y, S.fill.tol, S.fill.gap);
    const { c, bb } = maskToCanvas(m, S.color, S.fill.expand); if (!bb) return;
    paintMaskOnLayer(l, c, bb); haptic(10); commitRecent();
  },
  lasso(pts) {
    const l = curLayer(), c = mk(doc.w, doc.h), x = c.getContext('2d'); x.fillStyle = S.color; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); x.fill();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    paintMaskOnLayer(l, c, clipBB({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 })); commitRecent();
  },
  layerFill(color) { const l = curLayer(); if (l.locked) return toast('Layer locked'); const c = mk(doc.w, doc.h), x = c.getContext('2d'); x.fillStyle = color || S.color; x.fillRect(0, 0, doc.w, doc.h); paintMaskOnLayer(l, c, sel.active ? sel.bounds : fullBB()); },
  /* fills every enclosed region of the line art with flat colours on a new layer below it */
  autoFlats(skipLargest = true) {
    const line = doc.layers.find(l => l.lineRef) || curLayer(), w = doc.w, h = doc.h;
    const d = line.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, free = new Uint8Array(w * h);
    for (let p = 0, i = 3; p < free.length; p++, i += 4) free[p] = d[i] < 90 ? 1 : 0;
    const lab = new Int32Array(w * h), sizes = [0], touches = [false]; let n = 0; const st = [];
    for (let s = 0; s < free.length; s++) {
      if (!free[s] || lab[s]) continue; n++; let cnt = 0, tb = false; st.push(s); lab[s] = n;
      while (st.length) { const p = st.pop(); cnt++; const y = (p / w) | 0, x = p - y * w; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) tb = true;
        if (x > 0 && free[p - 1] && !lab[p - 1]) { lab[p - 1] = n; st.push(p - 1); } if (x < w - 1 && free[p + 1] && !lab[p + 1]) { lab[p + 1] = n; st.push(p + 1); }
        if (y > 0 && free[p - w] && !lab[p - w]) { lab[p - w] = n; st.push(p - w); } if (y < h - 1 && free[p + w] && !lab[p + w]) { lab[p + w] = n; st.push(p + w); } }
      sizes.push(cnt); touches.push(tb);
    }
    let big = 0; for (let i = 1; i <= n; i++) if (touches[i] && sizes[i] > (sizes[big] || 0)) big = i;
    const cols = new Uint8Array((n + 1) * 3), [h0] = hex2hsv(S.color);
    for (let i = 1; i <= n; i++) { const c = hsv2rgb(h0 + i * 137.508, .32 + (i % 3) * .1, .95 - (i % 4) * .06); cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2]; }
    const nl = new Layer(w, h, 'Flats'), x = nl.ctx, id = x.createImageData(w, h), o = id.data;
    for (let p = 0, i = 0; p < lab.length; p++, i += 4) { let L = lab[p]; if (!L) { // line pixel: borrow neighbour label so flats tuck under lines
        L = (p > 0 && lab[p - 1]) || (p + 1 < lab.length && lab[p + 1]) || (p >= w && lab[p - w]) || (p + w < lab.length && lab[p + w]) || 0; }
      if (!L || sizes[L] < 12 || (skipLargest && L === big)) continue; o[i] = cols[L * 3]; o[i + 1] = cols[L * 3 + 1]; o[i + 2] = cols[L * 3 + 2]; o[i + 3] = 255; }
    x.putImageData(id, 0, 0); const at = layerIdx(line); doc.layers.splice(at, 0, nl); doc.cur = nl.id;
    cmd('flats', () => { doc.layers.splice(doc.layers.indexOf(nl), 1); doc.cur = line.id; layersChanged(); }, () => { doc.layers.splice(at, 0, nl); doc.cur = nl.id; layersChanged(); }, w * h * 4);
    layersChanged(); toast('Auto-filled ' + (n - (skipLargest ? 1 : 0)) + ' regions — tap with Fill to recolour');
  }
};

/* ---------- selection ---------- */
const Sel = {
  combine(drawFn, op) {
    const m = mk(doc.w, doc.h), x = m.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#fff';
    if (op !== 'replace' && sel.active && sel.mask) x.drawImage(sel.mask, 0, 0);
    if (op === 'sub') x.globalCompositeOperation = 'destination-out'; else if (op === 'and') x.globalCompositeOperation = 'destination-in';
    drawFn(x); x.globalCompositeOperation = 'source-over'; return m;
  },
  shape(kind, s, op) {
    const m = this.combine(x => {
      x.beginPath();
      if (kind === 'rect') x.rect(Math.min(s.a.x, s.b.x), Math.min(s.a.y, s.b.y), Math.abs(s.b.x - s.a.x), Math.abs(s.b.y - s.a.y));
      else if (kind === 'ellipse') x.ellipse((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, Math.abs(s.b.x - s.a.x) / 2, Math.abs(s.b.y - s.a.y) / 2, 0, 0, TAU);
      else s.pts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y));
      x.closePath(); x.fill();
    }, op);
    selSet(m);
  },
  wand(px, py, op) {
    px = Math.floor(px); py = Math.floor(py); if (px < 0 || py < 0 || px >= doc.w || py >= doc.h) return;
    const reg = regionMask(fillSource(), px, py, S.fill.tol, 0); const { c } = maskToCanvas(reg, '#ffffff', 1);
    selSet(this.combine(x => x.drawImage(c, 0, 0), op)); haptic(8);
  },
  all() { selSet(this.combine(x => x.fillRect(0, 0, doc.w, doc.h), 'replace')); },
  invert() { const m = mk(doc.w, doc.h), x = m.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, doc.w, doc.h); if (sel.active) { x.globalCompositeOperation = 'destination-out'; x.drawImage(sel.mask, 0, 0); } selSet(m); },
  feather(r) { if (!sel.active) return; const m = mk(doc.w, doc.h), x = m.getContext('2d'); x.filter = `blur(${r}px)`; x.drawImage(sel.mask, 0, 0); x.filter = 'none'; selSet(m); },
  fromLayer() { const m = mk(doc.w, doc.h), x = m.getContext('2d'); x.drawImage(curLayer().canvas, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, doc.w, doc.h); selSet(m); },
  toLayer(cut) {
    const l = curLayer(); if (!sel.active) return toast('Make a selection first');
    const n = new Layer(doc.w, doc.h, l.name + (cut ? ' (cut)' : ' (copy)')); n.ctx.drawImage(l.canvas, 0, 0); maskTo(n.canvas);
    const at = layerIdx(l) + 1; let before = null;
    if (cut) { before = grab(l, fullBB()); l.ctx.globalCompositeOperation = 'destination-out'; l.ctx.drawImage(sel.mask, 0, 0); l.ctx.globalCompositeOperation = 'source-over'; touch(l); }
    const after = cut ? grab(l, fullBB()) : null; doc.layers.splice(at, 0, n); const prev = doc.cur; doc.cur = n.id;
    cmd('copy sel', () => { doc.layers.splice(doc.layers.indexOf(n), 1); if (cut) putPatch(l, fullBB(), before); doc.cur = prev; layersChanged(); }, () => { if (cut) putPatch(l, fullBB(), after); doc.layers.splice(at, 0, n); doc.cur = n.id; layersChanged(); }, doc.w * doc.h * 8);
    selClear(false); layersChanged(); toast(cut ? 'Cut to new layer' : 'Copied to new layer');
  },
  clearContent() { const l = curLayer(); if (!sel.active || l.locked) return; withUndo(l, () => { l.ctx.globalCompositeOperation = 'destination-out'; l.ctx.drawImage(sel.mask, 0, 0); l.ctx.globalCompositeOperation = 'source-over'; }); }
};

/* ---------- Float: free transform / previews ---------- */
const Float = {
  active: false, prev: false, layer: null, src: null, cx: 0, cy: 0, sx: 1, sy: 1, r: 0, uniform: true, mode: null, before: null, withSel: false, newLayer: null, paint: null,
  beginFromLayer() {
    const l = curLayer(); if (!l || l.locked) { toast('Layer locked'); return false; }
    let bb;
    if (sel.active) bb = sel.bounds; else bb = contentBounds(l);
    if (!bb) { toast('Nothing to transform on this layer'); return false; }
    this.before = grab(l, fullBB()); const src = mk(bb.w, bb.h), x = src.getContext('2d'); x.drawImage(l.canvas, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h);
    if (sel.active) { x.globalCompositeOperation = 'destination-in'; x.drawImage(sel.mask, -bb.x, -bb.y); x.globalCompositeOperation = 'source-over'; l.ctx.globalCompositeOperation = 'destination-out'; l.ctx.drawImage(sel.mask, 0, 0); l.ctx.globalCompositeOperation = 'source-over'; this.selMask = grab({ canvas: sel.mask }, bb); }
    else { l.ctx.clearRect(bb.x, bb.y, bb.w, bb.h); this.selMask = null; }
    this.withSel = sel.active; this.setup(l, src, bb.x + bb.w / 2, bb.y + bb.h / 2, 1); this.newLayer = null; return true;
  },
  beginWith(canvas, name, fit = .8) { // import image / text as new layer
    const l = addLayer(name || 'Image'); this.before = grab(l, fullBB()); const k = Math.min(1, doc.w * fit / canvas.width, doc.h * fit / canvas.height);
    this.selMask = null; this.withSel = false; this.setup(l, canvas, doc.w / 2, doc.h / 2, k); this.newLayer = l; setTool('xform', true);
  },
  setup(l, src, cx, cy, k) { this.layer = l; this.src = src; this.cx = cx; this.cy = cy; this.sx = this.sy = k; this.r = 0; this.active = true; this.paint = null; this.refresh(); bus.emit('float'); },
  mat() { const c = Math.cos(this.r), s = Math.sin(this.r); return [c * this.sx, s * this.sx, -s * this.sy, c * this.sy, this.cx, this.cy]; },
  corners() { const w = this.src.width / 2, h = this.src.height / 2, m = this.mat(); return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); },
  draw(ctx) { const m = this.mat(); ctx.save(); ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(this.src, -this.src.width / 2, -this.src.height / 2); ctx.restore(); },
  refresh() { const a = V.actCtx; a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, doc.w, doc.h); a.drawImage(this.layer.canvas, 0, 0); if (this.paint) this.paint(a); else if (this.active) this.draw(a); requestRender(); },
  hit(p) {
    const cs = this.corners().map(c => toScreen(c[0], c[1])); for (let i = 0; i < 4; i++) if (Math.hypot(cs[i][0] - p.sx, cs[i][1] - p.sy) < 28) return 'c' + i;
    const top = [(cs[0][0] + cs[1][0]) / 2, (cs[0][1] + cs[1][1]) / 2], ctr = toScreen(this.cx, this.cy), dx = top[0] - ctr[0], dy = top[1] - ctr[1], L = Math.hypot(dx, dy) || 1, rh = [top[0] + dx / L * 34, top[1] + dy / L * 34];
    if (Math.hypot(rh[0] - p.sx, rh[1] - p.sy) < 26) return 'rot';
    for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (Math.hypot(mx - p.sx, my - p.sy) < 24) return 'e' + i; }
    return 'move';
  },
  down(p) { if (!this.active) return false; this.mode = this.hit(p); this.p0 = p; this.s0 = { cx: this.cx, cy: this.cy, sx: this.sx, sy: this.sy, r: this.r }; return true; },
  move(p) {
    const s0 = this.s0, m = this.mode; if (!m) return;
    if (m === 'move') { this.cx = s0.cx + p.x - this.p0.x; this.cy = s0.cy + p.y - this.p0.y; }
    else if (m === 'rot') { const a0 = Math.atan2(this.p0.y - s0.cy, this.p0.x - s0.cx), a1 = Math.atan2(p.y - s0.cy, p.x - s0.cx); let r = s0.r + a1 - a0; const sn = Math.round(r / (Math.PI / 12)) * Math.PI / 12; if (Math.abs(sn - r) < .05) r = sn; this.r = r; }
    else {
      const c = Math.cos(-s0.r), s = Math.sin(-s0.r), loc = (q) => { const x = q.x - s0.cx, y = q.y - s0.cy; return [x * c - y * s, x * s + y * c]; };
      const a = loc(this.p0), b = loc(p);
      if (m[0] === 'c') { if (this.uniform) { const k = Math.hypot(b[0], b[1]) / (Math.hypot(a[0], a[1]) || 1); this.sx = s0.sx * k; this.sy = s0.sy * k; } else { this.sx = s0.sx * (b[0] / (a[0] || 1)); this.sy = s0.sy * (b[1] / (a[1] || 1)); } }
      else { const i = +m[1]; if (i === 0 || i === 2) this.sy = s0.sy * (b[1] / (a[1] || 1)); else this.sx = s0.sx * (b[0] / (a[0] || 1)); }
    }
    this.refresh();
  },
  up() { this.mode = null; },
  flip(h) { if (h) this.sx *= -1; else this.sy *= -1; this.refresh(); },
  rot90() { this.r += Math.PI / 2; this.refresh(); },
  fit() { const k = Math.min(doc.w / this.src.width, doc.h / this.src.height); this.sx = Math.sign(this.sx) * k; this.sy = Math.sign(this.sy) * k; this.r = 0; this.cx = doc.w / 2; this.cy = doc.h / 2; this.refresh(); },
  commit() {
    if (!this.active) return; const l = this.layer; this.draw(l.ctx); const after = grab(l, fullBB()), before = this.before;
    if (this.withSel && this.selMask) { const m = mk(doc.w, doc.h); const s = this.src; this.src = this.selMask; this.draw(m.getContext('2d')); this.src = s; selSet(m, false); }
    const nl = this.newLayer;
    H.push({ bytes: doc.w * doc.h * 8, undo() { putPatch(l, fullBB(), before); }, redo() { putPatch(l, fullBB(), after); } });
    this.end(); touch(l); bus.emit('layers');
  },
  cancel() { if (!this.active) return; const l = this.layer; putPatch(l, fullBB(), this.before); if (this.newLayer && H.stack[H.idx - 1]) { /* leave empty layer; user can delete */ } this.end(); touch(l); },
  end() { this.active = false; this.src = null; this.before = null; this.mode = null; this.selMask = null; V.fullDirty = true; requestRender(); bus.emit('float'); }
};
function contentBounds(l) {
  const w = doc.w, h = doc.h, d = l.canvas.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { const r = y * w * 4; for (let x = 0; x < w; x++) if (d[r + x * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
renderHooks.push(u => {
  if (!Float.active || S.hideUI) return; const cs = Float.corners().map(c => toScreen(c[0], c[1]));
  u.save(); u.strokeStyle = '#fff'; u.lineWidth = 1.5; u.shadowColor = 'rgba(0,0,0,.6)'; u.shadowBlur = 4; u.beginPath(); cs.forEach((c, i) => i ? u.lineTo(c[0], c[1]) : u.moveTo(c[0], c[1])); u.closePath(); u.stroke();
  const top = [(cs[0][0] + cs[1][0]) / 2, (cs[0][1] + cs[1][1]) / 2], ctr = toScreen(Float.cx, Float.cy), dx = top[0] - ctr[0], dy = top[1] - ctr[1], L = Math.hypot(dx, dy) || 1, rh = [top[0] + dx / L * 34, top[1] + dy / L * 34];
  u.beginPath(); u.moveTo(top[0], top[1]); u.lineTo(rh[0], rh[1]); u.stroke();
  const dot = (x, y, r, f) => { u.beginPath(); u.arc(x, y, r, 0, TAU); u.fillStyle = f; u.fill(); u.stroke(); };
  cs.forEach(c => dot(c[0], c[1], 8, '#7c5cff')); for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; dot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5.5, '#fff'); }
  dot(rh[0], rh[1], 9, '#ff5c8a'); u.restore();
});

/* ---------- gradient ---------- */
const Grad = {
  a: null, b: null, type: 'linear', fade: false,
  begin() { Float.prev = true; Float.layer = curLayer(); Float.paint = a => this.paintTo(a); Float.refresh(); },
  make(ctx) {
    const a = this.a, b = this.b, c2 = this.fade ? S.color + '00' : S.color2; let g;
    if (this.type === 'radial') g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))); else g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, S.color); g.addColorStop(1, c2); return g;
  },
  paintTo(ctx) { const t = tmpCanvas('grad', doc.w, doc.h), x = t.getContext('2d'); x.clearRect(0, 0, doc.w, doc.h); x.fillStyle = this.make(x); x.fillRect(0, 0, doc.w, doc.h); if (sel.active) maskTo(t); ctx.globalCompositeOperation = Float.layer.alphaLock ? 'source-atop' : 'source-over'; ctx.drawImage(t, 0, 0); ctx.globalCompositeOperation = 'source-over'; },
  preview() { Float.refresh(); },
  commit() { const l = Float.layer; Float.prev = false; Float.paint = null; if (Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y) > 2) withUndo(l, () => this.paintTo(l.ctx)); V.fullDirty = true; requestRender(); },
  cancel() { Float.prev = false; Float.paint = null; V.fullDirty = true; requestRender(); }
};
renderHooks.push(u => { if (!Float.prev || !Grad.a || In.mode !== 'grad') return; const a = toScreen(Grad.a.x, Grad.a.y), b = toScreen(Grad.b.x, Grad.b.y); u.save(); u.strokeStyle = '#fff'; u.lineWidth = 2; u.beginPath(); u.moveTo(a[0], a[1]); u.lineTo(b[0], b[1]); u.stroke(); [a, b].forEach((p, i) => { u.beginPath(); u.arc(p[0], p[1], 9, 0, TAU); u.fillStyle = i ? (Grad.fade ? 'transparent' : S.color2) : S.color; u.fill(); u.stroke(); }); u.restore(); });

/* ---------- text ---------- */
const Text = {
  async open(at) {
    const ta = h('textarea', { class: 'inp', rows: 3, placeholder: 'Type something…' });
    const fonts = ['Georgia, serif', 'Helvetica, Arial, sans-serif', '"Courier New", monospace', '"Brush Script MT", cursive', 'Impact, sans-serif', '"Palatino Linotype", serif', '"Trebuchet MS", sans-serif'];
    const st = { font: fonts[0], size: Math.round(doc.w / 14), bold: false, italic: false, align: 'center' };
    const fs = h('select', { class: 'inp' }, fonts.map(f => h('option', { value: f }, f.split(',')[0].replace(/"/g, ''))));
    fs.onchange = () => st.font = fs.value;
    const body = h('div', { class: 'col' }, ta, fs, hs('Size', 8, Math.round(doc.w / 2), 1, st.size, v => st.size = v, v => v + 'px'),
      h('div', { class: 'row' }, seg([{ v: 'left', l: 'Left' }, { v: 'center', l: 'Center' }, { v: 'right', l: 'Right' }], 'center', v => st.align = v), toggle('Bold', false, v => st.bold = v), toggle('Italic', false, v => st.italic = v)));
    setTimeout(() => ta.focus(), 100);
    const r = await dialog({ title: 'Add Text', body, buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: 'Place', primary: true }] });
    if (r !== 'ok' || !ta.value.trim()) return;
    const lines = ta.value.split('\n'), f = `${st.italic ? 'italic ' : ''}${st.bold ? 'bold ' : ''}${st.size}px ${st.font}`, m = mk(10, 10).getContext('2d'); m.font = f;
    const w = Math.ceil(Math.max(...lines.map(l => m.measureText(l).width))) + st.size, lh = st.size * 1.25, c = mk(w, Math.ceil(lh * lines.length + st.size * .4)), x = c.getContext('2d');
    x.font = f; x.fillStyle = S.color; x.textBaseline = 'top'; x.textAlign = st.align; const ax = st.align === 'left' ? st.size / 2 : st.align === 'right' ? w - st.size / 2 : w / 2;
    lines.forEach((l, i) => x.fillText(l, ax, i * lh + st.size * .15));
    Float.beginWith(c, 'Text', 1); if (at) { Float.cx = at.x; Float.cy = at.y; Float.refresh(); }
  }
};

/* ---------- liquify ---------- */
const Liq = {
  mode: 'push', size: 160, str: .6, last: null, bb: null, timer: 0,
  begin(p) { const l = curLayer(); this.l = l; this.before = grab(l, fullBB()); this.last = p; this.bb = null; if (this.mode !== 'push') this.timer = setInterval(() => this.apply(this.last, this.last), 33); },
  move(p) { this.apply(this.last, p); this.last = p; },
  apply(a, p) {
    const l = this.l, R = this.size / 2, x0 = Math.floor(p.x - R), y0 = Math.floor(p.y - R), bb = clipBB({ x: x0, y: y0, w: R * 2 + 2, h: R * 2 + 2 }); if (bb.w < 2 || bb.h < 2) return;
    const src = l.ctx.getImageData(bb.x, bb.y, bb.w, bb.h), out = l.ctx.createImageData(bb.w, bb.h), s = src.data, o = out.data, W = bb.w, Hh = bb.h;
    const dx = p.x - a.x, dy = p.y - a.y, k = this.str, m = this.mode, cxl = p.x - bb.x, cyl = p.y - bb.y;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, rx = x - cxl, ry = y - cyl, d = Math.hypot(rx, ry);
      if (d >= R) { o[i] = s[i]; o[i + 1] = s[i + 1]; o[i + 2] = s[i + 2]; o[i + 3] = s[i + 3]; continue; }
      const f = Math.pow(1 - d / R, 2) * k; let sx, sy;
      if (m === 'push') { sx = x - dx * f * 1.2; sy = y - dy * f * 1.2; }
      else if (m === 'twirl' || m === 'twirlL') { const an = (m === 'twirl' ? 1 : -1) * f * .09, c = Math.cos(an), sn = Math.sin(an); sx = cxl + rx * c + ry * sn; sy = cyl - rx * sn + ry * c; }
      else if (m === 'pinch') { const sc = 1 + f * .06; sx = cxl + rx * sc; sy = cyl + ry * sc; }
      else { const sc = 1 - f * .06; sx = cxl + rx * sc; sy = cyl + ry * sc; }
      bil(s, W, Hh, sx, sy, o, i);
    }
    l.ctx.putImageData(out, bb.x, bb.y); l.dirty = true; V.fullDirty = true; requestRender();
    this.bb = this.bb ? { x: Math.min(this.bb.x, bb.x), y: Math.min(this.bb.y, bb.y), x2: Math.max(this.bb.x2, bb.x + bb.w), y2: Math.max(this.bb.y2, bb.y + bb.h) } : { x: bb.x, y: bb.y, x2: bb.x + bb.w, y2: bb.y + bb.h };
  },
  end() { clearInterval(this.timer); const l = this.l; if (!this.bb) return; const bb = { x: this.bb.x, y: this.bb.y, w: this.bb.x2 - this.bb.x, h: this.bb.y2 - this.bb.y }, before = mk(bb.w, bb.h); before.getContext('2d').drawImage(this.before, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h); touch(l); pushPatch(l, bb, before); this.before = null; },
  cancel() { clearInterval(this.timer); if (this.before) { putPatch(this.l, fullBB(), this.before); touch(this.l); } this.before = null; }
};
function bil(s, W, H2, x, y, o, i) {
  x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H2 - 1.001); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4, w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
  const a00 = s[i00 + 3] * w00, a10 = s[i10 + 3] * w10, a01 = s[i01 + 3] * w01, a11 = s[i11 + 3] * w11, A = a00 + a10 + a01 + a11;
  if (A < .01) { o[i] = o[i + 1] = o[i + 2] = o[i + 3] = 0; return; }
  for (let c = 0; c < 3; c++) o[i + c] = (s[i00 + c] * a00 + s[i10 + c] * a10 + s[i01 + c] * a01 + s[i11 + c] * a11) / A;
  o[i + 3] = A;
}

/* ---------- adjustments & filters ---------- */
const ADJ = {
  hsb: { name: 'Hue · Saturation · Brightness', p: { hue: [0, -180, 180], sat: [100, 0, 300], bri: [100, 0, 200], con: [100, 0, 300] }, f: (s, p, x) => { x.filter = `hue-rotate(${p.hue}deg) saturate(${p.sat}%) brightness(${p.bri}%) contrast(${p.con}%)`; x.drawImage(s, 0, 0); x.filter = 'none'; } },
  balance: { name: 'Color Balance', p: { red: [0, -100, 100], green: [0, -100, 100], blue: [0, -100, 100], range: [1, 0, 2] }, f: (s, p, x) => pix(s, x, d => { const t = [p.red, p.green, p.blue].map(v => v * .9); for (let i = 0; i < d.length; i += 4) { const L = (d[i] + d[i + 1] + d[i + 2]) / 765, w = p.range < .5 ? (1 - L) * (1 - L) : p.range > 1.5 ? L * L : 4 * L * (1 - L); d[i] += t[0] * w; d[i + 1] += t[1] * w; d[i + 2] += t[2] * w; } }) },
  curves: { name: 'Curves', p: { shadows: [64, 0, 255], mids: [128, 0, 255], highs: [192, 0, 255], black: [0, 0, 120], white: [255, 135, 255] }, f: (s, p, x) => { const lut = curveLut(p); pix(s, x, d => { for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; } }); } },
  blur: { name: 'Gaussian Blur', p: { radius: [6, 0, 120] }, f: (s, p, x) => { x.filter = `blur(${p.radius}px)`; x.drawImage(s, 0, 0); x.filter = 'none'; } },
  motion: { name: 'Motion Blur', p: { distance: [30, 0, 300], angle: [0, -180, 180] }, f: (s, p, x) => { const n = 24, a = p.angle * Math.PI / 180; for (let i = 0; i < n; i++) { const t = (i / (n - 1) - .5) * p.distance; x.globalAlpha = 1 / (i + 1); x.drawImage(s, Math.cos(a) * t, Math.sin(a) * t); } x.globalAlpha = 1; } },
  zoom: { name: 'Radial Zoom Blur', p: { amount: [12, 0, 60] }, f: (s, p, x) => { const n = 20, w = s.width, hh = s.height; for (let i = 0; i < n; i++) { const k = 1 + p.amount / 100 * i / n; x.globalAlpha = 1 / (i + 1); x.drawImage(s, w / 2 - w * k / 2, hh / 2 - hh * k / 2, w * k, hh * k); } x.globalAlpha = 1; } },
  sharpen: { name: 'Sharpen', p: { amount: [60, 0, 200] }, f: (s, p, x) => { x.drawImage(s, 0, 0); const k = p.amount / 100; const b = mk(s.width, s.height), bx = b.getContext('2d'); bx.filter = 'blur(1.5px)'; bx.drawImage(s, 0, 0); pix(s, x, (d, w, hh) => { const bd = bx.getImageData(0, 0, w, hh).data; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = d[i + c] + (d[i + c] - bd[i + c]) * k * 2; }); } },
  noise: { name: 'Noise / Film Grain', p: { amount: [20, 0, 100], mono: [1, 0, 1] }, f: (s, p, x) => pix(s, x, d => { const a = p.amount * 1.6; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * a; if (p.mono >= .5) { d[i] += n; d[i + 1] += n; d[i + 2] += n; } else { d[i] += (Math.random() - .5) * a; d[i + 1] += (Math.random() - .5) * a; d[i + 2] += (Math.random() - .5) * a; } } }) },
  bloom: { name: 'Bloom / Glow', p: { radius: [24, 1, 120], strength: [70, 0, 200] }, f: (s, p, x) => { x.drawImage(s, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = Math.min(1, p.strength / 100); x.filter = `blur(${p.radius}px) brightness(1.2)`; x.drawImage(s, 0, 0); if (p.strength > 100) { x.globalAlpha = (p.strength - 100) / 100; x.drawImage(s, 0, 0); } x.filter = 'none'; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; } },
  chroma: { name: 'Chromatic Aberration', p: { shift: [6, 0, 40] }, f: (s, p, x) => { x.drawImage(s, 0, 0); pix(s, x, (d, w, hh) => { const o = new Uint8ClampedArray(d), k = Math.round(p.shift); for (let y = 0; y < hh; y++) for (let xx = 0; xx < w; xx++) { const i = (y * w + xx) * 4, l = (y * w + clamp(xx - k, 0, w - 1)) * 4, r = (y * w + clamp(xx + k, 0, w - 1)) * 4; d[i] = o[l]; d[i + 2] = o[r + 2]; d[i + 3] = Math.max(o[i + 3], o[l + 3], o[r + 3]); } }); } },
  halftone: { name: 'Halftone', p: { cell: [10, 3, 40], angle: [45, 0, 90] }, f: (s, p, x) => { const c = p.cell, w = s.width, hh = s.height, sm = mk(Math.ceil(w / c), Math.ceil(hh / c)), sx = sm.getContext('2d', { willReadFrequently: true }); sx.drawImage(s, 0, 0, sm.width, sm.height); const d = sx.getImageData(0, 0, sm.width, sm.height).data; for (let y = 0; y < sm.height; y++)for (let xx = 0; xx < sm.width; xx++) { const i = (y * sm.width + xx) * 4; if (d[i + 3] < 10) continue; const L = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, r = c * .62 * Math.sqrt(1 - L); x.fillStyle = `rgba(${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3] / 255})`; x.globalAlpha = 1; x.beginPath(); x.arc(xx * c + c / 2, y * c + c / 2, Math.max(.3, r + c * .08), 0, TAU); x.fill(); } } },
  pixelate: { name: 'Pixelate', p: { block: [12, 2, 80] }, f: (s, p, x) => { const b = p.block, sm = mk(Math.ceil(s.width / b), Math.ceil(s.height / b)), sx = sm.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(s, 0, 0, sm.width, sm.height); x.imageSmoothingEnabled = false; x.drawImage(sm, 0, 0, sm.width * b, sm.height * b); x.imageSmoothingEnabled = true; } },
  glitch: { name: 'Glitch', p: { amount: [40, 0, 100], seed: [3, 1, 99] }, f: (s, p, x) => { x.drawImage(s, 0, 0); const r = rngSeed(p.seed), n = Math.round(p.amount / 4), w = s.width, hh = s.height; for (let i = 0; i < n; i++) { const y = r() * hh, sh = 4 + r() * hh * .06, off = (r() - .5) * w * p.amount / 400; x.clearRect(0, y, w, sh); x.drawImage(s, 0, y, w, sh, off, y, w, sh); } } },
  posterize: { name: 'Posterize', p: { levels: [5, 2, 16] }, f: (s, p, x) => pix(s, x, d => { const n = Math.round(p.levels) - 1; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] / 255 * n) / n * 255; }) },
  threshold: { name: 'Threshold (Ink)', p: { level: [128, 0, 255] }, f: (s, p, x) => pix(s, x, d => { for (let i = 0; i < d.length; i += 4) { const v = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) > p.level ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; } }) },
  mono: { name: 'Black & White', p: { warmth: [0, -50, 50] }, f: (s, p, x) => pix(s, x, d => { for (let i = 0; i < d.length; i += 4) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; d[i] = v + p.warmth; d[i + 1] = v; d[i + 2] = v - p.warmth; } }) },
  invert: { name: 'Invert', p: {}, f: (s, p, x) => { x.filter = 'invert(1)'; x.drawImage(s, 0, 0); x.filter = 'none'; } },
  gradmap: { name: 'Gradient Map', p: { mix: [100, 0, 100] }, f: (s, p, x) => { const a = hex2rgb(S.color2), b = hex2rgb(S.color), k = p.mix / 100; pix(s, x, d => { for (let i = 0; i < d.length; i += 4) { const L = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; for (let c = 0; c < 3; c++) d[i + c] = lerp(d[i + c], lerp(b[c], a[c], L), k); } }); } }
};
function pix(s, x, fn) { const w = s.width, hh = s.height, t = mkr(w, hh), tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(s, 0, 0); const id = tx.getImageData(0, 0, w, hh); fn(id.data, w, hh); x.putImageData(id, 0, 0); }
function curveLut(p) {
  const xs = [0, 64, 128, 192, 255], ys = [0, p.shadows, p.mids, p.highs, 255], lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) { let k = 0; while (k < 3 && i > xs[k + 1]) k++; const t = (i - xs[k]) / (xs[k + 1] - xs[k]), tt = t * t * (3 - 2 * t); let v = lerp(ys[k], ys[k + 1], lerp(t, tt, .35)); v = (v - p.black) / Math.max(1, p.white - p.black) * 255; lut[i] = v; }
  return lut;
}
const Adjust = {
  key: null, vals: null, base: null, out: null, raf: 0,
  start(key) {
    const l = curLayer(); if (l.locked) { toast('Layer locked'); return false; } if (!ADJ[key]) return false;
    this.key = key; this.l = l; this.base = grab(l, fullBB()); this.out = mk(doc.w, doc.h); this.vals = {}; for (const k in ADJ[key].p) this.vals[k] = ADJ[key].p[k][0];
    l.ctx.clearRect(0, 0, doc.w, doc.h); // preview shows filtered over cleared layer
    Float.prev = true; Float.layer = l; Float.paint = a => a.drawImage(this.out, 0, 0); this.run(); return true;
  },
  set(k, v) { this.vals[k] = v; cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => this.run()); },
  run() {
    const x = this.out.getContext('2d'); x.clearRect(0, 0, doc.w, doc.h); ADJ[this.key].f(this.base, this.vals, x);
    if (sel.active) { // keep unselected pixels unchanged
      x.globalCompositeOperation = 'destination-in'; x.drawImage(sel.mask, 0, 0); x.globalCompositeOperation = 'destination-over';
      const t = tmpCanvas('adjk', doc.w, doc.h), tx = t.getContext('2d'); tx.clearRect(0, 0, doc.w, doc.h); tx.drawImage(this.base, 0, 0); tx.globalCompositeOperation = 'destination-out'; tx.drawImage(sel.mask, 0, 0); tx.globalCompositeOperation = 'source-over'; x.drawImage(t, 0, 0); x.globalCompositeOperation = 'source-over';
    }
    if (this.l.alphaLock || ['blur', 'motion', 'zoom', 'bloom'].indexOf(this.key) < 0) { x.globalCompositeOperation = 'destination-in'; x.drawImage(this.base, 0, 0); x.globalCompositeOperation = 'source-over'; }
    Float.refresh();
  },
  apply() { const l = this.l, before = this.base; l.ctx.clearRect(0, 0, doc.w, doc.h); l.ctx.drawImage(this.out, 0, 0); this.close(); touch(l); pushPatch(l, fullBB(), before); },
  cancel() { if (!this.l) return; this.l.ctx.clearRect(0, 0, doc.w, doc.h); this.l.ctx.drawImage(this.base, 0, 0); this.close(); touch(this.l); },
  close() { Float.prev = false; Float.paint = null; this.key = null; V.fullDirty = true; requestRender(); }
};

/* ---------- tracing helpers ---------- */
function extractLines(src, strength = 1, color = '#1b1b2a') { // Sobel edge → line art
  const w = src.width, hh = src.height, t = mkr(w, hh), tx = t.getContext('2d', { willReadFrequently: true }); tx.fillStyle = '#fff'; tx.fillRect(0, 0, w, hh); tx.filter = 'blur(1px)'; tx.drawImage(src, 0, 0); tx.filter = 'none';
  const d = tx.getImageData(0, 0, w, hh).data, L = new Float32Array(w * hh); for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  const out = tx.createImageData(w, hh), o = out.data, [r, g, b] = hex2rgb(color);
  for (let y = 1; y < hh - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; const gx = -L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1] + L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1], gy = -L[i - w - 1] - 2 * L[i - w] - L[i - w + 1] + L[i + w - 1] + 2 * L[i + w] + L[i + w + 1]; const m = Math.min(255, Math.hypot(gx, gy) * strength * .9); if (m < 24) continue; o[i * 4] = r; o[i * 4 + 1] = g; o[i * 4 + 2] = b; o[i * 4 + 3] = m; }
  const c = mk(w, hh); c.getContext('2d').putImageData(out, 0, 0); return c;
}
