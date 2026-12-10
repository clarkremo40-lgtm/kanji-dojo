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
  renderSamples(root);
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
function afterOpen() { document.body.classList.toggle('anim', doc.anim.on); $('#docname').textContent = doc.name; bus.emit('doc'); bus.emit('layers'); syncChip(); syncHist(); Quick.sync(); setTool(['paint', 'smudge', 'erase'].includes(S.tool) ? S.tool : 'paint', false, true); if (doc.anim.on) setFrame(doc.anim.frame || 0); V.fullDirty = true; requestRender();
  if (!LS.get('tourStudio', false) && !Demo.on) setTimeout(() => { if (!Demo.on && $('#studio').classList.contains('on')) studioTour(); }, 700);
}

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
  if (Tour.el) { Tour.stop(false); return true; }
  if (Demo.on) { Demo.stop = true; return true; }
  if ($('#modals .overlay')) { $('#modals .overlay').click(); return true; }
  if (Sheets.cur) { Sheets.close(); return true; }
  if ($('#lesson').classList.contains('on')) { $('.les-top .ib').click(); return true; }
  if ($('#studio').classList.contains('on')) { if (Float.active) { Float.cancel(); return true; } goHome(); return true; }
  if (homeTab !== 'gallery') { showHome('gallery'); return true; }
  return false;
};
window.__pause = () => { saveDoc(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) saveDoc(); });

const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 512 512"> <defs> <radialGradient id="lgbg" cx="0.3" cy="0.22" r="0.95"><stop offset="0" stop-color="#2b2160"/><stop offset="0.55" stop-color="#141127"/><stop offset="1" stop-color="#08070e"/></radialGradient> <linearGradient id="lgink" x1="0.05" y1="0.95" x2="0.95" y2="0.1"><stop offset="0" stop-color="#6a5cff"/><stop offset="0.42" stop-color="#c15cff"/><stop offset="0.7" stop-color="#ff5c8a"/><stop offset="1" stop-color="#ffb35c"/></linearGradient> <linearGradient id="lghl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient> <linearGradient id="lgwood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4efe6"/><stop offset="1" stop-color="#cfc6ff"/></linearGradient> <linearGradient id="lgfer" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa0b8"/><stop offset=".5" stop-color="#f4f6ff"/><stop offset="1" stop-color="#7d829c"/></linearGradient> <clipPath id="lgsq"><rect width="512" height="512" rx="114"/></clipPath> </defs> <g clip-path="url(#lgsq)"> <rect width="512" height="512" fill="url(#lgbg)"/> <path d="M86 404 C 120 392, 150 330, 196 300 C 246 268, 268 330, 318 300 C 356 278, 360 214, 392 176 C 368 226, 372 300, 322 336 C 268 374, 240 318, 196 342 C 154 366, 130 404, 86 404 Z" fill="url(#lgink)"/> <path d="M116 392 C 150 372, 166 330, 200 314 C 240 296, 262 336, 306 316" fill="none" stroke="url(#lghl)" stroke-width="7" stroke-linecap="round"/> <circle cx="118" cy="432" r="9" fill="#7a5cff"/><circle cx="148" cy="446" r="5" fill="#9a5cff" opacity=".9"/> <g transform="rotate(42 392 176)"> <rect x="380" y="-6" width="24" height="116" rx="12" fill="url(#lgwood)"/> <rect x="378" y="106" width="28" height="34" rx="5" fill="url(#lgfer)"/> <path d="M379 140 H405 C 406 168, 400 190, 392 206 C 384 190, 378 168, 379 140 Z" fill="#ffb35c"/> <path d="M384 142 C 384 166, 388 186, 392 200" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/> </g> <path d="M146 150 Q150 178 176 182 Q150 186 146 214 Q142 186 116 182 Q142 178 146 150 Z" fill="#fff"/> <path d="M206 108 Q208 120 220 122 Q208 124 206 136 Q204 124 192 122 Q204 120 206 108 Z" fill="#fff" opacity=".75"/> <rect x="1.5" y="1.5" width="509" height="509" rx="113" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="3"/> </g> </svg> ';
function boot() {
  const home = $('#home');
  home.append(h('header', { class: 'home-h' }, h('div', { class: 'logo' }, h('span', { class: 'mark', html: LOGO_SVG }), h('b', null, 'Atelier')),
    h('div', { class: 'tabs' }, h('button', { 'data-t': 'gallery', onclick: () => showHome('gallery'), html: icon('gallery', 18) + '<span>Gallery</span>' }), h('button', { 'data-t': 'academy', onclick: () => showHome('academy'), html: icon('book', 18) + '<span>Academy</span>' })),
    h('span', { class: 'sp' }), ib('settings', 'Settings', settingsDialog)), h('div', { id: 'homeBody' }));
  buildStudio();
  V.canvas = $('#view'); V.ctx = V.canvas.getContext('2d'); V.ui = $('#ui'); V.uictx = V.ui.getContext('2d');
  initInput(); window.addEventListener('resize', () => { if ($('#studio').classList.contains('on')) { resizeView(); } });
  S.brush = Object.assign(S.brush, LS.get('brush', {})); for (const k in S.brush) if (!BRUSH[S.brush[k]]) S.brush[k] = { paint: 'hb_pencil', smudge: 'smooth_blender', erase: 'hard_eraser' }[k];
  showHome('gallery'); loop(); UPD.whatsNew(); setTimeout(() => UPD.check(false), 2500);
  if (!LS.get('welcomed', false)) { LS.set('welcomed', true); setTimeout(homeTour, 700); }
}
async function settingsDialog() {
  const r = await dialog({ title: 'Settings', body: prefPanel(), wide: true, buttons: [{ id: 'tour', label: 'Replay app tour' }, { id: 'ok', label: 'Done', primary: true }] });
  if (r === 'tour') { if ($('#studio').classList.contains('on')) studioTour(); else homeTour(); }
}
function welcome() {
  dialog({ title: 'Welcome to Atelier ✦', body: h('div', null, h('p', null, 'A professional drawing & animation studio, built for touch and stylus.'), h('ul', { class: 'notes' },
    h('li', null, 'Tap a brush icon twice to open the brush library'), h('li', null, 'Pinch to zoom & rotate · 2-finger tap undo · 3-finger tap redo'), h('li', null, 'Hold at the end of a stroke for a perfect shape'), h('li', null, 'Touch & hold with the brush to pick a colour'), h('li', null, 'Academy: lessons from basics to realistic hands and anatomy'))),
    buttons: [{ id: 'ok', label: 'Start creating', primary: true }] });
}
window.addEventListener('DOMContentLoaded', boot);
