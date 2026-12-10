/* ===== Home, gallery, new canvas, boot ===== */
let homeTab = 'gallery';
function showHome(tab) {
  if (tab) homeTab = tab; $('#studio').classList.remove('on'); $('#lesson').classList.remove('on'); $('#home').classList.add('on');
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === homeTab)); const body = $('#homeBody'); body.innerHTML = ''; body.scrollTop = 0;
  if (homeTab === 'gallery') renderGallery(body); else renderAcademy(body);
}
async function goHome() {
  if (Float.active) Float.commit(); if (Adjust.key) Adjust.cancel(); Sheets.close(); Anim.pause(); Refs.clear();
  await saveDoc(); showHome('gallery');
}
async function renderGallery(root) {
  const hero = h('div', { class: 'hero' }, h('canvas', { id: 'heroArt' }), h('h1', null, 'Your ', h('em', null, 'atelier'), h('br'), 'in your pocket.'),
    h('p', null, '80+ natural-media brushes, layers & blend modes, ColorDrop fill, symmetry & perspective guides, reference windows, tracing, frame-by-frame animation — and an academy that teaches you to draw realistically.'),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: newCanvasDialog }, icon('plus', 18), 'New canvas'), h('button', { class: 'btn', onclick: () => showHome('academy') }, icon('book', 18), 'Start learning'), h('button', { class: 'btn', onclick: importDialog }, icon('upload', 18), 'Import')));
  root.append(hero); heroArt($('#heroArt', hero));
  root.append(h('div', { class: 'sec-h' }, h('h2', null, 'Gallery'), h('span', { id: 'gcount' }, '')));
  const grid = h('div', { class: 'grid' }); root.append(grid);
  grid.append(h('div', { class: 'card new', onclick: newCanvasDialog }, h('div', null, h('div', { class: 'plus', html: icon('plus', 28) }), h('p', { style: 'margin:12px 0 0;font-weight:700;text-align:center' }, 'New canvas'))));
  let list = []; try { list = (await DB.all('projects')).sort((a, b) => b.modified - a.modified); } catch (e) { }
  $('#gcount').textContent = list.length ? list.length + ' artwork' + (list.length > 1 ? 's' : '') : 'Nothing here yet — make something beautiful';
  list.forEach((m, i) => {
    const th = h('div', { class: 'th', style: { backgroundImage: m.thumb ? `url(${m.thumb})` : 'none', backgroundColor: m.bg && m.bg.visible ? m.bg.color : '#1b1a28' } });
    const card = h('div', { class: 'card', style: { animationDelay: Math.min(i, 12) * 40 + 'ms' }, onclick: () => openProject(m.id) }, th,
      m.anim && m.anim.on ? h('span', { class: 'badge', html: icon('film', 12) + (m.frames || '') + ' frames' }) : null,
      h('div', { class: 'meta' }, h('b', null, m.name), h('small', null, `${m.w}×${m.h}`)),
      ib('more', 'More', e => { e.stopPropagation(); projectMenu(m); }, 'sm more'));
    grid.append(card);
  });
}
async function projectMenu(m) {
  const r = await dialog({ title: m.name, body: h('p', null, `${m.w} × ${m.h} px · ${m.layers.length} layers · edited ${new Date(m.modified).toLocaleString()}`), buttons: [{ id: 'ren', label: 'Rename' }, { id: 'dup', label: 'Duplicate' }, { id: 'exp', label: 'Export .atelier' }, { id: 'del', label: 'Delete', danger: true, primary: true }] });
  if (r === 'ren') { const n = await prompt2('Rename', m.name); if (n) { m.name = n; await DB.put('projects', m.id, m); showHome(); } }
  else if (r === 'dup') { await duplicateProject(m.id); showHome(); }
  else if (r === 'exp') { await openProject(m.id); exportProjectFile(); }
  else if (r === 'del') { if (await ask('Delete artwork?', `“${m.name}” will be permanently deleted.`, 'Delete', true)) { await deleteProject(m.id); showHome(); } }
}
async function importDialog() {
  const f = await pickFile('image/*,.atelier,.zip'); if (!f[0]) return; const file = f[0];
  if (/\.(atelier|zip)$/i.test(file.name)) { try { const id = await importProjectFile(file); toast('Project imported'); openProject(id); } catch (e) { toast(e.message); } return; }
  try { const img = await fileImg(file); let w = img.naturalWidth, hh = img.naturalHeight; const k = Math.min(1, 2400 / Math.max(w, hh)); w = Math.round(w * k); hh = Math.round(hh * k); await openNewDoc(w, hh, file.name.replace(/\.\w+$/, '')); curLayer().ctx.drawImage(img, 0, 0, w, hh); curLayer().name = 'Photo'; touch(curLayer()); addLayer('Layer 2'); H.reset(); } catch (e) { toast('Could not open file'); }
}
function newCanvasDialog() {
  const sw = Math.min(2048, Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))), sh = Math.min(2048, Math.round(innerHeight * Math.min(2, devicePixelRatio || 1)));
  const P = [['Screen size', sw, sh], ['Square', 2048, 2048], ['HD landscape', 1920, 1080], ['Phone wallpaper', 1080, 1920], ['Paper A4 (200dpi)', 1654, 2339], ['Comic page', 1800, 2700], ['Animation 720p', 1280, 720, 'anim'], ['Pixel art', 128, 128, 'pixel'], ['Sketchbook', 2400, 1800]];
  let pick = P[1], tr = false; const iw = h('input', { class: 'inp', type: 'number', value: pick[1] }), ihh = h('input', { class: 'inp', type: 'number', value: pick[2] }), nm = h('input', { class: 'inp', value: 'Untitled artwork' });
  const sz = h('div', { class: 'sizes' }, P.map(p => { const k = 34 / Math.max(p[1], p[2]); const b = h('button', { class: p === pick ? 'on' : '', onclick: () => { pick = p; $$('button', sz).forEach(x => x.classList.remove('on')); b.classList.add('on'); iw.value = p[1]; ihh.value = p[2]; } }, h('i', { style: { width: p[1] * k + 'px', height: p[2] * k + 'px' } }), h('b', null, p[0]), h('small', null, `${p[1]} × ${p[2]}`)); return b; }));
  const body = h('div', { class: 'col' }, nm, sz, h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Custom'), iw, h('span', null, '×'), ihh), toggle('Transparent background', false, v => tr = v), h('p', { class: 'muted', style: 'font-size:12px' }, 'Max 4096 px per side. Big canvases use more memory — 2048 px is a sweet spot for phones.'));
  dialog({ title: 'New canvas', body, wide: true, buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: 'Create', primary: true }] }).then(async r => {
    if (r !== 'ok') return; const w = clamp(+iw.value | 0, 16, 4096), hh = clamp(+ihh.value | 0, 16, 4096);
    await openNewDoc(w, hh, nm.value || 'Untitled', { transparent: tr });
    if (pick[3] === 'anim') Anim.enable(true);
    if (pick[3] === 'pixel') { S.brush.paint = 'pixel_pen'; setBState('pixel_pen', 'size', 1); V.scale = Math.min((V.w - 40) / w, (V.h - 160) / hh); fitView(); Quick.sync(); }
  });
}
async function openNewDoc(w, hh, name, o = {}) { enterStudio(); newDoc(w, hh, name, o); Guides.init(); saveGuide(); afterOpen(); await saveDoc(true); }
async function openProject(id) { enterStudio(); const ok = await loadDoc(id); if (!ok) { toast('Could not open'); return showHome(); } fitView(); loadGuide(); afterOpen(); }
function enterStudio() { $('#home').classList.remove('on'); $('#lesson').classList.remove('on'); $('#studio').classList.add('on'); resizeView(); }
function afterOpen() { document.body.classList.toggle('anim', doc.anim.on); $('#docname').textContent = doc.name; bus.emit('doc'); bus.emit('layers'); syncChip(); syncHist(); Quick.sync(); setTool(['paint', 'smudge', 'erase'].includes(S.tool) ? S.tool : 'paint', false, true); if (doc.anim.on) setFrame(doc.anim.frame || 0); V.fullDirty = true; requestRender(); }

/* decorative generative strokes for the hero (uses the real brush engine) */
function heroArt(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(10, r.width * d); cv.height = Math.max(10, r.height * d);
  const x = cv.getContext('2d'), W = cv.width, H2 = cv.height, cols = ['#8b6bff', '#ff5c8a', '#ffb35c', '#5cc8ff', '#33d69f'], ids = ['oil_paint', 'wc_wash', 'brush_pen', 'soft_pastel', 'neon', 'bristle', 'charcoal_stick'];
  let n = 0;
  const one = () => {
    if (!document.body.contains(cv) || n++ > 9) return;
    const def = Object.assign({}, BRUSH[ids[n % ids.length]]); def.smear = 0; const size = 18 + Math.random() * 40 * d;
    const st = new Stroke({ preview: true, w: W, h: H2, def, color: cols[n % cols.length], size, opacity: .9 }); st.dist = 1e5;
    const y0 = H2 * (.2 + Math.random() * .6), amp = H2 * (.1 + Math.random() * .2), ph = Math.random() * 6, N = 70;
    let i = 0; const step = () => { for (let k = 0; k < 4 && i <= N; k++, i++) { const t = i / N; st.add({ x: W * (.1 + t * .9), y: y0 + Math.sin(t * 5 + ph) * amp, p: Math.sin(Math.PI * t) * .8 + .2 }); } x.globalAlpha = .55; x.drawImage(st.buf, 0, 0); x.globalAlpha = 1; st.bctx.clearRect(0, 0, W, H2); if (i <= N) requestAnimationFrame(step); else setTimeout(one, 300); };
    step();
  };
  setTimeout(one, 400);
}

/* back button (Android) */
window.__back = () => {
  if ($('#modals .overlay')) { $('#modals .overlay').click(); return true; }
  if (Sheets.cur) { Sheets.close(); return true; }
  if ($('#lesson').classList.contains('on')) { $('.les-top .ib').click(); return true; }
  if ($('#studio').classList.contains('on')) { if (Float.active) { Float.cancel(); return true; } goHome(); return true; }
  if (homeTab !== 'gallery') { showHome('gallery'); return true; }
  return false;
};
window.__pause = () => { saveDoc(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) saveDoc(); });

function boot() {
  const home = $('#home');
  home.append(h('header', { class: 'home-h' }, h('div', { class: 'logo' }, h('span', { class: 'mark', html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19L11.4 5.6q.6-1.2 1.2 0L18 19M8.4 14h7.2"/></svg>' }), h('b', null, 'Atelier')),
    h('div', { class: 'tabs' }, h('button', { 'data-t': 'gallery', onclick: () => showHome('gallery'), html: icon('gallery', 18) + '<span>Gallery</span>' }), h('button', { 'data-t': 'academy', onclick: () => showHome('academy'), html: icon('book', 18) + '<span>Academy</span>' })),
    h('span', { class: 'sp' }), ib('settings', 'Settings', settingsDialog)), h('div', { id: 'homeBody' }));
  buildStudio();
  V.canvas = $('#view'); V.ctx = V.canvas.getContext('2d'); V.ui = $('#ui'); V.uictx = V.ui.getContext('2d');
  initInput(); window.addEventListener('resize', () => { if ($('#studio').classList.contains('on')) { resizeView(); } });
  S.brush = Object.assign(S.brush, LS.get('brush', {})); for (const k in S.brush) if (!BRUSH[S.brush[k]]) S.brush[k] = { paint: 'hb_pencil', smudge: 'smooth_blender', erase: 'hard_eraser' }[k];
  showHome('gallery'); loop(); UPD.whatsNew(); setTimeout(() => UPD.check(false), 2500);
  if (!LS.get('welcomed', false)) { LS.set('welcomed', true); setTimeout(welcome, 600); }
}
async function settingsDialog() { await dialog({ title: 'Settings', body: prefPanel(), wide: true, buttons: [{ id: 'ok', label: 'Done', primary: true }] }); }
function welcome() {
  dialog({ title: 'Welcome to Atelier ✦', body: h('div', null, h('p', null, 'A professional drawing & animation studio, built for touch and stylus.'), h('ul', { class: 'notes' },
    h('li', null, 'Tap a brush icon twice to open the brush library'), h('li', null, 'Pinch to zoom & rotate · 2-finger tap undo · 3-finger tap redo'), h('li', null, 'Hold at the end of a stroke for a perfect shape'), h('li', null, 'Touch & hold with the brush to pick a colour'), h('li', null, 'Academy: lessons from basics to realistic hands and anatomy'))),
    buttons: [{ id: 'ok', label: 'Start creating', primary: true }] });
}
window.addEventListener('DOMContentLoaded', boot);
