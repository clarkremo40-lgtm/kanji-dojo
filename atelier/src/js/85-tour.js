/* ===== App tour (coach marks) + live demo samples ===== */
const Tour = {
  el: null, i: 0, steps: null, done: null,
  run(steps) {
    this.stop(); this.steps = steps; this.i = 0;
    return new Promise(res => {
      this.done = res;
      this.el = h('div', { class: 'tour' }, h('div', { class: 'spot' }), h('div', { class: 'tcard' }));
      document.body.append(this.el); requestAnimationFrame(() => this.el.classList.add('in'));
      this._rs = () => this.show(); window.addEventListener('resize', this._rs);
      this.show();
    });
  },
  visible(sel) { if (!sel) return null; const e = $(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight ? r : null; },
  async go(d) {
    let i = this.i + d;
    while (this.steps[i] && this.steps[i].sel && !this.steps[i].center && !(this.steps[i].before || this.visible(this.steps[i].sel))) i += d; // skip hidden targets
    if (i < 0) return; if (i >= this.steps.length) return this.stop(true);
    this.i = i; const s = this.steps[i]; if (s.before) { await s.before(); await new Promise(r => setTimeout(r, 260)); } this.show();
  },
  show() {
    if (!this.el) return; const s = this.steps[this.i], spot = $('.spot', this.el), card = $('.tcard', this.el), n = this.steps.length;
    const r = s.center ? null : this.visible(s.sel);
    card.innerHTML = '';
    card.append(
      h('div', { class: 'tc-top' }, h('span', { class: 'tc-ic', html: icon(s.icon || 'brush', 20) }), h('small', null, `${this.i + 1} / ${n}`), h('span', { class: 'sp' }), h('button', { class: 'tc-skip', onclick: () => this.stop(false) }, 'Skip tour')),
      h('h4', null, s.title), h('p', { html: s.text }),
      ...(s.extra ? [s.extra()] : []),
      h('div', { class: 'tc-dots' }, this.steps.map((_, k) => h('i', { class: k === this.i ? 'on' : k < this.i ? 'past' : '' }))),
      h('div', { class: 'tc-btns' }, this.i ? h('button', { class: 'btn', onclick: () => this.go(-1) }, 'Back') : h('span'), h('button', { class: 'btn primary', onclick: () => this.go(1) }, this.i === n - 1 ? (s.last || 'Done') : 'Next')));
    if (r) {
      const pad = 6; Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', opacity: 1, borderRadius: Math.min(22, r.height / 2 + pad) + 'px' });
      const cw = Math.min(330, innerWidth - 24), ch = card.offsetHeight || 220; let top = r.bottom + 16; if (top + ch > innerHeight - 10) top = r.top - ch - 16; if (top < 10) top = Math.max(10, (innerHeight - ch) / 2);
      const left = clamp(r.left + r.width / 2 - cw / 2, 12, innerWidth - cw - 12); Object.assign(card.style, { left: left + 'px', top: top + 'px', width: cw + 'px' });
    } else {
      Object.assign(spot.style, { left: innerWidth / 2 + 'px', top: innerHeight / 2 + 'px', width: '0px', height: '0px', opacity: 1 });
      const cw = Math.min(360, innerWidth - 24); Object.assign(card.style, { left: (innerWidth - cw) / 2 + 'px', top: Math.max(10, (innerHeight - (card.offsetHeight || 260)) / 2) + 'px', width: cw + 'px' });
    }
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  },
  stop(finished) {
    if (!this.el) return; const el = this.el; this.el = null; window.removeEventListener('resize', this._rs);
    el.classList.remove('in'); setTimeout(() => el.remove(), 250); Sheets.close();
    const d = this.done; this.done = null; d && d(!!finished);
  }
};
const gestureList = () => h('div', { class: 'tc-gest' },
  [['2 fingers tap', 'Undo'], ['3 fingers tap', 'Redo'], ['Pinch / twist', 'Zoom & rotate'], ['Hold after a stroke', 'Perfect line / shape'], ['Touch & hold', 'Pick a colour'], ['4 fingers tap', 'Hide the interface']]
    .map(([a, b]) => h('div', null, h('b', null, a), h('span', null, b))));

const STUDIO_TOUR = [
  { center: true, icon: 'brush', title: 'Welcome to the studio ✦', text: 'This quick tour shows every tool in 1 minute. Tap <b>Next</b> to continue — you can replay it any time from <b>Settings</b>.' },
  { sel: '.tb-paint', icon: 'brush', title: 'Brushes', text: 'Tap to paint. Tap it <b>again</b> to open the <b>Brush Library</b>: 80+ pencils, inks, paints, airbrushes, textures and more — each one reacts to pressure and tilt.' },
  { sel: '.tb-smudge', icon: 'smudge', title: 'Smudge', text: 'Blend and soften colours with any brush shape — great for skin, skies and realistic shading.' },
  { sel: '.tb-erase', icon: 'eraser', title: 'Eraser', text: 'Erase with any brush: hard, soft, pencil, chalk…' },
  { sel: '.tb-layers', icon: 'layers', title: 'Layers', text: 'Keep line art, colour and shading separate. Blend modes (Multiply, Screen, Add…), clipping masks, alpha lock, opacity and merge.' },
  { sel: '#chip', icon: 'palette', title: 'Colour', text: 'Colour disc, sliders, hex, harmonies and palettes — even extract a palette from a photo. Tap the <b>small circle</b> to swap with your second colour.' },
  { sel: '#sidebar', icon: 'brush', title: 'Size, opacity, undo', text: 'Drag the top slider for <b>brush size</b>, the bottom one for <b>opacity</b>. Undo / redo are in the middle.' },
  { sel: '.tb-act', icon: 'wrench', title: 'Actions', text: 'Insert photos, resize/flip the canvas, export PNG / JPG / layers / GIF / video, and app settings.' },
  { sel: '.tb-adj', icon: 'magic', title: 'Adjustments', text: 'Hue & saturation, curves, colour balance, blur, bloom, noise, halftone, glitch, gradient map… with live preview.' },
  { sel: '.tb-select', icon: 'select', title: 'Selection', text: 'Rectangle, ellipse, freehand and magic wand. Painting stays inside the selection.' },
  { sel: '.tb-xform', icon: 'transform', title: 'Transform', text: 'Move, scale, rotate and flip what you drew (or the selection).' },
  { sel: '.dk-fill', icon: 'bucket', title: 'Fill & auto-colour', text: 'Tap inside line art to fill it — small gaps are closed for you. Lasso-fill shapes, or <b>auto-colour</b> every region in one tap.' },
  { sel: '.dk-grad', icon: 'gradient', title: 'Gradient & more', text: 'Gradient fill, eyedropper, text and liquify (push, twirl, pinch).' },
  { sel: '.dk-guides', icon: 'grid', title: 'Drawing guides', text: 'Grid, isometric, 1/2/3-point perspective and <b>symmetry</b> (mirror, quad, radial) — strokes can snap to the guide.' },
  { sel: '.dk-refwin', icon: 'window', title: 'Reference windows', text: 'Float a photo (or a live view of your canvas) over the studio. Zoom it, make it grey, and pick colours from it.' },
  { sel: '.dk-trace', icon: 'trace', title: 'Tracing', text: 'Put a photo under your drawing at low opacity and trace it, or turn a photo into line art automatically.' },
  { sel: '.dk-anim', icon: 'film', title: 'Animation', text: 'Turn on the timeline: add frames, see the previous / next frame as <b style="color:#ff6b86">red</b> / <b style="color:#33d69f">green</b> onion skin, then play, loop and export a GIF or video.' },
  { center: true, icon: 'hand', title: 'Gestures', text: 'Work fast like the pros:', extra: gestureList, last: 'Start drawing' }
];
const HOME_TOUR = [
  { center: true, icon: 'brush', title: 'Welcome to Atelier ✦', text: 'A professional drawing & animation studio, built for touch and stylus. Let’s take a 30-second look around.' },
  { sel: '.hero .btn.primary', icon: 'plus', title: 'New canvas', text: 'Pick a size (screen, square, A4, comic page, animation, pixel art…) and start drawing.' },
  { sel: '#samples', icon: 'play', title: 'Watch & learn', text: 'Tap a sample to watch it being made <b>step by step</b> in the real studio: animation, painting with layers, colouring and realistic shading.' },
  { sel: '.tabs [data-t=academy]', icon: 'book', title: 'Academy', text: '29 lessons: foundations, realistic shading, anatomy, hands, portraits, colour and animation — each with a practice canvas.' },
  { sel: '.home-h .ib', icon: 'settings', title: 'Settings', text: 'Pressure curve, stabiliser, finger/stylus behaviour, updates — and you can replay this tour here.', last: 'Let’s go' }
];
async function homeTour() { showHome('gallery'); await new Promise(r => setTimeout(r, 300)); await Tour.run(HOME_TOUR); LS.set('tourHome', true); }
async function studioTour() { if (Demo.on) return; LS.set('tourStudio', true); Sheets.close(); await Tour.run(STUDIO_TOUR); }

/* ===================== live demos ===================== */
const Demo = {
  on: false, fast: false, stop: false, bar: null, cur: null, ABORT: { abort: true },
  frame() { return new Promise(r => requestAnimationFrame(r)); },
  async wait(ms) { if (this.fast) return; const t = performance.now(); while (performance.now() - t < ms) { if (this.stop) throw this.ABORT; if (this.fast) return; await this.frame(); } },
  check() { if (this.stop) throw this.ABORT; },
  say(title, text) {
    this.check(); if (!this.bar) return;
    $('.db-t', this.bar).textContent = title; $('.db-x', this.bar).innerHTML = text || ''; this.n++;
    $('.db-n', this.bar).textContent = this.n + ' / ' + this.total; $('.db-p i', this.bar).style.width = Math.min(100, this.n / this.total * 100) + '%';
    this.bar.classList.remove('pop'); void this.bar.offsetWidth; this.bar.classList.add('pop');
    return this.wait(1300 + Math.min(1600, (text || '').length * 12)); // time to read the caption
  },
  cursor(p) {
    if (!this.cur) return; if (!p || this.fast) { this.cur.style.opacity = 0; return; }
    const [sx, sy] = toScreen(p.x, p.y); this.cur.style.opacity = 1; this.cur.style.transform = `translate(${sx}px,${sy}px)`;
  },
  pulse(sel) { const e = $(sel); if (!e || this.fast) return; e.classList.remove('demo-hl'); void e.offsetWidth; e.classList.add('demo-hl'); setTimeout(() => e.classList.remove('demo-hl'), 1300); },
  async start(sample) {
    if (this.on) return; this.on = true; this.fast = false; this.stop = false; this.n = 0; this.total = sample.steps;
    const st = $('#studio');
    const prev = { brush: Object.assign({}, S.brush), color: S.color, tool: S.tool, fill: Object.assign({}, S.fill), stab: S.set.stab, quick: S.set.quick };
    try {
      await openNewDoc(sample.w, sample.h, sample.title);
      Guides.grid = 'off'; Guides.symm = 'off'; Guides.assist = false; Guides.update(); saveGuide();
      S.set.stab = 0; document.body.classList.add('demo');
      this.cur = h('div', { class: 'demo-cur' }); $('#stage').append(this.cur);
      this.bar = h('div', { class: 'demo-bar' }, h('div', { class: 'db-p' }, h('i')),
        h('div', { class: 'db-row' }, h('span', { class: 'db-badge', html: icon('play', 14) + 'Demo' }), h('small', { class: 'db-n' }), h('span', { class: 'sp' }),
          h('button', { class: 'btn sm', onclick: () => { this.fast = true; this.cursor(null); } }, 'Skip to end'), h('button', { class: 'ib sm', html: icon('close', 18), title: 'Stop', onclick: () => { this.stop = true; } })),
        h('b', { class: 'db-t' }, sample.title), h('p', { class: 'db-x' }, ''));
      st.append(this.bar); requestAnimationFrame(() => this.bar.classList.add('in'));
      await this.wait(500);
      await sample.run(this);
      fitView(); H.reset(); await saveDoc(true);
      this.cursor(null);
      const tail = sample.after ? sample.after() : null;
      this.finish(sample, tail);
    } catch (e) {
      if (stroke) { try { stroke.cancel(); } catch (x) { } stroke = null; }
      if (e !== this.ABORT) { console.error(e); toast('Demo stopped: ' + (e.message || e)); }
      this.cleanup(); H.reset(); requestRender(); try { await saveDoc(true); } catch (x) { }
    }
    S.brush = prev.brush; S.color = prev.color; S.fill = prev.fill; S.set.stab = prev.stab; S.set.quick = prev.quick; bus.emit('color'); Quick.sync();
    setTool(['paint', 'smudge', 'erase'].includes(prev.tool) ? prev.tool : 'paint', false, true);
  },
  finish(sample, tail) {
    const b = this.bar; if (!b) return this.cleanup();
    b.classList.add('done'); $('.db-t', b).textContent = '✓ ' + sample.title + ' — done!'; $('.db-x', b).innerHTML = sample.outro || 'It’s saved in your gallery. Now it’s your turn — draw on it, explore the layers, or start a new canvas.';
    $('.db-n', b).textContent = ''; $('.db-p i', b).style.width = '100%';
    const row = $('.db-row', b); row.innerHTML = ''; row.append(h('span', { class: 'db-badge ok', html: icon('check', 14) + 'Finished' }), h('span', { class: 'sp' }), h('button', { class: 'btn sm primary', onclick: () => this.cleanup() }, 'Got it'));
    document.body.classList.remove('demo'); this.on = false; if (this.cur) { this.cur.remove(); this.cur = null; }
  },
  cleanup() { document.body.classList.remove('demo'); this.on = false; if (this.cur) { this.cur.remove(); this.cur = null; } if (this.bar) { const b = this.bar; this.bar = null; b.classList.remove('in'); setTimeout(() => b.remove(), 250); } }
};

/* ---- demo drawing helpers (they drive the real brush engine) ---- */
const tp = t => .3 + .7 * Math.sin(Math.PI * clamp(t, 0, 1)); // taper pressure
function ptsOf(fn, n, pf = tp) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = fn(t); o.push({ x, y, p: pf(t), tx: 0, ty: 0 }); } return o; }
function lineP(a, b, pf) { const n = Math.max(8, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); return ptsOf(t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], n, pf); }
function ellP(cx, cy, rx, ry, rot = 0, pf = () => .75, a0 = -Math.PI / 2, sweep = TAU * 1.02) { const n = Math.max(24, Math.ceil(Math.PI * (rx + ry) / 4)), c = Math.cos(rot), s = Math.sin(rot); return ptsOf(t => { const a = a0 + t * sweep, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * c - y * s, cy + x * s + y * c]; }, n, pf); }
function bezP(p0, c1, c2, p3, pf) { const L = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) + Math.hypot(c1[0] - p0[0], c1[1] - p0[1]) + Math.hypot(c2[0] - p3[0], c2[1] - p3[1]); return ptsOf(t => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]; }, Math.max(12, Math.ceil(L / 4)), pf); }
async function dStroke(pts, o = {}) {
  Demo.check();
  const tool = o.tool || 'paint', def = BRUSH[o.brush || 'studio_pen'], color = o.color || S.color;
  if (tool === 'paint') S.brush.paint = def.id; else if (tool === 'smudge') S.brush.smudge = def.id; else S.brush.erase = def.id;
  if (S.tool !== tool) setTool(tool, false, true);
  if (o.color) { S.color = color; bus.emit('color'); }
  stroke = new Stroke({ layer: curLayer(), tool, def, size: o.size || def.size, opacity: o.op == null ? 1 : o.op, color });
  const frames = o.dur || Math.max(8, Math.min(50, pts.length / 6)), per = Math.max(1, Math.ceil(pts.length / frames));
  for (let i = 0; i < pts.length; i++) {
    stroke.add(pts[i]);
    if (!Demo.fast && i % per === per - 1) { Demo.cursor(pts[i]); await Demo.frame(); if (Demo.stop) throw Demo.ABORT; }
  }
  const s = stroke; stroke = null; s.finish(); s.commit(); Demo.cursor(null); requestRender();
  if (!Demo.fast) await Demo.frame();
}
async function dFill(x, y, color) { Demo.check(); S.color = color; bus.emit('color'); Demo.cursor({ x, y }); await Demo.wait(260); Fill.at(x, y); Demo.cursor(null); requestRender(); await Demo.wait(220); }
async function dLasso(pts, color) { Demo.check(); S.color = color; bus.emit('color'); Fill.lasso(pts.map(p => ({ x: p[0], y: p[1] }))); requestRender(); await Demo.wait(380); }
function dLayer(name, o = {}) { const l = addLayer(name, o.at); if (o.blend) setLayerProp(l, 'blend', o.blend, true); if (o.clip) setLayerProp(l, 'clip', true, true); if (o.op != null) setLayerProp(l, 'opacity', o.op, true); if (o.lineRef) setLayerProp(l, 'lineRef', true, true); Demo.pulse('.tb-layers'); return l; }

const SAMPLES = [
  {
    id: 'ball', title: 'Bouncing ball', sub: 'Frame-by-frame animation', w: 1280, h: 720, steps: 8, cls: 's-anim', ic: 'film',
    outro: 'Press ▶ in the timeline to play / pause. Tap a frame to edit it, <b>+</b> adds a frame. Red / green ghosts are the onion skin. Try drawing your own ball!',
    async run(D) {
      const F = 612, R = 58; curLayer().name = 'Background';
      await D.say('1 · Draw the background', 'The first layer stays visible behind every frame — perfect for the floor and scenery.');
      await dStroke(lineP([70, F + 2], [1210, F - 2], () => .8), { brush: 'hb_pencil', size: 10, color: '#4a4766' });
      for (let k = 0; k < 7; k++) await dStroke(lineP([110 + k * 170, F + 18], [180 + k * 170, F + 18], () => .55), { brush: 'hb_pencil', size: 7, color: '#8d89a8', dur: 6 });
      await D.say('2 · Turn on Animation', 'The timeline appears at the bottom. Each frame is its own drawing.'); D.pulse('.dk-anim');
      Anim.enable(true); doc.anim.fps = 12; doc.anim.onionPrev = 1; doc.anim.onionNext = 0; await D.wait(120); fitView(); await D.wait(400);
      const H = [330, 300, 222, 106, 0, 96, 168, 192, 168, 96, 0], N = H.length;
      for (let i = 0; i < N; i++) {
        if (i === 0) await D.say('3 · Frame 1: draw the ball', 'Outline with an ink brush, then tap inside with Fill — gaps are closed automatically.');
        if (i === 1) await D.say('4 · Add a frame', 'The <b style="color:#ff6b86">red ghost</b> is the previous frame (onion skin). Use it to space the next drawing.');
        if (i === 4) await D.say('5 · Squash on impact', 'Squash when the ball hits the floor and stretch when it moves fast — this gives it weight.');
        if (i === 6) await D.say('6 · Slow in, slow out', 'Drawings are closer together at the top of the arc: the ball slows down there.');
        if (i > 0) { Anim.addFrame(false); D.pulse('#timeline'); await D.wait(180); }
        const x = 170 + i * 94, hgt = H[i], sq = hgt === 0, st = !sq && (H[i - 1] - hgt > 90 || (H[i + 1] != null && H[i + 1] - hgt > 70));
        const rx = sq ? R * 1.28 : st ? R * .88 : R, ry = sq ? R * .72 : st ? R * 1.16 : R, cy = F - ry - hgt;
        // ground shadow grows as the ball gets closer
        const k = 1 - hgt / 360; await dStroke(lineP([x - rx * (.5 + .6 * k), F + 6], [x + rx * (.5 + .6 * k), F + 6], () => .9), { brush: 'soft_air', size: 26 + 30 * k, color: '#1d1a33', op: .18 + .3 * k, dur: 4 });
        await dStroke(ellP(x, cy, rx, ry), { brush: 'studio_pen', size: 7, color: '#2b2a4c', dur: i ? 12 : 26 });
        S.fill.sample = 'layer'; await dFill(x, cy, '#ff5c8a');
        await dStroke(lineP([x - rx * .42, cy - ry * .38], [x - rx * .3, cy - ry * .48], () => .9), { brush: 'soft_air', size: rx * .7, color: '#ffffff', op: .75, dur: 3 });
        await dStroke(bezP([x + rx * .15, cy + ry * .78], [x + rx * .75, cy + ry * .55], [x + rx * .85, cy], [x + rx * .7, cy - ry * .45], () => .9), { brush: 'soft_air', size: rx * .5, color: '#7a1d4a', op: .35, dur: 4 });
      }
      await D.say('7 · Hold frames & timing', 'Each frame can be held longer (Hold). 12 frames per second is a classic animation rate.');
      await D.wait(700);
      await D.say('8 · Play!', 'Press ▶ to play and pause. Export it as a GIF or video from Actions → Export.');
      setFrame(0); Timeline.render && Timeline.render(); await D.wait(300);
    },
    after() { Anim.play(); }
  },
  {
    id: 'sunset', title: 'Sunset painting', sub: 'Layers, blend modes & brushes', w: 1500, h: 1000, steps: 8, cls: 's-paint', ic: 'brush',
    outro: 'Open <b>Layers</b> to see how it is built: every part is on its own layer, with Add, Multiply and a clipping mask. Hide a layer or change its blend mode to see the difference.',
    async run(D) {
      const W = 1500, Hh = 1000;
      curLayer().name = 'Sky';
      await D.say('1 · Sky: fill + airbrush', 'Fill the layer with a deep colour, then sweep big soft airbrush strokes for the glow.');
      Fill.layerFill('#2a1b52'); requestRender(); await D.wait(300);
      await dStroke(lineP([-100, 330], [W + 100, 330], () => .9), { brush: 'soft_air', size: 520, color: '#7b3fa0', op: .7, dur: 18 });
      await dStroke(lineP([-100, 560], [W + 100, 560], () => .9), { brush: 'soft_air', size: 460, color: '#ff5c8a', op: .75, dur: 18 });
      await dStroke(lineP([-100, 690], [W + 100, 690], () => .9), { brush: 'soft_air', size: 330, color: '#ffb35c', op: .85, dur: 18 });
      await D.say('2 · Sun on an “Add” layer', 'Blend mode <b>Add</b> makes colours glow like real light.');
      dLayer('Sun glow', { blend: 'lighter' });
      await dStroke(lineP([1010, 610], [1016, 612], () => 1), { brush: 'soft_air', size: 620, color: '#ff8a3d', op: .5, dur: 6 });
      const sun = []; for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; sun.push([1012 + Math.cos(a) * 80, 612 + Math.sin(a) * 80]); }
      await dLasso(sun, '#b8582a');
      await D.say('3 · Clouds', 'Textured cloud brush at low opacity on its own layer.');
      dLayer('Clouds', { op: .8 });
      for (const [a, b, c, d, sz, col] of [[[60, 250], [300, 200], [560, 290], [860, 235], 90, '#ff9cc4'], [[180, 285], [400, 260], [600, 320], [780, 290], 50, '#ffc2dc'], [[640, 430], [880, 395], [1150, 455], [1440, 410], 70, '#ffb08a'], [[760, 455], [960, 440], [1180, 470], [1360, 450], 36, '#ffd6a8']])
        await dStroke(bezP(a, b, c, d, t => .4 + .6 * Math.sin(Math.PI * t)), { brush: 'soft_air', size: sz, color: col, op: .55, dur: 14 });
      await D.say('4 · Mountains with lasso fill', 'Fill → Lasso: draw a shape and it fills with colour. Far mountains are lighter (atmospheric perspective).');
      dLayer('Far mountains');
      const far = [[0, 700], [140, 610], [260, 650], [420, 540], [560, 640], [700, 590], [860, 680], [1040, 600], [1220, 660], [1360, 580], [1500, 640], [1500, 1000], [0, 1000]];
      await dLasso(far, '#7a4a8c');
      dLayer('Near mountains');
      const near = [[0, 780], [180, 700], [320, 760], [520, 660], [700, 780], [880, 720], [1100, 820], [1300, 730], [1500, 800], [1500, 1000], [0, 1000]];
      await dLasso(near, '#2c1a40');
      await D.say('5 · Rim light with a clipping mask', 'A <b>clipped</b> layer only paints inside the layer below — light the edges without going outside.');
      dLayer('Rim light', { clip: true });
      const ridge = near.slice(0, 9); let rp = []; for (let k = 0; k < ridge.length - 1; k++) rp = rp.concat(lineP([ridge[k][0], ridge[k][1] + 14], [ridge[k + 1][0], ridge[k + 1][1] + 14], () => .9).slice(k ? 1 : 0));
      await dStroke(rp, { brush: 'soft_air', size: 70, color: '#ff7a59', op: .6, dur: 26 });
      await D.say('6 · Water + smudge', 'Paint a reflection, then drag the <b>Smudge</b> tool sideways to blend it like water.');
      dLayer('Water');
      await dLasso([[0, 905], [1500, 885], [1500, 1000], [0, 1000]], '#3a2563');
      for (let k = 0; k < 5; k++) { const w = 150 - k * 22 + (k % 2) * 30; await dStroke(lineP([1012 - w / 2, 912 + k * 18], [1012 + w / 2, 912 + k * 18], () => .9), { brush: 'oil_paint', size: 16 - k * 2, color: k < 2 ? '#ffc27a' : '#ff8a5c', dur: 6 }); }
      Demo.pulse('.tb-smudge');
      for (let k = 0; k < 3; k++) await dStroke(lineP([900, 915 + k * 26], [1125, 915 + k * 26], () => .7), { tool: 'smudge', brush: 'smooth_blender', size: 44, op: 1, dur: 10 });
      await D.say('7 · Details with a brush pen', 'Pressure makes the strokes thick and thin.');
      dLayer('Birds');
      const bird = async (x, y, s) => { await dStroke(bezP([x - s, y - s * .3], [x - s * .6, y - s * .7], [x - s * .2, y - s * .4], [x, y]), { brush: 'brush_pen', size: 7, color: '#1a1026', dur: 5 }); await dStroke(bezP([x, y], [x + s * .2, y - s * .4], [x + s * .6, y - s * .7], [x + s, y - s * .3]), { brush: 'brush_pen', size: 7, color: '#1a1026', dur: 5 }); };
      await bird(560, 330, 34); await bird(650, 380, 24); await bird(470, 400, 20);
      await D.say('8 · Multiply vignette', 'A <b>Multiply</b> layer darkens the corners and pulls the eye to the sun.');
      dLayer('Vignette', { blend: 'multiply' });
      for (const [a, b] of [[[-80, -80], [400, -60]], [[W + 80, -80], [W - 400, -60]], [[-80, Hh + 60], [300, Hh + 60]], [[W + 80, Hh + 60], [W - 300, Hh + 60]]]) await dStroke(lineP(a, b, () => 1), { brush: 'soft_air', size: 520, color: '#6a4c9c', op: .55, dur: 8 });
    }
  },
  {
    id: 'colour', title: 'Colouring page', sub: 'Line art + one-tap fill', w: 1300, h: 1300, steps: 5, cls: 's-fill', ic: 'bucket',
    outro: 'The colour is on its own layer <b>under</b> the line art, and the line art is the Fill <b>reference</b>. Pick a colour and tap any area to recolour it.',
    async run(D) {
      const cx = 650, cy = 520;
      curLayer().name = 'Line art'; setLayerProp(curLayer(), 'lineRef', true, true);
      await D.say('1 · Ink the line art', 'Clean, closed shapes with the Studio Pen. Hold at the end of a stroke to get a perfect ellipse.');
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU - Math.PI / 2; await dStroke(ellP(cx + Math.cos(a) * 205, cy + Math.sin(a) * 205, 125, 66, a, () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 14 }); }
      await dStroke(ellP(cx, cy, 92, 92, 0, () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 14 });
      await dStroke(bezP([cx - 12, cy + 328], [cx - 30, cy + 520], [cx + 10, cy + 640], [cx - 16, 1180], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 14 });
      await dStroke(bezP([cx + 12, cy + 328], [cx - 6, cy + 520], [cx + 34, cy + 640], [cx + 10, 1180], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 14 });
      await dStroke(bezP([cx - 22, 960], [cx - 120, 860], [cx - 260, 880], [cx - 330, 930], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 12 });
      await dStroke(bezP([cx - 330, 930], [cx - 250, 1010], [cx - 110, 1010], [cx - 24, 990], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 12 });
      await dStroke(bezP([cx + 18, 900], [cx + 120, 800], [cx + 260, 820], [cx + 330, 860], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 12 });
      await dStroke(bezP([cx + 330, 860], [cx + 250, 950], [cx + 110, 950], [cx + 20, 932], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 12 });
      await dStroke(lineP([60, 1180], [1240, 1180], () => .8), { brush: 'studio_pen', size: 9, color: '#2b2a4c', dur: 12 });
      await D.say('2 · Colour layer underneath', 'Add a layer <b>below</b> the line art and set the line art as the Fill reference.');
      dLayer('Colour', { at: 0 }); S.fill.sample = 'ref'; await D.wait(400);
      await D.say('3 · Tap to fill', 'Fill → tap inside a shape. The fill reads the line art but paints on the colour layer, so the lines stay clean.'); Demo.pulse('.dk-fill');
      const pet = ['#ff7aa8', '#ff9a6b', '#ffc93c', '#b78cff', '#6cc6ff', '#ff6b86'];
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU - Math.PI / 2; await dFill(cx + Math.cos(a) * 215, cy + Math.sin(a) * 215, pet[k]); }
      await dFill(cx, cy, '#ffd65c');
      await D.say('4 · Leaves, stem, ground and sky', 'Every enclosed area fills in one tap — even the background.');
      await dFill(cx - 200, 950, '#3fbf7f'); await dFill(cx + 200, 880, '#2fa86c'); await dFill(cx - 3, 1080, '#2e9e6a'); await dFill(300, 1240, '#a8e07a'); await dFill(120, 120, '#dff1ff');
      await D.say('5 · Shade on top', 'A soft airbrush on a Multiply layer adds quick shading.');
      dLayer('Shade', { blend: 'multiply', at: 1 }); await dStroke(ellP(cx + 40, cy + 40, 300, 300, 0, () => .8, Math.PI * .1, Math.PI * .9), { brush: 'soft_air', size: 120, color: '#c7a6d9', op: .5, dur: 16 });
    }
  },
  {
    id: 'sphere', title: 'Realistic shading', sub: 'Light, shadow & clipping', w: 1200, h: 1200, steps: 7, cls: 's-shade', ic: 'sun',
    outro: 'This is the light family from the Academy: light, core shadow, reflected light, cast shadow and highlight — each on its own clipped layer so you can tweak it.',
    async run(D) {
      const cx = 600, cy = 540, R = 280;
      curLayer().name = 'Sketch';
      await D.say('1 · Sketch the form', 'Light pencil lines: the sphere and the ground plane.');
      await dStroke(ellP(cx, cy, R, R, 0, () => .55), { brush: 'hb_pencil', size: 8, color: '#5b5677', dur: 24 });
      await dStroke(lineP([80, 860], [1120, 860], () => .5), { brush: 'hb_pencil', size: 6, color: '#8d89a8', dur: 12 });
      await D.say('2 · Cast shadow', 'The shadow on the ground is darkest where the sphere touches it.');
      dLayer('Cast shadow', { blend: 'multiply' });
      await dStroke(lineP([cx - 120, 830], [cx + 330, 840], () => .9), { brush: 'soft_air', size: 150, color: '#3b3557', op: .55, dur: 10 });
      await dStroke(lineP([cx - 120, 818], [cx + 80, 820], () => .9), { brush: 'soft_air', size: 60, color: '#1a1630', op: .7, dur: 8 });
      await D.say('3 · Base tone', 'Fill the form with one mid-tone colour (lasso fill).');
      dLayer('Form'); const circ = []; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; circ.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
      await dLasso(circ, '#9b8fc2');
      await D.say('4 · Core shadow (clipped, Multiply)', 'Light comes from the top-left, so the shadow wraps around the lower right. Clipping keeps it inside the sphere.');
      dLayer('Shadow', { blend: 'multiply', clip: true });
      await dStroke(ellP(cx, cy, R * 1.12, R * 1.12, 0, () => 1, -Math.PI * .2, Math.PI * 1.15), { brush: 'soft_air', size: 420, color: '#6a5c94', op: .75, dur: 22 });
      await dStroke(ellP(cx + 30, cy + 30, R * 1.05, R * 1.05, 0, () => 1, -Math.PI * .05, Math.PI * .85), { brush: 'soft_air', size: 220, color: '#4a3d72', op: .6, dur: 18 });
      await D.say('5 · Reflected light', 'Light bounces from the ground back into the shadow side — keep it subtle.');
      dLayer('Reflected light', { clip: true, blend: 'screen' });
      await dStroke(ellP(cx, cy, R - 18, R - 18, 0, () => .9, Math.PI * .15, Math.PI * .55), { brush: 'soft_air', size: 60, color: '#6c5c96', op: .5, dur: 12 });
      await D.say('6 · Light & highlight (Screen)', 'A soft glow where the light hits, then a small bright highlight.');
      dLayer('Light', { clip: true, blend: 'screen' });
      await dStroke(lineP([cx - 110, cy - 110], [cx - 100, cy - 105], () => 1), { brush: 'soft_air', size: 320, color: '#e9ddff', op: .55, dur: 6 });
      await dStroke(lineP([cx - 128, cy - 132], [cx - 118, cy - 126], () => 1), { brush: 'soft_air', size: 70, color: '#ffffff', op: .95, dur: 4 });
      await D.say('7 · Blend with smudge', 'Smudge softens the transitions between light and shadow.'); Demo.pulse('.tb-smudge');
      setCurById('Shadow');
      await dStroke(ellP(cx + 10, cy + 10, R * .62, R * .62, 0, () => .6, -Math.PI * .1, Math.PI * .85), { tool: 'smudge', brush: 'smooth_blender', size: 90, dur: 16 });
    }
  }
];
function setCurById(name) { const l = doc.layers.find(x => x.name === name); if (l) { doc.cur = l.id; bus.emit('layers'); } }
function renderSamples(root) {
  root.append(h('div', { class: 'sec-h', id: 'samplesH' }, h('h2', null, 'Watch & learn'), h('span', null, 'Live demos in the real studio')));
  root.append(h('div', { class: 'samples', id: 'samples' }, SAMPLES.map(s => h('button', { class: 'sample ' + s.cls, onclick: () => Demo.start(s) },
    h('span', { class: 'sm-ic', html: icon(s.ic, 26) }), h('b', null, s.title), h('small', null, s.sub), h('span', { class: 'sm-play', html: icon('play', 14) + 'Watch demo' }))),
    h('button', { class: 'sample s-tour', onclick: () => homeTour() }, h('span', { class: 'sm-ic', html: icon('hand', 26) }), h('b', null, 'App tour'), h('small', null, 'What every button does'), h('span', { class: 'sm-play', html: icon('play', 14) + 'Start tour' }))));
}
