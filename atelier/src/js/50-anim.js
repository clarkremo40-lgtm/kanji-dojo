/* ===== Animation: frames, onion skin, playback, GIF/WebM/PNG export ===== */
const Anim = {
  playing: false, raf: 0, idx: 0, t0: 0, dir: 1,
  enable(on) {
    const a = doc.anim; if (a.on === on) return; a.on = on;
    if (on && !frames().length) {
      const l = new Layer(doc.w, doc.h, 'Frame 1'); l.role = 'frame'; doc.layers.push(l); doc.cur = l.id; a.frame = 0;
      toast('Animation on — your existing layers are now the background');
    }
    if (on) setFrame(a.frame); else this.pause();
    doc.dirtyMeta = true; layersChanged(); bus.emit('anim');
  },
  addFrame(dup) {
    const f = frames(), cur = curFrameLayer(); const n = new Layer(doc.w, doc.h, 'Frame ' + (f.length + 1)); n.role = 'frame';
    if (dup && cur) { n.ctx.drawImage(cur.canvas, 0, 0); n.hold = cur.hold; }
    const at = cur ? layerIdx(cur) + 1 : doc.layers.length; doc.layers.splice(at, 0, n);
    const prevF = doc.anim.frame;
    cmd('add frame', () => { doc.layers.splice(doc.layers.indexOf(n), 1); setFrame(prevF); renumber(); layersChanged(); }, () => { doc.layers.splice(at, 0, n); setFrame(frames().indexOf(n)); renumber(); layersChanged(); }, dup ? doc.w * doc.h * 4 : 0);
    renumber(); setFrame(frames().indexOf(n)); layersChanged(); bus.emit('anim');
  },
  delFrame() {
    const f = frames(); if (f.length < 2) return toast('Keep at least one frame');
    const l = curFrameLayer(), i = layerIdx(l), fi = f.indexOf(l); doc.layers.splice(i, 1);
    cmd('del frame', () => { doc.layers.splice(i, 0, l); renumber(); setFrame(fi); layersChanged(); }, () => { doc.layers.splice(doc.layers.indexOf(l), 1); renumber(); setFrame(fi - 1); layersChanged(); }, doc.w * doc.h * 4);
    renumber(); setFrame(Math.max(0, fi - 1)); layersChanged(); bus.emit('anim');
  },
  moveFrame(d) {
    const f = frames(), l = curFrameLayer(), fi = f.indexOf(l), other = f[fi + d]; if (!other) return;
    const i = layerIdx(l), j = layerIdx(other); doc.layers[i] = other; doc.layers[j] = l;
    const swap = () => { const a = layerIdx(l), b = layerIdx(other); doc.layers[a] = other; doc.layers[b] = l; renumber(); setFrame(frames().indexOf(l)); layersChanged(); };
    cmd('move frame', swap, swap); renumber(); setFrame(fi + d); layersChanged(); bus.emit('anim');
  },
  setHold(v) { const l = curFrameLayer(); if (l) { l.hold = clamp(v, 1, 24); doc.dirtyMeta = true; bus.emit('anim'); scheduleSave(); } },
  /* playback */
  seq() { const out = []; frames().forEach(l => { if (l.visible) for (let k = 0; k < l.hold; k++) out.push(l); }); return out; },
  play() {
    const sq = this.seq(); if (sq.length < 2) return toast('Add more frames to play');
    this.playing = true; this.sq = sq; this.idx = 0; this.dir = 1; this.t0 = performance.now(); V.playFrame = sq[0]; V.fullDirty = true; requestRender(); bus.emit('play');
    const tick = (t) => {
      if (!this.playing) return; const fd = 1000 / doc.anim.fps;
      if (t - this.t0 >= fd) {
        this.t0 += fd; if (t - this.t0 > fd * 3) this.t0 = t;
        let n = this.idx + this.dir; const L = this.sq.length;
        if (n >= L || n < 0) { if (doc.anim.loop === 'loop') n = 0; else if (doc.anim.loop === 'ping') { this.dir *= -1; n = this.idx + this.dir; } else { this.pause(); return; } }
        this.idx = clamp(n, 0, L - 1); V.playFrame = this.sq[this.idx]; V.fullDirty = true; requestRender(); bus.emit('playframe', this.idx);
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  pause() { if (!this.playing) return; this.playing = false; cancelAnimationFrame(this.raf); const l = V.playFrame; V.playFrame = null; if (l) setFrame(frames().indexOf(l)); V.fullDirty = true; requestRender(); bus.emit('play'); },
  toggle() { this.playing ? this.pause() : this.play(); }
};
function renumber() { frames().forEach((l, i) => { if (/^Frame \d+$/.test(l.name)) l.name = 'Frame ' + (i + 1); }); }

/* ----- GIF encoder (LZW, per-frame palette) ----- */
function quantize(data) { // popularity quantizer on 5-bit cube -> {pal, idx}
  const n = data.length / 4, hist = new Uint32Array(32768);
  for (let i = 0; i < data.length; i += 4) hist[((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3)]++;
  const bins = []; for (let i = 0; i < 32768; i++) if (hist[i]) bins.push(i); bins.sort((a, b) => hist[b] - hist[a]);
  const pal = []; const MIN = 12 * 12;
  for (const b of bins) { const r = (b >> 10) << 3 | 4, g = ((b >> 5) & 31) << 3 | 4, bl = (b & 31) << 3 | 4; let ok = true; for (const p of pal) { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - bl) ** 2; if (d < MIN && pal.length > 64) { ok = false; break; } } if (ok) pal.push([r, g, bl]); if (pal.length >= 256) break; }
  while (pal.length < 2) pal.push([0, 0, 0]);
  const map = new Int16Array(32768).fill(-1), idx = new Uint8Array(n);
  for (let i = 0, p = 0; p < n; p++, i += 4) { const k = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3); let m = map[k]; if (m < 0) { let best = 1e9; const r = data[i], g = data[i + 1], b = data[i + 2]; for (let j = 0; j < pal.length; j++) { const q = pal[j], d = (q[0] - r) ** 2 + (q[1] - g) ** 2 + (q[2] - b) ** 2; if (d < best) { best = d; m = j; } } map[k] = m; } idx[p] = m; }
  return { pal, idx };
}
function gifEncode(framesData, w, h, delays) {
  const out = []; const B = b => out.push(b & 255), W16 = v => { B(v); B(v >> 8); }, S2 = s => { for (const c of s) B(c.charCodeAt(0)); };
  S2('GIF89a'); W16(w); W16(h); B(0x70); B(0); B(0);
  S2('!\xFF\x0BNETSCAPE2.0'); B(3); B(1); W16(0); B(0);
  framesData.forEach((fd, fi) => {
    const { pal, idx } = quantize(fd); let bits = 1; while ((1 << bits) < pal.length) bits++; bits = Math.max(2, bits); const size = 1 << bits;
    B(0x21); B(0xF9); B(4); B(0x04); W16(delays[fi]); B(0); B(0);
    B(0x2C); W16(0); W16(0); W16(w); W16(h); B(0x80 | (bits - 1));
    for (let i = 0; i < size; i++) { const p = pal[i] || [0, 0, 0]; B(p[0]); B(p[1]); B(p[2]); }
    lzw(idx, bits, B);
  });
  B(0x3B); return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}
function lzw(idx, minBits, B) {
  B(minBits); const clear = 1 << minBits, eoi = clear + 1; let codeSize = minBits + 1, next = eoi + 1; const dict = new Map();
  let cur = 0, nbits = 0; const buf = []; const emit = c => { cur |= c << nbits; nbits += codeSize; while (nbits >= 8) { buf.push(cur & 255); cur >>>= 8; nbits -= 8; } };
  emit(clear); let pre = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = pre * 4096 + k, f = dict.get(key);
    if (f !== undefined) { pre = f; continue; }
    emit(pre); if (next < 4096) { dict.set(key, next++); if (next > (1 << codeSize) && codeSize < 12) codeSize++; } else { emit(clear); dict.clear(); codeSize = minBits + 1; next = eoi + 1; }
    pre = k;
  }
  emit(pre); emit(eoi); if (nbits > 0) buf.push(cur & 255);
  for (let i = 0; i < buf.length; i += 255) { const ch = buf.slice(i, i + 255); B(ch.length); ch.forEach(B); } B(0);
}
async function exportAnim(kind, scale = 1) {
  const f = frames().filter(l => l.visible); if (!f.length) return toast('No frames');
  const w = Math.round(doc.w * scale), hh = Math.round(doc.h * scale), name = (doc.name || 'animation').replace(/[^\w\- ]+/g, '');
  const prog = progress('Rendering ' + kind.toUpperCase() + '…');
  try {
    if (kind === 'gif') {
      const datas = [], delays = []; for (let i = 0; i < f.length; i++) { const c = renderFlat(w, hh, { frameLayer: f[i] }); datas.push(c.getContext('2d').getImageData(0, 0, w, hh).data); delays.push(Math.round(100 / doc.anim.fps * f[i].hold)); prog(i / f.length * .5); await new Promise(r => setTimeout(r, 0)); }
      if (doc.anim.loop === 'ping') for (let i = f.length - 2; i > 0; i--) { datas.push(datas[i]); delays.push(delays[i]); }
      const blob = gifEncode(datas, w, hh, delays); prog(1); await saveBlob(blob, name + '.gif');
    } else if (kind === 'png') {
      const files = []; for (let i = 0; i < f.length; i++) { const c = renderFlat(w, hh, { frameLayer: f[i], paper: doc.bg.visible }); files.push({ name: `${name}_${String(i + 1).padStart(3, '0')}.png`, data: new Uint8Array(await (await canvasBlob(c)).arrayBuffer()) }); prog(i / f.length); }
      await saveBlob(makeZip(files), name + '_frames.zip');
    } else if (kind === 'webm') {
      const c = mk(w - w % 2, hh - hh % 2), x = c.getContext('2d'), stream = c.captureStream(0), track = stream.getVideoTracks()[0];
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
      if (!mime) throw new Error('Video recording not supported on this device — try GIF');
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6 }), chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      const done = new Promise(r => rec.onstop = r); rec.start();
      const seq = []; const loops = Math.max(1, Math.ceil(2 * doc.anim.fps / Math.max(1, f.reduce((a, l) => a + l.hold, 0))));
      for (let L = 0; L < Math.min(loops, 4); L++) f.forEach(l => { for (let k = 0; k < l.hold; k++) seq.push(l); });
      const cache = new Map(); for (const l of f) cache.set(l, renderFlat(c.width, c.height, { frameLayer: l }));
      for (let i = 0; i < seq.length; i++) { x.drawImage(cache.get(seq[i]), 0, 0); track.requestFrame && track.requestFrame(); prog(i / seq.length); await new Promise(r => setTimeout(r, 1000 / doc.anim.fps)); }
      rec.stop(); await done; await saveBlob(new Blob(chunks, { type: 'video/webm' }), name + '.webm');
    }
  } catch (e) { toast('Export failed: ' + e.message, 4000); }
  prog(-1);
}
function progress(label) {
  const bar = h('i'), el = h('div', { class: 'progress' }, h('span', null, label), h('div', { class: 'pbar' }, bar)); $('#modals').append(el); requestAnimationFrame(() => el.classList.add('in'));
  return v => { if (v < 0) { el.classList.remove('in'); setTimeout(() => el.remove(), 300); } else bar.style.width = (v * 100) + '%'; };
}
