/* ===== Studio UI ===== */
const TOOLS_DOCK = [
  ['fill', 'bucket', 'Fill / ColorDrop'], ['grad', 'gradient', 'Gradient'], ['picker', 'picker', 'Eyedropper'], ['text', 'text', 'Text'], ['liquify', 'liquify', 'Liquify'],
  ['-'], ['guides', 'grid', 'Drawing Guide'], ['refwin', 'window', 'Reference'], ['trace', 'trace', 'Tracing'], ['anim', 'film', 'Animation']
];
function buildStudio() {
  const st = $('#studio');
  const tb = h('div', { id: 'topbar', class: 'glass' },
    h('div', { class: 'grp' },
      ib('gallery', 'Gallery', () => goHome()),
      ib('wrench', 'Actions', () => openActions(), 'tb-act'),
      ib('magic', 'Adjustments', () => openAdjust(), 'tb-adj'),
      ib('select', 'Selection', () => setTool('select'), 'tb-select'),
      ib('transform', 'Transform', () => setTool('xform'), 'tb-xform')),
    h('div', { class: 'title', onclick: renameDoc }, h('span', { id: 'docname' }, ''), h('i', { id: 'saved' })),
    h('div', { class: 'grp' },
      ib('brush', 'Paint', () => setTool('paint'), 'tb-paint'),
      ib('smudge', 'Smudge', () => setTool('smudge'), 'tb-smudge'),
      ib('eraser', 'Erase', () => setTool('erase'), 'tb-erase'),
      ib('layers', 'Layers', () => openLayers(), 'tb-layers'),
      h('button', { class: 'colorchip', id: 'chip', title: 'Colour', onclick: () => openColor() }, h('i', { id: 'chip2', onclick: e => { e.stopPropagation(); const c = S.color; S.color = S.color2; S.color2 = c; bus.emit('color'); saveSoon(); } }))));
  const sizeS = vslider('size'), opS = vslider('op');
  const sb = h('div', { id: 'sidebar', class: 'glass' }, h('span', { class: 'sb-lbl' }, 'SIZE'), sizeS, ib('undo', 'Undo', () => H.undo(), 'sm hist-u'), ib('redo', 'Redo', () => H.redo(), 'sm hist-r'), opS, h('span', { class: 'sb-lbl' }, 'OPAC'));
  const dock = h('div', { id: 'dock', class: 'glass' }, TOOLS_DOCK.map(t => t[0] === '-' ? h('span', { class: 'sep' }) : ib(t[1], t[2], () => dockAction(t[0]), 'dk-' + t[0])));
  st.append(tb, sb, dock, h('div', { id: 'ctxbar', class: 'glass' }), h('div', { id: 'timeline', class: 'glass' }), h('div', { id: 'zoomhud' }));
  Quick.sliders = [sizeS, opS];
  bus.on('color', syncChip); bus.on('hist', syncHist); bus.on('layers', () => { if (Sheets.cur && Sheets.cur.id === 'layers') Sheets.refresh(); });
  bus.on('stroke', () => { if (Sheets.cur && Sheets.cur.id === 'layers') Sheets.refresh(); if (doc.anim.on) Timeline.render(); });
  bus.on('touch', () => { if (doc.anim.on) Timeline.soon(); });
  bus.on('anim', () => { document.body.classList.toggle('anim', doc.anim.on); Timeline.render(); syncDock(); });
  bus.on('frame', () => Timeline.render()); bus.on('play', () => Timeline.render()); bus.on('playframe', () => Timeline.mark());
  bus.on('float', () => { ctxBar(); }); bus.on('sel', () => { if (S.tool === 'select') ctxBar(); });
  bus.on('doc', () => { $('#docname').textContent = doc.name; document.body.classList.toggle('anim', doc.anim.on); Timeline.render(); syncDock(); });
}
function syncChip() { $('#chip').style.background = S.color; $('#chip2').style.background = S.color2; }
function syncHist() { $('.hist-u').style.opacity = H.idx > 0 ? 1 : .35; $('.hist-r').style.opacity = H.idx < H.stack.length ? 1 : .35; }
function syncDock() { $$('#dock .ib').forEach(b => b.classList.remove('on')); const m = { fill: 'fill', grad: 'grad', picker: 'picker', text: 'text', liquify: 'liquify' }; if (m[S.tool]) $('.dk-' + S.tool) && $('.dk-' + S.tool).classList.add('on'); if (doc && doc.anim.on) $('.dk-anim').classList.add('on'); if (Guides.grid !== 'off' || Guides.symm !== 'off') $('.dk-guides').classList.add('on'); if (Refs.list.length) $('.dk-refwin').classList.add('on'); }
function dockAction(k) {
  if (['fill', 'grad', 'picker', 'text', 'liquify'].includes(k)) return setTool(k);
  if (k === 'guides') return openGuides(); if (k === 'refwin') return openRefMenu(); if (k === 'trace') return openTrace(); if (k === 'anim') { Anim.enable(!doc.anim.on); return; }
}
function setTool(t, keepFloat, noLib) {
  if (Adjust.key) Adjust.cancel();
  if (Float.active && t !== 'xform' && !keepFloat) Float.commit();
  const same = S.tool === t;
  S.tool = t; $$('#topbar .ib').forEach(b => b.classList.remove('on'));
  const btn = $('.tb-' + t); if (btn) btn.classList.add('on');
  if (same && !noLib && (t === 'paint' || t === 'smudge' || t === 'erase')) openBrushes();
  else if (Sheets.cur && Sheets.cur.id === 'brushes') Sheets.close();
  if (t === 'xform' && !Float.active && !same) { if (!Float.beginFromLayer()) { S.tool = 'paint'; $('.tb-paint').classList.add('on'); } }
  if (t === 'xform' && same && Float.active) { }
  Quick.sync(); ctxBar(); syncDock(); requestRender();
}

/* ----- vertical sliders: brush size & opacity ----- */
const Quick = {
  sliders: [], sync() { this.sliders.forEach(s => s.sync && s.sync()); },
  size(dir) { const d = curBrush(), b = bState(d.id); setBState(d.id, 'size', clamp(Math.round(b.size * (dir > 0 ? 1.15 : .87)) + dir, 1, d.maxSize)); this.sync(); }
};
function vslider(kind) {
  const fill = h('i', { class: 'fill' }), knob = h('i', { class: 'knob' }), dot = mk(40, 40), bub = h('div', { class: 'bub' }, kind === 'size' ? dot : null, h('span'));
  const el = h('div', { class: 'vs' }, fill, knob, bub);
  const get = () => { const d = curBrush(), b = bState(d.id); return kind === 'size' ? Math.sqrt((b.size - 1) / (d.maxSize - 1)) : b.opacity; };
  const set = (u) => { const d = curBrush(); if (kind === 'size') setBState(d.id, 'size', Math.max(1, Math.round(1 + (d.maxSize - 1) * u * u))); else setBState(d.id, 'op', Math.round(u * 100) / 100); el.sync(); };
  el.sync = () => {
    if (!doc) return; const u = clamp(get(), 0, 1); fill.style.height = (u * 100) + '%'; knob.style.bottom = `calc(${u * 100}% - ${u * 8}px)`;
    const d = curBrush(), b = bState(d.id); bub.lastChild.textContent = kind === 'size' ? b.size + ' px' : Math.round(b.opacity * 100) + '%';
    if (kind === 'size') { const x = dot.getContext('2d'); x.clearRect(0, 0, 40, 40); x.fillStyle = S.color; x.beginPath(); x.arc(20, 20, clamp(b.size * V.scale / 2, 1, 19), 0, TAU); x.fill(); }
  };
  drag(el, {
    start: e => { el.classList.add('drag'); mv(e); },
    move: e => mv(e), end: () => el.classList.remove('drag')
  });
  function mv(e) { const r = el.getBoundingClientRect(); bub.style.top = (e.clientY - 16) + 'px'; set(clamp(1 - (e.clientY - r.top) / r.height, 0, 1)); }
  return el;
}

/* ----- contextual tool bar ----- */
function ctxBar() {
  const b = $('#ctxbar'); b.innerHTML = ''; let on = true; const t = S.tool;
  if (Float.active) {
    b.append(h('span', { class: 'lbl2' }, 'Transform'), seg([{ v: true, l: 'Uniform' }, { v: false, l: 'Free' }], Float.uniform, v => Float.uniform = v),
      ib('flip', 'Flip horizontal', () => Float.flip(true), 'sm'), ib('flip', 'Flip vertical', () => Float.flip(false), 'sm rot90'), ib('rotate', 'Rotate 90°', () => Float.rot90(), 'sm'), ib('fit', 'Fit to canvas', () => Float.fit(), 'sm'),
      h('button', { class: 'btn sm', onclick: () => { Float.cancel(); setTool('paint'); } }, 'Cancel'), h('button', { class: 'btn sm primary', onclick: () => { Float.commit(); setTool('paint'); } }, 'Apply'));
    const v = $('.rot90', b); if (v) v.style.transform = 'rotate(90deg)';
  } else if (t === 'select') {
    b.append(seg([{ v: 'rect', l: icon('rect', 18) }, { v: 'ellipse', l: icon('ellipse', 18) }, { v: 'free', l: icon('lasso', 18) }, { v: 'wand', l: icon('wand', 18) }], S.selMode, v => S.selMode = v),
      seg([{ v: 'replace', l: 'New' }, { v: 'add', l: '+ Add' }, { v: 'sub', l: '− Sub' }], S.selOp, v => S.selOp = v));
    if (sel.active) b.append(h('button', { class: 'chip', onclick: () => Sel.invert() }, 'Invert'), h('button', { class: 'chip', onclick: async () => { const r = await prompt2('Feather radius (px)', '12'); if (r) Sel.feather(+r || 0); } }, 'Feather'),
      h('button', { class: 'chip', onclick: () => Sel.toLayer(false) }, 'Copy → Layer'), h('button', { class: 'chip', onclick: () => Sel.toLayer(true) }, 'Cut → Layer'), h('button', { class: 'chip', onclick: () => Fill.layerFill() }, 'Fill'),
      h('button', { class: 'chip', onclick: () => Sel.clearContent() }, 'Clear'), h('button', { class: 'chip', onclick: () => setTool('xform') }, 'Transform'), h('button', { class: 'chip on', onclick: () => { selClear(); ctxBar(); } }, 'Deselect'));
    else b.append(h('button', { class: 'chip', onclick: () => Sel.all() }, 'Select all'), h('button', { class: 'chip', onclick: () => Sel.fromLayer() }, 'From layer'));
  } else if (t === 'fill') {
    b.append(seg([{ v: 'tap', l: 'Tap fill' }, { v: 'lasso', l: 'Lasso fill' }], S.fill.mode, v => { S.fill.mode = v; saveSoon(); }),
      hs('Threshold', 0, 100, 1, S.fill.tol, v => { S.fill.tol = v; saveSoon(); }, v => v + '%'), hs('Close gaps', 0, 12, 1, S.fill.gap, v => { S.fill.gap = v; saveSoon(); }, v => v + 'px'),
      seg([{ v: 'layer', l: 'Layer' }, { v: 'merged', l: 'All layers' }, { v: 'ref', l: 'Reference' }], S.fill.sample, v => { S.fill.sample = v; saveSoon(); }),
      h('button', { class: 'btn sm', onclick: () => Fill.autoFlats(true) }, icon('sparkle', 16), 'Auto-fill all'), h('button', { class: 'chip', onclick: () => Fill.layerFill() }, 'Fill layer'));
  } else if (t === 'grad') {
    b.append(seg([{ v: 'linear', l: 'Linear' }, { v: 'radial', l: 'Radial' }], Grad.type, v => Grad.type = v), seg([{ v: false, l: 'Primary → Secondary' }, { v: true, l: 'Fade out' }], Grad.fade, v => Grad.fade = v), h('span', { class: 'lbl2' }, 'Drag on canvas'));
  } else if (t === 'liquify') {
    b.append(seg([{ v: 'push', l: 'Push' }, { v: 'twirl', l: 'Twirl ↻' }, { v: 'twirlL', l: 'Twirl ↺' }, { v: 'pinch', l: 'Pinch' }, { v: 'expand', l: 'Expand' }], Liq.mode, v => Liq.mode = v),
      hs('Size', 20, 600, 1, Liq.size, v => Liq.size = v), hs('Strength', 5, 100, 1, Liq.str * 100, v => Liq.str = v / 100, v => v + '%'));
  } else if (t === 'picker') b.append(h('span', { class: 'lbl2' }, 'Tap or drag on the canvas to sample a colour  ·  tip: press & hold with the brush too'));
  else if (t === 'text') b.append(h('span', { class: 'lbl2' }, 'Tap where the text should go'));
  else on = false;
  b.classList.toggle('on', on);
}

/* ----- brush library ----- */
let libCat = null;
function openBrushes() {
  const tool = S.tool; libCat = libCat || curBrush().cat;
  const build = body => {
    const cats = h('div', { class: 'bcats' }), list = h('div', { class: 'blist' });
    const showCat = c => {
      libCat = c; $$('button', cats).forEach(b => b.classList.toggle('on', b.dataset.c === c)); list.innerHTML = '';
      const items = BRUSH_LIST.filter(b => b.cat === c);
      if (!items.length) list.append(h('div', { class: 'empty' }, c === 'mine' ? 'Your custom brushes appear here. Open any brush ⚙ to tweak and save a copy.' : 'Empty'));
      items.forEach((d, i) => {
        const cv = brushPreview(d, 440, 88); const cnv = mk(440, 88); cnv.getContext('2d').drawImage(cv, 0, 0);
        const it = h('button', { class: 'bitem' + (S.brush[toolKey(tool)] === d.id ? ' on' : ''), onclick: () => { S.brush[toolKey(tool)] = d.id; LS.set('brush', S.brush); $$('.bitem', list).forEach(x => x.classList.remove('on')); it.classList.add('on'); Quick.sync(); haptic(6); } }, h('span', null, d.name), cnv);
        const ed = ib('sliders', 'Edit brush', e => { e.stopPropagation(); brushStudio(d); }, 'sm ed'); it.append(ed);
        it.style.animation = `rise .3s ease ${i * 18}ms both`; list.append(it);
      });
    };
    CATS.forEach(([k, n]) => cats.append(h('button', { 'data-c': k, onclick: () => showCat(k) }, n)));
    body.append(h('div', { class: 'blib' }, cats, list)); showCat(libCat);
  };
  Sheets.open('brushes', 'Brush Library — ' + ({ paint: 'Paint', smudge: 'Smudge', erase: 'Erase' }[tool] || ''), build, { cls: 'wide' });
}
const toolKey = t => t === 'erase' ? 'erase' : t === 'smudge' ? 'smudge' : 'paint';
function brushStudio(d) {
  const w = Object.assign({}, d), prev = h('canvas', { width: 440, height: 100, style: 'width:100%;height:100px;border-radius:12px;background:#1b1a28' });
  const redraw = () => { const c = brushPreview(Object.assign({}, w, { id: 'tmp' + Math.random() }), 440, 100); const x = prev.getContext('2d'); x.clearRect(0, 0, 440, 100); x.drawImage(c, 0, 0); };
  const P = (k, lbl, mn, mx, st, f) => hs(lbl, mn, mx, st, w[k], v => { w[k] = v; redraw(); }, f);
  const shapes = ['round', 'square', 'flat', 'filbert', 'bristle', 'chalk', 'speck', 'dots', 'dot', 'splat', 'leaf', 'foliage', 'grass', 'hair', 'fur', 'cloud', 'line', 'scratch', 'hatch', 'star', 'sparkle', 'snow', 'ring', 'glow', 'watercolor', 'pixel'];
  const shp = h('select', { class: 'inp' }, shapes.map(s => h('option', { value: s, selected: s === w.shape ? '' : null }, s))); shp.onchange = () => { w.shape = shp.value; redraw(); };
  const gr = h('select', { class: 'inp' }, ['none', 'paper', 'rough', 'charcoal', 'canvas'].map(s => h('option', { value: s, selected: (w.grain ? w.grain.t : 'none') === s ? '' : null }, 'Grain: ' + s)));
  gr.onchange = () => { w.grain = gr.value === 'none' ? null : { t: gr.value, s: 1, d: .9 }; redraw(); };
  const pc = v => Math.round(v * 100) + '%';
  const body = h('div', { class: 'col' }, prev,
    h('div', { class: 'h4' }, 'Shape & Grain'), shp, gr, P('hard', 'Hardness', 0, 1, .01, pc), P('grit', 'Texture grit', 0, 1, .01, pc), P('asp', 'Roundness', .05, 1, .01, pc),
    h('div', { class: 'h4' }, 'Stroke'), P('sp', 'Spacing', .01, 2.5, .01, pc), P('sm', 'StreamLine', 0, 1, .01, pc), P('flow', 'Flow', .02, 1, .01, pc), P('jp', 'Scatter', 0, 2, .01, pc), P('js', 'Size jitter', 0, 1, .01, pc), P('rr', 'Random angle', 0, 1, .01, pc),
    h('div', { class: 'h4' }, 'Dynamics (pressure)'), P('ps', 'Pressure → size', 0, 1, .01, pc), P('pf', 'Pressure → flow', 0, 1, .01, pc), P('taper', 'Start taper', 0, 1, .01, pc), P('tail', 'End taper', 0, 1.5, .01, pc),
    h('div', { class: 'h4' }, 'Wet paint'), P('smear', 'Smear / blend', 0, .98, .01, pc), P('load', 'Paint load', 0, .5, .01, pc),
    toggle('Follow stroke direction', w.fol, v => { w.fol = v; redraw(); }), toggle('Glow (additive)', w.cm === 'lighter', v => { w.cm = v ? 'lighter' : null; redraw(); }));
  setTimeout(redraw, 30);
  dialog({ title: 'Brush Studio — ' + d.name, body, wide: true, buttons: [{ id: null, label: 'Cancel' }, { id: 'apply', label: d.cat === 'mine' ? 'Save' : 'Save as new brush', primary: true }] }).then(r => {
    if (r !== 'apply') return;
    if (d.cat === 'mine') { Object.assign(d, w); const c = S.custom.find(x => x.id === d.id); Object.assign(c, w); }
    else { const nd = Object.assign({}, w, { id: 'u' + uid(), name: d.name + ' (mine)', cat: 'mine', base: d.id }); BRUSH[nd.id] = nd; BRUSH_LIST.push(nd); S.custom.push(nd); S.brush[toolKey(S.tool)] = nd.id; libCat = 'mine'; }
    for (const k in TIPS) if (k.startsWith(d.id)) delete TIPS[k]; for (const k in PREV) delete PREV[k];
    saveS(); Sheets.close(); openBrushes(); toast('Brush saved');
  });
}

/* ----- layers ----- */
let openOpt = null;
function layerThumb(l, w = 56, hh = 42) {
  if (!l._th) { l._th = mk(w * 2, hh * 2); l.thumbDirty = true; }
  if (l.thumbDirty) { const x = l._th.getContext('2d'), k = Math.min(l._th.width / doc.w, l._th.height / doc.h); x.clearRect(0, 0, l._th.width, l._th.height); x.drawImage(l.canvas, (l._th.width - doc.w * k) / 2, (l._th.height - doc.h * k) / 2, doc.w * k, doc.h * k); l.thumbDirty = false; }
  return l._th;
}
function openLayers() {
  const build = body => {
    const top = h('div', { class: 'row', style: 'padding:0 0 8px' }, h('button', { class: 'btn sm primary', onclick: () => { addLayer(doc.anim.on ? 'Layer' : null); } }, icon('plus', 16), 'Layer'),
      doc.anim.on ? h('button', { class: 'btn sm', onclick: () => Anim.addFrame(false) }, icon('frame', 16), 'Frame') : null,
      h('button', { class: 'btn sm', onclick: async () => { const f = await pickFile('image/*'); if (f[0]) importImage(f[0]); } }, icon('image', 16), 'Photo'));
    body.append(top);
    const L = doc.layers.slice().reverse();
    for (const l of L) {
      if (doc.anim.on && l.role === 'frame' && l !== curFrameLayer() && l.id !== doc.cur) continue;
      const th = layerThumb(l), c = mk(112, 84); c.className = 'th'; c.getContext('2d').drawImage(th, 0, 0);
      if (!doc.bg.visible || true) c.style.background = l.ref ? '#cfe4ff' : '#fff';
      const isOn = l.id === doc.cur;
      const tags = h('span', { class: 'tags' }, l.ref ? h('i', { class: 'tag' }, 'TRACE') : null, l.lineRef ? h('i', { class: 'tag' }, 'REF') : null, l.role === 'frame' ? h('i', { class: 'tag' }, 'FRAME') : null, l.alphaLock ? h('i', { class: 'tag' }, 'α') : null);
      const row = h('div', { class: 'lyr' + (isOn ? ' on' : '') + (l.clip ? ' clip' : ''), onclick: () => { if (isOn) { openOpt = openOpt === l.id ? null : l.id; } else { doc.cur = l.id; openOpt = null; if (l.role === 'frame') setFrame(frames().indexOf(l)); } Sheets.refresh(); Quick.sync(); } },
        c, h('div', { class: 'nm' }, h('b', null, l.name), h('small', null, (BLENDS.find(b => b[1] === l.blend) || ['Normal'])[0] + ' · ' + Math.round(l.opacity * 100) + '%', tags)),
        h('button', { class: 'ck' + (l.locked ? '' : ' off'), html: icon(l.locked ? 'lock' : 'unlock', 17), onclick: e => { e.stopPropagation(); setLayerProp(l, 'locked', !l.locked); } }),
        h('button', { class: 'ck' + (l.visible ? '' : ' off'), html: icon(l.visible ? 'eye' : 'eyeoff', 18), onclick: e => { e.stopPropagation(); setLayerProp(l, 'visible', !l.visible); } }));
      body.append(row);
      if (openOpt === l.id && isOn) body.append(layerOptions(l));
    }
    // background
    const bgc = h('input', { type: 'color', value: doc.bg.color, style: 'width:56px;height:42px;border:0;border-radius:8px;padding:0;background:none' });
    bgc.oninput = () => { doc.bg.color = bgc.value; doc.dirtyMeta = true; V.fullDirty = true; requestRender(); scheduleSave(); };
    body.append(h('div', { class: 'lyr bgrow' }, bgc, h('div', { class: 'nm' }, h('b', null, 'Background colour'), h('small', null, doc.bg.visible ? 'Visible' : 'Transparent')),
      h('button', { class: 'ck' + (doc.bg.visible ? '' : ' off'), html: icon(doc.bg.visible ? 'eye' : 'eyeoff', 18), onclick: () => { doc.bg.visible = !doc.bg.visible; V.fullDirty = true; requestRender(); scheduleSave(); Sheets.refresh(); } })));
  };
  Sheets.open('layers', 'Layers', build, { rebuild: build });
}
function layerOptions(l) {
  const bl = h('select', { class: 'inp' }, BLENDS.map(([n, v]) => h('option', { value: v, selected: v === l.blend ? '' : null }, n))); bl.onchange = () => setLayerProp(l, 'blend', bl.value);
  const op0 = l.opacity;
  const opS = hs('Opacity', 0, 100, 1, Math.round(l.opacity * 100), v => { l.opacity = v / 100; V.fullDirty = true; requestRender(); }, v => v + '%');
  opS.querySelector('input').addEventListener('change', () => { const nv = l.opacity; if (nv !== op0) cmd('opacity', () => { l.opacity = op0; layersChanged(); }, () => { l.opacity = nv; layersChanged(); }); scheduleSave(); });
  const act = (lbl, fn, cls = '') => h('button', { class: 'chip ' + cls, onclick: e => { e.stopPropagation(); fn(); } }, lbl);
  return h('div', { class: 'lopts', onclick: e => e.stopPropagation() }, opS, h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Blend mode'), h('div', { style: 'flex:1.6' }, bl)),
    toggle('Clipping mask', l.clip, v => setLayerProp(l, 'clip', v)), toggle('Alpha lock', l.alphaLock, v => setLayerProp(l, 'alphaLock', v)),
    toggle('Reference (fill boundaries)', l.lineRef, v => { doc.layers.forEach(x => x.lineRef = false); setLayerProp(l, 'lineRef', v); }),
    toggle('Tracing layer (hidden on export)', l.ref, v => setLayerProp(l, 'ref', v)),
    doc.anim.on ? toggle('Animation frame', l.role === 'frame', v => { setLayerProp(l, 'role', v ? 'frame' : 'normal'); renumber(); bus.emit('anim'); }) : null,
    h('div', { class: 'row', style: 'gap:6px' },
      act('Rename', async () => { const n = await prompt2('Layer name', l.name); if (n) { setLayerProp(l, 'name', n); } }),
      act('Duplicate', () => duplicateLayer(l)), act('Merge down', () => mergeDown(l)), act('Move up', () => moveLayer(l, layerIdx(l) + 1)), act('Move down', () => moveLayer(l, layerIdx(l) - 1)),
      act('Fill', () => Fill.layerFill()), act('Clear', () => withUndo(l, () => l.ctx.clearRect(0, 0, doc.w, doc.h))), act('Select', () => { Sel.fromLayer(); setTool('select'); }),
      act('Flip ↔', () => withUndo(l, () => flipLayer(l, true))), act('Flip ↕', () => withUndo(l, () => flipLayer(l, false))),
      act('Delete', () => deleteLayer(l), 'on')));
}
function flipLayer(l, hz) { const c = grab(l, fullBB()); l.ctx.clearRect(0, 0, doc.w, doc.h); l.ctx.save(); if (hz) { l.ctx.translate(doc.w, 0); l.ctx.scale(-1, 1); } else { l.ctx.translate(0, doc.h); l.ctx.scale(1, -1); } l.ctx.drawImage(c, 0, 0); l.ctx.restore(); }

/* ----- colour ----- */
const PALETTES = [
  ['Skin tones', ['#fde3d0', '#f6c9a8', '#eab38b', '#d99a70', '#c58257', '#a86a45', '#8a5236', '#6b3d28', '#4d2b1d', '#f2b7a8']],
  ['Portrait light', ['#fff4e6', '#ffd9b3', '#f4a988', '#d97b6c', '#9e4f5a', '#5e3d5b', '#2f2945', '#7aa5c9', '#c7dbe6', '#f0c27b']],
  ['Golden hour', ['#2b1b3d', '#5a2d58', '#9b3d5e', '#d4565b', '#f07f4f', '#f9a64c', '#fcd26b', '#fff1b8', '#ffd6a5', '#6d597a']],
  ['Forest', ['#0f1f17', '#1d3b2a', '#2f5d3a', '#4b7f45', '#7aa556', '#b4c97a', '#e4e2b0', '#8c6a3f', '#5b4128', '#c2a878']],
  ['Ocean', ['#03132b', '#0a2c55', '#11538f', '#1a7fc1', '#3ab0d8', '#7fd6e6', '#c9f1f2', '#f5e9c9', '#e0b97a', '#2e6f73']],
  ['Noir', ['#000000', '#141414', '#262626', '#3d3d3d', '#595959', '#7a7a7a', '#a3a3a3', '#cccccc', '#ebebeb', '#ffffff']],
  ['Pastel dream', ['#ffd1dc', '#ffe5b4', '#fff5ba', '#d5f5c8', '#b5ead7', '#c7ceea', '#e2c6ff', '#f8c8dc', '#fde2e4', '#cddafd']],
  ['Neon night', ['#0b0221', '#2a0a4a', '#ff2a6d', '#ff6ec7', '#05d9e8', '#01ffc3', '#d1f7ff', '#f9f871', '#7b2cbf', '#ff9e00']],
  ['Earth & clay', ['#3d2b1f', '#6b4226', '#9c6644', '#c08552', '#dab49d', '#f3e9dc', '#7f5539', '#a68a64', '#b08968', '#e6ccb2']]
];
function openColor() {
  const build = body => {
    let [hh, ss, vv] = hex2hsv(S.color);
    const disc = h('div', { class: 'disc' }), cv = mk(560, 560), kR = h('i', { class: 'k' }), kS = h('i', { class: 'k' }); disc.append(cv, kR, kS);
    const draw = () => {
      const x = cv.getContext('2d'), R = 280; x.clearRect(0, 0, 560, 560);
      if (x.createConicGradient) { const g = x.createConicGradient(-Math.PI / 2, R, R); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `hsl(${i * 30},100%,50%)`); x.fillStyle = g; } else x.fillStyle = '#888';
      x.beginPath(); x.arc(R, R, R - 2, 0, TAU); x.arc(R, R, R - 52, 0, TAU, true); x.fill();
      const q = (R - 64) * Math.SQRT1_2, x0 = R - q, s = q * 2;
      x.fillStyle = hsv2hex(hh, 1, 1); x.fillRect(x0, x0, s, s);
      let g = x.createLinearGradient(x0, 0, x0 + s, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(x0, x0, s, s);
      g = x.createLinearGradient(0, x0, 0, x0 + s); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(x0, x0, s, s);
      const a = hh / 180 * Math.PI - Math.PI / 2; kR.style.left = (50 + Math.cos(a) * (R - 27) / 5.6) + '%'; kR.style.top = (50 + Math.sin(a) * (R - 27) / 5.6) + '%'; kR.style.background = hsv2hex(hh, 1, 1);
      kS.style.left = ((x0 + ss * s) / 5.6) + '%'; kS.style.top = ((x0 + (1 - vv) * s) / 5.6) + '%'; kS.style.background = S.color;
    };
    let zone = null;
    const pick = e => {
      const r = disc.getBoundingClientRect(), k = 560 / r.width, px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k, R = 280, d = Math.hypot(px - R, py - R);
      if (!zone) zone = d > R - 60 ? 'ring' : 'sq';
      if (zone === 'ring') hh = ((Math.atan2(py - R, px - R) + Math.PI / 2) * 180 / Math.PI + 360) % 360;
      else { const q = (R - 64) * Math.SQRT1_2, x0 = R - q, s = q * 2; ss = clamp((px - x0) / s, 0, 1); vv = clamp(1 - (py - x0) / s, 0, 1); }
      setColor(hsv2hex(hh, ss, vv)); draw(); syncVals();
    };
    drag(disc, { start: e => { zone = null; pick(e); }, move: pick, end: () => { commitRecent(); recentRow(); } });
    const big = h('div', { class: 'big' }), hex = h('input', { class: 'inp', value: S.color, style: 'width:120px;text-transform:uppercase' });
    hex.onchange = () => { let v = hex.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) { setColor(v.length === 4 ? rgb2hex(...hex2rgb(v)) : v.toLowerCase()); [hh, ss, vv] = hex2hsv(S.color); draw(); syncVals(); commitRecent(); } };
    const sH = hs('Hue', 0, 360, 1, Math.round(hh), v => { hh = v; setColor(hsv2hex(hh, ss, vv)); draw(); big.style.background = S.color; hex.value = S.color; }, v => v + '°');
    const sS = hs('Saturation', 0, 100, 1, Math.round(ss * 100), v => { ss = v / 100; setColor(hsv2hex(hh, ss, vv)); draw(); big.style.background = S.color; hex.value = S.color; }, v => v + '%');
    const sV = hs('Brightness', 0, 100, 1, Math.round(vv * 100), v => { vv = v / 100; setColor(hsv2hex(hh, ss, vv)); draw(); big.style.background = S.color; hex.value = S.color; }, v => v + '%');
    [sH, sS, sV].forEach(s => s.querySelector('input').addEventListener('change', () => { commitRecent(); recentRow(); }));
    const harm = h('div', { class: 'harm' });
    function syncVals() { big.style.background = S.color; hex.value = S.color; sH.set(Math.round(hh)); sS.set(Math.round(ss * 100)); sV.set(Math.round(vv * 100)); harmony(); }
    function harmony() {
      harm.innerHTML = ''; const sets = [['Complementary', [0, 180]], ['Analogous', [-30, 0, 30]], ['Triadic', [0, 120, 240]], ['Split', [0, 150, 210]], ['Tetradic', [0, 90, 180, 270]]];
      sets.forEach(([n, offs]) => harm.append(h('div', { class: 'hset', title: n }, offs.map(o => { const c = hsv2hex(hh + o, ss, vv); return h('button', { style: { background: c }, onclick: () => { setColor(c); [hh, ss, vv] = hex2hsv(c); draw(); syncVals(); commitRecent(); recentRow(); } }); }))));
    }
    const rec = h('div', { class: 'swatches' });
    function recentRow() { rec.innerHTML = ''; S.recent.slice(0, 20).forEach(c => rec.append(h('button', { style: { background: c }, onclick: () => { setColor(c, true); [hh, ss, vv] = hex2hsv(c); draw(); syncVals(); } }))); }
    const pals = h('div', { class: 'col' });
    function palRows() {
      pals.innerHTML = ''; const all = S.palettes.map(p => [p.name, p.colors, p]).concat(PALETTES);
      all.forEach(([n, cols, mine]) => {
        const sw = h('div', { class: 'swatches' }, cols.map(c => h('button', { style: { background: c }, onclick: () => { setColor(c, true); [hh, ss, vv] = hex2hsv(c); draw(); syncVals(); } })));
        if (mine) sw.append(h('button', { class: 'add', html: icon('plus', 14), onclick: () => { mine.colors.push(S.color); saveS(); palRows(); } }));
        pals.append(h('div', { class: 'row', style: 'padding:2px 0' }, h('span', { class: 'lbl', style: 'font-weight:700;color:var(--tx)' }, n), mine ? ib('trash', 'Delete palette', () => { S.palettes = S.palettes.filter(p => p !== mine); saveS(); palRows(); }, 'sm') : null), sw);
      });
    }
    body.append(h('div', { class: 'cwrap' }, disc, h('div', { class: 'cprev' }, big, hex, h('span', { style: 'flex:1' }), ib('picker', 'Eyedropper', () => { Sheets.close(); setTool('picker'); }))),
      h('div', { class: 'h4' }, 'Recent'), rec, h('div', { class: 'h4' }, 'Values'), sH, sS, sV, h('div', { class: 'h4' }, 'Harmony'), harm,
      h('div', { class: 'h4' }, 'Palettes'), h('div', { class: 'row' }, h('button', { class: 'chip', onclick: async () => { const n = await prompt2('Palette name', 'My palette'); if (n) { S.palettes.unshift({ name: n, colors: [S.color] }); saveS(); palRows(); } } }, '+ New palette'), h('button', { class: 'chip', onclick: paletteFromImage }, 'From photo'), h('button', { class: 'chip', onclick: paletteFromCanvas }, 'From canvas')), pals);
    draw(); syncVals(); recentRow(); palRows();
  };
  Sheets.open('color', 'Colour', build);
}
function extractPalette(src, n = 10) {
  const s = mkr(64, 64), x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data, pts = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) pts.push([d[i], d[i + 1], d[i + 2]]);
  let cs = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / n)) === 0).slice(0, n);
  for (let it = 0; it < 8; it++) { const acc = cs.map(() => [0, 0, 0, 0]); for (const p of pts) { let b = 0, bd = 1e9; cs.forEach((c, j) => { const dd = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (dd < bd) { bd = dd; b = j; } }); const a = acc[b]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; } cs = acc.map((a, j) => a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : cs[j]); }
  return cs.map(c => rgb2hex(...c)).sort((a, b) => hex2hsv(a)[2] - hex2hsv(b)[2]);
}
async function paletteFromImage() { const f = await pickFile('image/*'); if (!f[0]) return; const img = await fileImg(f[0]); S.palettes.unshift({ name: 'From ' + (f[0].name || 'photo').slice(0, 14), colors: extractPalette(img) }); saveS(); Sheets.close(); openColor(); }
function paletteFromCanvas() { ensureFull(); S.palettes.unshift({ name: doc.name.slice(0, 16), colors: extractPalette(V.full) }); saveS(); Sheets.close(); openColor(); }

/* ----- actions ----- */
function openActions() {
  const build = body => {
    const grid = (items) => h('div', { class: 'row', style: 'gap:8px' }, items.map(([ic, lbl, fn]) => h('button', { class: 'chip', style: 'height:38px', onclick: fn }, icon(ic, 16), lbl)));
    body.append(
      h('div', { class: 'h4' }, 'Add'), grid([['image', 'Insert photo', async () => { const f = await pickFile('image/*'); if (f[0]) { Sheets.close(); importImage(f[0]); } }], ['text', 'Add text', () => { Sheets.close(); setTool('text'); }], ['copy', 'Copy canvas → layer', () => { const c = flattenVisible(); Sheets.close(); Float.beginWith(c, 'Merged copy', 1); }]]),
      h('div', { class: 'h4' }, 'Canvas'), grid([['crop', 'Resize / crop', () => { Sheets.close(); resizeDialog(); }], ['flip', 'Flip canvas ↔', () => flipCanvas(true)], ['flip', 'Flip canvas ↕', () => flipCanvas(false)], ['rotate', 'Rotate 90°', () => rotateCanvas()],
      ['mirror', V.flip ? 'Unmirror view' : 'Mirror view (check)', () => { V.flip = !V.flip; requestRender(); Sheets.refresh(); }], ['contrast', V.gray ? 'Colour view' : 'Grayscale view (values)', () => { V.gray = !V.gray; $('#view').style.filter = V.gray ? 'grayscale(1)' : ''; Sheets.refresh(); }],
      ['fit', 'Fit to screen', () => fitView()], ['film', doc.anim.on ? 'Animation: ON' : 'Animation: OFF', () => { Anim.enable(!doc.anim.on); Sheets.refresh(); }]]),
      h('div', { class: 'h4' }, 'Share & export'), grid([['download', 'PNG', () => exportImage('png')], ['download', 'PNG transparent', () => exportImage('png-t')], ['download', 'JPEG', () => exportImage('jpg')], ['layers', 'Layers (ZIP)', () => exportImage('layers')], ['share', 'Project .atelier', () => exportProjectFile()]].concat(doc.anim.on ? [['film', 'Animated GIF', () => animExportDialog('gif')], ['film', 'Video (WebM)', () => animExportDialog('webm')], ['film', 'PNG frames', () => animExportDialog('png')]] : [])),
      h('div', { class: 'h4' }, 'Preferences'), prefPanel());
  };
  Sheets.open('actions', 'Actions', build, { rebuild: build, cls: 'left' });
}
function prefPanel() {
  const s = S.set, sv = () => { saveS(); };
  return h('div', null,
    h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Finger drawing'), seg([{ v: 'auto', l: 'Auto' }, { v: 'on', l: 'Always' }, { v: 'off', l: 'Navigate only' }], s.finger, v => { s.finger = v; sv(); })),
    toggle('Palm rejection (ignore touch once a stylus is used)', s.palm, v => { s.palm = v; sv(); if (!v) S.penSeen = false; }),
    hs('Pressure curve', .4, 2.5, .05, s.gamma, v => { s.gamma = v; sv(); }, v => v < 1 ? 'Soft ' + v : v > 1 ? 'Firm ' + v : 'Linear'),
    hs('Global StreamLine', 0, .9, .01, s.stab, v => { s.stab = v; sv(); }, v => Math.round(v * 100) + '%'),
    toggle('Hold to eyedrop (brush)', s.longPick, v => { s.longPick = v; sv(); }), toggle('QuickShape (hold at stroke end)', s.quick, v => { s.quick = v; sv(); }),
    toggle('Haptics', s.haptics, v => { s.haptics = v; sv(); }), toggle('Autosave', s.autosave, v => { s.autosave = v; sv(); }),
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => UPD.check(true) }, icon('download', 16), 'Check for updates'), h('span', { class: 'muted' }, 'Atelier v' + ATELIER_VERSION + ' (build ' + ATELIER_BUILD + ')')),
    h('p', { class: 'muted', style: 'font-size:12px;line-height:1.6' }, 'Gestures: 2-finger tap = undo · 3-finger tap = redo · 4-finger tap = hide UI · pinch = zoom & rotate · hold a stroke = QuickShape · hold with brush = eyedropper'));
}
async function animExportDialog(kind) {
  let sc = Math.min(1, 800 / Math.max(doc.w, doc.h)); if (kind !== 'gif') sc = Math.min(1, 1280 / Math.max(doc.w, doc.h));
  const r = await dialog({ title: 'Export ' + kind.toUpperCase(), body: h('div', null, hs('Scale', 10, 100, 1, Math.round(sc * 100), v => sc = v / 100, v => v + '%'), h('p', { class: 'muted' }, `${frames().length} frames · ${doc.anim.fps} fps · ${doc.anim.loop}`)), buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: 'Export', primary: true }] });
  if (r === 'ok') exportAnim(kind, sc);
}
function flipCanvas(hz) { const ls = doc.layers.map(l => ({ l, b: grab(l, fullBB()) })); doc.layers.forEach(l => flipLayer(l, hz)); const as = doc.layers.map(l => ({ l, b: grab(l, fullBB()) })); cmd('flip canvas', () => ls.forEach(o => putPatch(o.l, fullBB(), o.b)), () => as.forEach(o => putPatch(o.l, fullBB(), o.b)), doc.w * doc.h * 8 * ls.length); afterHist(); }
function rotateCanvas() { resizeDoc(doc.h, doc.w, (l, old) => { l.ctx.save(); l.ctx.translate(doc.w, 0); l.ctx.rotate(Math.PI / 2); l.ctx.drawImage(old, 0, 0); l.ctx.restore(); }); }
function resizeDoc(nw, nh, paint) { // rebuilds all layers; not undoable (asks)
  const olds = doc.layers.map(l => grab(l, fullBB())); doc.w = nw; doc.h = nh;
  doc.layers.forEach((l, i) => { l.canvas = mk(nw, nh); l.ctx = l.canvas.getContext('2d'); paint(l, olds[i]); l.dirty = true; l.thumbDirty = true; l._th = null; });
  H.reset(); setupBuffers(); SB.doc = null; Guides.init(); fitView(); V.fullDirty = true; requestRender(); bus.emit('layers'); scheduleSave(); toast(`Canvas is now ${nw} × ${nh}`);
}
async function resizeDialog() {
  let w = doc.w, hh = doc.h, mode = 'crop', ax = .5, ay = .5;
  const iw = h('input', { class: 'inp', type: 'number', value: w }), ih = h('input', { class: 'inp', type: 'number', value: hh });
  const body = h('div', { class: 'col' }, h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Width'), iw, h('span', { class: 'lbl' }, 'Height'), ih),
    seg([{ v: 'crop', l: 'Crop / extend (keep pixels)' }, { v: 'scale', l: 'Scale artwork' }], mode, v => mode = v),
    h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Anchor'), seg([{ v: 0, l: 'Left/Top' }, { v: .5, l: 'Center' }, { v: 1, l: 'Right/Bottom' }], .5, v => { ax = ay = v; })),
    h('p', { class: 'muted' }, 'Resizing clears undo history.'));
  if (await dialog({ title: 'Canvas size', body, buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: 'Apply', primary: true }] }) !== 'ok') return;
  const nw = clamp(+iw.value | 0, 16, 4096), nh = clamp(+ih.value | 0, 16, 4096), ow = doc.w, oh = doc.h;
  resizeDoc(nw, nh, (l, old) => { if (mode === 'scale') { l.ctx.imageSmoothingQuality = 'high'; l.ctx.drawImage(old, 0, 0, nw, nh); } else l.ctx.drawImage(old, Math.round((nw - ow) * ax), Math.round((nh - oh) * ay)); });
}
async function importImage(file) { try { const img = await fileImg(file); const c = mk(img.naturalWidth || img.width, img.naturalHeight || img.height); c.getContext('2d').drawImage(img, 0, 0); Float.beginWith(c, (file.name || 'Photo').replace(/\.\w+$/, '').slice(0, 24)); } catch (e) { toast('Could not open that image'); } }
async function renameDoc() { const n = await prompt2('Artwork name', doc.name); if (n) { doc.name = n; $('#docname').textContent = n; doc.dirtyMeta = true; scheduleSave(); } }

/* ----- adjustments sheet ----- */
function openAdjust() {
  const build = body => {
    const it = (k, ic, lbl, fn) => h('button', { class: 'chip', style: 'height:40px;width:100%;justify-content:flex-start', onclick: fn }, icon(ic, 16), lbl);
    body.append(h('div', { class: 'h4' }, 'Colour'), ...['hsb', 'balance', 'curves', 'gradmap', 'mono', 'invert', 'posterize', 'threshold'].map(k => it(k, 'sliders', ADJ[k].name, () => adjustPanel(k))),
      h('div', { class: 'h4' }, 'Blur & effects'), ...['blur', 'motion', 'zoom', 'sharpen', 'bloom', 'noise', 'chroma', 'halftone', 'pixelate', 'glitch'].map(k => it(k, 'magic', ADJ[k].name, () => adjustPanel(k))),
      h('div', { class: 'h4' }, 'Distort'), it('liq', 'liquify', 'Liquify (push, twirl, pinch…)', () => { Sheets.close(); setTool('liquify'); }),
      h('div', { class: 'h4' }, 'Line art'), it('ext', 'trace', 'Extract lines from layer (photo → line art)', () => { Sheets.close(); lineExtractDialog(); }));
    $$('.chip', body).forEach(c => c.parentNode === body && (c.style.marginBottom = '6px'));
  };
  Sheets.open('adjust', 'Adjustments', build, { cls: 'left' });
}
function adjustPanel(k) {
  Sheets.close(); if (!Adjust.start(k)) return; const A = ADJ[k];
  const fmt = { hue: v => v + '°' };
  Sheets.open('adjp', A.name + (sel.active ? ' · selection' : ' · layer'), body => {
    for (const p in A.p) { const [d, mn, mx] = A.p[p]; body.append(hs(p[0].toUpperCase() + p.slice(1), mn, mx, (mx - mn) > 10 ? 1 : .01, d, v => Adjust.set(p, v), fmt[p])); }
    if (!Object.keys(A.p).length) body.append(h('p', { class: 'muted' }, 'Preview shown on canvas.'));
    body.append(h('div', { class: 'dlg-btns' }, h('button', { class: 'btn', onclick: () => { Adjust.cancel(); Sheets.close(); } }, 'Cancel'), h('button', { class: 'btn primary', onclick: () => { Adjust.apply(); Sheets.close(); toast(A.name + ' applied'); } }, 'Apply')));
  }, { sticky: true, cls: 'left', onclose: () => { if (Adjust.key) Adjust.cancel(); } });
}
async function lineExtractDialog() {
  let st = 1.2, col = '#1b1b2a';
  const r = await dialog({ title: 'Extract line art', body: h('div', null, h('p', null, 'Turns the current layer (e.g. an imported photo) into clean lines on a new tracing-friendly layer.'), hs('Strength', .3, 3, .05, st, v => st = v)), buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: 'Extract', primary: true }] });
  if (r !== 'ok') return; const src = curLayer(); const out = extractLines(src.canvas, st, col); const l = addLayer(src.name + ' lines'); l.ctx.drawImage(out, 0, 0); touch(l); toast('Lines extracted to a new layer');
}

/* ----- drawing guides sheet ----- */
function openGuides() {
  const build = body => {
    const G2 = Guides, up = () => { G2.update(); saveGuide(); syncDock(); requestRender(); };
    body.append(h('div', { class: 'h4' }, 'Guide'), seg([{ v: 'off', l: 'Off' }, { v: 'grid', l: '2D Grid' }, { v: 'iso', l: 'Isometric' }], ['off', 'grid', 'iso'].includes(G2.grid) ? G2.grid : null, v => { G2.grid = v; up(); Sheets.refresh(); }, 'wrap'),
      h('div', { style: 'height:6px' }), seg([{ v: 'p1', l: '1-point' }, { v: 'p2', l: '2-point' }, { v: 'p3', l: '3-point' }], G2.grid[0] === 'p' ? G2.grid : null, v => { G2.grid = v; G2.edit = true; up(); Sheets.refresh(); }),
      hs('Grid size', 16, 400, 1, G2.size, v => { G2.size = v; up(); }, v => v + 'px'), hs('Opacity', .05, 1, .01, G2.opacity, v => { G2.opacity = v; requestRender(); }, v => Math.round(v * 100) + '%'),
      h('div', { class: 'h4' }, 'Symmetry'), seg([{ v: 'off', l: 'Off' }, { v: 'v', l: 'Vertical' }, { v: 'h', l: 'Horizontal' }, { v: 'quad', l: 'Quadrant' }, { v: 'rad', l: 'Radial' }], G2.symm, v => { G2.symm = v; up(); Sheets.refresh(); }, 'wrap'),
      G2.symm === 'rad' ? hs('Segments', 3, 24, 1, G2.radN, v => { G2.radN = v; up(); }) : null,
      h('div', { class: 'h4' }, 'Options'), toggle('Assisted drawing (snap strokes to guide)', G2.assist, v => { G2.assist = v; }), toggle('Edit guide (drag the handles)', G2.edit, v => { G2.edit = v; requestRender(); }),
      h('p', { class: 'muted', style: 'font-size:12px' }, 'Symmetry mirrors every brush, eraser and smudge stroke live. Perspective handles are the vanishing points — drag them on the canvas while “Edit guide” is on.'));
  };
  Sheets.open('guides', 'Drawing Guide', build, { rebuild: build });
}

/* ----- tracing helper sheet ----- */
function openTrace() {
  const build = body => {
    const tl = doc.layers.find(l => l.ref);
    body.append(h('p', { class: 'muted' }, 'Import a photo or drawing to trace over. It becomes a locked, see-through layer that never shows up in your exports.'),
      h('button', { class: 'btn primary', style: 'width:100%', onclick: async () => { const f = await pickFile('image/*'); if (!f[0]) return; const img = await fileImg(f[0]); addTraceLayer(img, f[0].name); Sheets.refresh(); } }, icon('image', 16), 'Choose image to trace'));
    if (tl) {
      body.append(h('div', { class: 'h4' }, 'Tracing layer'), hs('Opacity', 5, 100, 1, Math.round(tl.opacity * 100), v => { tl.opacity = v / 100; V.fullDirty = true; requestRender(); }, v => v + '%'),
        toggle('Show', tl.visible, v => setLayerProp(tl, 'visible', v)), toggle('Locked', tl.locked, v => setLayerProp(tl, 'locked', v)),
        h('div', { class: 'row' }, h('button', { class: 'chip', onclick: () => { const c = extractLines(tl.canvas, 1.2, '#2a2a40'); withUndo(tl, () => { tl.ctx.clearRect(0, 0, doc.w, doc.h); tl.ctx.drawImage(c, 0, 0); }); toast('Converted to outlines'); } }, 'Convert to outlines'),
          h('button', { class: 'chip', onclick: () => { tl.locked = false; doc.cur = tl.id; setTool('xform'); Sheets.close(); } }, 'Move / scale'), h('button', { class: 'chip', onclick: () => { Refs.add({ img: tl.canvas, title: 'Trace source' }); } }, 'Open in reference window'),
          h('button', { class: 'chip on', onclick: () => { deleteLayer(tl); Sheets.refresh(); } }, 'Remove')));
    }
  };
  Sheets.open('trace', 'Tracing', build, { rebuild: build });
}
function addTraceLayer(img, name) {
  const l = new Layer(doc.w, doc.h, 'Trace: ' + (name || 'image').replace(/\.\w+$/, '').slice(0, 18)); const k = Math.min(doc.w / img.width, doc.h / img.height);
  l.ctx.drawImage(img, (doc.w - img.width * k) / 2, (doc.h - img.height * k) / 2, img.width * k, img.height * k); l.ref = true; l.locked = true; l.opacity = .35;
  const at = doc.layers.length; const top = curLayer(); doc.layers.splice(at, 0, l);
  // keep drawing layer selected, put a fresh drawing layer above the trace
  const dl = new Layer(doc.w, doc.h, 'Tracing ink'); doc.layers.push(dl); doc.cur = dl.id;
  cmd('trace', () => { doc.layers = doc.layers.filter(x => x !== l && x !== dl); doc.cur = top.id; layersChanged(); }, () => { doc.layers.push(l, dl); doc.cur = dl.id; layersChanged(); });
  layersChanged(); toast('Trace layer added — draw on “Tracing ink”');
}

/* ----- timeline ----- */
const Timeline = {
  t: 0,
  soon() { clearTimeout(this.t); this.t = setTimeout(() => this.render(), 300); },
  render() {
    const el = $('#timeline'); if (!el || !doc) return; if (!doc.anim.on) { el.innerHTML = ''; return; }
    const a = doc.anim, f = frames(), cur = curFrameLayer();
    el.innerHTML = '';
    const bar = h('div', { class: 'tl-bar' },
      ib(Anim.playing ? 'pause' : 'play', Anim.playing ? 'Pause' : 'Play', () => Anim.toggle(), 'sm' + (Anim.playing ? ' on' : '')),
      ib('prev', 'Previous frame', () => setFrame(a.frame - 1), 'sm'), ib('next', 'Next frame', () => setFrame(a.frame + 1), 'sm'),
      ib('onion', 'Onion skin', () => { a.onion = !a.onion; V.fullDirty = true; requestRender(); this.render(); }, 'sm' + (a.onion ? ' on' : '')),
      h('span', { class: 'fps' }, a.fps + ' fps'), ib('settings', 'Animation settings', () => animSettings(), 'sm'),
      h('span', { style: 'flex:1' }),
      ib('copy', 'Duplicate frame', () => Anim.addFrame(true), 'sm'), ib('left', 'Move frame left', () => Anim.moveFrame(-1), 'sm'), ib('right', 'Move frame right', () => Anim.moveFrame(1), 'sm'),
      ib('clock', 'Hold (frame length)', async () => { const v = await prompt2('Hold this frame for how many beats? (1–24)', String(cur ? cur.hold : 1)); if (v) Anim.setHold(+v || 1); }, 'sm'),
      ib('trash', 'Delete frame', () => Anim.delFrame(), 'sm'));
    const strip = h('div', { class: 'tl-frames' });
    f.forEach((l, i) => {
      const c = mk(144, 108), x = c.getContext('2d'), k = Math.min(144 / doc.w, 108 / doc.h); x.fillStyle = doc.bg.visible ? doc.bg.color : '#fff'; x.fillRect(0, 0, 144, 108); x.drawImage(l.canvas, (144 - doc.w * k) / 2, (108 - doc.h * k) / 2, doc.w * k, doc.h * k);
      const fr = h('button', { class: 'fr' + (l === cur ? ' on' : ''), 'data-i': i, onclick: () => { if (Anim.playing) Anim.pause(); setFrame(i); } }, c, h('span', { class: 'n' }, i + 1), l.hold > 1 ? h('span', { class: 'hd' }, '×' + l.hold) : null);
      if (!l.visible) fr.style.opacity = .35; strip.append(fr);
    });
    strip.append(h('button', { class: 'fr add', onclick: () => Anim.addFrame(false), html: icon('plus', 22) }));
    el.append(bar, strip);
    const on = $('.fr.on', strip); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  },
  mark() { const sq = Anim.sq, l = sq && sq[Anim.idx], f = frames(), i = f.indexOf(l); $$('#timeline .fr').forEach(b => b.classList.toggle('play', +b.dataset.i === i)); }
};
async function animSettings() {
  const a = doc.anim;
  const body = h('div', null, hs('Frames per second', 1, 60, 1, a.fps, v => { a.fps = v; }), h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Playback'), seg([{ v: 'loop', l: 'Loop' }, { v: 'ping', l: 'Ping-pong' }, { v: 'once', l: 'One shot' }], a.loop, v => a.loop = v)),
    h('div', { class: 'h4' }, 'Onion skin'), toggle('Show onion skin', a.onion, v => a.onion = v), hs('Frames before', 0, 6, 1, a.onionPrev, v => a.onionPrev = v), hs('Frames after', 0, 6, 1, a.onionNext, v => a.onionNext = v), hs('Onion opacity', 5, 90, 1, Math.round(a.onionOp * 100), v => a.onionOp = v / 100, v => v + '%'),
    h('p', { class: 'muted', style: 'font-size:12px' }, 'Red ghosts = previous frames, green = next frames. Layers that are not frames (backgrounds, foregrounds) show on every frame.'));
  await dialog({ title: 'Animation settings', body, buttons: [{ id: 'ok', label: 'Done', primary: true }] });
  V.fullDirty = true; requestRender(); Timeline.render(); doc.dirtyMeta = true; scheduleSave();
}

/* ----- reference windows ----- */
const Refs = {
  list: [],
  add({ img, title, live }) {
    if (this.list.length >= 4) return toast('Up to 4 reference windows');
    const r = { img, title: title || 'Reference', live, x: 0, y: 0, s: 1, gray: false };
    const cv = mk(10, 10), body = h('div', { class: 'rb' }, cv), rs = h('div', { class: 'rs' });
    const el = h('div', { class: 'refw glass', style: { left: (V.w - 300 - 20 - this.list.length * 24) + 'px', top: (90 + this.list.length * 24) + 'px', width: '280px', height: '230px' } },
      h('div', { class: 'rh' }, h('span', null, r.title), ib('contrast', 'Grayscale', () => { r.gray = !r.gray; draw(); }, 'sm'), ib('picker', 'Pick colour (tap image)', () => { r.pick = !r.pick; toast(r.pick ? 'Tap the reference to pick a colour' : 'Picker off'); }, 'sm'), ib('close', 'Close', () => this.remove(r), 'sm')), body, rs);
    r.el = el; r.cv = cv; $('#studio').append(el); this.list.push(r);
    const draw = r.draw = () => {
      const bw = body.clientWidth, bh = body.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(bw * d)) { cv.width = Math.round(bw * d); cv.height = Math.round(bh * d); }
      const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      let src = r.img; if (r.live) { ensureFull(); src = V.full; }
      const iw = src.width, ih = src.height, k = Math.min(bw / iw, bh / ih) * r.s; r.k = k;
      x.setTransform(d, 0, 0, d, 0, 0); x.filter = r.gray ? 'grayscale(1)' : 'none'; x.drawImage(src, bw / 2 - iw * k / 2 + r.x, bh / 2 - ih * k / 2 + r.y, iw * k, ih * k); x.filter = 'none';
    };
    const hd = $('.rh', el); let o = null;
    drag(hd, { start: e => { if (e.target.closest('button')) return false; o = { x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop }; }, move: e => { el.style.left = clamp(e.clientX - o.x, -200, innerWidth - 60) + 'px'; el.style.top = clamp(e.clientY - o.y, 0, innerHeight - 40) + 'px'; } });
    drag(rs, { start: e => { o = { x: e.clientX, y: e.clientY, w: el.offsetWidth, h: el.offsetHeight }; }, move: e => { el.style.width = Math.max(150, o.w + e.clientX - o.x) + 'px'; el.style.height = Math.max(120, o.h + e.clientY - o.y) + 'px'; draw(); } });
    // pan / pinch inside
    const pts = new Map(); let g = null;
    body.addEventListener('pointerdown', e => { e.stopPropagation(); body.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); g = null;
      if (r.pick && pts.size === 1) { const rc = body.getBoundingClientRect(), src = r.live ? V.full : r.img, bw = rc.width, bh = rc.height, k = r.k; const ix = (e.clientX - rc.left - (bw / 2 - src.width * k / 2 + r.x)) / k, iy = (e.clientY - rc.top - (bh / 2 - src.height * k / 2 + r.y)) / k; const t = mkr(1, 1), tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(src, ix, iy, 1, 1, 0, 0, 1, 1); const dd = tx.getImageData(0, 0, 1, 1).data; if (dd[3]) { setColor(rgb2hex(dd[0], dd[1], dd[2])); commitRecent(); haptic(8); } } });
    body.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1 && !r.pick) { r.x += dx; r.y += dy; draw(); } else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (g) { r.s = clamp(r.s * d / g, .2, 20); draw(); } g = d; } });
    const up = e => { pts.delete(e.pointerId); g = null; }; body.addEventListener('pointerup', up); body.addEventListener('pointercancel', up);
    body.addEventListener('wheel', e => { e.preventDefault(); r.s = clamp(r.s * Math.exp(-e.deltaY * .002), .2, 20); draw(); }, { passive: false });
    setTimeout(draw, 20); if (live) { r.iv = setInterval(() => { if (!document.hidden) draw(); }, 400); }
    syncDock();
  },
  remove(r) { clearInterval(r.iv); r.el.remove(); this.list = this.list.filter(x => x !== r); syncDock(); },
  clear() { this.list.slice().forEach(r => this.remove(r)); }
};
function openRefMenu() {
  Sheets.open('refs', 'Reference windows', body => {
    body.append(h('p', { class: 'muted' }, 'Floating windows you can move, resize, pinch-zoom, view in grayscale, and pick colours from.'),
      h('button', { class: 'btn primary', style: 'width:100%;margin-bottom:8px', onclick: async () => { const f = await pickFile('image/*', true); for (const x of f) { const img = await fileImg(x); Refs.add({ img, title: (x.name || 'Image').slice(0, 20) }); } Sheets.close(); } }, icon('image', 16), 'Add image reference'),
      h('button', { class: 'btn', style: 'width:100%;margin-bottom:8px', onclick: () => { Refs.add({ live: true, title: 'Live canvas' }); Sheets.close(); } }, icon('window', 16), 'Live canvas view (see the whole piece while zoomed in)'),
      Refs.list.length ? h('button', { class: 'btn', style: 'width:100%', onclick: () => { Refs.clear(); Sheets.close(); } }, icon('close', 16), 'Close all windows') : null);
  });
}
