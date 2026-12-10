'use strict';
/* ===== Atelier core: helpers, icons, UI primitives ===== */
const ATELIER_BUILD = 1, ATELIER_VERSION = '1.0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
let _uid = 0;
const uid = () => Date.now().toString(36) + (++_uid).toString(36) + Math.random().toString(36).slice(2, 5);
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function mkr(w, h) { const c = mk(w, h); c._rd = true; return c; }
function cx(c) { return c._rd ? c.getContext('2d', { willReadFrequently: true }) : c.getContext('2d'); }
function rngSeed(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* DOM builder */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(9)) { if (kid == null || kid === false) continue; if (typeof kid === 'string' && kid.startsWith('<svg')) { e.insertAdjacentHTML('beforeend', kid); continue; } e.append(kid.nodeType ? kid : document.createTextNode(kid)); }
  return e;
}

/* colour maths */
function hex2rgb(x) { x = x.replace('#', ''); if (x.length === 3) x = x.split('').map(c => c + c).join(''); const n = parseInt(x, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hh = 0; if (d) { if (mx === r) hh = ((g - b) / d + 6) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; } return [hh, mx ? d / mx : 0, mx]; }
function hsv2rgb(hh, s, v) { hh = ((hh % 360) + 360) % 360; const c = v * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = v - c; let r = 0, g = 0, b = 0; if (hh < 60) [r, g, b] = [c, x, 0]; else if (hh < 120) [r, g, b] = [x, c, 0]; else if (hh < 180) [r, g, b] = [0, c, x]; else if (hh < 240) [r, g, b] = [0, x, c]; else if (hh < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
const hsv2hex = (hh, s, v) => rgb2hex(...hsv2rgb(hh, s, v));
const hex2hsv = x => rgb2hsv(...hex2rgb(x));

/* tiny event bus */
const bus = { m: {}, on(e, f) { (this.m[e] = this.m[e] || []).push(f); }, emit(e, ...a) { (this.m[e] || []).forEach(f => f(...a)); } };

/* persistence of simple settings */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('atl.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('atl.' + k, JSON.stringify(v)); } catch (e) { } }
};

/* ===== Icons (24px stroke icons) ===== */
const IC = {
  gallery: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 4.9 5L21 13l-3 3-1.6-1.6a4 4 0 0 0-5-4.9L8 7.2 3.5 11.7a1.5 1.5 0 0 0 0 2.1l6.7 6.7a1.5 1.5 0 0 0 2.1 0L17 15.8"/><path d="M14 3.5l3.2 3.2"/>',
  magic: '<path d="M4 20L15 9"/><path d="M13 5l1.2-2.2L15.4 5l2.2 1.2-2.2 1.2L14.2 9.6 13 7.4 10.8 6.2z"/><path d="M18.5 12l.8-1.4.8 1.4 1.4.8-1.4.8-.8 1.4-.8-1.4-1.4-.8z"/>',
  select: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="1.6"/>',
  transform: '<path d="M5 5l6 14 2.2-5.8L19 11z"/><path d="M15 15l5 5"/>',
  brush: '<path d="M20.5 3.5c-3 .3-8 4.2-10 8l2.5 2.5c3.8-2 7.700-7 7.500-10.500z"/><path d="M10.200 12.800C8 12.500 6 14 6 16.500c0 1.800-1 3-3 3.500 3 1.500 8 .5 8.800-3.200"/>',
  smudge: '<path d="M9 3.500a1.600 1.600 0 0 1 3.200 0V10l1.100-.600a1.600 1.600 0 0 1 2.200.7l.4.900 1-.3a1.600 1.600 0 0 1 2 1.200l.5 4.200c.3 2.500-1 4.400-3.400 5H11c-1.700 0-2.600-.8-3.600-2.400L4.700 14.800a1.500 1.500 0 0 1 2.400-1.800L9 14.800z"/>',
  eraser: '<path d="M20 20H9L3.700 14.700a2 2 0 0 1 0-2.800L12 3.600a2 2 0 0 1 2.800 0l5.500 5.500a2 2 0 0 1 0 2.800L13 19"/><path d="M7 11l7 7"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.500l9 5 9-5"/><path d="M3 17l9 5 9-5" opacity=".6"/>',
  color: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18" opacity=".0"/><path d="M12 3a9 9 0 0 1 0 18" fill="currentColor" opacity=".35"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H11"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.500a5.500 5.500 0 0 0 0 11H13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  eye: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.600 5.100A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3.200 4.100M6.300 6.300A17 17 0 0 0 2 12s3.500 7 10 7c1.600 0 3-.4 4.300-1"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.500-2"/>',
  merge: '<path d="M6 3v6a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3M12 15v6M9 18l3 3 3-3"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  play: '<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>', pause: '<rect x="6" y="4.500" width="4" height="15" rx="1" fill="currentColor"/><rect x="14" y="4.500" width="4" height="15" rx="1" fill="currentColor"/>',
  prev: '<path d="M6 5v14M8 12l10-6.500v13z" fill="currentColor"/>', next: '<path d="M18 5v14M16 12L6 5.500v13z" fill="currentColor"/>',
  loop: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  onion: '<path d="M12 3c3 4 7 6 7 11a7 7 0 0 1-14 0c0-5 4-7 7-11z"/><path d="M12 8c1.500 2.500 3 4 3 6.500" opacity=".6"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.800"/><path d="M21 16l-5-5-9 9"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.100a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-1.800-.3 1.700 1.700 0 0 0-1 1.500V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-1-1.500 1.700 1.700 0 0 0-1.800.3l-.1.100a2 2 0 1 1-2.800-2.800l.1-.1a1.700 1.700 0 0 0 .3-1.800 1.700 1.700 0 0 0-1.500-1H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.500-1 1.700 1.700 0 0 0-.3-1.800l-.1-.1a2 2 0 1 1 2.800-2.800l.1.100a1.700 1.700 0 0 0 1.800.3h0a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 1 1.500h0a1.700 1.700 0 0 0 1.800-.3l.1-.1a2 2 0 1 1 2.800 2.800l-.1.100a1.700 1.700 0 0 0-.3 1.800v0a1.700 1.700 0 0 0 1.500 1H21a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/>',
  book: '<path d="M4 4.500A2.500 2.500 0 0 1 6.500 2H20v17H6.500A2.500 2.500 0 0 0 4 21.500z"/><path d="M4 21.500A2.500 2.500 0 0 0 6.500 24H20" opacity="0"/><path d="M8 7h8M8 11h6"/>',
  flip: '<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M8 7L3 12l5 5zM16 7l5 5-5 5z"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-3-6.700L21 8"/><path d="M21 3v5h-5"/>',
  grid: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',
  sym: '<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M9 6L4 17h5zM15 6l5 11h-5z"/>',
  drop: '<path d="M12 3c3.500 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2.500-6.500 6-11z"/>',
  picker: '<path d="M20.500 3.500a2.500 2.500 0 0 0-3.500 0l-3 3-1.500-1.500-2 2 1.500 1.500L3.500 15.500 3 20l4.500-.5 7-7 1.500 1.500 2-2-1.500-1.500 3-3a2.500 2.500 0 0 0 0-3.500z"/>',
  bucket: '<path d="M5 11l7-7 8 8-7 7a2 2 0 0 1-2.800 0L5 13.800a2 2 0 0 1 0-2.800z"/><path d="M12 4L8 8"/><path d="M20 17c0 1.500-1 2.500-1 2.500s-1-1-1-2.500a1 1 0 0 1 2 0z" fill="currentColor"/>',
  gradient: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18" opacity=".35"/><path d="M7 17L17 7"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  lasso: '<path d="M12 4c5 0 9 2 9 5s-4 5-9 5-9-2-9-5 4-5 9-5z"/><path d="M8 14c-1 3 0 5 2 6" /><circle cx="12" cy="20" r="1.500"/>',
  wand: '<path d="M4 20L16 8"/><path d="M15 3v3M21 9h-3M18.500 4.500l-2 2M5 5l1.500 1.500M9 3v2M3 9h2" />',
  rect: '<rect x="4" y="5" width="16" height="14" rx="1.500" stroke-dasharray="3 2.500"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7" stroke-dasharray="3 2.500"/>',
  star: '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z"/>',
  fire: '<path d="M12 22c4 0 7-2.700 7-6.500 0-3-2-5-3-7-.7 1.500-1.500 2.300-2.500 2.500C14 8 12.500 5 10 2 10 6 5 8.500 5 15.500 5 19.500 8 22 12 22z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  more: '<circle cx="5" cy="12" r="1.500" fill="currentColor"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/><circle cx="19" cy="12" r="1.500" fill="currentColor"/>',
  ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M8 12l2 2M11 9l2 2M14 6l2 2"/>',
  perspective: '<path d="M2 12h20M12 12L4 4M12 12l8-8M12 12L4 20M12 12l8 8"/>',
  window: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="11" y="10" width="8" height="7" rx="1" fill="currentColor" opacity=".3"/>',
  trace: '<path d="M4 20c2-6 5-9 8-9s2 4 5 4 3-6 3-10"/><circle cx="4" cy="20" r="1.200" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>',
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  mirror: '<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M7 7L3 12l4 5V7zM17 7l4 5-4 5V7z"/>',
  contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  frame: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v16" opacity=".35"/>',
  liquify: '<path d="M3 9c3-4 6 4 9 0s6 4 9 0M3 15c3-4 6 4 9 0s6 4 9 0"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
  hand: '<path d="M8 13V5.500a1.500 1.500 0 0 1 3 0V11M11 10V4a1.500 1.500 0 0 1 3 0v6M14 10V5.500a1.500 1.500 0 0 1 3 0V13M17 9a1.500 1.500 0 0 1 3 0v6c0 4-3 7-7 7-3 0-4.500-1.500-6-4l-3-5a1.500 1.500 0 0 1 2.500-1.500L8 14"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  sparkle: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M19 17l.7 1.800L21.500 19.500l-1.800.7L19 22l-.7-1.800-1.800-.7 1.800-.7z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.200" fill="currentColor"/>',
  fit: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>',
  share: '<circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="6" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="M8.200 11l7.600-4M8.200 13l7.600 4"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18c1.500 0 2-1 1.500-2.200-.5-1.300.3-2.300 1.700-2.300H17a4 4 0 0 0 4-4c0-5-4-9.500-9-9.500z"/><circle cx="7.500" cy="11" r="1.100" fill="currentColor"/><circle cx="10" cy="7" r="1.100" fill="currentColor"/><circle cx="15" cy="7.500" r="1.100" fill="currentColor"/>'
};
function icon(n, s = 22, extra = '') { return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${IC[n] || ''}</svg>`; }
function ib(n, title, onclick, cls = '') { const b = h('button', { class: 'ib ' + cls, title, 'aria-label': title, html: icon(n) }); if (onclick) b.addEventListener('click', onclick); return b; }

/* ===== UI primitives ===== */
function toast(msg, ms = 2200) {
  const t = h('div', { class: 'toast' }, msg); $('#toasts').append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, ms);
}
function haptic(ms = 8) { try { if (window.Android && Android.haptic) Android.haptic(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

/* modal dialog: returns promise of button id */
function dialog({ title, body, buttons = [{ id: 'ok', label: 'OK', primary: true }], wide = false }) {
  return new Promise(res => {
    const close = id => { ov.classList.remove('in'); setTimeout(() => ov.remove(), 220); res(id); };
    const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) close(null); } },
      h('div', { class: 'dlg' + (wide ? ' wide' : '') },
        title ? h('h3', null, title) : null,
        h('div', { class: 'dlg-body' }, body),
        h('div', { class: 'dlg-btns' }, buttons.map(b => h('button', { class: 'btn ' + (b.primary ? 'primary' : '') + (b.danger ? ' danger' : ''), onclick: () => close(b.id) }, b.label)))));
    $('#modals').append(ov); requestAnimationFrame(() => ov.classList.add('in'));
  });
}
async function ask(title, text, okLabel = 'OK', danger = false) { return (await dialog({ title, body: h('p', null, text), buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: okLabel, primary: true, danger }] })) === 'ok'; }
async function prompt2(title, value = '', ph = '') {
  const inp = h('input', { class: 'inp', value, placeholder: ph, type: 'text' });
  const r = await dialog({ title, body: inp, buttons: [{ id: null, label: 'Cancel' }, { id: 'ok', label: 'OK', primary: true }] });
  return r === 'ok' ? inp.value : null;
}

/* labelled horizontal slider */
function hs(label, min, max, step, val, cb, fmt) {
  const out = h('span', { class: 'val' }, fmt ? fmt(val) : val);
  const inp = h('input', { type: 'range', min, max, step, value: val });
  const upd = () => { const v = parseFloat(inp.value); out.textContent = fmt ? fmt(v) : v; inp.style.setProperty('--p', ((v - min) / (max - min) * 100) + '%'); };
  inp.addEventListener('input', () => { upd(); cb(parseFloat(inp.value)); });
  upd();
  const row = h('label', { class: 'hs' }, h('span', { class: 'lbl' }, label), inp, out);
  row.set = v => { inp.value = v; upd(); };
  return row;
}
function seg(options, val, cb, cls = '') {
  const wrap = h('div', { class: 'seg ' + cls });
  options.forEach(o => {
    const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o;
    const b = h('button', { class: v === val ? 'on' : '', onclick: () => { $$('button', wrap).forEach(x => x.classList.remove('on')); b.classList.add('on'); cb(v); } }, typeof l === 'string' && l.startsWith('<') ? '' : l);
    if (typeof l === 'string' && l.startsWith('<')) b.innerHTML = l;
    wrap.append(b);
  });
  return wrap;
}
function toggle(label, val, cb) {
  const sw = h('button', { class: 'sw' + (val ? ' on' : ''), role: 'switch' }, h('i'));
  sw.addEventListener('click', () => { const v = !sw.classList.contains('on'); sw.classList.toggle('on', v); cb(v); });
  return h('div', { class: 'row' }, h('span', { class: 'lbl' }, label), sw);
}

/* sheet (floating panel) manager */
const Sheets = {
  cur: null,
  open(id, title, build, opts = {}) {
    if (this.cur && this.cur.id === id) { this.close(); return null; }
    this.close();
    const body = h('div', { class: 'sheet-body' });
    const el = h('div', { class: 'sheet ' + (opts.cls || ''), 'data-id': id },
      h('div', { class: 'sheet-h' }, h('span', { class: 'grab' }), h('b', null, title), opts.actions || null, ib('close', 'Close', () => this.close(), 'sm')), body);
    $('#sheets').append(el); this.cur = { id, el, body, opts };
    build(body, el); requestAnimationFrame(() => el.classList.add('in'));
    return body;
  },
  close() { if (!this.cur) return; const c = this.cur; this.cur = null; c.el.classList.remove('in'); setTimeout(() => c.el.remove(), 200); if (c.opts.onclose) c.opts.onclose(); },
  refresh() { if (this.cur && this.cur.opts.rebuild) { this.cur.body.innerHTML = ''; this.cur.opts.rebuild(this.cur.body); } }
};

/* generic drag helper */
function drag(el, { start, move, end }) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId);
    const r = start && start(e);
    if (r === false) return;
    const mv = ev => move && move(ev), up = ev => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); end && end(ev); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
}

/* downloads / saving to device */
async function saveBlob(blob, name) {
  if (window.Android && Android.saveBegin) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    if (!Android.saveBegin(name, blob.type || 'application/octet-stream')) return false;
    const CH = 3 * 65536;
    for (let i = 0; i < buf.length; i += CH) {
      let s = ''; const sub = buf.subarray(i, i + CH); for (let j = 0; j < sub.length; j += 8192) s += String.fromCharCode.apply(null, sub.subarray(j, j + 8192));
      if (!Android.saveChunk(btoa(s))) return false;
    }
    return Android.saveEnd();
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); toast('Saved ' + name); return true;
}
function canvasBlob(c, type = 'image/png', q = .92) { return new Promise(r => c.toBlob(r, type, q)); }
function pickFile(accept, multiple = false) {
  return new Promise(res => {
    const i = h('input', { type: 'file', accept, multiple: multiple ? '' : null, style: 'position:fixed;left:-999px' });
    i.onchange = () => { res(Array.from(i.files)); i.remove(); }; i.addEventListener('cancel', () => res([]));
    document.body.append(i); i.click();
  });
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function fileImg(file) { const u = URL.createObjectURL(file); try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } }
function svgImg(svg) { return loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); }

/* CRC32 + ZIP (store) */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = ~0; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
function makeZip(files) { // files: [{name, data:Uint8Array}]
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = CRC(f.data), sz = f.data.length;
    const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
    parts.push(lh.buffer, nm, f.data);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    cen.push(ch.buffer, nm); off += 30 + nm.length + sz;
  }
  let cs = 0; cen.forEach(b => cs += b.byteLength || b.length);
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, end.buffer], { type: 'application/zip' });
}
async function readZip(blob) { // supports stored & deflate via DecompressionStream
  const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer), out = {};
  let e = buf.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl));
    const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true); let data = buf.subarray(ds, ds + csz);
    if (meth === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    out[name] = data; p += 46 + nl + el + cl;
  }
  return out;
}
