/* ===== App state, brush library, procedural tips/textures, stroke engine ===== */
const S = {
  tool: 'paint', brush: { paint: 'hb_pencil', smudge: 'smooth_blender', erase: 'hard_eraser' },
  bs: LS.get('bs', {}),            // per-brush size/opacity overrides
  color: LS.get('color', '#2b2a4c'), color2: LS.get('color2', '#ffffff'), recent: LS.get('recent', []),
  palettes: LS.get('palettes', []), custom: LS.get('custom', []),
  set: Object.assign({ finger: 'auto', gamma: 1, stab: 0.15, longPick: true, quick: true, grid: false, haptics: true, autosave: true, palm: true, ui: 'auto' }, LS.get('set', {})),
  fill: Object.assign({ tol: 24, gap: 3, expand: 1, sample: 'layer', mode: 'tap' }, LS.get('fill', {})),
  selMode: 'rect', selOp: 'replace',
  penSeen: false, hideUI: false
};
function saveS() { LS.set('bs', S.bs); LS.set('color', S.color); LS.set('color2', S.color2); LS.set('recent', S.recent); LS.set('palettes', S.palettes); LS.set('custom', S.custom); LS.set('set', S.set); LS.set('fill', S.fill); }
function setColor(hex, noRecent) { S.color = hex; if (!noRecent) { S.recentPending = hex; } bus.emit('color'); saveSoon(); }
function commitRecent() { if (S.recentPending) { const c = S.recentPending; S.recentPending = null; S.recent = [c, ...S.recent.filter(x => x !== c)].slice(0, 24); saveSoon(); bus.emit('recent'); } }
let _ss = 0; function saveSoon() { clearTimeout(_ss); _ss = setTimeout(saveS, 600); }

/* ---------- procedural noise ---------- */
function mkNoise(seed) { const r = rngSeed(seed), n = new Float32Array(64 * 64); for (let i = 0; i < n.length; i++) n[i] = r(); return n; }
const NZ = mkNoise(7);
function vn(x, y, per = 64) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const g = (a, b) => NZ[(((b % per) + per) % per % 64) * 64 + (((a % per) + per) % per % 64)]; return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v); }

/* ---------- tileable grain textures (256x256, 0..255) ---------- */
const TEXC = {};
function getTex(type) {
  if (TEXC[type]) return TEXC[type];
  const N = 256, d = new Float32Array(N * N), r = rngSeed(type.length * 977 + type.charCodeAt(0));
  const lat = (p) => { const a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const oct = (p, a) => { const L = lat(p); return (x, y) => { const fx = x / N * p, fy = y / N * p, xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const g = (i, j) => L[(j % p) * p + (i % p)]; return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v) * a; }; };
  let fs;
  if (type === 'paper') fs = [oct(64, .5), oct(32, .3), oct(128, .35), oct(16, .12)];
  else if (type === 'rough') fs = [oct(8, .3), oct(16, .35), oct(32, .4), oct(64, .3)];
  else if (type === 'charcoal') fs = [oct(128, .5), oct(64, .35), oct(16, .2)];
  else if (type === 'canvas') fs = [oct(64, .25), oct(128, .15)];
  else fs = [oct(32, .5), oct(64, .5)];
  let mn = 1e9, mx = -1e9;
  for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
    let v = 0; for (const f of fs) v += f(x, y);
    if (type === 'canvas') { v += (Math.sin(x * TAU / 8) * .5 + .5) * .16 + (Math.sin(y * TAU / 8) * .5 + .5) * .16; }
    if (type === 'charcoal') { v = v * .8 + vn(x * .08, y * .9, 64) * .3; }
    d[y * N + x] = v; if (v < mn) mn = v; if (v > mx) mx = v;
  }
  const out = new Uint8Array(N * N); for (let i = 0; i < d.length; i++) out[i] = Math.round((d[i] - mn) / (mx - mn) * 255);
  return TEXC[type] = out;
}

/* ---------- brush tips ---------- */
const TIPS = {}; const TS = 128;
function tipCanvas(def) {
  const key = def.id + '|' + (def.shape) + def.hard + def.grit + (def.n || 0); if (TIPS[key]) return TIPS[key];
  const c = mk(TS, TS), x = c.getContext('2d'), R = TS / 2, r = rngSeed(def.seed || def.id.length * 131 + 7); x.fillStyle = x.strokeStyle = '#fff';
  const hard = def.hard == null ? .8 : def.hard, sh = def.shape;
  const soft = (cxx, cyy, rad, hd, a = 1) => { const g = x.createRadialGradient(cxx, cyy, 0, cxx, cyy, rad); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(Math.min(.98, hd), `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cxx, cyy, rad, 0, TAU); x.fill(); };
  if (sh === 'round') { if (hard > .96) { x.beginPath(); x.arc(R, R, R - 1, 0, TAU); x.fill(); } else soft(R, R, R - 1, hard); }
  else if (sh === 'square') { x.fillRect(3, 3, TS - 6, TS - 6); }
  else if (sh === 'flat') { x.beginPath(); x.roundRect ? x.roundRect(2, 2, TS - 4, TS - 4, 10) : x.rect(2, 2, TS - 4, TS - 4); x.fill(); }
  else if (sh === 'filbert') { x.beginPath(); x.ellipse(R, R, R - 2, R * .78, 0, 0, TAU); x.fill(); }
  else if (sh === 'bristle') {
    const n = def.n || 60; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 6), rr = 1.6 + r() * 3.4; x.globalAlpha = .45 + r() * .55; x.beginPath(); x.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, rr, 0, TAU); x.fill(); } x.globalAlpha = 1;
  }
  else if (sh === 'fan') { const n = def.n || 36; for (let i = 0; i < n; i++) { const a = -Math.PI * .5 + (i / (n - 1) - .5) * 2.2; x.globalAlpha = .5 + r() * .5; x.lineWidth = 1.8; x.beginPath(); x.moveTo(R, TS - 8); x.lineTo(R + Math.cos(a) * (R - 8) * 1.0, TS - 8 + Math.sin(a) * (TS - 20)); x.stroke(); } x.globalAlpha = 1; }
  else if (sh === 'chalk') { soft(R, R, R - 2, .5, 1); }
  else if (sh === 'speck') { const n = def.n || 140; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 3); x.globalAlpha = .4 + r() * .6; x.beginPath(); x.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, .7 + r() * 1.5, 0, TAU); x.fill(); } x.globalAlpha = 1; }
  else if (sh === 'dots') { const n = def.n || 14; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(10 + r() * (TS - 20), 10 + r() * (TS - 20), 2 + r() * 4, 0, TAU); x.fill(); } }
  else if (sh === 'dot') { x.beginPath(); x.arc(R, R, R - 2, 0, TAU); x.fill(); }
  else if (sh === 'pixel') { x.fillRect(0, 0, TS, TS); }
  else if (sh === 'splat') { for (let i = 0; i < 16; i++) { const a = r() * TAU, d = r() * (R - 22) * (i < 4 ? .3 : 1), rr = (i < 4 ? 12 + r() * 18 : 2 + r() * 7); x.beginPath(); x.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, rr, 0, TAU); x.fill(); } for (let i = 0; i < 14; i++) { const a = r() * TAU, d = 36 + r() * 24; x.beginPath(); x.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, 1 + r() * 2.5, 0, TAU); x.fill(); } }
  else if (sh === 'leaf') { x.beginPath(); x.moveTo(R, TS - 4); x.bezierCurveTo(R - 52, R + 18, R - 36, 20, R, 4); x.bezierCurveTo(R + 36, 20, R + 52, R + 18, R, TS - 4); x.fill(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .45; x.lineWidth = 2; x.beginPath(); x.moveTo(R, TS - 4); x.lineTo(R, 12); x.stroke(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
  else if (sh === 'foliage') { for (let i = 0; i < 9; i++) { const a = r() * TAU, d = 12 + r() * 30; x.save(); x.translate(R + Math.cos(a) * d, R + Math.sin(a) * d); x.rotate(a); x.beginPath(); x.ellipse(0, 0, 13 + r() * 8, 5 + r() * 3, 0, 0, TAU); x.fill(); x.restore(); } }
  else if (sh === 'grass') { for (let i = 0; i < 9; i++) { const bx = 14 + i * 12 + r() * 6, lean = (r() - .5) * 50, hh = 70 + r() * 50; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, TS); x.quadraticCurveTo(bx + lean * .2, TS - hh * .5, bx + lean, TS - hh); x.stroke(); } }
  else if (sh === 'hair') { for (let i = 0; i < 8; i++) { const bx = 22 + i * 12; x.lineWidth = 1.4; x.globalAlpha = .6 + r() * .4; x.beginPath(); x.moveTo(bx, TS); x.bezierCurveTo(bx + (r() - .5) * 28, TS * .6, bx + (r() - .5) * 28, TS * .3, bx + (r() - .5) * 20, 4); x.stroke(); } x.globalAlpha = 1; }
  else if (sh === 'fur') { for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 20; x.lineWidth = 1.6; x.globalAlpha = .5 + r() * .5; x.beginPath(); x.moveTo(R + Math.cos(a) * d, R + Math.sin(a) * d); x.lineTo(R + Math.cos(a) * (40 + r() * 22), R + Math.sin(a) * (40 + r() * 22)); x.stroke(); } x.globalAlpha = 1; }
  else if (sh === 'cloud') { for (let i = 0; i < 12; i++) { const a = r() * TAU, d = r() * 30; soft(R + Math.cos(a) * d, R + Math.sin(a) * d * .7, 18 + r() * 24, .1, .55); } }
  else if (sh === 'line') { x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(R, 6); x.lineTo(R, TS - 6); x.stroke(); }
  else if (sh === 'scratch') { for (let i = 0; i < 7; i++) { x.lineWidth = .9 + r(); x.globalAlpha = .5 + r() * .5; x.beginPath(); x.moveTo(r() * TS, r() * TS); x.lineTo(r() * TS, r() * TS); x.stroke(); } x.globalAlpha = 1; }
  else if (sh === 'hatch') { x.save(); x.beginPath(); x.arc(R, R, R - 2, 0, TAU); x.clip(); x.lineWidth = 3; for (let i = -TS; i < TS * 2; i += 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i - TS, TS); x.stroke(); } x.restore(); }
  else if (sh === 'star') { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 24 : 60; x.lineTo(R + Math.cos(a) * rr, R + Math.sin(a) * rr); } x.closePath(); x.fill(); }
  else if (sh === 'sparkle') { x.beginPath(); for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? 7 : (i % 4 ? 38 : 60); x.lineTo(R + Math.cos(a) * rr, R + Math.sin(a) * rr); } x.closePath(); x.fill(); soft(R, R, 24, 0, .6); }
  else if (sh === 'snow') { for (let i = 0; i < 6; i++) soft(14 + r() * (TS - 28), 14 + r() * (TS - 28), 5 + r() * 9, .3); }
  else if (sh === 'ring') { x.lineWidth = 5; x.beginPath(); x.arc(R, R, R - 10, 0, TAU); x.stroke(); soft(R, R, R - 4, .2, .25); }
  else if (sh === 'glow') { soft(R, R, R - 1, 0, .55); soft(R, R, R * .45, .25, 1); }
  else if (sh === 'watercolor') { const g = x.createRadialGradient(R, R, 0, R, R, R - 2); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.78, 'rgba(255,255,255,.7)'); g.addColorStop(.93, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(R, R, R - 1, 0, TAU); x.fill(); }
  else { x.beginPath(); x.arc(R, R, R - 1, 0, TAU); x.fill(); }
  // grit: erode edges with noise for natural media
  if (def.grit) {
    const id = x.getImageData(0, 0, TS, TS), d = id.data, g = def.grit, rr = rngSeed(def.id.length * 53 + 3);
    for (let yy = 0; yy < TS; yy++)for (let xx = 0; xx < TS; xx++) { const i = (yy * TS + xx) * 4 + 3; if (!d[i]) continue; const n = vn(xx * .35, yy * .35, 64) * .55 + rr() * .45; const k = clamp(1 - g * (1 - n) * 1.6, 0, 1); d[i] = d[i] * k; }
    x.putImageData(id, 0, 0);
  }
  return TIPS[key] = c;
}
const TINTS = {};
/* cpu=true returns a software (CPU) canvas, used by grain strokes that are rasterised on a CPU buffer
   so they never force a GPU→CPU readback while drawing */
function tinted(def, color, cpu) {
  const k = def.id + '|' + (def.shape) + def.hard + def.grit + (def.n || 0) + color + (cpu ? '|c' : ''); let t = TINTS[k]; if (t) return t;
  const keys = Object.keys(TINTS); if (keys.length > 160) delete TINTS[keys[0]];
  const tip = tipCanvas(def); t = cpu ? mkr(TS, TS) : mk(TS, TS); const x = cx(t); x.drawImage(tip, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, TS, TS); return TINTS[k] = t;
}

/* ---------- brush library ---------- */
const BRUSH = {}, BRUSH_LIST = [];
const CATS = [
  ['sketch', 'Sketching'], ['ink', 'Inking'], ['draw', 'Drawing'], ['paint', 'Painting'], ['air', 'Airbrushing'], ['touch', 'Touch-up'], ['retro', 'Retro'],
  ['lum', 'Luminance'], ['org', 'Organic'], ['elem', 'Elements'], ['tex', 'Textures'], ['abs', 'Abstract'], ['eraser', 'Erasers'], ['mine', 'My Brushes']
];
function B(cat, id, name, shape, o = {}) {
  const d = Object.assign({ cat, id, name, shape, size: 20, op: 1, flow: 1, sp: .08, hard: .8, asp: 1, ang: 0, fol: false, rr: 0, js: 0, jp: 0, jo: 0, ps: 0, po: 0, pf: 0, sm: .1, grit: 0, grain: null, taper: 0, tail: 0, smear: 0, load: 0, cm: null, tilt: 0, maxSize: 400 }, o);
  BRUSH[id] = d; BRUSH_LIST.push(d); return d;
}
const G = (t, s, d) => ({ t, s, d });
// Sketching
B('sketch', 'hb_pencil', 'HB Pencil', 'round', { size: 6, hard: .55, grit: .6, grain: G('paper', 1, .85), flow: .4, sp: .05, ps: .3, pf: .75, sm: .08, tilt: 1 });
B('sketch', 'b6_pencil', '6B Pencil', 'round', { size: 12, hard: .5, grit: .7, grain: G('paper', 1.2, 1), flow: .55, sp: .05, ps: .5, pf: .8, tilt: 1 });
B('sketch', 'mech_pencil', 'Mechanical', 'round', { size: 3, hard: .85, grit: .2, grain: G('paper', .8, .45), flow: .85, sp: .05, ps: .15, pf: .5 });
B('sketch', 'col_pencil', 'Colored Pencil', 'round', { size: 8, hard: .5, grit: .6, grain: G('rough', 1, .9), flow: .45, sp: .05, ps: .3, pf: .7, tilt: 1 });
B('sketch', 'shader', 'Graphite Shader', 'square', { size: 70, hard: .4, grit: .5, asp: .5, grain: G('paper', 1, 1), flow: .22, sp: .08, pf: .8, ps: .2, tilt: 2, sm: .2 });
B('sketch', 'charcoal_stick', 'Charcoal Stick', 'chalk', { size: 20, grit: .8, grain: G('charcoal', 1.2, 1), flow: .75, sp: .06, ps: .5, pf: .5, rr: 1 });
B('sketch', 'ballpoint', 'Ballpoint', 'round', { size: 3, hard: .95, flow: .9, sp: .04, pf: .5, grit: .1, sm: .2 });
B('sketch', 'sketch_pen', 'Sketch Pen', 'round', { size: 4, hard: .9, ps: .3, sp: .04, sm: .25, grit: .15 });
// Inking
B('ink', 'tech_pen', 'Technical Pen', 'round', { size: 5, hard: 1, sp: .03, sm: .2 });
B('ink', 'studio_pen', 'Studio Pen', 'round', { size: 12, hard: 1, sp: .03, ps: 1, sm: .35, taper: .5, tail: .8 });
B('ink', 'gel_pen', 'Gel Pen', 'round', { size: 6, hard: .96, sp: .03, ps: .6, sm: .3, tail: .4 });
B('ink', 'brush_pen', 'Brush Pen', 'round', { size: 18, hard: .97, sp: .03, ps: 1, sm: .4, taper: .6, tail: 1 });
B('ink', 'g_pen', 'G-Pen Nib', 'round', { size: 10, hard: 1, sp: .03, ps: 1, sm: .35, tail: .7 });
B('ink', 'dry_ink', 'Dry Ink', 'round', { size: 12, hard: .9, grit: .7, grain: G('rough', 1, .7), ps: .8, sp: .04, sm: .25, tail: .5 });
B('ink', 'monoline', 'Monoline', 'round', { size: 8, hard: 1, sp: .02, sm: .5 });
B('ink', 'calli_flat', 'Calligraphy', 'flat', { size: 22, hard: 1, asp: .22, ang: -.78, ps: .15, sp: .02, sm: .45 });
B('ink', 'marker', 'Marker', 'round', { size: 26, hard: .92, asp: .7, ang: -.5, sp: .04, op: .85, sm: .3 });
B('ink', 'felt_tip', 'Felt Tip', 'round', { size: 14, hard: .8, grit: .25, sp: .05, op: .9, sm: .25 });
B('ink', 'ink_wash', 'Ink Wash', 'watercolor', { size: 44, hard: .5, flow: .3, op: .8, sp: .08, ps: .5, pf: .7, sm: .4, grain: G('paper', 1, .5) });
// Drawing
B('draw', 'fineliner', 'Fine Liner', 'round', { size: 3, hard: 1, sp: .03, sm: .15 });
B('draw', 'vine_char', 'Vine Charcoal', 'chalk', { size: 32, grit: .85, grain: G('charcoal', 1.7, 1), flow: .5, sp: .07, ps: .4, pf: .6, rr: 1 });
B('draw', 'comp_char', 'Compressed Charcoal', 'chalk', { size: 22, grit: .65, grain: G('charcoal', 1, .9), flow: .92, sp: .06, ps: .5, pf: .5, rr: 1 });
B('draw', 'conte', 'Conté Stick', 'square', { size: 18, hard: .9, grit: .7, asp: .7, ang: -.6, grain: G('canvas', 1.4, 1), flow: .85, sp: .05, ps: .3, pf: .6 });
B('draw', 'wax_crayon', 'Wax Crayon', 'round', { size: 16, hard: .8, grit: .7, grain: G('rough', 1.1, .85), flow: 1, op: .92, sp: .05, rr: 1 });
B('draw', 'oil_pastel', 'Oil Pastel', 'bristle', { n: 26, size: 28, grit: .4, grain: G('paper', 1, .6), flow: .9, sp: .05, fol: true, ps: .3 });
B('draw', 'soft_pastel', 'Soft Pastel', 'chalk', { size: 42, grit: .75, grain: G('canvas', 1.2, 1), flow: .5, sp: .06, rr: 1, ps: .3, pf: .7 });
B('draw', 'chalk', 'Chalk', 'chalk', { size: 32, grit: .9, grain: G('charcoal', 1.3, 1), flow: .85, sp: .06, rr: 1 });
// Painting
B('paint', 'round_brush', 'Round Brush', 'round', { size: 32, hard: .82, sp: .05, ps: .9, po: 0, pf: .25, sm: .3, taper: .3, tail: .5 });
B('paint', 'flat_brush', 'Flat Brush', 'flat', { size: 44, asp: .38, ang: -.5, sp: .04, ps: .4, sm: .3, grit: .1 });
B('paint', 'filbert', 'Filbert', 'filbert', { size: 38, asp: .65, ang: -.35, hard: .9, sp: .05, ps: .5, sm: .3 });
B('paint', 'fan_brush', 'Fan Brush', 'fan', { size: 70, fol: true, ang: 1.57, sp: .12, flow: .8, ps: .3 });
B('paint', 'bristle', 'Bristle Brush', 'bristle', { n: 70, size: 46, fol: true, sp: .04, flow: .9, ps: .5, sm: .3, grit: .1 });
B('paint', 'oil_paint', 'Oil Paint', 'bristle', { n: 60, size: 42, fol: true, sp: .05, smear: .86, load: .14, ps: .4, sm: .3 });
B('paint', 'impasto', 'Impasto', 'bristle', { n: 90, size: 52, fol: true, sp: .04, smear: .9, load: .22, ps: .4, sm: .35 });
B('paint', 'gouache', 'Gouache', 'round', { size: 40, hard: .9, grit: .2, op: .95, sp: .05, ps: .4, sm: .3, grain: G('paper', 1.5, .25) });
B('paint', 'acrylic', 'Acrylic', 'bristle', { n: 44, size: 38, fol: true, sp: .06, grit: .15, ps: .5, sm: .3 });
B('paint', 'palette_knife', 'Palette Knife', 'flat', { size: 64, asp: .14, fol: true, ang: 1.57, sp: .04, smear: .97, load: .02, sm: .4 });
B('paint', 'dry_brush', 'Dry Brush', 'bristle', { n: 44, size: 46, fol: true, sp: .05, flow: .55, grain: G('rough', 1, 1), ps: .5, sm: .3 });
B('paint', 'wc_wash', 'Watercolor Wash', 'watercolor', { size: 76, flow: .35, op: .55, sp: .1, ps: .4, pf: .5, sm: .45, grain: G('paper', 1.4, .55) });
B('paint', 'wc_bleed', 'Watercolor Bleed', 'watercolor', { size: 54, flow: .45, op: .65, sp: .08, js: .15, jp: .1, ps: .5, pf: .5, sm: .4, grit: .3, grain: G('paper', 1.2, .6) });
// Airbrush
B('air', 'soft_air', 'Soft Airbrush', 'round', { size: 80, hard: 0, flow: .1, sp: .05, pf: .9, sm: .2 });
B('air', 'hard_air', 'Hard Airbrush', 'round', { size: 70, hard: .55, flow: .18, sp: .05, pf: .8, sm: .2 });
B('air', 'spray_can', 'Spray Can', 'speck', { size: 64, flow: .55, sp: .05, rr: 1, pf: .6 });
B('air', 'speckle', 'Speckle Spray', 'speck', { n: 40, size: 56, flow: .9, sp: .5, js: .5, jp: .5, rr: 1 });
B('air', 'grain_air', 'Grain Airbrush', 'round', { size: 80, hard: 0, flow: .3, sp: .05, grain: G('paper', 1, .9), pf: .8 });
B('air', 'glitter', 'Glitter', 'sparkle', { size: 26, sp: 1.1, js: .6, jp: 1.2, rr: 1, flow: 1 });
// Touch-up (smudge-ready)
B('touch', 'smooth_blender', 'Smooth Blender', 'round', { size: 44, hard: 0, smear: .88, sp: .06, flow: 1, sm: .3, ps: .3, po: .4 });
B('touch', 'grain_blender', 'Grain Blender', 'round', { size: 46, hard: .3, smear: .84, sp: .06, grit: .5, grain: G('paper', 1, .5), sm: .3 });
B('touch', 'finger', 'Finger', 'round', { size: 36, hard: .5, smear: .92, sp: .05, sm: .3 });
B('touch', 'bristle_smudge', 'Bristle Smear', 'bristle', { n: 70, size: 44, fol: true, smear: .94, sp: .05, sm: .3 });
// Retro
B('retro', 'pixel_pen', 'Pixel Pen', 'pixel', { size: 4, hard: 1, sp: 1, snap: true, sm: 0, maxSize: 64 });
B('retro', 'halftone', 'Halftone Dots', 'dot', { size: 12, sp: 1.05, hard: 1, sm: .1 });
B('retro', 'dither', 'Dither Hatch', 'hatch', { size: 16, sp: 1, hard: 1 });
B('retro', 'screentone', 'Screentone', 'dot', { size: 5, sp: 1.6, hard: 1, op: .8 });
// Luminance
B('lum', 'neon', 'Neon', 'glow', { size: 22, flow: .55, sp: .04, cm: 'lighter', sm: .3 });
B('lum', 'light_pen', 'Light Pen', 'glow', { size: 32, flow: .3, sp: .05, cm: 'lighter', ps: .3, pf: .5, sm: .3 });
B('lum', 'starburst', 'Starburst', 'star', { size: 44, sp: 1.6, js: .6, jp: .8, rr: 1, cm: 'lighter', flow: .8 });
B('lum', 'bokeh', 'Bokeh', 'ring', { size: 60, sp: 2.2, js: .6, jp: 1, op: .7, cm: 'lighter', flow: .7 });
B('lum', 'sparkle', 'Sparkle', 'sparkle', { size: 30, sp: 1.8, js: .6, jp: 1, rr: 1, cm: 'lighter' });
// Organic
B('org', 'leaf', 'Leaf', 'leaf', { size: 54, fol: true, ang: 1.57, sp: .9, js: .3, jp: .3, rr: .3, hard: 1 });
B('org', 'grass', 'Grass', 'grass', { size: 80, sp: .4, js: .3, jp: .3 });
B('org', 'fur', 'Fur', 'fur', { size: 64, fol: true, sp: .12, js: .2 });
B('org', 'hair', 'Hair Strand', 'hair', { size: 90, fol: true, ang: 1.57, sp: .1, ps: .4 });
B('org', 'foliage', 'Foliage', 'foliage', { size: 84, sp: .55, rr: 1, js: .25 });
B('org', 'stipple', 'Stipple', 'dots', { size: 24, sp: .35, jp: 1, rr: 1 });
// Elements
B('elem', 'cloud', 'Cloud', 'cloud', { size: 120, sp: .2, flow: .5, op: .75, rr: 1, js: .2 });
B('elem', 'smoke', 'Smoke', 'cloud', { size: 100, sp: .08, flow: .1, js: .3, rr: 1, jp: .2 });
B('elem', 'rain', 'Rain', 'line', { size: 70, ang: .3, sp: 1.1, jp: 1.4, js: .4, op: .75 });
B('elem', 'snow', 'Snow', 'snow', { size: 34, sp: .7, jp: 1, js: .5, rr: 1 });
B('elem', 'stars', 'Stars', 'star', { size: 28, sp: 1.5, js: .6, jp: .8, rr: 1 });
B('elem', 'ripple', 'Ripple', 'ring', { size: 60, sp: 1.6, op: .8, flow: .8 });
// Textures
B('tex', 'canvas_tex', 'Canvas', 'round', { size: 90, hard: .55, grain: G('canvas', 1.2, 1), flow: .55, sp: .06 });
B('tex', 'paper_tex', 'Paper Grain', 'round', { size: 90, hard: .55, grain: G('paper', 1, 1), flow: .55, sp: .06 });
B('tex', 'concrete', 'Concrete', 'round', { size: 90, hard: .6, grain: G('rough', 1, 1), flow: .7, sp: .06 });
B('tex', 'noise', 'Noise Grain', 'speck', { n: 220, size: 40, sp: .25, rr: 1, flow: .9 });
B('tex', 'scratches', 'Scratches', 'scratch', { size: 70, sp: .35, rr: 1, jp: .8 });
B('tex', 'crosshatch', 'Cross Hatch', 'hatch', { size: 44, sp: .8, rr: 1, js: .2, hard: 1 });
// Abstract
B('abs', 'splatter', 'Splatter', 'splat', { size: 64, sp: 1.1, js: .5, jp: .9, rr: 1 });
B('abs', 'ink_drops', 'Ink Drops', 'splat', { size: 30, sp: .7, js: .6, jp: 1, rr: 1 });
B('abs', 'confetti', 'Confetti', 'square', { size: 14, sp: 1.2, js: .4, jp: 2, rr: 1, hard: 1 });
// Erasers
B('eraser', 'hard_eraser', 'Hard Eraser', 'round', { size: 30, hard: 1, sp: .04, sm: .2 });
B('eraser', 'soft_eraser', 'Soft Eraser', 'round', { size: 50, hard: 0, sp: .05, flow: .6, sm: .2 });
B('eraser', 'pencil_eraser', 'Pencil Eraser', 'round', { size: 20, hard: .6, grit: .6, grain: G('paper', 1, .6), flow: .8, sp: .05 });
B('eraser', 'chalk_eraser', 'Chalk Eraser', 'chalk', { size: 40, grit: .8, grain: G('charcoal', 1.2, .9), flow: .8, sp: .06, rr: 1 });
B('eraser', 'bristle_eraser', 'Bristle Eraser', 'bristle', { n: 60, size: 46, fol: true, sp: .05, flow: .9 });
B('eraser', 'air_eraser', 'Airbrush Eraser', 'round', { size: 80, hard: 0, flow: .12, sp: .05 });
// user brushes
(function loadCustom() { for (const c of S.custom) { try { const d = Object.assign({}, BRUSH[c.base] || BRUSH.hb_pencil, c); d.cat = 'mine'; BRUSH[d.id] = d; BRUSH_LIST.push(d); } catch (e) { } } })();

function bState(id) { const d = BRUSH[id], o = S.bs[id] || {}; return { size: o.size || d.size, opacity: o.op == null ? d.op : o.op }; }
function setBState(id, k, v) { (S.bs[id] = S.bs[id] || {})[k] = v; saveSoon(); }
const curBrush = (tool = S.tool) => BRUSH[S.brush[tool === 'erase' ? 'erase' : tool === 'smudge' ? 'smudge' : 'paint']];

/* ---------- stroke engine ---------- */
let stroke = null;
const SB = { buf: null, gbuf: null, cbuf: null, rt: null, doc: null }; // shared stroke buffers per document size
function ensureSB(grain) {
  if (SB.doc !== doc || !SB.buf || SB.buf.width !== doc.w || SB.buf.height !== doc.h) { SB.doc = doc; SB.buf = mk(doc.w, doc.h); SB.gbuf = null; SB.cbuf = null; SB.rt = null; }
  if (grain && !SB.gbuf) { SB.gbuf = mk(doc.w, doc.h); SB.cbuf = mkr(doc.w, doc.h); }
}
/* small scratch canvas that grows to the largest region needed (instead of a full-size buffer) */
function rtFor(w, h) {
  if (!SB.rt || SB.rt.width < w || SB.rt.height < h) SB.rt = mk(Math.max(w, SB.rt ? SB.rt.width : 0, 256), Math.max(h, SB.rt ? SB.rt.height : 0, 256));
  return SB.rt;
}
function pcurve(p) { return Math.pow(clamp(p, 0, 1), S.set.gamma); }
class Stroke {
  constructor(o) {
    this.o = o; this.preview = !!o.preview; this.def = o.def; this.tool = o.tool || 'paint'; this.layer = o.layer; this.color = o.color || S.color;
    this.size = o.size; this.opacity = o.opacity == null ? 1 : o.opacity; this.live = true; this.q = []; this.rem = 0; this.lp = null; this.dist = 0; this.n = 0; this.rnd = rngSeed(Math.floor(Math.random() * 1e9));
    const d = this.def; this.grain = !!d.grain; this.dirty = null; this.nd = null; this.lastP = .5; this.dir = 0;
    this.direct = !this.preview && (this.tool === 'smudge' || (this.tool === 'paint' && d.smear > 0));
    this.erase = this.tool === 'erase';
    if (this.preview) { this.W = o.w; this.Hh = o.h; this.buf = mk(this.W, this.Hh); this.bctx = this.buf.getContext('2d'); if (this.grain) { this.gb = mkr(this.W, this.Hh); this.gctx = this.gb.getContext('2d'); this.cb = mkr(this.W, this.Hh); } }
    else {
      ensureSB(this.grain); this.W = doc.w; this.Hh = doc.h;
      if (this.grain) { this.buf = SB.cbuf; this.bctx = cx(SB.cbuf); this.gb = SB.gbuf; this.gctx = this.gb.getContext('2d'); }
      else { this.buf = SB.buf; this.bctx = this.buf.getContext('2d'); }
      const l = this.layer, i = layerIdx(l), nx = doc.layers[i + 1];
      this.fast = !l.clip && !(nx && nx.clip);
      if (this.fast) {
        updateGhosts(); const c = V.belowCtx; c.clearRect(0, 0, doc.w, doc.h); drawPaper(c); drawStack(c, { to: i });
        // layers above: pre-compose once when they are plain 'normal' layers, so each frame is just 3 draws
        const up = doc.layers.slice(i + 1).filter(x => defaultShow(x) || x.ghost);
        this.above = up.length ? (up.every(x => x.blend === 'source-over') ? 'cache' : 'live') : 'none';
        if (this.above === 'cache') { if (!V.above || V.above.width !== doc.w || V.above.height !== doc.h) V.above = mk(doc.w, doc.h); const a = V.above.getContext('2d'); a.clearRect(0, 0, doc.w, doc.h); drawStack(a, { from: i + 1 }); }
      }
      if (this.direct) { this.orig = grab(l, fullBB()); this.initPick(); }
      else { V.actCtx.globalCompositeOperation = 'source-over'; V.actCtx.clearRect(0, 0, doc.w, doc.h); V.actCtx.drawImage(l.canvas, 0, 0); }
    }
    this.bctx.imageSmoothingEnabled = d.shape !== 'pixel';
    this.sx = null;
  }
  initPick() {
    const d = this.def, PS = Math.max(8, Math.ceil(this.size)); this.PS = Math.min(PS, 512);
    this.pk = mk(this.PS, this.PS); this.pkc = this.pk.getContext('2d'); this.mkc = mk(this.PS, this.PS); this.mkx = this.mkc.getContext('2d'); this.picked = false;
    if (this.tool === 'paint') { this.pkc.fillStyle = this.color; this.pkc.fillRect(0, 0, this.PS, this.PS); this.picked = true; }
  }
  /* sizing / pressure model */
  szAt(p, extra = 1) { const d = this.def; let f = 1 - d.ps * (1 - pcurve(p)); f = Math.max(f, .06); let s = this.size * f * extra; if (d.taper && this.dist < this.size * d.taper * 4) s *= .3 + .7 * (this.dist / (this.size * d.taper * 4)); return Math.max(.5, s); }
  spacingNow() { return Math.max(.6, this.szAt(this.lastP) * this.def.sp); }
  add(pt) {
    const d = this.def, k = clamp(Math.max(d.sm, S.set.stab) * 0.92, 0, .94);
    if (!this.sx) { this.sx = { x: pt.x, y: pt.y, p: pt.p, tx: pt.tx || 0, ty: pt.ty || 0 }; }
    else if (k > 0 && !this.preview) { const f = 1 - k; this.sx.x += (pt.x - this.sx.x) * f; this.sx.y += (pt.y - this.sx.y) * f; this.sx.p += (pt.p - this.sx.p) * Math.max(f, .25); this.sx.tx = pt.tx || 0; this.sx.ty = pt.ty || 0; }
    else { this.sx = { x: pt.x, y: pt.y, p: pt.p, tx: pt.tx || 0, ty: pt.ty || 0 }; }
    this.raw = pt; this.push({ x: this.sx.x, y: this.sx.y, p: this.sx.p, tx: this.sx.tx, ty: this.sx.ty });
  }
  push(P) {
    const q = this.q; if (q.length && Math.hypot(P.x - q[q.length - 1].x, P.y - q[q.length - 1].y) < .35) return;
    q.push(P);
    if (q.length === 1) { this.lastMid = P; this.lp = P; this.lastP = P.p; this.emit(P.x, P.y, P.p, 0, P); this.rem = this.spacingNow(); return; }
    const c = q[q.length - 2], l = q[q.length - 1], b = { x: (c.x + l.x) / 2, y: (c.y + l.y) / 2, p: (c.p + l.p) / 2, tx: l.tx, ty: l.ty };
    this.seg(this.lastMid, c, b); this.lastMid = b; this.pending = true;
  }
  seg(a, c, b) {
    const len = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y), n = Math.max(2, Math.ceil(len / 1.6));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, s = { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y, p: lerp(a.p, b.p, t), tx: b.tx, ty: b.ty };
      let lp = this.lp, dd = Math.hypot(s.x - lp.x, s.y - lp.y);
      if (dd > .001) this.dir = Math.atan2(s.y - lp.y, s.x - lp.x);
      while (this.rem <= dd && dd > 0) {
        const f = this.rem / dd, px = lp.x + (s.x - lp.x) * f, py = lp.y + (s.y - lp.y) * f, pp = lp.p + (s.p - lp.p) * f;
        this.dist += this.rem; this.lastP = pp; this.emit(px, py, pp, this.dir, s); dd -= this.rem; lp = { x: px, y: py, p: pp }; this.rem = this.spacingNow();
      }
      this.rem -= dd; this.dist += dd; this.lp = { x: s.x, y: s.y, p: s.p };
    }
  }
  finish() {
    const q = this.q; if (!q.length) return;
    if (this.raw && this.sx && !this.preview) { // catch up to raw end point
      const R = this.raw; this.push({ x: R.x, y: R.y, p: R.p, tx: R.tx, ty: R.ty });
    }
    const last = q[q.length - 1];
    if (q.length > 1) this.seg(this.lastMid, { x: (this.lastMid.x + last.x) / 2, y: (this.lastMid.y + last.y) / 2, p: last.p }, last);
    const d = this.def;
    if (d.tail && q.length > 2) { // taper tail
      const L = this.size * d.tail * 3, steps = Math.max(3, Math.round(L / Math.max(1, this.size * d.sp))); let px = last.x, py = last.y;
      const sp = Math.max(.6, this.size * d.sp);
      for (let i = 1; i <= steps; i++) { const f = 1 - i / steps; px += Math.cos(this.dir) * sp * .9; py += Math.sin(this.dir) * sp * .9; this.emit(px, py, last.p, this.dir, last, Math.max(.05, f)); }
    }
  }
  emit(x, y, p, dir, ref, extra = 1) {
    const d = this.def, rn = this.rnd; let size = this.szAt(p, extra);
    if (d.js) size *= 1 - d.js * rn();
    let alpha = d.flow * (1 - d.pf * (1 - pcurve(p))); if (d.jo) alpha *= 1 - d.jo * rn();
    let ang = d.ang; if (d.fol) ang += dir; else if (d.rr) ang += rn() * TAU * d.rr;
    let asp = d.asp;
    if (d.tilt && ref && (ref.tx || ref.ty)) { const tm = Math.min(1, Math.hypot(ref.tx, ref.ty) / 60); if (d.tilt === 2) { size *= 1 + tm * 1.2; alpha *= 1 - tm * .3; ang += Math.atan2(ref.ty, ref.tx); } else { size *= 1 + tm * .8; alpha *= 1 - tm * .35; } }
    if (d.jp) { const j = size * d.jp; x += (rn() - .5) * j; y += (rn() - .5) * j; }
    if (d.snap) { x = Math.round(x); y = Math.round(y); size = Math.max(1, Math.round(size)); }
    if (this.direct) return this.stampDirect(x, y, size, alpha);
    const T = (!this.preview && Guides.syms) ? Guides.syms(x, y, ang) : [{ x, y, a: ang, f: false }];
    const tipc = this.tipc || (this.tipc = this.grain && !this.preview ? tinted(d, this.erase ? '#000' : this.color, true) : this.erase ? tipCanvas(d) : tinted(d, this.color)), c = this.bctx;
    for (const t of T) {
      const w = size, hh = size * asp, co = Math.cos(t.a), si = Math.sin(t.a);
      c.setTransform(co, si, -si * (t.f ? -1 : 1), co * (t.f ? -1 : 1), t.x, t.y); c.globalAlpha = clamp(alpha, 0, 1); c.drawImage(tipc, -w / 2, -hh / 2, w, hh);
      const r = Math.max(w, hh) * .75 + 2; this.grow(t.x - r, t.y - r, t.x + r, t.y + r);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; this.n++;
  }
  grow(x0, y0, x1, y1) {
    const g = (o) => { if (!o) return { x0, y0, x1, y1 }; o.x0 = Math.min(o.x0, x0); o.y0 = Math.min(o.y0, y0); o.x1 = Math.max(o.x1, x1); o.y1 = Math.max(o.y1, y1); return o; };
    this.dirty = g(this.dirty); this.nd = g(this.nd); this.pending = true; requestRender();
  }
  /* direct (smudge / mix) stamping straight on the layer */
  stampDirect(x, y, size, alpha) {
    const l = this.layer, c = l.ctx, d = this.def, PS = this.PS, s = Math.max(2, size);
    const tip = tipCanvas(d);
    const sample = () => { this.pkc.globalCompositeOperation = 'source-over'; };
    const T = Guides.syms ? Guides.syms(x, y, 0) : [{ x, y, a: 0, f: false }];
    for (const t of T) {
      const px = t.x, py = t.y;
      if (!this.picked) { this.pkc.clearRect(0, 0, PS, PS); this.pkc.drawImage(l.canvas, px - s / 2, py - s / 2, s, s, 0, 0, PS, PS); this.picked = true; this.lastX = px; this.lastY = py; continue; }
      // deposit
      this.mkx.globalCompositeOperation = 'source-over'; this.mkx.clearRect(0, 0, PS, PS); this.mkx.drawImage(this.pk, 0, 0); this.mkx.globalCompositeOperation = 'destination-in'; this.mkx.drawImage(tip, 0, 0, PS, PS * d.asp > PS ? PS : PS);
      // dst = lerp(dst, pickup, k·tip): remove k·tip of the old paint, then add the pickup (premultiplied) —
      // a true mix, so smudging never builds up extra opacity or dark bands
      const k = clamp(this.opacity * alpha, 0, 1); c.globalAlpha = k;
      if (l.alphaLock) { c.globalCompositeOperation = 'source-atop'; c.drawImage(this.mkc, px - s / 2, py - s / 2, s, s); }
      else { c.globalCompositeOperation = 'destination-out'; c.drawImage(tip, px - s / 2, py - s / 2, s, s); c.globalCompositeOperation = 'lighter'; c.drawImage(this.mkc, px - s / 2, py - s / 2, s, s); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // pick up
      // pickup = keep*pickup + (1-keep)*sample  (premultiplied lerp, so transparency is picked up too)
      const keep = d.smear, t2 = this.pk2 || (this.pk2 = mk(PS, PS)), tx = t2.getContext('2d');
      tx.globalCompositeOperation = 'copy'; tx.globalAlpha = keep; tx.drawImage(this.pk, 0, 0);
      tx.globalCompositeOperation = 'lighter'; tx.globalAlpha = 1 - keep; tx.drawImage(l.canvas, px - s / 2, py - s / 2, s, s, 0, 0, PS, PS);
      tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
      this.pk2 = this.pk; this.pk = t2; this.pkc = tx;
      if (this.tool === 'paint' && d.load) { this.pkc.globalAlpha = d.load; this.pkc.fillStyle = this.color; this.pkc.fillRect(0, 0, PS, PS); this.pkc.globalAlpha = 1; }
      const r = s * .75 + 2; this.grow(px - r, py - r, px + r, py + r);
    }
  }
  /* rebuild preview of new region into activeComp */
  flush() {
    if (!this.nd || this.preview) return; const R = clipBB({ x: this.nd.x0 - 1, y: this.nd.y0 - 1, w: this.nd.x1 - this.nd.x0 + 2, h: this.nd.y1 - this.nd.y0 + 2 }); this.nd = null; if (R.w <= 0 || R.h <= 0) return;
    if (this.direct) { touch(this.layer, true); return; }
    this.grainPass(R); this.composeRegion(V.actCtx, R, true);
  }
  grainPass(R) {
    if (!this.grain) return; const d = this.def.grain, tex = getTex(d.t), sc = Math.max(.15, d.s) * (this.def.grainScale || 1), dep = d.d;
    const img = this.bctx.getImageData(R.x, R.y, R.w, R.h); // CPU buffer: no GPU readback
    const dt = img.data, W = R.w, Hh = R.h;
    for (let yy = 0; yy < Hh; yy++) { const ty = (((R.y + yy) / sc) | 0) & 255; for (let xx = 0; xx < W; xx++) { const i = (yy * W + xx) * 4 + 3, a = dt[i]; if (!a) continue; const g = tex[(ty << 8) + ((((R.x + xx) / sc) | 0) & 255)] / 255; const v = (a / 255) * (1 + dep * .3) - g * dep * .95; dt[i] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255; } }
    this.gctx.putImageData(img, R.x, R.y);
  }
  srcCanvas() { return this.grain ? this.gb : this.buf; }
  /* composes stroke over layer content in region R of target ctx (activeComp or layer) */
  composeRegion(ctx, R, fromLayer) {
    const l = this.layer;
    if (fromLayer) { ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(R.x, R.y, R.w, R.h); ctx.drawImage(l.canvas, R.x, R.y, R.w, R.h, R.x, R.y, R.w, R.h); }
    const rtc = rtFor(R.w, R.h), rt = rtc.getContext('2d'); rt.globalCompositeOperation = 'source-over'; rt.clearRect(0, 0, R.w, R.h); rt.drawImage(this.srcCanvas(), R.x, R.y, R.w, R.h, 0, 0, R.w, R.h);
    if (sel.active) { rt.globalCompositeOperation = 'destination-in'; rt.drawImage(sel.mask, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h); rt.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = this.opacity; ctx.globalCompositeOperation = this.erase ? 'destination-out' : (l.alphaLock ? 'source-atop' : (this.def.cm || 'source-over'));
    if (!this.erase && l.alphaLock && this.def.cm) ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(rtc, 0, 0, R.w, R.h, R.x, R.y, R.w, R.h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  commit() {
    this.live = false; const l = this.layer; this.flush();
    if (!this.dirty || this.n === 0 && !this.direct) { this.cleanup(null); touch(l); return; }
    const bb = clipBB({ x: this.dirty.x0 - 1, y: this.dirty.y0 - 1, w: this.dirty.x1 - this.dirty.x0 + 2, h: this.dirty.y1 - this.dirty.y0 + 2 });
    if (bb.w <= 0 || bb.h <= 0) { this.cleanup(null); return; }
    if (this.direct) {
      const before = mk(bb.w, bb.h); before.getContext('2d').drawImage(this.orig, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h);
      if (sel.active) { // restrict to selection: restore outside area
        const o = mk(bb.w, bb.h), ox = o.getContext('2d'); ox.drawImage(l.canvas, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h); ox.globalCompositeOperation = 'destination-in'; ox.drawImage(sel.mask, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h);
        const keep = mk(bb.w, bb.h), kx = keep.getContext('2d'); kx.drawImage(before, 0, 0); kx.globalCompositeOperation = 'destination-out'; kx.drawImage(sel.mask, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h);
        l.ctx.clearRect(bb.x, bb.y, bb.w, bb.h); l.ctx.drawImage(keep, bb.x, bb.y); l.ctx.drawImage(o, bb.x, bb.y);
      }
      touch(l); pushPatch(l, bb, before);
    } else {
      this.grainPass(bb); const before = grab(l, bb); this.composeRegion(l.ctx, bb, false); touch(l); pushPatch(l, bb, before);
      this.cleanup(bb);
    }
    if (this.orig) this.orig = null;
  }
  cancel() { this.live = false; if (this.direct && this.orig) { l_restore(this.layer, this.orig); } this.cleanup(this.dirty ? clipBB({ x: this.dirty.x0 - 2, y: this.dirty.y0 - 2, w: this.dirty.x1 - this.dirty.x0 + 4, h: this.dirty.y1 - this.dirty.y0 + 4 }) : null); touch(this.layer); }
  cleanup(bb) {
    if (this.preview) return; const c = bb || fullBB(); this.bctx.setTransform(1, 0, 0, 1, 0, 0); this.bctx.clearRect(c.x, c.y, c.w, c.h); if (this.gctx) this.gctx.clearRect(c.x, c.y, c.w, c.h);
    V.fullDirty = true; requestRender();
  }
  /* replace stroke with a polyline/curve path (QuickShape) */
  replay(pts, closed) {
    const bb = this.dirty ? clipBB({ x: this.dirty.x0 - 2, y: this.dirty.y0 - 2, w: this.dirty.x1 - this.dirty.x0 + 4, h: this.dirty.y1 - this.dirty.y0 + 4 }) : null;
    if (bb) { this.bctx.clearRect(bb.x, bb.y, bb.w, bb.h); if (this.gctx) this.gctx.clearRect(bb.x, bb.y, bb.w, bb.h); }
    if (this.direct) return;
    this.q = []; this.rem = 0; this.dist = 0; this.n = 0; this.sx = null; this.lp = null; this.nd = this.dirty ? { x0: this.dirty.x0, y0: this.dirty.y0, x1: this.dirty.x1, y1: this.dirty.y1 } : null; this.dirty = null;
    const sm = this.def.sm; this.def = Object.assign({}, this.def, { sm: 0 }); const stab = S.set.stab; S.set.stab = 0;
    const p = this.avgP || .6; for (let i = 0; i < pts.length; i++) { this.add({ x: pts[i].x, y: pts[i].y, p, tx: 0, ty: 0 }); } this.finishNoTail();
    S.set.stab = stab; this.def = BRUSH[this.def.id] || this.def; requestRender();
  }
  finishNoTail() { const t = this.def.tail; this.def = Object.assign({}, this.def, { tail: 0 }); this.finish(); this.def = Object.assign({}, this.def, { tail: t }); }
}
function l_restore(l, orig) { l.ctx.globalCompositeOperation = 'source-over'; l.ctx.clearRect(0, 0, doc.w, doc.h); l.ctx.drawImage(orig, 0, 0); }

/* brush preview thumbnail (S-curve) */
const PREV = {};
function brushPreview(def, w = 220, hh = 56, color = '#e9e7ff') {
  const key = def.id + w + hh + color + def.size + (def.hard || '') + (def.flow || '') + (def.grit || ''); if (PREV[key]) return PREV[key];
  const d = def.smear ? Object.assign({}, def, { smear: 0 }) : def;
  const size = clamp(d.size * Math.min(1, hh / 44) * .6, 7, hh * .62), st = new Stroke({ preview: true, w, h: hh, def: d, tool: 'paint', color, size, opacity: Math.max(.5, d.op) });
  st.dist = 1e5;
  const N = 46; for (let i = 0; i <= N; i++) { const t = i / N, x = 12 + t * (w - 24), y = hh / 2 + Math.sin(t * TAU * 1.05 - .2) * hh * .27; const p = d.ps ? Math.sin(Math.PI * Math.min(1, t * 1.05)) * .8 + .2 : .7; st.add({ x, y, p, tx: 0, ty: 0 }); }
  st.finish();
  const out = mk(w, hh), o = out.getContext('2d');
  if (st.grain) { const R = { x: 0, y: 0, w, h: hh }; const d2 = st.def.grain, tex = getTex(d2.t), sc = Math.max(.15, d2.s); const x0 = st.cb.getContext('2d', { willReadFrequently: true }); x0.drawImage(st.buf, 0, 0); const img = x0.getImageData(0, 0, w, hh), dt = img.data; for (let yy = 0; yy < hh; yy++)for (let xx = 0; xx < w; xx++) { const i = (yy * w + xx) * 4 + 3, a = dt[i]; if (!a) continue; const g = tex[(((yy / sc) | 0) & 255) * 256 + (((xx / sc) | 0) & 255)] / 255; const v = a / 255 * (1 + d2.d * .3) - g * d2.d * .95; dt[i] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255; } x0.putImageData(img, 0, 0); o.globalAlpha = Math.max(.6, d.op); o.drawImage(st.cb, 0, 0); }
  else { o.globalAlpha = Math.max(.6, d.op); o.drawImage(st.buf, 0, 0); }
  return PREV[key] = out;
}
