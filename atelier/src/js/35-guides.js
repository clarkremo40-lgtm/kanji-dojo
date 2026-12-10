/* ===== Drawing guides, symmetry, assisted drawing ===== */
const Guides = {
  grid: 'off', symm: 'off', radN: 6, assist: false, size: 80, opacity: .4, color: '#8b6bff', thick: 1.2, edit: false,
  vps: [], cx: 0, cy: 0, syms: null, drag: null,
  init() { this.cx = doc.w / 2; this.cy = doc.h / 2; this.defaultVps(); this.update(); },
  defaultVps() {
    const w = doc.w, h = doc.h; this.vps = [{ x: w * .5, y: h * .4 }, { x: -w * .35, y: h * .4 }, { x: w * 1.35, y: h * .4 }, { x: w * .5, y: -h * 1.2 }];
  },
  nvp() { return this.grid === 'p1' ? 1 : this.grid === 'p2' ? 2 : this.grid === 'p3' ? 3 : 0; },
  activeVps() { const n = this.nvp(); if (n === 1) return [this.vps[0]]; if (n === 2) return [this.vps[1], this.vps[2]]; if (n === 3) return [this.vps[1], this.vps[2], this.vps[3]]; return []; },
  update() {
    const m = this.symm, cx = this.cx, cy = this.cy;
    if (m === 'off') this.syms = null;
    else if (m === 'v') this.syms = (x, y, a) => [{ x, y, a, f: false }, { x: 2 * cx - x, y, a: Math.PI - a, f: true }];
    else if (m === 'h') this.syms = (x, y, a) => [{ x, y, a, f: false }, { x, y: 2 * cy - y, a: -a, f: true }];
    else if (m === 'quad') this.syms = (x, y, a) => [{ x, y, a, f: false }, { x: 2 * cx - x, y, a: Math.PI - a, f: true }, { x, y: 2 * cy - y, a: -a, f: true }, { x: 2 * cx - x, y: 2 * cy - y, a: a + Math.PI, f: false }];
    else if (m === 'rad') { const n = this.radN; this.syms = (x, y, a) => { const o = []; for (let k = 0; k < n; k++) { const th = TAU * k / n, c = Math.cos(th), s = Math.sin(th), dx = x - cx, dy = y - cy; o.push({ x: cx + dx * c - dy * s, y: cy + dx * s + dy * c, a: a + th, f: false }); } return o; }; }
    requestRender();
  },
  dirs(p0) {
    const g = this.grid; if (g === 'grid') return [0, Math.PI / 2]; if (g === 'iso') return [Math.PI / 2, Math.PI / 6, -Math.PI / 6];
    const v = this.activeVps(); if (!v.length) return null; const o = v.map(q => Math.atan2(q.y - p0.y, q.x - p0.x)); if (v.length === 1) o.push(0, Math.PI / 2); if (v.length === 2) o.push(Math.PI / 2); return o;
  },
  snapPt(p0, p) {
    const ds = this.dirs(p0); if (!ds) return p; const vx = p.x - p0.x, vy = p.y - p0.y, a = Math.atan2(vy, vx); let best = 1e9, bd = 0;
    for (const d of ds) { let df = Math.abs(((a - d) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2); df = Math.PI / 2 - df; df = Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))); df = Math.min(df, Math.PI - df); if (df < best) { best = df; bd = d; } }
    const L = vx * Math.cos(bd) + vy * Math.sin(bd); return { x: p0.x + Math.cos(bd) * L, y: p0.y + Math.sin(bd) * L };
  },
  /* handles for editing */
  handles() { const h = []; if (this.symm !== 'off') h.push({ k: 'c', x: this.cx, y: this.cy }); const n = this.nvp(); if (n === 1) h.push({ k: 0, x: this.vps[0].x, y: this.vps[0].y }); if (n >= 2) { h.push({ k: 1, x: this.vps[1].x, y: this.vps[1].y }, { k: 2, x: this.vps[2].x, y: this.vps[2].y }); } if (n === 3) h.push({ k: 3, x: this.vps[3].x, y: this.vps[3].y }); return h; },
  down(p) { for (const hd of this.handles()) { const s = toScreen(hd.x, hd.y); if (Math.hypot(s[0] - p.sx, s[1] - p.sy) < 26) { this.drag = hd; return true; } } return false; },
  move(p) { const d = this.drag; if (!d) return; if (d.k === 'c') { this.cx = p.x; this.cy = p.y; this.update(); } else { this.vps[d.k].x = p.x; this.vps[d.k].y = p.y; requestRender(); } },
  up() { this.drag = null; saveGuide(); }
};
function saveGuide() { if (doc) doc.guide = { grid: Guides.grid, symm: Guides.symm, radN: Guides.radN, size: Guides.size, vps: Guides.vps, cx: Guides.cx, cy: Guides.cy }; doc.dirtyMeta = true; scheduleSave(); }
function loadGuide() {
  Guides.cx = doc.w / 2; Guides.cy = doc.h / 2; Guides.defaultVps(); Guides.grid = 'off'; Guides.symm = 'off'; Guides.edit = false;
  if (doc.guide) Object.assign(Guides, JSON.parse(JSON.stringify(doc.guide))); Guides.update();
}
renderHooks.push(u => {
  if (!doc || S.hideUI) return; const g = Guides; if (g.grid === 'off' && g.symm === 'off') return;
  const m = viewMatrix(); u.save(); u.setTransform(V.dpr * m[0], V.dpr * m[1], V.dpr * m[2], V.dpr * m[3], V.dpr * m[4], V.dpr * m[5]);
  u.beginPath(); u.rect(0, 0, doc.w, doc.h); u.clip(); u.lineWidth = g.thick / V.scale; u.strokeStyle = g.color; u.globalAlpha = g.opacity; u.beginPath();
  const w = doc.w, h = doc.h, s = g.size, diag = Math.hypot(w, h) * 3;
  if (g.grid === 'grid') { for (let x = 0; x <= w; x += s) { u.moveTo(x, 0); u.lineTo(x, h); } for (let y = 0; y <= h; y += s) { u.moveTo(0, y); u.lineTo(w, y); } }
  else if (g.grid === 'iso') { for (let x = 0; x <= w; x += s) { u.moveTo(x, 0); u.lineTo(x, h); } const t = Math.tan(Math.PI / 6); for (let c = -w * t - h; c <= h + w * t; c += s) { u.moveTo(0, c); u.lineTo(w, c + w * t); u.moveTo(0, c + w * t); u.lineTo(w, c); } }
  else if (g.nvp()) { for (const v of g.activeVps()) { for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; u.moveTo(v.x, v.y); u.lineTo(v.x + Math.cos(a) * diag, v.y + Math.sin(a) * diag); } } if (g.nvp() === 1 || g.nvp() === 2) { /* horizon */ const v = g.activeVps()[0]; u.moveTo(-diag, v.y); u.lineTo(diag, v.y); } }
  u.stroke(); u.globalAlpha = .85; u.setLineDash([10 / V.scale, 8 / V.scale]); u.strokeStyle = '#ffcf6b'; u.lineWidth = 1.6 / V.scale; u.beginPath();
  const cx = g.cx, cy = g.cy;
  if (g.symm === 'v' || g.symm === 'quad') { u.moveTo(cx, -diag); u.lineTo(cx, diag); } if (g.symm === 'h' || g.symm === 'quad') { u.moveTo(-diag, cy); u.lineTo(diag, cy); }
  if (g.symm === 'rad') for (let k = 0; k < g.radN; k++) { const a = TAU * k / g.radN; u.moveTo(cx, cy); u.lineTo(cx + Math.cos(a) * diag, cy + Math.sin(a) * diag); }
  u.stroke(); u.restore();
  if (g.edit) { u.save(); for (const hd of g.handles()) { const s2 = toScreen(hd.x, hd.y); u.beginPath(); u.arc(s2[0], s2[1], 13, 0, TAU); u.fillStyle = 'rgba(255,207,107,.25)'; u.fill(); u.lineWidth = 2.5; u.strokeStyle = '#ffcf6b'; u.stroke(); u.beginPath(); u.arc(s2[0], s2[1], 3, 0, TAU); u.fillStyle = '#ffcf6b'; u.fill(); } u.restore(); }
});
