/* ===== Input: pointer handling, gestures, stroke lifecycle, QuickShape, eyedropper ===== */
const In = {
  ptr: new Map(), mode: null, gest: null, tapT: 0, maxPtr: 0, hover: null, space: false, selShape: null, pick: null, qs: null,
  simP: .5, lastT: 0, lastX: 0, lastY: 0, downT: 0, holdT: 0, longT: 0, moved: 0, startS: null, rawPts: [], tool: null, penDown: false
};
function evPoint(e) {
  const r = stageRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, [x, y] = toDoc(sx, sy);
  let p;
  if (e.pointerType === 'pen' && e.pressure > 0) p = e.pressure;
  else {
    const t = e.timeStamp, dt = Math.max(1, t - In.lastT), v = Math.hypot(sx - In.lastX, sy - In.lastY) / dt; In.lastT = t; In.lastX = sx; In.lastY = sy;
    const target = clamp(1 - v * .3, .3, 1); In.simP += (target - In.simP) * .22; p = In.simP;
    if (In.n < 4) p = Math.min(p, .35 + In.n * .15);
  }
  In.n++;
  return { x, y, p, tx: e.tiltX || 0, ty: e.tiltY || 0, sx, sy };
}
/* cached stage rect: getBoundingClientRect() per pointer event forces layout and stalls drawing */
function stageRect() { return V.rect || (V.rect = $('#stage').getBoundingClientRect()); }
const drawTools = () => S.tool === 'paint' || S.tool === 'smudge' || S.tool === 'erase';
function canDrawHere() { const l = curLayer(); if (!l) return false; if (l.locked) { toast('Layer is locked 🔒'); return false; } if (!l.visible) { toast('Layer is hidden'); return false; } return true; }

function initInput() {
  const st = $('#stage');
  st.addEventListener('contextmenu', e => e.preventDefault());
  st.addEventListener('pointerdown', onDown); st.addEventListener('pointermove', onMove); st.addEventListener('pointerup', onUp); st.addEventListener('pointercancel', onUp);
  st.addEventListener('pointerleave', () => { In.hover = null; requestRender(); });
  st.addEventListener('wheel', e => { e.preventDefault(); const r = st.getBoundingClientRect(); if (e.shiftKey) { V.rot += e.deltaY * .003; requestRender(); } else zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); hudZoom(); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? H.redo() : H.undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); H.redo(); }
    else if (k === ' ') { In.space = true; e.preventDefault(); }
    else if (k === '[') Quick.size(-1); else if (k === ']') Quick.size(1);
    else if (k === 'b') setTool('paint'); else if (k === 'e') setTool('erase'); else if (k === 's' && !e.ctrlKey) setTool('smudge'); else if (k === 'i') setTool('picker');
    else if (k === 'enter' && Float.active) Float.commit(); else if (k === 'escape') { if (Float.active) Float.cancel(); else Sheets.close(); }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') In.space = false; });
  renderHooks.push(drawInputOverlay);
}
let _hz = 0; function hudZoom() { const el = $('#zoomhud'); el.textContent = Math.round(V.scale * 100) + '%' + (V.rot ? '  ' + Math.round(V.rot * 180 / Math.PI % 360) + '°' : ''); el.classList.add('on'); clearTimeout(_hz); _hz = setTimeout(() => el.classList.remove('on'), 900); }

function onDown(e) {
  if (!doc) return; e.preventDefault();
  const st = $('#stage'); try { st.setPointerCapture(e.pointerId); } catch (x) { }
  if (e.pointerType === 'pen') S.penSeen = true;
  const now = performance.now();
  In.ptr.set(e.pointerId, { id: e.pointerId, type: e.pointerType, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: now, btn: e.button });
  In.maxPtr = Math.max(In.maxPtr, In.ptr.size);
  if (Anim.playing) { Anim.pause(); }
  if (Sheets.cur && !Sheets.cur.opts.sticky) Sheets.close();
  const n = In.ptr.size;
  if (n === 1) {
    In.maxPtr = 1; In.downT = now; In.n = 0; In.simP = .5; In.moved = 0; In.rawPts = [];
    const touchOnly = e.pointerType === 'touch';
    if (e.button === 1 || e.button === 2 || In.space) { In.mode = 'pan'; return; }
    if (touchOnly && ((S.penSeen && S.set.palm) || S.set.finger === 'off')) { In.mode = S.set.finger === 'off' || !S.penSeen ? 'pan1' : 'ignore'; if (S.penSeen && S.set.palm) In.mode = 'ignore'; return; }
    if (e.altKey) { startPick(evPoint(e)); return; }
    beginTool(e);
  } else {
    // second finger: cancel young touch stroke and start gesture
    if (In.mode === 'draw' && stroke && (e.pointerType === 'touch' && now - In.downT < 900 || !stroke.erase && In.penDown === false)) { cancelStroke(); }
    if (In.mode === 'draw' && In.penDown) { return; } // palm touching while pen draws
    if (In.mode === 'pick') endPick(false);
    if (['sel', 'grad', 'fill', 'liq', 'xform'].includes(In.mode)) abortToolDrag();
    startGesture();
  }
}
function beginTool(e) {
  const t = S.tool, p = evPoint(e);
  clearTimeout(In.longT); clearTimeout(In.holdT);
  if (Guides.edit && Guides.down(p)) { In.mode = 'guide'; return; }
  if (Float.active && t !== 'xform') { if (!Float.down(p, e)) { } In.mode = 'xform'; return; }
  if (t === 'paint' || t === 'smudge' || t === 'erase') {
    if (!canDrawHere()) { In.mode = 'ignore'; return; }
    In.mode = 'draw'; In.penDown = e.pointerType === 'pen'; startStroke(p);
    if (S.set.longPick && t === 'paint') In.longT = setTimeout(() => { if (In.mode === 'draw' && In.moved < 6 && stroke && stroke.n <= 2) { cancelStroke(); startPick(In.lastPt || p); haptic(14); } }, 520);
  } else if (t === 'picker') { startPick(p); }
  else if (t === 'fill') { if (!canDrawHere()) { In.mode = 'ignore'; return; } if (S.fill.mode === 'lasso') { In.mode = 'fill'; In.lasso = [p]; } else { In.mode = 'fill'; In.fillStart = p; } }
  else if (t === 'select') { In.mode = 'sel'; In.selPts = [p]; In.selShape = { kind: S.selMode, a: p, b: p, pts: [p] }; if (S.selMode === 'wand') { } }
  else if (t === 'xform') { if (!Float.active) { if (!Float.beginFromLayer()) { In.mode = 'ignore'; return; } } Float.down(p, e); In.mode = 'xform'; }
  else if (t === 'grad') { if (!canDrawHere()) { In.mode = 'ignore'; return; } In.mode = 'grad'; Grad.a = p; Grad.b = p; Grad.begin(); }
  else if (t === 'text') { In.mode = 'text'; In.textAt = p; }
  else if (t === 'liquify') { if (!canDrawHere()) { In.mode = 'ignore'; return; } In.mode = 'liq'; Liq.begin(p); }
  else if (t === 'ref') { In.mode = 'ignore'; }
  In.lastPt = p;
}
function startStroke(p) {
  const tool = S.tool, def = curBrush(tool), bs = bState(def.id);
  stroke = new Stroke({ layer: curLayer(), tool, def, size: bs.size, opacity: tool === 'smudge' ? bs.opacity : bs.opacity, color: S.color });
  In.rawPts = [p]; stroke.add(p); stroke.avgP = p.p; In.sumP = p.p; In.cntP = 1; In.lastPt = p; In.pathLen = 0; In.qs = null;
  stroke.flush && requestRender();
}
function cancelStroke() { if (stroke) { stroke.cancel(); stroke = null; } clearTimeout(In.holdT); clearTimeout(In.longT); In.mode = null; requestRender(); }
function abortToolDrag() { In.selShape = null; In.lasso = null; Grad.cancel && Grad.cancel(); if (In.mode === 'liq') Liq.cancel(); In.mode = null; requestRender(); }

function onMove(e) {
  if (!doc) return;
  const rec = In.ptr.get(e.pointerId);
  if (!rec) { // hover
    const r = stageRect(); In.hover = { x: e.clientX - r.left, y: e.clientY - r.top, type: e.pointerType }; if (drawTools() && e.pointerType !== 'touch') requestRender(); return;
  }
  e.preventDefault();
  const px = rec.x, py = rec.y; rec.x = e.clientX; rec.y = e.clientY;
  const r = stageRect(); In.hover = { x: e.clientX - r.left, y: e.clientY - r.top, type: e.pointerType };
  if (In.ptr.size >= 2 && In.gest) { updateGesture(); return; }
  const m = In.mode; if (!m) return;
  if (m === 'pan' || m === 'pan1') { V.tx += e.clientX - px; V.ty += e.clientY - py; requestRender(); return; }
  if (m === 'ignore') return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; const list = evs.length ? evs : [e];
  for (const ev of list) {
    const p = evPoint(ev); In.moved = Math.max(In.moved, Math.hypot(ev.clientX - rec.sx, ev.clientY - rec.sy));
    if (m === 'draw' && stroke) {
      let q = p; if (In.qs && In.qs.kind === 'line') { dragQS(p); continue; }
      if (Guides.assist && Guides.snapPt) q = Object.assign({}, p, Guides.snapPt(In.rawPts[0], p));
      In.pathLen += Math.hypot(q.x - In.lastPt.x, q.y - In.lastPt.y); In.rawPts.push(q); In.lastPt = q; In.sumP += q.p; In.cntP++; stroke.avgP = In.sumP / In.cntP; stroke.add(q);
      armHold(q);
    }
    else if (m === 'pick') movePick(p);
    else if (m === 'sel') { const s = In.selShape; s.b = p; if (s.kind === 'free') s.pts.push(p); requestRender(); }
    else if (m === 'fill') { if (In.lasso) { In.lasso.push(p); requestRender(); } }
    else if (m === 'xform') Float.move(p, e);
    else if (m === 'grad') { Grad.b = p; Grad.preview(); }
    else if (m === 'liq') Liq.move(p);
    else if (m === 'guide') Guides.move(p);
    In.lastPt = p;
  }
}
function armHold(q) {
  clearTimeout(In.holdT); if (!S.set.quick || S.tool === 'smudge' || stroke.direct) return;
  const here = { x: q.sx, y: q.sy };
  In.holdT = setTimeout(() => { if (In.mode === 'draw' && stroke && In.pathLen > 30) applyQuickShape(); }, 620);
}
function onUp(e) {
  const rec = In.ptr.get(e.pointerId); if (!rec) return; In.ptr.delete(e.pointerId);
  const now = performance.now();
  if (In.gest) {
    if (In.ptr.size === 0) {
      const g = In.gest; In.gest = null; const dt = now - g.t0; requestRender();
      if (!g.moved && dt < 320) { if (g.n === 2) H.undo(); else if (g.n === 3) H.redo(); else if (g.n >= 4) toggleUI(); haptic(6); }
      else { // snap rotation to 0
        const deg = V.rot * 180 / Math.PI; if (Math.abs(deg) < 4 && V.rot !== 0) { V.rot = 0; requestRender(); }
      }
      In.mode = null;
    } else if (In.ptr.size === 1) { /* keep gesture alive until all lifted */ g_resync(); }
    return;
  }
  const m = In.mode; In.mode = null; clearTimeout(In.holdT); clearTimeout(In.longT);
  if (m === 'draw' && stroke) {
    const s = stroke; stroke = null; s.finish(); s.commit(); In.qs = null; commitRecent(); bus.emit('stroke');
  } else if (m === 'pick') endPick(true);
  else if (m === 'sel') finishSel(evPoint(e));
  else if (m === 'fill') { if (In.lasso) { const pts = In.lasso; In.lasso = null; if (pts.length > 4) Fill.lasso(pts); } else { const p = In.fillStart; Fill.at(p.x, p.y); } requestRender(); }
  else if (m === 'xform') Float.up(evPoint(e));
  else if (m === 'grad') { Grad.b = evPoint(e); Grad.commit(); }
  else if (m === 'liq') Liq.end();
  else if (m === 'guide') Guides.up();
  else if (m === 'text') { Text.open(In.textAt); }
  if (In.ptr.size === 0) In.penDown = false;
}
function g_resync() { }

/* ----- two/three finger navigation ----- */
function startGesture() {
  const pts = [...In.ptr.values()]; if (pts.length < 2) return;
  In.mode = 'gesture';
  const a = pts[0], b = pts[1]; In.gest = { t0: performance.now(), n: pts.length, moved: false, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x), v: { s: V.scale, r: V.rot, tx: V.tx, ty: V.ty }, ids: pts.map(p => p.id) };
  In.gest.n = Math.max(In.gest.n, In.maxPtr);
  const r = $('#stage').getBoundingClientRect(); In.gest.ox = r.left; In.gest.oy = r.top;
  In.gest.anchor = toDoc(In.gest.cx - r.left, In.gest.cy - r.top);
}
function updateGesture() {
  const g = In.gest, pts = [...In.ptr.values()]; if (pts.length < 2) return; In.maxPtr = Math.max(In.maxPtr, pts.length); g.n = Math.max(g.n, pts.length);
  const a = pts[0], b = pts[1], cxp = (a.x + b.x) / 2, cyp = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y) || 1, ang = Math.atan2(b.y - a.y, b.x - a.x);
  if (Math.hypot(cxp - g.cx, cyp - g.cy) > 10 || Math.abs(d / g.d - 1) > .06) g.moved = true;
  if (!g.moved) return;
  if (pts.length >= 3) { return; }
  V.scale = clamp(g.v.s * d / g.d, .05, 64); V.rot = g.v.r + (ang - g.ang) * (V.flip ? -1 : 1);
  // keep anchor under centroid
  const [sx, sy] = toScreen(g.anchor[0], g.anchor[1]); V.tx += (cxp - g.ox) - sx; V.ty += (cyp - g.oy) - sy;
  requestRender(); hudZoom();
}
function toggleUI() { S.hideUI = !S.hideUI; document.body.classList.toggle('ui-hidden', S.hideUI); toast(S.hideUI ? 'Interface hidden — 4-finger tap to bring back' : 'Interface shown'); }

/* ----- eyedropper ----- */
function startPick(p) { In.mode = 'pick'; In.pick = { x: p.x, y: p.y, sx: p.sx, sy: p.sy, c: samplePixel(p.x, p.y) }; requestRender(); }
function movePick(p) { In.pick.x = p.x; In.pick.y = p.y; In.pick.sx = p.sx; In.pick.sy = p.sy; In.pick.c = samplePixel(p.x, p.y); requestRender(); }
function endPick(apply) { if (In.pick && apply) { setColor(In.pick.c); commitRecent(); haptic(8); } In.pick = null; In.mode = null; requestRender(); }
const _pc = mk(1, 1), _pcx = _pc.getContext('2d', { willReadFrequently: true });
function samplePixel(x, y, fromLayer) {
  x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) return S.color;
  ensureFull(); _pcx.clearRect(0, 0, 1, 1); _pcx.drawImage(fromLayer ? curLayer().canvas : V.full, x, y, 1, 1, 0, 0, 1, 1);
  const d = _pcx.getImageData(0, 0, 1, 1).data; if (!d[3]) return doc.bg.visible ? doc.bg.color : S.color; return rgb2hex(d[0], d[1], d[2]);
}

/* ----- selection tool finish ----- */
function finishSel(p) {
  const s = In.selShape; In.selShape = null; if (!s) return; s.b = p;
  const kind = s.kind; const op = S.selOp;
  if (kind === 'wand') { Sel.wand(p.x, p.y, op); return; }
  const dx = Math.abs(s.b.x - s.a.x), dy = Math.abs(s.b.y - s.a.y);
  if (kind !== 'free' && dx < 3 && dy < 3) { if (sel.active) selClear(); return; }
  Sel.shape(kind, s, op);
}

/* ----- QuickShape ----- */
function applyQuickShape() {
  const pts = In.rawPts; if (pts.length < 6) return;
  const sh = detectShape(pts); if (!sh) return;
  stroke.replay(sh.pts, sh.closed); In.qs = { kind: sh.kind, a: sh.pts[0], b: sh.pts[sh.pts.length - 1] }; haptic(12);
  toast({ line: 'Line', ellipse: 'Ellipse', poly: 'Polygon', rect: 'Rectangle' }[sh.kind] || 'Shape', 900);
}
function dragQS(p) { // adjust line end with angle snapping near 15°
  const q = In.qs, a = q.a; let ang = Math.atan2(p.y - a.y, p.x - a.x), len = Math.hypot(p.x - a.x, p.y - a.y);
  const sn = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12); if (Math.abs(sn - ang) < .06) ang = sn;
  const b = { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len }; q.b = b; stroke.replay([a, b], false);
}
function dp(pts, eps) { // Douglas-Peucker
  if (pts.length < 3) return pts; let mx = 0, mi = 0; const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1e-6;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((pts[i].x - a.x) * dy - (pts[i].y - a.y) * dx) / L; if (d > mx) { mx = d; mi = i; } }
  if (mx > eps) { const l = dp(pts.slice(0, mi + 1), eps), r = dp(pts.slice(mi), eps); return l.slice(0, -1).concat(r); } return [a, b];
}
function detectShape(pts) {
  let per = 0; for (let i = 1; i < pts.length; i++) per += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const a = pts[0], b = pts[pts.length - 1], chord = Math.hypot(b.x - a.x, b.y - a.y);
  // line
  let maxd = 0; for (const p of pts) { const d = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / (chord || 1); if (d > maxd) maxd = d; }
  if (chord > per * .75 && maxd < Math.max(6, chord * .07)) return { kind: 'line', pts: [a, b], closed: false };
  const closed = chord < per * .2;
  const diag = Math.hypot(Math.max(...pts.map(p => p.x)) - Math.min(...pts.map(p => p.x)), Math.max(...pts.map(p => p.y)) - Math.min(...pts.map(p => p.y)));
  if (closed) {
    const poly = dp(pts.concat([pts[0]]), diag * .045);
    if (poly.length >= 4 && poly.length <= 7) { return { kind: poly.length === 5 ? 'rect' : 'poly', pts: poly.slice(0, -1).concat([poly[0]]), closed: true }; }
    // ellipse via PCA
    const n = pts.length; let mx = 0, my = 0; pts.forEach(p => { mx += p.x; my += p.y; }); mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0; pts.forEach(p => { const x = p.x - mx, y = p.y - my; sxx += x * x; syy += y * y; sxy += x * y; });
    const th = .5 * Math.atan2(2 * sxy, sxx - syy), co = Math.cos(th), si = Math.sin(th); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const rp = pts.map(p => { const x = p.x - mx, y = p.y - my; const u = x * co + y * si, v = -x * si + y * co; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); return { u, v }; });
    const ca = (x0 + x1) / 2, cb = (y0 + y1) / 2, ra = (x1 - x0) / 2 || 1, rb = (y1 - y0) / 2 || 1; let s = 0, s2 = 0; rp.forEach(p => { const r = Math.hypot((p.u - ca) / ra, (p.v - cb) / rb); s += r; s2 += r * r; });
    const mean = s / n, sd = Math.sqrt(Math.max(0, s2 / n - mean * mean));
    if (sd < .14) { const out = []; for (let i = 0; i <= 72; i++) { const t = i / 72 * TAU, u = ca + Math.cos(t) * ra, v = cb + Math.sin(t) * rb; out.push({ x: mx + u * co - v * si, y: my + u * si + v * co }); } return { kind: 'ellipse', pts: out, closed: true }; }
    return null;
  }
  const poly = dp(pts, diag * .035); if (poly.length >= 2 && poly.length <= 6) return { kind: 'poly', pts: poly, closed: false };
  return null;
}

/* ----- overlay drawing (screen space) ----- */
function drawInputOverlay(u) {
  const hv = In.hover;
  // brush ring
  if (hv && drawTools() && hv.type !== 'touch' && !In.mode && !S.hideUI) {
    const d = curBrush(), r = Math.max(2, bState(d.id).size * V.scale / 2);
    u.save(); u.lineWidth = 1.2; u.strokeStyle = 'rgba(255,255,255,.9)'; u.beginPath(); u.arc(hv.x, hv.y, r, 0, TAU); u.stroke(); u.strokeStyle = 'rgba(0,0,0,.5)'; u.lineWidth = .8; u.beginPath(); u.arc(hv.x, hv.y, r + 1, 0, TAU); u.stroke(); u.restore();
  }
  const m = viewMatrix();
  // selection in progress
  const s = In.selShape;
  if (s) {
    u.save(); u.setLineDash([6, 5]); u.lineDashOffset = -performance.now() / 60 % 11; u.lineWidth = 1.6; u.strokeStyle = '#fff'; u.fillStyle = 'rgba(124,92,255,.14)';
    u.beginPath(); const P = (p) => toScreen(p.x, p.y);
    if (s.kind === 'rect') { const a = P(s.a), b = P(s.b); const c = [P(s.a), P({ x: s.b.x, y: s.a.y }), P(s.b), P({ x: s.a.x, y: s.b.y })]; c.forEach((q, i) => i ? u.lineTo(q[0], q[1]) : u.moveTo(q[0], q[1])); u.closePath(); }
    else if (s.kind === 'ellipse') { u.save(); u.setTransform(V.dpr * m[0], V.dpr * m[1], V.dpr * m[2], V.dpr * m[3], V.dpr * m[4], V.dpr * m[5]); u.beginPath(); u.ellipse((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, Math.abs(s.b.x - s.a.x) / 2, Math.abs(s.b.y - s.a.y) / 2, 0, 0, TAU); u.restore(); }
    else if (s.kind === 'free') { s.pts.forEach((q, i) => { const c = P(q); i ? u.lineTo(c[0], c[1]) : u.moveTo(c[0], c[1]); }); }
    u.fill(); u.stroke(); u.restore(); requestRender();
  }
  if (In.lasso) { u.save(); u.setLineDash([6, 5]); u.strokeStyle = S.color; u.lineWidth = 2; u.beginPath(); In.lasso.forEach((q, i) => { const c = toScreen(q.x, q.y); i ? u.lineTo(c[0], c[1]) : u.moveTo(c[0], c[1]); }); u.closePath(); u.stroke(); u.restore(); }
  // loupe
  if (In.pick) {
    const p = In.pick, x = clamp(p.sx, 60, V.w - 60), y = Math.max(80, p.sy - 80);
    u.save(); u.beginPath(); u.arc(x, y, 44, 0, TAU); u.fillStyle = p.c; u.fill(); u.lineWidth = 6; u.strokeStyle = '#fff'; u.stroke(); u.lineWidth = 1.5; u.strokeStyle = 'rgba(0,0,0,.5)'; u.beginPath(); u.arc(x, y, 47, 0, TAU); u.stroke();
    u.beginPath(); u.arc(p.sx, p.sy, 7, 0, TAU); u.lineWidth = 2; u.strokeStyle = '#fff'; u.stroke(); u.strokeStyle = '#000'; u.lineWidth = 1; u.beginPath(); u.arc(p.sx, p.sy, 8.5, 0, TAU); u.stroke();
    u.restore();
  }
}
