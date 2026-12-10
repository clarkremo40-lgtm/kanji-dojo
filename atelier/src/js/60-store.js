/* ===== Storage (IndexedDB), gallery data, project import/export, updates ===== */
const DB = {
  db: null,
  open() { return this.db ? Promise.resolve(this.db) : new Promise((res, rej) => { const r = indexedDB.open('atelier', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('projects'); d.createObjectStore('layers'); d.createObjectStore('kv'); }; r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); }); },
  async tx(store, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  get(s, k) { return this.tx(s, 'readonly', st => st.get(k)); }, put(s, k, v) { return this.tx(s, 'readwrite', st => st.put(v, k)); }, del(s, k) { return this.tx(s, 'readwrite', st => st.delete(k)); },
  all(s) { return this.tx(s, 'readonly', st => st.getAll()); }, keys(s) { return this.tx(s, 'readonly', st => st.getAllKeys()); }
};
let _save = 0, saving = false;
function scheduleSave() { if (!doc || !S.set.autosave) return; clearTimeout(_save); _save = setTimeout(saveDoc, 2500); }
const userBusy = () => !!(stroke || In.ptr.size || Float.active || Float.prev || Anim.playing);
async function saveDoc(force) {
  if (!doc || saving) { if (saving) scheduleSave(); return; } if (!force && userBusy()) { scheduleSave(); return; }
  saving = true; const d = doc;
  try {
    for (const l of d.layers) if (l.dirty || force) { if (!force && userBusy()) { saving = false; scheduleSave(); return; } l.dirty = false; try { const b = await canvasBlob(l.canvas); await DB.put('layers', d.id + '/' + l.id, b); } catch (e) { l.dirty = true; throw e; } }
    const keys = (await DB.keys('layers')).filter(k => k.startsWith(d.id + '/')), live = new Set(d.layers.map(l => d.id + '/' + l.id));
    for (const k of keys) if (!live.has(k)) await DB.del('layers', k);
    const th = renderFlat(Math.round(d.w * Math.min(1, 360 / Math.max(d.w, d.h))), Math.round(d.h * Math.min(1, 360 / Math.max(d.w, d.h))), { noAnim: false });
    const meta = { id: d.id, name: d.name, w: d.w, h: d.h, bg: d.bg, anim: Object.assign({}, d.anim), guide: d.guide, created: d.created, modified: d.modified, cur: d.cur, layers: d.layers.map(l => l.meta()), thumb: th.toDataURL('image/jpeg', .8), frames: frames().length };
    await DB.put('projects', d.id, meta); d.dirtyMeta = false;
    const ind = $('#saved'); if (ind) { ind.classList.add('on'); setTimeout(() => ind.classList.remove('on'), 900); }
  } catch (e) { console.warn('save failed', e); }
  saving = false;
}
async function loadDoc(id) {
  const m = await DB.get('projects', id); if (!m) return false;
  doc = { id: m.id, name: m.name, w: m.w, h: m.h, layers: [], cur: m.cur, created: m.created, modified: m.modified, bg: m.bg, anim: Object.assign({ on: false, fps: 12, loop: 'loop', onionPrev: 2, onionNext: 1, onionOp: .38, onion: true, frame: 0 }, m.anim), guide: m.guide };
  for (const lm of m.layers) {
    const l = new Layer(m.w, m.h, lm.name); Object.assign(l, lm); l.dirty = false;
    const b = await DB.get('layers', m.id + '/' + lm.id); if (b) { try { const bmp = await createImageBitmap(b); l.ctx.drawImage(bmp, 0, 0); bmp.close && bmp.close(); } catch (e) { const img = await fileImg(b); l.ctx.drawImage(img, 0, 0); } }
    doc.layers.push(l);
  }
  if (!doc.layers.length) doc.layers.push(new Layer(m.w, m.h, 'Layer 1'));
  if (!doc.layers.find(l => l.id === doc.cur)) doc.cur = doc.layers[doc.layers.length - 1].id;
  H.reset(); setupBuffers(); V.fullDirty = true; return true;
}
async function deleteProject(id) { await DB.del('projects', id); for (const k of (await DB.keys('layers')).filter(k => k.startsWith(id + '/'))) await DB.del('layers', k); }
async function duplicateProject(id) {
  const m = await DB.get('projects', id); if (!m) return; const nid = uid(), nm = Object.assign({}, m, { id: nid, name: m.name + ' copy', created: Date.now(), modified: Date.now() });
  for (const l of m.layers) { const b = await DB.get('layers', id + '/' + l.id); if (b) await DB.put('layers', nid + '/' + l.id, b); }
  await DB.put('projects', nid, nm);
}
/* .atelier project files (zip: project.json + layer PNGs) */
async function exportProjectFile() {
  await saveDoc(true); const m = await DB.get('projects', doc.id), files = [{ name: 'project.json', data: new TextEncoder().encode(JSON.stringify(Object.assign({}, m, { thumb: null, format: 'atelier', v: 1 }))) }];
  for (const l of doc.layers) files.push({ name: 'layers/' + l.id + '.png', data: new Uint8Array(await (await canvasBlob(l.canvas)).arrayBuffer()) });
  await saveBlob(makeZip(files), (doc.name || 'project').replace(/[^\w\- ]+/g, '') + '.atelier');
}
async function importProjectFile(file) {
  const z = await readZip(file); if (!z['project.json']) throw new Error('Not an Atelier project');
  const m = JSON.parse(new TextDecoder().decode(z['project.json'])), nid = uid(); m.id = nid; m.modified = Date.now();
  for (const l of m.layers) { const d = z['layers/' + l.id + '.png']; if (d) await DB.put('layers', nid + '/' + l.id, new Blob([d], { type: 'image/png' })); }
  m.thumb = null; await DB.put('projects', nid, m); return nid;
}
/* flat exports */
async function exportImage(type) {
  const name = (doc.name || 'artwork').replace(/[^\w\- ]+/g, '');
  if (type === 'layers') { const files = []; for (let i = 0; i < doc.layers.length; i++) { const l = doc.layers[i]; files.push({ name: `${String(i + 1).padStart(2, '0')}_${l.name.replace(/[^\w\- ]+/g, '')}.png`, data: new Uint8Array(await (await canvasBlob(l.canvas)).arrayBuffer()) }); } return saveBlob(makeZip(files), name + '_layers.zip'); }
  const c = renderFlat(doc.w, doc.h, { paper: type !== 'png-t' });
  if (type === 'jpg') { const j = mk(doc.w, doc.h), x = j.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, doc.w, doc.h); x.drawImage(c, 0, 0); return saveBlob(await canvasBlob(j, 'image/jpeg', .95), name + '.jpg'); }
  return saveBlob(await canvasBlob(c), name + '.png');
}

/* ===== Update system (same idea as Kanji Dojo: version.json on GitHub) ===== */
const UPD = {
  base: 'https://raw.githubusercontent.com/clarkremo40-lgtm/kanji-dojo/main/atelier/',
  info: null,
  async check(manual) {
    try {
      const r = await fetch(this.base + 'version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const v = await r.json(); this.info = v; const nb = window.Android && Android.nativeBuild ? Android.nativeBuild() : 999;
      if (v.native && v.native.build > nb && (v.minNative || 0) > nb) { this.offerNative(v); return; }
      if (v.build > ATELIER_BUILD) { this.offer(v); return; }
      if (v.native && v.native.build > nb && manual) { this.offerNative(v); return; }
      if (manual) toast('You have the latest version ✓ (v' + ATELIER_VERSION + ')');
    } catch (e) { if (manual) toast('Could not check for updates — are you online?'); }
  },
  async offer(v) {
    const notes = h('ul', { class: 'notes' }, (v.notes || []).map(n => h('li', null, n)));
    const r = await dialog({ title: '✨ Update available — v' + v.version, body: h('div', null, h('p', { class: 'muted' }, 'A new version of Atelier is ready. Your artworks stay safe.'), notes), buttons: [{ id: null, label: 'Later' }, { id: 'ok', label: 'Update now', primary: true }] });
    if (r !== 'ok') return; const p = progress('Downloading update…'); p(.3);
    try {
      const html = await (await fetch(this.base + (v.file || 'app.html') + '?t=' + Date.now(), { cache: 'no-store' })).text(); p(.9);
      if (html.indexOf('ATELIER_BUILD') < 0 || html.length < 10000) throw new Error('bad file');
      await saveDoc(true);
      LS.set('justUpdated', v.version);
      if (window.Android && Android.saveUpdate) { if (Android.saveUpdate(html)) Android.reload(); else throw new Error('write failed'); }
      else location.reload();
    } catch (e) { p(-1); toast('Update failed: ' + e.message); }
  },
  async offerNative(v) {
    const r = await dialog({ title: '📦 New app version ' + v.native.version, body: h('div', null, h('p', null, 'This update needs a new APK (new native features). Download and install it — your artworks are kept.'), h('ul', { class: 'notes' }, (v.notes || []).map(n => h('li', null, n)))), buttons: [{ id: null, label: 'Later' }, { id: 'ok', label: 'Download APK', primary: true }] });
    if (r === 'ok') { await saveDoc(true); if (window.Android && Android.downloadApk) Android.downloadApk(v.native.direct || v.native.url); else window.open(v.native.url); }
  },
  whatsNew() { const v = LS.get('justUpdated', null); if (!v) return; LS.set('justUpdated', null); setTimeout(() => dialog({ title: '🎉 Updated to v' + ATELIER_VERSION, body: h('ul', { class: 'notes' }, (window.RELEASE_NOTES || []).map(n => h('li', null, n))), buttons: [{ id: 'ok', label: 'Let’s draw', primary: true }] }), 800); }
};
