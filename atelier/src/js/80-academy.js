/* ===== Academy: drawing lessons with illustrated diagrams ===== */
const INK = '#2b2836', ACC = '#7c5cff', ACC2 = '#e2466f', ACC3 = '#e8902e', SOFT = '#cfc8bd';
const svg = (inner, w = 600, hh = 340) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}" font-family="Helvetica,Arial,sans-serif"><defs><radialGradient id="gS" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#e6e0d6"/><stop offset=".62" stop-color="#8f877c"/><stop offset=".8" stop-color="#4b4540"/><stop offset="1" stop-color="#6e665e"/></radialGradient><linearGradient id="gC" x1="0" x2="1"><stop offset="0" stop-color="#ece6dc"/><stop offset=".35" stop-color="#cfc7bb"/><stop offset=".72" stop-color="#4f4943"/><stop offset=".88" stop-color="#3d3833"/><stop offset="1" stop-color="#6a625a"/></linearGradient><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${ACC2}"/></marker></defs>${inner}</svg>`;
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 13}" fill="${o.c || INK}" text-anchor="${o.a || 'middle'}" font-weight="${o.w || 600}">${s}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.c || INK}" stroke-width="${o.w || 2}" ${o.d ? `stroke-dasharray="${o.d}"` : ''} stroke-linecap="round" ${o.m ? 'marker-end="url(#ar)"' : ''}/>`;
const C = (x, y, r, o = {}) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.f || 'none'}" stroke="${o.c || INK}" stroke-width="${o.w == null ? 2 : o.w}" ${o.d ? `stroke-dasharray="${o.d}"` : ''}/>`;
const E = (x, y, rx, ry, o = {}) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${o.f || 'none'}" stroke="${o.c || INK}" stroke-width="${o.w == null ? 2 : o.w}" ${o.r ? `transform="rotate(${o.r} ${x} ${y})"` : ''} ${o.d ? `stroke-dasharray="${o.d}"` : ''}/>`;
const P = (d, o = {}) => `<path d="${d}" fill="${o.f || 'none'}" stroke="${o.c || INK}" stroke-width="${o.w == null ? 2 : o.w}" stroke-linecap="round" stroke-linejoin="round" ${o.d ? `stroke-dasharray="${o.d}"` : ''} ${o.o ? `opacity="${o.o}"` : ''}/>`;
const R = (x, y, w, hh, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${o.rx || 0}" fill="${o.f || 'none'}" stroke="${o.c || INK}" stroke-width="${o.w == null ? 2 : o.w}" ${o.r ? `transform="rotate(${o.r} ${x + w / 2} ${y + hh / 2})"` : ''}/>`;

function handSvg(x, y, s, o = {}) { // stylised construction hand (palm + finger segments)
  const fl = [.92, 1, .93, .74], seg = [.45, .3, .25], out = [];
  out.push(R(x - 60 * s, y, 120 * s, 115 * s, { rx: 22 * s, w: 2.2, f: o.fill || 'none' }));
  const kn = [[-45, 2], [-15, -6], [15, -3], [43, 6]];
  kn.forEach(([dx, dy], i) => {
    let cx = x + dx * s, cy = y + dy * s; const len = 118 * s * fl[i];
    seg.forEach((k, j) => { const hh = len * k, w = (26 - j * 3) * s * (i === 3 ? .82 : 1); out.push(R(cx - w / 2, cy - hh, w, hh, { rx: w / 2.4, w: 1.8 })); if (o.joints) out.push(C(cx, cy, 3 * s, { f: ACC2, w: 0 })); cy -= hh; });
  });
  out.push(P(`M${x - 58 * s} ${y + 70 * s} Q${x - 105 * s} ${y + 40 * s} ${x - 112 * s} ${y - 10 * s}`, { w: 26 * s, c: o.fill ? '#e9d2bf' : SOFT, o: .9 }));
  out.push(P(`M${x - 58 * s} ${y + 70 * s} Q${x - 105 * s} ${y + 40 * s} ${x - 112 * s} ${y - 10 * s}`, { w: 2 }));
  if (o.arc) out.push(P(`M${x - 50 * s} ${y + 4 * s} Q${x} ${y - 18 * s} ${x + 50 * s} ${y + 8 * s}`, { c: ACC, w: 2.5, d: '6 5' }));
  return out.join('');
}
const FIG = {
  lineweight: () => svg(`${P('M40 90 C140 20 220 160 320 80 S500 40 560 90', { w: 2 })}${T(300, 130, 'Uniform weight: flat, mechanical', { fs: 13, c: '#777' })}${P('M40 210 C140 140 220 280 320 200 S500 160 560 210', { w: 6, c: INK })}${P('M40 212 C140 142 220 282 320 202', { w: 1.2, c: '#f6f3ec' })}${T(300, 262, 'Varied weight: thick in shadow & overlaps, thin toward light', { fs: 13 })}${C(520, 290, 16, { f: '#ffd36b', w: 0 })}${T(520, 325, 'light', { fs: 11, c: '#a07a1b' })}`),
  forms: () => svg(`${C(90, 110, 48)}${T(90, 190, 'circle', { fs: 12, c: '#888' })}${C(90, 260, 48, { f: 'url(#gS)', w: 0 })}${T(90, 330, 'sphere', { fs: 12 })}
    ${R(196, 64, 92, 92)}${T(242, 190, 'square', { fs: 12, c: '#888' })}${P('M200 232 L250 212 L300 232 L250 252 Z', { f: '#eee7dc' })}${P('M200 232 L200 292 L250 312 L250 252 Z', { f: '#bcb3a6' })}${P('M250 252 L300 232 L300 292 L250 312 Z', { f: '#6a625a' })}${T(250, 332, 'cube', { fs: 12 })}
    ${P('M380 154 L430 64 L480 154 Z')}${T(430, 190, 'triangle', { fs: 12, c: '#888' })}${P('M380 300 L430 212 L480 300', { f: 'url(#gC)' })}${E(430, 300, 50, 12, { f: '#5a534c' })}${T(430, 332, 'cone', { fs: 12 })}
    ${R(520, 210, 60, 90, { f: 'url(#gC)', w: 0 })}${E(550, 210, 30, 9, { f: '#efe9df' })}${E(550, 300, 30, 9, { f: 'none' })}${T(550, 332, 'cylinder', { fs: 12 })}${L(330, 110, 360, 110, { m: 1, c: ACC2 })}`),
  persp1: () => svg(`${L(0, 130, 600, 130, { c: ACC, w: 1.5 })}${T(560, 122, 'horizon', { fs: 11, c: ACC })}${C(300, 130, 5, { f: ACC2, w: 0 })}${T(300, 118, 'VP', { fs: 11, c: ACC2 })}
    ${R(110, 190, 120, 100, { f: '#e9e2d6' })}${P('M110 190 L300 130 M230 190 L300 130 M230 290 L300 130', { w: 1, d: '4 4', c: '#999' })}${P('M110 190 L170 171 L263 171 L230 190 Z', { f: '#f7f2ea' })}${P('M230 190 L263 171 L263 245 L230 290 Z', { f: '#b6ad9f' })}
    ${R(370, 30, 110, 70, { f: '#e9e2d6' })}${P('M370 100 L300 130 M480 100 L300 130 M480 30 L300 130', { w: 1, d: '4 4', c: '#999' })}${P('M370 100 L337 114 L425 114 L480 100 Z', { f: '#8c8377' })}`),
  persp2: () => svg(`${L(0, 120, 600, 120, { c: ACC, w: 1.5 })}${C(30, 120, 5, { f: ACC2, w: 0 })}${C(570, 120, 5, { f: ACC2, w: 0 })}${T(30, 108, 'VP1', { fs: 11, c: ACC2 })}${T(570, 108, 'VP2', { fs: 11, c: ACC2 })}
    ${P('M300 170 L30 120 M300 170 L570 120 M300 300 L30 120 M300 300 L570 120', { w: 1, d: '4 4', c: '#aaa' })}
    ${P('M300 170 L190 150 L190 250 L300 300 Z', { f: '#d9d1c4' })}${P('M300 170 L430 146 L430 245 L300 300 Z', { f: '#8f877c' })}${P('M300 170 L190 150 L318 134 L430 146 Z', { f: '#f4efe7' })}${L(300, 170, 300, 300, { w: 2.5 })}${T(300, 330, 'Verticals stay vertical; every other edge runs to a vanishing point', { fs: 12 })}`),
  valuescale: () => { let s = ''; for (let i = 0; i < 9; i++) { const v = Math.round(255 - i * 30); s += R(40 + i * 58, 80, 58, 110, { f: `rgb(${v},${v},${v})`, w: 0 }) + T(69 + i * 58, 215, i + 1, { fs: 12 }); } return svg(s + T(300, 60, '9-step value scale — paper white → darkest dark', { fs: 14 }) + T(300, 260, 'Squint at your reference: group values into 3–5 big families first', { fs: 13, c: '#555' }) + R(40, 80, 522, 110, { w: 1.5 })); },
  lightfamily: () => svg(`${E(300, 288, 150, 26, { f: '#bdb5a9', w: 0 })}${E(332, 284, 108, 18, { f: '#4a443e', w: 0 })}${C(270, 170, 112, { f: 'url(#gS)', w: 0 })}${C(214, 116, 6, { f: '#fff', w: 0 })}
    ${L(214, 116, 70, 60, { w: 1.2, c: ACC2 })}${T(60, 52, 'highlight', { a: 'end', fs: 12 })}${L(240, 150, 90, 120, { w: 1.2, c: ACC2 })}${T(84, 124, 'light', { a: 'end', fs: 12 })}${L(282, 190, 100, 210, { w: 1.2, c: ACC2 })}${T(96, 214, 'halftone', { a: 'end', fs: 12 })}
    ${L(338, 222, 520, 120, { w: 1.2, c: ACC2 })}${T(526, 116, 'core shadow', { a: 'start', fs: 12 })}${L(370, 210, 520, 190, { w: 1.2, c: ACC2 })}${T(526, 194, 'reflected light', { a: 'start', fs: 12 })}${L(380, 288, 520, 262, { w: 1.2, c: ACC2 })}${T(526, 266, 'cast shadow', { a: 'start', fs: 12 })}${L(312, 280, 300, 330, { w: 1.2, c: ACC2 })}${T(300, 336, 'occlusion (darkest contact)', { fs: 11 })}${C(60, 20, 12, { f: '#ffd36b', w: 0 })}`),
  shadedforms: () => svg(`${C(110, 170, 80, { f: 'url(#gS)', w: 0 })}${E(140, 262, 80, 14, { f: '#5a544e', w: 0, o: .7 })}
    ${R(250, 110, 100, 150, { f: 'url(#gC)', w: 0 })}${E(300, 110, 50, 14, { f: '#f2ede4' })}${E(300, 260, 50, 14, { f: 'none', w: 0 })}
    ${P('M420 140 L480 110 L560 140 L500 170 Z', { f: '#f4efe7' })}${P('M420 140 L420 230 L500 262 L500 170 Z', { f: '#c3baad' })}${P('M500 170 L560 140 L560 230 L500 262 Z', { f: '#5e5750' })}${T(300, 318, 'Sphere: gradual turn · Cylinder: bands follow the axis · Cube: one value per plane', { fs: 12 })}`),
  hatching: () => { let s = ''; const box = (x, lbl, inner) => R(x, 60, 120, 120, { w: 1.4, rx: 6 }) + inner + T(x + 60, 205, lbl, { fs: 12 });
    let h1 = ''; for (let i = 0; i < 14; i++) h1 += L(30 + i * 8, 170, 50 + i * 8, 70, { w: 1.3 });
    let h2 = h1.replace(/x1="(\d+)"/g, (m, a) => m); let h2b = ''; for (let i = 0; i < 14; i++) h2b += L(170 + i * 8, 70, 190 + i * 8, 170, { w: 1.3 }); for (let i = 0; i < 14; i++) h2b += L(170 + i * 8, 170, 190 + i * 8, 70, { w: 1.3 });
    let h3 = ''; const r = rngSeed(4); for (let i = 0; i < 180; i++) { const x = 312 + r() * 116, y = 66 + r() * 108; if (r() < x / 450) h3 += C(x, y, 1.6, { f: INK, w: 0 }); }
    let h4 = ''; for (let i = 0; i < 6; i++) h4 += P(`M${458 + i * 4} ${70 + i * 17} q20 -10 30 5 t30 -2 t30 6 t20 -4`, { w: 1.2 });
    s = box(20, 'Hatching', h1) + box(160, 'Cross-hatching', h2b) + box(300, 'Stippling', h3) + box(440, 'Contour / scribble', h4);
    return svg(s + T(300, 250, 'Build darks by layering marks — keep strokes parallel to the form or plane', { fs: 13 })); },
  edges: () => svg(`${R(50, 70, 140, 140, { f: '#3d3833', w: 0 })}${T(120, 240, 'Hard edge', { fs: 13 })}${T(120, 260, 'planes break, cast shadows near object', { fs: 11, c: '#777' })}
    <defs><linearGradient id="se"><stop offset="0" stop-color="#3d3833"/><stop offset="1" stop-color="#3d3833" stop-opacity="0"/></linearGradient></defs>${R(230, 70, 140, 140, { f: 'url(#se)', w: 0 })}${T(300, 240, 'Soft edge', { fs: 13 })}${T(300, 260, 'round forms, shadows far from object', { fs: 11, c: '#777' })}
    ${R(410, 70, 140, 140, { f: '#3d3833', w: 0 })}${R(480, 70, 70, 140, { f: '#3a3530', w: 0 })}${T(480, 240, 'Lost edge', { fs: 13 })}${T(480, 260, 'same value melts together', { fs: 11, c: '#777' })}`),
  heads8: () => {
    let s = ''; for (let i = 0; i <= 8; i++) s += L(60, 20 + i * 38, 540, 20 + i * 38, { w: 1, c: '#bbb', d: '3 4' }) + T(40, 26 + i * 38, i, { fs: 11, c: '#999' });
    const x = 300, y0 = 20, u = 38;
    s += E(x, y0 + u / 2, 15, 19, { w: 2.2 }) + P(`M${x - 6} ${y0 + u} L${x - 6} ${y0 + u + 8} M${x + 6} ${y0 + u} L${x + 6} ${y0 + u + 8}`);
    s += P(`M${x - 46} ${y0 + u * 1.35} Q${x} ${y0 + u * 1.2} ${x + 46} ${y0 + u * 1.35} L${x + 36} ${y0 + u * 2.6} Q${x + 28} ${y0 + u * 3.2} ${x + 30} ${y0 + u * 3.6} L${x + 40} ${y0 + u * 4} L${x - 40} ${y0 + u * 4} L${x - 30} ${y0 + u * 3.6} Q${x - 28} ${y0 + u * 3.2} ${x - 36} ${y0 + u * 2.6} Z`, { w: 2.2, f: '#eee7dc' });
    s += P(`M${x - 46} ${y0 + u * 1.4} L${x - 58} ${y0 + u * 2.6} L${x - 62} ${y0 + u * 3.9} L${x - 60} ${y0 + u * 4.5}`, { w: 13, c: '#d8cfc2' }) + P(`M${x + 46} ${y0 + u * 1.4} L${x + 58} ${y0 + u * 2.6} L${x + 62} ${y0 + u * 3.9} L${x + 60} ${y0 + u * 4.5}`, { w: 13, c: '#d8cfc2' });
    s += P(`M${x - 24} ${y0 + u * 4} L${x - 26} ${y0 + u * 5.9} L${x - 22} ${y0 + u * 7.8} L${x - 34} ${y0 + u * 8}`, { w: 18, c: '#d8cfc2' }) + P(`M${x + 24} ${y0 + u * 4} L${x + 26} ${y0 + u * 5.9} L${x + 22} ${y0 + u * 7.8} L${x + 34} ${y0 + u * 8}`, { w: 18, c: '#d8cfc2' });
    const tags = [[1, 'chin'], [2, 'nipples'], [3, 'navel'], [4, 'crotch — halfway'], [5, 'mid-thigh / fingertips'], [6, 'below knees'], [7, 'mid-shin'], [8, 'soles']];
    tags.forEach(([i, t]) => s += T(380, y0 + i * u - 4, t, { a: 'start', fs: 11.5, c: ACC }));
    return svg(s, 600, 340);
  },
  gesture: () => svg(`${P('M200 40 C260 120 230 200 300 320', { c: ACC2, w: 4, d: '10 8' })}${T(200, 30, 'line of action', { fs: 12, c: ACC2 })}
    ${C(210, 58, 16)}${P('M216 75 C250 120 250 160 262 200')}${P('M222 90 L180 140 L150 150 M232 92 L276 120 L300 96')}${P('M262 200 L240 260 L250 318 M262 200 L300 252 L340 300')}
    ${P('M420 70 C440 120 470 160 450 220 C430 280 470 300 500 320', { c: ACC, w: 4, d: '10 8' })}${C(420, 62, 15)}${P('M424 78 C446 120 466 170 452 214')}${P('M430 98 L392 130 L378 168 M438 100 L478 118 L512 104')}${P('M452 214 L428 266 L438 320 M452 214 L486 260 L500 318')}${T(300, 336, 'C-curve and S-curve: find the flow first, details later (30–60 s poses)', { fs: 12 })}`),
  mannequin: () => svg(`${E(300, 48, 26, 32)}${L(300, 80, 300, 96)}${E(300, 140, 52, 46, { f: '#ece5da' })}${T(380, 140, 'ribcage (egg)', { a: 'start', fs: 12, c: ACC })}
    ${P('M300 186 C292 200 292 214 300 226', { w: 2, d: '4 4' })}${T(330, 210, 'flexible spine / waist', { a: 'start', fs: 11, c: '#777' })}${P('M262 226 L338 226 L326 272 L274 272 Z', { f: '#d8cfc2' })}${T(380, 252, 'pelvis (box / bowl)', { a: 'start', fs: 12, c: ACC })}
    ${C(246, 104, 9, { f: '#fff' })}${C(354, 104, 9, { f: '#fff' })}${P('M246 104 L224 166 L214 226')}${C(224, 166, 6, { f: '#fff' })}${P('M354 104 L376 166 L386 226')}${C(376, 166, 6, { f: '#fff' })}${C(284, 276, 8, { f: '#fff' })}${C(316, 276, 8, { f: '#fff' })}${P('M284 276 L278 310 M316 276 L322 310')}${T(120, 104, 'ball joints', { a: 'middle', fs: 12, c: ACC2 })}${L(150, 104, 236, 104, { c: ACC2, w: 1 })}`),
  handprop: () => svg(`${handSvg(300, 190, 1, { joints: 1, arc: 1 })}${L(380, 190, 380, 305, { c: ACC, w: 1.5 })}${L(372, 190, 388, 190, { c: ACC, w: 1.5 })}${L(372, 305, 388, 305, { c: ACC, w: 1.5 })}${T(392, 252, 'palm ≈ middle finger', { a: 'start', fs: 12, c: ACC })}
    ${T(300, 330, 'Knuckles form an arc · each finger segment is ~2/3 of the one below', { fs: 12 })}${T(150, 120, 'thumb tip reaches', { fs: 11, c: ACC2 })}${T(150, 135, 'index base knuckle', { fs: 11, c: ACC2 })}`, 600, 340),
  handblocks: () => svg(`${P('M70 300 L70 150 Q70 120 100 120 L190 120 Q220 120 220 150 L220 300', { f: '#efe8dd' })}${P('M70 150 Q20 130 18 80', { w: 26, c: SOFT })}${P('M70 150 Q20 130 18 80')}${T(145, 330, '1. mitten: palm + thumb wedge', { fs: 12 })}
    ${handSvg(420, 175, .9)}${T(420, 330, '2. split into segmented cylinders', { fs: 12 })}${L(240, 200, 300, 200, { m: 1, c: ACC2 })}`),
  finger: () => svg(`${R(120, 140, 360, 60, { rx: 28, f: '#f2e7dc' })}${L(270, 140, 270, 200, { c: '#a79', w: 1.5, d: '4 3' })}${L(380, 140, 380, 200, { c: '#a79', w: 1.5, d: '4 3' })}${R(400, 150, 66, 40, { rx: 16, f: '#fff' })}${T(433, 230, 'nail: 1/2 of tip', { fs: 12 })}
    ${P('M270 140 q6 -10 12 0 M270 200 q6 8 12 0', { w: 1.6, c: '#a87' })}${P('M380 140 q5 -8 10 0', { w: 1.6, c: '#a87' })}${T(195, 120, 'proximal', { fs: 12, c: ACC })}${T(325, 120, 'middle', { fs: 12, c: ACC })}${T(430, 120, 'tip', { fs: 12, c: ACC })}
    ${T(300, 270, 'Top: knuckles are bony & wrinkled. Palm side: soft pads, creases sit BETWEEN the joints', { fs: 12 })}`),
  handposes: () => svg(`${P('M60 290 L70 180 L80 100 L96 98 L100 170 L112 90 L128 92 L126 170 L140 104 L156 108 L150 186 L164 132 L178 138 L168 230 Q160 280 120 300 Z', { f: '#efe4d8' })}${P('M70 220 Q40 190 30 160 L48 150 Q70 180 84 196', { f: '#efe4d8' })}${T(110, 330, 'open', { fs: 12 })}
    ${P('M250 300 L248 200 Q250 160 290 160 L360 164 Q380 170 376 196 L372 236 Q368 280 330 300 Z', { f: '#e8dbcd' })}${P('M262 176 q22 -12 42 0 q22 -12 42 2', { w: 1.6 })}${P('M256 230 q36 -14 74 -4', { w: 1.6 })}${P('M248 236 Q230 200 266 196 L300 210', { f: '#efe4d8' })}${T(310, 330, 'fist: a block with a rounded top', { fs: 12 })}
    ${E(500, 220, 46, 62, { f: '#efe4d8' })}${C(500, 150, 16, { f: '#f4ebe1' })}${C(470, 164, 14, { f: '#f4ebe1' })}${C(528, 162, 14, { f: '#f4ebe1' })}${C(548, 186, 12, { f: '#f4ebe1' })}${T(500, 330, 'foreshortened: overlapping circles', { fs: 12 })}`),
  loomis: () => svg(`${C(250, 150, 100)}${E(312, 150, 36, 94, { c: ACC, w: 1.6 })}${L(150, 150, 350, 150, { c: '#bbb', w: 1, d: '4 4' })}${T(140, 154, 'brow', { a: 'end', fs: 12, c: ACC })}
    ${P('M235 50 Q190 140 206 290 L250 318 Q300 312 330 286 L352 230', { w: 2.2 })}${L(150, 230, 360, 230, { c: '#bbb', w: 1, d: '4 4' })}${T(140, 234, 'nose', { a: 'end', fs: 12, c: ACC })}${L(150, 310, 360, 310, { c: '#bbb', w: 1, d: '4 4' })}${T(140, 314, 'chin', { a: 'end', fs: 12, c: ACC })}${T(140, 74, 'hairline', { a: 'end', fs: 12, c: ACC })}${L(150, 70, 360, 70, { c: '#bbb', w: 1, d: '4 4' })}
    ${T(470, 120, 'Ball + sliced sides', { fs: 13 })}${T(470, 145, '3 equal thirds:', { fs: 12, c: '#666' })}${T(470, 165, 'hairline → brow → nose → chin', { fs: 12, c: '#666' })}${E(312, 168, 12, 22, { c: ACC2, w: 1.5 })}${T(470, 200, 'ear sits behind the', { fs: 12, c: '#666' })}${T(470, 218, 'side plane, brow→nose', { fs: 12, c: '#666' })}`),
  faceprop: () => { let s = E(300, 170, 110, 148, { w: 2.2 }) + L(190, 170, 410, 170, { c: ACC, w: 1, d: '4 4' }) + L(300, 22, 300, 318, { c: '#bbb', w: 1, d: '4 4' });
    for (let i = 0; i < 5; i++) s += R(190 + i * 44, 160, 44, 20, { w: 1, c: '#ccc' });
    s += E(256, 170, 20, 9, { f: '#fff' }) + C(256, 170, 7, { f: INK, w: 0 }) + E(344, 170, 20, 9, { f: '#fff' }) + C(344, 170, 7, { f: INK, w: 0 }) + P('M234 152 q22 -12 44 -2 M322 150 q22 -10 44 2', { w: 3 });
    s += P('M292 176 L284 236 Q300 248 316 236 L308 176', { w: 1.8 }) + P('M266 270 Q300 258 334 270 Q300 290 266 270', { w: 2, f: '#e8b4b0' }) + L(190, 240, 410, 240, { c: '#bbb', w: 1, d: '4 4' });
    s += T(470, 174, 'eyes: halfway', { a: 'start', fs: 12, c: ACC }) + T(470, 244, 'nose base', { a: 'start', fs: 12, c: ACC }) + T(470, 272, 'mouth ≈ 1/3 down', { a: 'start', fs: 12, c: ACC }) + T(470, 140, '5 eye-widths wide', { a: 'start', fs: 12, c: ACC2 });
    return svg(s); },
  eye: () => svg(`${P('M120 170 Q230 70 400 150 Q300 230 120 170 Z', { f: '#fbf8f4', w: 2.5 })}${C(262, 158, 58, { f: '#7a5b3c', w: 0 })}${C(262, 158, 26, { f: '#1d1712', w: 0 })}${C(244, 138, 10, { f: '#fff', w: 0 })}
    <path d="M120 170 Q230 70 400 150 L400 120 L120 120 Z" fill="#f6f3ec"/>${P('M120 170 Q230 70 400 150', { w: 4 })}${P('M128 162 Q230 56 396 134', { w: 1.6, c: '#9b8' })}${P('M140 186 Q260 232 380 162', { w: 1.4, c: '#bba' })}${E(130, 172, 10, 7, { f: '#e9b3a8', w: 1 })}
    ${T(470, 100, 'upper lid casts a shadow on the eyeball', { a: 'start', fs: 11 })}${T(470, 160, 'iris is a disc, partly hidden', { a: 'start', fs: 11 })}${T(470, 200, 'eyeball is a sphere — shade it!', { a: 'start', fs: 11 })}${T(470, 240, 'highlight on the light side', { a: 'start', fs: 11 })}${T(140, 210, 'tear duct', { fs: 11, c: ACC2 })}`),
  nose: () => svg(`${P('M260 50 L240 200 Q232 230 252 240 L348 240 Q368 230 360 200 L340 50', { w: 1.6, c: '#aaa', d: '4 4' })}${P('M260 60 L250 190 L300 214 L350 190 L340 60 Z', { f: '#ece5da' })}${P('M250 190 L300 214 L300 246 L262 236 Z', { f: '#bfb6a9' })}${P('M350 190 L300 214 L300 246 L338 236 Z', { f: '#8d8478' })}
    ${E(272, 234, 14, 8, { f: '#3d3833' })}${E(328, 234, 14, 8, { f: '#3d3833' })}${T(450, 100, 'bridge (front plane)', { a: 'start', fs: 12, c: ACC })}${T(450, 200, 'ball / tip', { a: 'start', fs: 12, c: ACC })}${T(450, 240, 'wings + nostrils', { a: 'start', fs: 12, c: ACC })}${T(300, 300, 'Think in planes, not outlines — the nose is a wedge', { fs: 13 })}`),
  lips: () => svg(`${P('M140 170 Q200 120 270 140 Q300 130 330 140 Q400 120 460 170 Q300 160 140 170 Z', { f: '#c98a87' })}${P('M140 170 Q300 160 460 170 Q380 250 300 250 Q220 250 140 170 Z', { f: '#dfa4a0' })}${P('M140 170 Q300 160 460 170', { w: 3 })}${E(300, 212, 50, 10, { f: '#f2c9c5', w: 0 })}
    ${T(300, 100, 'upper lip faces down → darker', { fs: 12, c: ACC })}${T(300, 285, 'lower lip faces up → lighter, small highlight', { fs: 12, c: ACC })}${T(300, 320, 'The line between the lips is the darkest value', { fs: 12, c: ACC2 })}`),
  ear: () => svg(`${P('M260 60 Q360 40 380 140 Q390 210 330 250 Q300 270 296 300 Q270 316 256 296 Q236 250 250 210', { w: 2.4, f: '#efe3d6' })}${P('M290 90 Q350 80 352 150 Q350 200 314 222', { w: 2 })}${P('M300 150 Q310 130 330 150 Q320 180 300 190', { w: 1.6 })}${T(450, 120, 'C-shaped rim (helix)', { a: 'start', fs: 12, c: ACC })}${T(450, 170, 'Y-shaped inner ridge', { a: 'start', fs: 12, c: ACC })}${T(450, 220, 'tilted back ~15°', { a: 'start', fs: 12, c: ACC })}${L(250, 40, 290, 320, { c: ACC2, w: 1.5, d: '6 5' })}`),
  headturn: () => { let s = ''; [[-50, 100], [0, 300], [50, 500]].forEach(([a, x]) => { s += C(x, 150, 70) + E(x + a * .9, 150, 18 + Math.abs(a) * .2, 66, { c: ACC, w: 1.4 }) + P(`M${x + a * .7 - 30} 120 Q${x + a * .7} 112 ${x + a * .7 + 30} 120`, { w: 2 }) + P(`M${x - 50 + a * .3} 90 Q${x + a * .5} 200 ${x + a * .6} 230 L${x + a * .2 + 30} 240`, { w: 2 }) + L(x + a * .9, 84, x + a * .9, 238, { c: ACC2, w: 1.5, d: '5 4' }); }); return svg(s + T(300, 300, 'The centre line wraps around the ball — features follow it', { fs: 13 })); },
  colorwheel: () => { let s = ''; for (let i = 0; i < 12; i++) { const a0 = i / 12 * TAU - Math.PI / 2, a1 = (i + 1) / 12 * TAU - Math.PI / 2, r1 = 120, r0 = 60; const p = (a, r) => `${200 + Math.cos(a) * r} ${170 + Math.sin(a) * r}`; s += `<path d="M${p(a0, r0)} L${p(a0, r1)} A${r1} ${r1} 0 0 1 ${p(a1, r1)} L${p(a1, r0)} A${r0} ${r0} 0 0 0 ${p(a0, r0)}" fill="hsl(${i * 30},75%,55%)"/>`; }
    s += T(440, 90, 'Hue — the colour family', { a: 'start', fs: 13 }) + T(440, 130, 'Value — light / dark', { a: 'start', fs: 13 }) + T(440, 170, 'Saturation — intensity', { a: 'start', fs: 13 }) + T(440, 210, 'Temperature — warm / cool', { a: 'start', fs: 13 }) + T(440, 260, 'Value does the work,', { a: 'start', fs: 12, c: ACC2 }) + T(440, 278, 'colour gets the credit.', { a: 'start', fs: 12, c: ACC2 });
    return svg(s); },
  temps: () => svg(`<defs><radialGradient id="wl" cx=".35" cy=".3"><stop offset="0" stop-color="#ffe9c7"/><stop offset=".5" stop-color="#e6a36f"/><stop offset=".78" stop-color="#6b4a6e"/><stop offset="1" stop-color="#4a6a8a"/></radialGradient></defs>${C(200, 160, 110, { f: 'url(#wl)', w: 0 })}${T(200, 310, 'warm light → cool shadow', { fs: 13 })}
    <defs><radialGradient id="cl" cx=".35" cy=".3"><stop offset="0" stop-color="#e8f4ff"/><stop offset=".5" stop-color="#7fa6c8"/><stop offset=".78" stop-color="#6e4a3c"/><stop offset="1" stop-color="#a8613f"/></radialGradient></defs>${C(440, 160, 110, { f: 'url(#cl)', w: 0 })}${T(440, 310, 'cool light → warm shadow', { fs: 13 })}`),
  comp: () => svg(`${R(40, 20, 520, 300, { f: '#e9e3d8' })}${L(213, 20, 213, 320, { c: ACC, w: 1, d: '5 5' })}${L(386, 20, 386, 320, { c: ACC, w: 1, d: '5 5' })}${L(40, 120, 560, 120, { c: ACC, w: 1, d: '5 5' })}${L(40, 220, 560, 220, { c: ACC, w: 1, d: '5 5' })}
    ${P('M40 290 Q200 250 386 220', { c: ACC2, w: 3, m: 1 })}${C(386, 220, 22, { f: '#3d3833', w: 0 })}${P('M60 320 L200 160 L300 320', { f: '#cfc6b8', w: 0 })}${T(450, 60, 'focal point on a', { fs: 12 })}${T(450, 78, 'third intersection', { fs: 12 })}${T(150, 300, 'leading line', { fs: 12, c: ACC2 })}`),
  bounce: () => { let s = L(40, 300, 560, 300, { w: 2 }); const xs = [60, 110, 160, 205, 245, 280, 310, 345, 385, 430, 480, 530]; const ys = [60, 70, 105, 160, 230, 296, 230, 175, 140, 125, 140, 175];
    xs.forEach((x, i) => { const sq = i === 5 ? { rx: 26, ry: 13 } : i === 4 || i === 6 ? { rx: 16, ry: 22 } : { rx: 18, ry: 18 }; s += E(x, ys[i] - (i === 5 ? -4 : 0), sq.rx, sq.ry, { f: i === 0 || i === 5 || i === 9 ? '#e2466f' : '#f2c1cd', w: 1.5 }); });
    s += T(300, 30, 'Spacing: close at the top (slow), far apart near the ground (fast)', { fs: 12 }) + T(280, 330, 'squash on contact · stretch when fast', { fs: 12, c: ACC2 }); return svg(s); },
  walk: () => { let s = ''; const pose = (x, l1, l2, a1, a2, lbl, hy = 0) => { const hx = x, y = 80 + hy; s += C(hx, y, 14) + L(hx, y + 14, hx, y + 90) + L(hx, y + 30, hx + a1, y + 80) + L(hx, y + 30, hx + a2, y + 80, { c: '#999' }) + L(hx, y + 90, hx + l1, 250) + L(hx, y + 90, hx + l2, 250, { c: '#999' }) + T(x, 290, lbl, { fs: 12, c: ACC }); };
    pose(90, 40, -40, -24, 24, 'contact'); pose(220, 10, -20, -8, 10, 'down', 10); pose(340, -4, 26, 6, -10, 'passing'); pose(460, -30, 34, 20, -20, 'up', -10);
    s += L(40, 250, 560, 250, { c: '#bbb' }) + T(300, 326, 'Walk cycle key poses — repeat mirrored for the other leg (8–12 frames per step)', { fs: 12 }); return svg(s); },
  folds: () => svg(`${P('M80 60 L200 60 L220 300 L60 300 Z', { f: '#e2dacd' })}${P('M130 60 Q120 180 90 300 M160 60 Q170 180 190 300 M140 140 Q150 220 140 300', { w: 1.6 })}${T(140, 326, 'hanging: pipe folds', { fs: 12 })}
    ${P('M300 80 Q360 60 420 80 L430 290 Q360 310 290 290 Z', { f: '#e2dacd' })}${P('M300 140 Q360 120 428 150 M300 190 Q360 170 430 200 M296 240 Q360 220 430 250', { w: 1.6 })}${T(360, 326, 'compressed: zig-zag', { fs: 12 })}
    ${C(500, 110, 14, { f: '#3d3833' })}${P('M500 110 L470 300 M500 110 L530 300 M500 110 L500 300 M500 110 L480 300 M500 110 L520 300', { w: 1.6 })}${T(500, 326, 'tension: radiates from pull', { fs: 12 })}`),
  torso: () => svg(`${P('M230 40 Q300 30 370 40 L392 80 Q388 150 360 190 L350 260 Q300 280 250 260 L240 190 Q212 150 208 80 Z', { f: '#efe5d9' })}${P('M226 70 Q262 112 298 98 Q336 112 374 70', { w: 2 })}${P('M240 104 Q270 140 300 128 Q330 140 360 104', { w: 1.6, c: '#a99' })}
    ${L(300, 130, 300, 262, { w: 1.4, c: '#a99' })}${[160, 192, 224].map(y => P(`M276 ${y} Q300 ${y + 6} 324 ${y}`, { w: 1.4, c: '#a99' })).join('')}${P('M244 190 Q260 230 262 262 M356 190 Q340 230 338 262', { w: 1.6, c: '#a99' })}
    ${E(206, 70, 30, 24, { f: '#e8dccd' })}${E(394, 70, 30, 24, { f: '#e8dccd' })}${T(150, 66, 'deltoid', { a: 'end', fs: 12, c: ACC })}${T(450, 110, 'pectorals', { a: 'start', fs: 12, c: ACC })}${L(360, 106, 444, 108, { c: ACC, w: 1 })}${T(450, 190, 'rectus abdominis', { a: 'start', fs: 12, c: ACC })}${L(326, 192, 444, 188, { c: ACC, w: 1 })}${T(150, 220, 'obliques', { a: 'end', fs: 12, c: ACC })}${L(156, 216, 248, 214, { c: ACC, w: 1 })}`),
  limbs: () => svg(`${P('M120 40 Q160 50 160 120 Q156 160 140 190 Q150 250 140 310 L100 310 Q96 250 104 190 Q86 150 88 110 Q90 50 120 40', { f: '#efe5d9' })}${T(120, 330, 'arm: straight inner, curved outer', { fs: 11 })}${P('M300 30 Q350 40 352 120 Q344 190 330 220 Q345 270 330 320 L298 320 Q290 270 300 220 Q262 170 262 110 Q262 40 300 30', { f: '#efe5d9' })}
    ${P('M352 120 L340 120', { c: ACC2, w: 2 })}${P('M262 140 L274 140', { c: ACC2, w: 2 })}${T(320, 336, 'leg: high outside curve, low inside curve', { fs: 11 })}${T(480, 120, 'Muscle rhythms', { fs: 13 })}${T(480, 142, 'alternate side to side —', { fs: 12, c: '#666' })}${T(480, 160, 'never mirror both contours', { fs: 12, c: '#666' })}${P('M440 200 Q470 230 450 260 Q430 290 460 320', { c: ACC, w: 3 })}${P('M520 200 Q500 240 520 270 Q540 300 520 320', { c: ACC, w: 3 })}`),
  feet: () => svg(`${P('M80 260 L120 140 Q140 120 160 140 L200 220 L340 236 Q380 240 380 260 Q370 280 300 280 L90 280 Z', { f: '#efe5d9' })}${P('M120 140 L200 220 L340 236', { c: ACC, w: 1.6, d: '5 4' })}${T(230, 310, 'side: a wedge — high inner arch, ball and heel touch the ground', { fs: 12 })}${P('M460 60 L520 60 L540 150 L548 270 Q520 300 480 290 L452 160 Z', { f: '#efe5d9' })}${T(500, 326, 'front: inner ankle higher', { fs: 12 })}${C(452, 166, 6, { f: ACC2, w: 0 })}${C(540, 186, 6, { f: ACC2, w: 0 })}`),
  skin: () => svg(`${R(40, 60, 520, 70, { rx: 14, f: '#f4d3bd', w: 0 })}${R(40, 60, 130, 70, { f: '#fbe6d8', w: 0, rx: 14 })}${R(170, 60, 130, 70, { f: '#e7b08f', w: 0 })}${R(300, 60, 130, 70, { f: '#c77b66', w: 0 })}${R(430, 60, 130, 70, { f: '#7a4a52', w: 0, rx: 14 })}
    ${T(105, 150, 'light (warm-pale)', { fs: 11 })}${T(235, 150, 'halftone (peach)', { fs: 11 })}${T(365, 150, 'terminator (red!)', { fs: 11, c: ACC2 })}${T(495, 150, 'shadow (cool-purple)', { fs: 11 })}
    ${T(300, 210, 'Skin glows red at the light/shadow edge — light scatters under the skin', { fs: 13 })}${T(300, 236, 'Cheeks, nose and ears are redder · forehead is yellower · jaw is cooler', { fs: 12, c: '#666' })}`),
  materials: () => svg(`<defs><linearGradient id="mt" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f8f8f8"/><stop offset=".45" stop-color="#5d6470"/><stop offset=".5" stop-color="#1b1e24"/><stop offset=".8" stop-color="#9aa3ad"/><stop offset="1" stop-color="#d9dee3"/></linearGradient></defs>${C(120, 160, 80, { f: 'url(#mt)', w: 0 })}${T(120, 280, 'chrome: sharp contrast,', { fs: 12 })}${T(120, 296, 'reflects the horizon', { fs: 12 })}
    ${C(300, 160, 80, { f: '#bfe0f2', w: 0 })}${C(300, 160, 80, { c: '#5b8bb0', w: 3 })}${E(270, 120, 20, 34, { f: '#fff', w: 0 })}${E(320, 214, 36, 10, { f: '#2f5d82', w: 0 })}${T(300, 280, 'glass: dark edges,', { fs: 12 })}${T(300, 296, 'bright core, crisp highlight', { fs: 12 })}
    ${C(480, 160, 80, { f: 'url(#gS)', w: 0 })}${T(480, 280, 'matte: soft gradual', { fs: 12 })}${T(480, 296, 'turn, tiny highlight', { fs: 12 })}`),
  timing: () => { let s = L(40, 120, 560, 120, { c: '#bbb' }) + L(40, 240, 560, 240, { c: '#bbb' }); [0, .05, .15, .3, .5, .7, .85, .95, 1].forEach(t => { s += C(60 + t * 480, 120, 10, { f: ACC }); }); [0, .125, .25, .375, .5, .625, .75, .875, 1].forEach(t => s += C(60 + t * 480, 240, 10, { f: '#999' })); s += T(300, 90, 'ease in & ease out (slow – fast – slow): natural', { fs: 12 }) + T(300, 210, 'even spacing: mechanical, robotic', { fs: 12 }) + T(300, 300, 'Same 9 frames — spacing alone changes the feeling', { fs: 13, c: ACC2 }); return svg(s); },
  thumbs: () => { let s = ''; for (let i = 0; i < 3; i++) { const x = 40 + i * 185; s += R(x, 60, 160, 110, { f: '#eee8dd' }); } s += P('M40 150 L200 120 L200 170 L40 170 Z', { f: '#8a8278', w: 0 }) + C(150, 100, 16, { f: '#3d3833', w: 0 }) + R(225, 60, 50, 110, { f: '#3d3833', w: 0 }) + P('M225 140 Q300 120 385 150 L385 170 L225 170 Z', { f: '#8a8278', w: 0 }) + C(470, 120, 40, { f: '#c8c0b4', w: 0 }) + R(410, 60, 160, 40, { f: '#3d3833', w: 0 }) + T(300, 210, 'Thumbnails: tiny, fast, 3 values only. Pick the strongest.', { fs: 13 }); return svg(s); }
};

/* lesson data */
const COURSES = [
  { id: 'found', title: 'Foundations', lvl: 'Beginner', color: '#8b6bff', art: 'forms', desc: 'Confident lines, simple forms, perspective and measuring — the base of every realistic drawing.', lessons: [
    { id: 'f1', t: 'Confident lines', time: '8 min', steps: [
      { h: 'Draw from the shoulder', p: 'Long strokes come from your shoulder and elbow, not your wrist. Hover over the line first ("ghosting"), then commit in one smooth pass. Fast lines are straighter than slow ones.', tip: 'In Atelier, try the Technical Pen with StreamLine around 30% while you train — then lower it as your control improves.' },
      { h: 'Line weight tells a story', fig: 'lineweight', p: 'A line can describe form, light and depth. Make it thicker in shadow, at overlaps and at the bottom of objects; thinner where light hits or edges turn away.' },
      { h: 'Exercise: ellipses & straight lines', p: 'Fill a page with rows of parallel lines, then rows of ellipses of different widths. Keep each ellipse in one stroke and go over each 2–3 times without stopping.', mist: 'Avoid "hairy" lines (many tiny scratchy strokes). One deliberate stroke always reads better — undo and try again instead.' }],
      practice: { t: 'Line drills', d: 'Fill the canvas with ghosted straight lines and ellipses. Use two-finger tap to undo freely.' } },
    { id: 'f2', t: 'Shapes become forms', time: '10 min', steps: [
      { h: 'Everything is made of 4 forms', fig: 'forms', p: 'Sphere, cube, cone and cylinder. A head is a sphere, a torso a box, an arm a cylinder. If you can draw these from any angle, you can construct anything.' },
      { h: 'Think in 3D, not outlines', p: 'Add cross-contour lines (lines that wrap around the surface) to feel the volume. A cylinder needs ellipses at both ends — the one farther from your eye level is rounder.' },
      { h: 'Exercise: form stacking', p: 'Draw 20 random cubes and cylinders in different angles, then combine them into simple objects: a mug, a lamp, a robot.' }],
      practice: { t: 'Form drills', d: 'Trace the forms on the guide layer, then draw new ones beside them freehand.', guide: 'forms' } },
    { id: 'f3', t: 'Perspective essentials', time: '12 min', steps: [
      { h: 'Horizon and vanishing points', fig: 'persp1', p: 'The horizon line is always at your eye level. In one-point perspective all depth lines meet in one vanishing point; objects above the horizon show their bottom, below it their top.' },
      { h: 'Two-point perspective', fig: 'persp2', p: 'Turn the box so a corner faces you: now two sets of edges converge to two points on the horizon. Verticals stay vertical.', tip: 'Turn on Drawing Guide → 2-point, enable “Assisted drawing”, and every stroke snaps toward a vanishing point.' },
      { h: 'Exercise: a street', p: 'Place a 1-point grid and block in a street of boxes (buildings), then add doors and windows that follow the same lines.' }],
      practice: { t: 'Perspective boxes', d: 'Open Drawing Guide (grid icon in the dock) and choose 2-point. Draw 10 boxes above, on, and below the horizon.' } },
    { id: 'f4', t: 'Measuring & proportion', time: '9 min', steps: [
      { h: 'Comparative measuring', p: 'Pick one unit (e.g. the head height) and compare everything to it: “the arm is 3 heads long”. Check angles by comparing to pure vertical and horizontal.' },
      { h: 'Negative space', p: 'Draw the shapes BETWEEN things — the gap between an arm and the body. Your brain has no preconceptions about those shapes, so you copy them more accurately.' },
      { h: 'Check with a mirror', p: 'Flipping the image reveals proportion errors instantly. In Atelier: Actions → Mirror view. Use the grayscale view to judge values.', tip: 'Open your reference in a Reference Window and keep it beside the canvas instead of switching apps.' }],
      practice: { t: 'Copy a still life', d: 'Add a photo in a Reference Window and copy it using one unit of measurement.' } }
  ] },
  { id: 'light', title: 'Light & Realistic Shading', lvl: 'Core', color: '#ffb35c', art: 'lightfamily', desc: 'Understand how light wraps around form so your drawings look solid and real.', lessons: [
    { id: 'l1', t: 'The anatomy of light', time: '10 min', steps: [
      { h: 'Light family vs shadow family', fig: 'lightfamily', p: 'Every lit form splits into two families. LIGHT: highlight, light, halftone. SHADOW: core shadow, reflected light, cast shadow and occlusion. Keep the families separate — reflected light is never as bright as the halftones.' },
      { h: 'Play with the light', demo: 'light', p: 'Move the slider to change the light direction. Watch how the core shadow (terminator) and cast shadow move together.' },
      { h: 'The core shadow', p: 'The darkest part of the form shadow sits where the surface turns away from the light. It defines volume more than anything else — it is softer on round forms and sharp on angular ones.', mist: 'Beginner mistake: making the shadow darkest at the very edge of the object. The edge receives reflected light — the core shadow lies inside.' }],
      practice: { t: 'Shade a sphere', d: 'Trace the circle on the guide and shade it with a 6B Pencil and the Soft Airbrush: light from top-left.', guide: 'lightfamily' } },
    { id: 'l2', t: 'Values first', time: '8 min', steps: [
      { h: 'The value scale', fig: 'valuescale', p: 'Value (light vs dark) matters more than colour or detail. If the values are right, a drawing looks real even if it is loose.' },
      { h: 'Squint & simplify', p: 'Squint at your subject to blur details. Group everything into 3 values first (light, mid, dark), then split each family later.' },
      { h: 'Check in grayscale', p: 'Actions → Grayscale view turns the whole canvas monochrome without changing your painting. Toggle it often.' }],
      practice: { t: 'Value scale', d: 'Paint a 9-step scale from white to black in boxes, using only the Round Brush with pressure.' } },
    { id: 'l3', t: 'Shading the basic forms', time: '10 min', steps: [
      { h: 'Sphere, cylinder, cube', fig: 'shadedforms', p: 'Sphere: gradual turn in every direction. Cylinder: value bands follow the long axis. Cube: one flat value per plane, with hard edges between.' },
      { h: 'Cast shadows', p: 'The cast shadow is darkest and sharpest right where the object touches the ground (occlusion) and becomes softer and lighter as it moves away.' },
      { h: 'Edges', fig: 'edges', p: 'Control edges: hard on angular planes and close cast shadows, soft on round forms, lost where values merge. Variety of edges is what makes a drawing feel realistic.' }],
      practice: { t: 'Three forms', d: 'Trace and shade the sphere, cylinder and cube from the guide.', guide: 'shadedforms' } },
    { id: 'l4', t: 'Mark-making techniques', time: '8 min', steps: [
      { h: 'Hatching, cross-hatching, stippling', fig: 'hatching', p: 'Build tone with repeated marks. Hatch along the plane, cross-hatch to darken, stipple for texture. Keep spacing consistent.' },
      { h: 'Blending digitally', p: 'Use the Smudge tool with the Smooth Blender at low strength, or paint transitions with the Soft Airbrush at 10–20% flow. Over-blending makes things look plastic — keep some texture.', tip: 'Tap the Smudge icon twice to open its brush library. Any brush can smudge — try Grain Blender for pencil work.' }],
      practice: { t: 'Technique swatches', d: 'Make four squares of the same dark value using each technique.' } },
    { id: 'l5', t: 'Realistic rendering workflow', time: '14 min', steps: [
      { h: '1 · Line & block-in', p: 'Sketch on one layer, lower its opacity, then block big shapes with flat mid-tones on a layer below (Fill tool with “Reference” layer is perfect here).' },
      { h: '2 · Shadows with Multiply', p: 'Add a new layer set to Multiply, clip it to your flats (Clipping mask), and paint the shadow shapes in one cool colour. Everything stays editable.' },
      { h: '3 · Light with Overlay / Add', p: 'A clipped Overlay layer warms the lit side. Use an Add (glow) layer sparingly for the brightest highlights.' },
      { h: '4 · Render and refine', p: 'Merge, then render the focal area most: sharpen edges, add texture with Paper Grain, and use Liquify to fix proportions. Leave the rest looser so the eye goes where you want.' }],
      practice: { t: 'Render an apple', d: 'Use the 4-step layer workflow with a reference photo in a Reference Window.' } }
  ] },
  { id: 'anat', title: 'Figure Anatomy', lvl: 'Intermediate', color: '#ff5c8a', art: 'heads8', desc: 'Proportions, gesture, skeleton and muscles — draw believable bodies from imagination.', lessons: [
    { id: 'a1', t: 'Proportions: the 8-head figure', time: '10 min', steps: [
      { h: 'The head as a unit', fig: 'heads8', p: 'An idealised adult is about 8 heads tall (realistic: 7–7.5). Landmarks: chin 1, nipples 2, navel 3, crotch 4 (the halfway point), fingertips ~5, knees just under 6, feet 8.' },
      { h: 'Widths', p: 'Shoulders are about 2 head-widths for men and ~1.5–1.75 for women; hips are wider than the shoulders on most women. Elbows sit at the waist; wrists at the crotch.' }],
      practice: { t: 'Proportion figure', d: 'Trace the 8-head chart, then draw a standing figure beside it using the same divisions.', guide: 'heads8' } },
    { id: 'a2', t: 'Gesture & line of action', time: '9 min', steps: [
      { h: 'Find the flow', fig: 'gesture', p: 'Gesture is the energy of the pose. Start with one curved line through the whole body — a C or S curve — then hang the head, ribcage and pelvis on it.' },
      { h: 'Timed gesture practice', p: 'Do 30-second and 1-minute poses. Speed forces you to capture the essence. Exaggerate the curve slightly — stiff is worse than overdone.', tip: 'Use the HB Pencil with low StreamLine for fluid gestures.' }],
      practice: { t: '20 gestures', d: 'Draw 20 quick figures with a red line of action first, then a body on top.' } },
    { id: 'a3', t: 'Mannequin: ribcage & pelvis', time: '10 min', steps: [
      { h: 'Two masses and a spine', fig: 'mannequin', p: 'Ribcage = egg, pelvis = box/bowl, joined by a flexible spine. Most of the body’s movement is the tilt and twist between these two masses.' },
      { h: 'Contrapposto', p: 'When weight shifts to one leg, the hip on that side rises and the shoulders tilt the opposite way. This counter-tilt instantly makes figures feel alive.' }],
      practice: { t: 'Bean figures', d: 'Trace the mannequin, then draw 10 “bean” figures (ribcage + pelvis) bending and twisting.', guide: 'mannequin' } },
    { id: 'a4', t: 'Torso muscles', time: '12 min', steps: [
      { h: 'Big shapes first', fig: 'torso', p: 'Pectorals fan from the sternum to the arm. The rectus abdominis has 3 tendon bands (the “six-pack”), obliques wrap the waist, deltoids cap the shoulders.' },
      { h: 'Muscles in light', p: 'Don’t outline every muscle. Show them through soft value shifts on the planes. Lean figures show more; heavier figures show bigger, simpler masses.' }],
      practice: { t: 'Torso study', d: 'Trace the torso diagram and shade it with light from the top-left.', guide: 'torso' } },
    { id: 'a5', t: 'Arms, legs & feet', time: '12 min', steps: [
      { h: 'Rhythm of contours', fig: 'limbs', p: 'Muscle bulges alternate from side to side along a limb. On the leg, the outer curve is high, the inner curve is low. The arm is straighter on the inside.' },
      { h: 'Feet as wedges', fig: 'feet', p: 'From the side the foot is a wedge with a high inner arch. From the front, the inner ankle bone sits higher than the outer one.' }],
      practice: { t: 'Limb studies', d: 'Draw arms and legs as cylinders first, then add the alternating rhythms.', guide: 'limbs' } }
  ] },
  { id: 'hands', title: 'Realistic Hands', lvl: 'Intermediate', color: '#33d69f', art: 'handprop', desc: 'From simple boxes to fully rendered, realistic hands in any pose.', lessons: [
    { id: 'h1', t: 'Hand proportions', time: '10 min', steps: [
      { h: 'Palm and fingers', fig: 'handprop', p: 'The palm is roughly square and about as long as the middle finger. The knuckles form an arc, not a straight line — the middle finger is highest.' },
      { h: 'Finger segments', p: 'Each finger has 3 segments that shrink by about one-third each time. The thumb has only 2 visible segments and starts low near the wrist; its tip reaches the index finger’s first joint.' },
      { h: 'Size check', p: 'A hand covers most of the face — from chin to hairline. Hands drawn too small are the most common beginner mistake.', mist: 'Don’t draw five equal sausages. Fingers differ in length and taper toward the tips.' }],
      practice: { t: 'Proportion hand', d: 'Trace the proportion guide, then draw your own hand beside it from observation.', guide: 'handprop' } },
    { id: 'h2', t: 'Build it from boxes', time: '12 min', steps: [
      { h: 'The mitten', fig: 'handblocks', p: 'Start with a slightly tapered box for the palm and a wedge for the thumb — like a mitten. Get the pose of the mitten right before adding fingers.' },
      { h: 'Segmented cylinders', p: 'Split the mitten into fingers drawn as cylinders with ball joints. Mark the knuckle arc, then let each finger follow its own direction. Fingers curl toward the centre of the palm.' }],
      practice: { t: 'Box hands', d: 'Trace the construction, then draw 6 different poses using only boxes and cylinders.', guide: 'handblocks' } },
    { id: 'h3', t: 'Fingers, joints & nails', time: '10 min', steps: [
      { h: 'Anatomy of a finger', fig: 'finger', p: 'The back of the finger shows bony knuckles with wrinkles; the palm side has soft pads. Palm creases fall between the joints, not on them.' },
      { h: 'Nails', p: 'The nail covers about half of the last segment and curves with the finger. Draw the skin fold around it and a tiny highlight — never outline the nail with a hard dark line.' }],
      practice: { t: 'Finger studies', d: 'Trace the finger and draw 5 fingers bent at different angles.', guide: 'finger' } },
    { id: 'h4', t: 'Poses & foreshortening', time: '12 min', steps: [
      { h: 'Common poses', fig: 'handposes', p: 'Open hand: fingers spread from the knuckle arc. Fist: a rounded block with the thumb wrapping over. Pointing toward you: overlapping circles — draw the nearest finger first and let it overlap the others.' },
      { h: 'Overlap sells depth', p: 'In foreshortening, shapes compress and overlap. Use stronger line weight on the nearest finger and lighter, thinner lines on parts farther away.' }],
      practice: { t: 'Gesture hands', d: 'Use your own hand as a model (or a photo in a Reference Window) and draw 10 poses in 2 minutes each.', guide: 'handposes' } },
    { id: 'h5', t: 'Rendering realistic skin', time: '14 min', steps: [
      { h: 'Skin colour zones', fig: 'skin', p: 'Skin is not one colour. Knuckles, fingertips and palms are redder; the back of the hand is yellower; shadows lean cool. At the edge between light and shadow, skin glows red (subsurface scattering).' },
      { h: 'Workflow', p: 'Flat base tone → Multiply shadow layer → paint the red “terminator” glow with a soft brush → add creases with a small dark-red (not black) line → tiny highlights on knuckles and nails.', tip: 'Use Oil Paint or Gouache for blocking, then Smooth Blender at 40% for skin transitions and Paper Grain for pores.' }],
      practice: { t: 'Paint a hand', d: 'Paint a realistic hand from a photo reference using the skin colour palette (Colour → Palettes → Skin tones).' } }
  ] },
  { id: 'head', title: 'Portraits & Faces', lvl: 'Intermediate', color: '#5cc8ff', art: 'faceprop', desc: 'Construct the head, place the features, and render eyes, nose, lips and ears.', lessons: [
    { id: 'p1', t: 'The Loomis head', time: '12 min', steps: [
      { h: 'Ball and planes', fig: 'loomis', p: 'Draw a ball, slice off the sides, and add a centre line and a brow line. Hang the jaw below. The face splits into three equal parts: hairline–brow, brow–nose, nose–chin.' },
      { h: 'Turning the head', fig: 'headturn', p: 'The centre line wraps around the ball. When the head turns, every feature shifts along with it and the far side of the face compresses.' }],
      practice: { t: 'Loomis heads', d: 'Trace the Loomis construction, then draw heads facing 3 different directions.', guide: 'loomis' } },
    { id: 'p2', t: 'Placing the features', time: '10 min', steps: [
      { h: 'Facial proportions', fig: 'faceprop', p: 'Eyes sit halfway down the head. The face is about five eye-widths wide, with one eye-width between the eyes. The nose base is halfway between brows and chin; the mouth about a third of the way from nose to chin. Ears span from brow to nose.' },
      { h: 'Individual faces', p: 'These are averages! Likeness comes from the small differences — measure your model rather than relying on the formula.' }],
      practice: { t: 'Front face', d: 'Trace the proportion guide, then draw a face from a photo using the same landmarks.', guide: 'faceprop' } },
    { id: 'p3', t: 'Realistic eyes', time: '12 min', steps: [
      { h: 'The eye is a ball', fig: 'eye', p: 'The lids wrap around a sphere. The upper lid is thicker and casts a shadow on the eyeball, so the white of the eye is never pure white.' },
      { h: 'Rendering', p: 'Darken the top of the iris, lighten the bottom, keep the pupil perfectly round, and place one crisp highlight overlapping pupil and iris on the light side. Lashes grow in clumps and curve outward.', mist: 'Avoid drawing the whole iris as a full circle — the lids always cover part of it.' }],
      practice: { t: 'Eye study', d: 'Trace and render the eye with a 6B Pencil and Soft Airbrush.', guide: 'eye' } },
    { id: 'p4', t: 'Nose, lips & ears', time: '14 min', steps: [
      { h: 'The nose', fig: 'nose', p: 'Think of a wedge: bridge, ball and two wings. Shade planes rather than outlining — the nostrils are the darkest accents.' },
      { h: 'The lips', fig: 'lips', p: 'The upper lip faces down (darker), the lower lip faces up (lighter, with a highlight). The line between the lips is the darkest value.' },
      { h: 'The ear', fig: 'ear', p: 'A C-shaped outer rim with a Y-shaped ridge inside. The ear tilts back roughly parallel to the jaw line.' }],
      practice: { t: 'Feature sheet', d: 'Trace and shade a nose, lips and ear from the guides.', guide: 'nose' } }
  ] },
  { id: 'color', title: 'Colour & Painting', lvl: 'Core', color: '#ff7a5c', art: 'colorwheel', desc: 'Hue, value, saturation and temperature, harmonies, and painting real materials.', lessons: [
    { id: 'c1', t: 'Colour fundamentals', time: '10 min', steps: [
      { h: 'Four properties', fig: 'colorwheel', p: 'Every colour has a hue, a value, a saturation and a temperature. Value carries the form; saturation and temperature create mood.' },
      { h: 'Warm & cool', fig: 'temps', p: 'Warm light makes cool shadows and vice versa. Shifting temperature between light and shadow makes paintings glow.' },
      { h: 'Harmony', p: 'Open the Colour panel → Harmony to get complementary, analogous, triadic and other schemes from your current colour. Pick one dominant hue and use accents sparingly.' }],
      practice: { t: 'Temperature spheres', d: 'Paint two spheres: one in warm light, one in cool light.', guide: 'temps' } },
    { id: 'c2', t: 'Painting materials', time: '12 min', steps: [
      { h: 'Metal, glass, matte', fig: 'materials', p: 'Shiny surfaces have high contrast and sharp reflections. Glass shows dark edges and a bright core. Matte surfaces turn gradually with small soft highlights.' },
      { h: 'Fabric folds', fig: 'folds', p: 'Folds radiate from points of tension. Hanging cloth makes pipe folds, compressed cloth zig-zags. Shade each fold like a small cylinder.' }],
      practice: { t: 'Material spheres', d: 'Paint the same sphere as chrome, glass and matte clay.', guide: 'materials' } },
    { id: 'c3', t: 'Composition', time: '9 min', steps: [
      { h: 'Guide the eye', fig: 'comp', p: 'Place your focal point near a third-line intersection, lead the eye with lines and contrast, and keep the strongest value contrast at the focal point.' },
      { h: 'Thumbnails', fig: 'thumbs', p: 'Before any finished piece, make 3–6 tiny thumbnails using only three values. Pick the strongest one. It saves hours.' }],
      practice: { t: 'Thumbnail sheet', d: 'Use 2D Grid guide and make six small 3-value thumbnails of one idea.' } }
  ] },
  { id: 'anim', title: 'Animation Basics', lvl: 'Fun', color: '#c45cff', art: 'bounce', desc: 'Timing, spacing, squash & stretch — then animate with frames, onion skin and playback.', lessons: [
    { id: 'n1', t: 'Animating in Atelier', time: '6 min', steps: [
      { h: 'Frames and onion skin', p: 'Tap the film icon in the dock to turn on Animation. Each frame is its own drawing. Onion skin shows the previous frames in red and next frames in green, so you can see the movement between them.' },
      { h: 'Play, hold, export', p: 'Use ▶ to preview, the clock button to hold a frame longer, and the settings button for FPS, loop or ping-pong. Export as GIF, WebM video or PNG frames from Actions.', tip: 'Layers that are not frames act as backgrounds and show on every frame.' }],
      practice: { t: 'Flip book', d: 'Make a 6-frame animation of a growing flower.', anim: true } },
    { id: 'n2', t: 'Timing & spacing', time: '9 min', steps: [
      { h: 'Ease in & out', fig: 'timing', p: 'Timing is how many frames an action takes. Spacing is how far things move between frames. Close spacing = slow, wide spacing = fast. Natural motion eases in and out.' },
      { h: 'Squash & stretch', fig: 'bounce', p: 'A bouncing ball squashes on impact and stretches when moving fast, but keeps the same volume. This single principle adds life to everything.' }],
      practice: { t: 'Bouncing ball', d: 'Animate a ball bouncing across the canvas in 12 frames at 12 fps. Use onion skin to control the spacing.', anim: true, guide: 'bounce' } },
    { id: 'n3', t: 'Walk cycle', time: '14 min', steps: [
      { h: 'Four key poses', fig: 'walk', p: 'Contact (legs apart), Down (weight lands, lowest), Passing (one leg passes the other), Up (pushing off, highest). The head bobs up and down through the cycle.' },
      { h: 'In-betweens', p: 'Draw the keys first, then the in-betweens. Arms swing opposite to the legs. Use Ping-pong playback while testing a single step.' }],
      practice: { t: 'Walk cycle', d: 'Animate the 4 key poses for one step, then mirror them.', anim: true, guide: 'walk' } }
  ] }
];
const ACAD = { done: LS.get('acad', {}) };

/* ----- views ----- */
async function renderAcademy(root) {
  const total = COURSES.reduce((a, c) => a + c.lessons.length, 0), done = Object.keys(ACAD.done).length;
  root.append(h('div', { class: 'hero' }, h('h1', null, 'Learn to draw ', h('em', null, 'for real.')), h('p', null, `${COURSES.length} courses · ${total} illustrated lessons — from confident lines to realistic hands, anatomy, portraits, shading and animation. Each lesson ends with a practice canvas, often with a traceable guide.`),
    h('div', { class: 'row' }, h('span', { class: 'chip on' }, `${done}/${total} lessons completed`))));
  const grid = h('div', { class: 'courses' }); root.append(grid);
  for (const [i, c] of COURSES.entries()) {
    const n = c.lessons.filter(l => ACAD.done[l.id]).length;
    const art = h('div', { class: 'art' }); figImg(c.art).then(u => art.innerHTML = `<img src="${u}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;opacity:.95;box-shadow:0 10px 30px rgba(0,0,0,.4)">`);
    grid.append(h('div', { class: 'course', style: { animationDelay: i * 50 + 'ms', background: `linear-gradient(150deg,${c.color}26,transparent 60%),var(--bg2)` }, onclick: () => openCourse(c) },
      art, h('span', { class: 'lvl', style: { color: c.color } }, c.lvl), h('h3', null, c.title), h('p', null, c.desc),
      h('div', { class: 'pg' }, h('span', null, `${c.lessons.length} lessons`), h('div', { class: 'bar' }, h('i', { style: { width: (n / c.lessons.length * 100) + '%' } })), h('span', null, n + '/' + c.lessons.length))));
  }
}
const _figCache = {};
async function figImg(id) { if (_figCache[id]) return _figCache[id]; const s = FIG[id] ? FIG[id]() : ''; const u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', '<svg style="background:#f6f3ec" ')); return _figCache[id] = u; }
function lessonScreen(title, back) {
  const scr = $('#lesson'); scr.innerHTML = ''; scr.classList.add('on'); scr.scrollTop = 0;
  const wrap = h('div', { class: 'les-wrap' });
  scr.append(h('div', { class: 'les-top' }, ib('left', 'Back', back), h('b', null, title)), wrap); return wrap;
}
function openCourse(c) {
  const w = lessonScreen(c.title, () => { $('#lesson').classList.remove('on'); showHome('academy'); });
  w.append(h('p', { class: 'muted', style: 'font-size:15px;line-height:1.6' }, c.desc));
  const list = h('div', { class: 'les-list' });
  c.lessons.forEach((l, i) => list.append(h('div', { class: 'li' + (ACAD.done[l.id] ? ' done' : ''), style: { animationDelay: i * 40 + 'ms' }, onclick: () => openLesson(c, l) }, h('span', { class: 'num' }, ACAD.done[l.id] ? '✓' : i + 1), h('div', null, h('b', null, l.t), h('small', null, `${l.time} · ${l.steps.length} parts` + (l.practice ? ' · practice' : ''))))));
  w.append(list);
}
function openLesson(c, l) {
  const w = lessonScreen(l.t, () => openCourse(c));
  l.steps.forEach((s, i) => {
    const st = h('div', { class: 'step', style: { animationDelay: i * 60 + 'ms' } }, h('h2', null, h('small', null, `Part ${i + 1}`), s.h));
    if (s.fig) st.append(h('div', { class: 'fig', html: FIG[s.fig]() }));
    if (s.demo === 'light') st.append(lightDemo());
    st.append(h('p', null, s.p)); if (s.tip) st.append(h('div', { class: 'tip' }, '💡 ' + s.tip)); if (s.mist) st.append(h('div', { class: 'mist' }, '⚠️ ' + s.mist));
    w.append(st);
  });
  if (l.practice) w.append(h('div', { class: 'ex' }, h('h3', null, '✏️ Practice: ' + l.practice.t), h('p', { class: 'muted' }, l.practice.d),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => startPractice(l) }, icon('brush', 16), 'Open practice canvas'), h('button', { class: 'btn', onclick: () => { ACAD.done[l.id] = true; LS.set('acad', ACAD.done); toast('Lesson completed ✓'); const n = c.lessons[c.lessons.indexOf(l) + 1]; n ? openLesson(c, n) : openCourse(c); } }, icon('check', 16), 'Mark complete'))));
}
function lightDemo() {
  const cv = mk(720, 440), sl = hs('Light angle', -170, -10, 1, -135, v => draw(v), v => v + '°');
  function draw(a) {
    const x = cv.getContext('2d'), r = a * Math.PI / 180, cx0 = 330, cy0 = 200, R0 = 120; x.fillStyle = '#efe9df'; x.fillRect(0, 0, 720, 440);
    const lx = Math.cos(r), ly = Math.sin(r);
    // cast shadow
    x.save(); x.translate(cx0 - lx * 160, 330); x.scale(1, .2); const sg = x.createRadialGradient(0, 0, 10, 0, 0, 170); sg.addColorStop(0, 'rgba(40,34,30,.85)'); sg.addColorStop(1, 'rgba(40,34,30,0)'); x.fillStyle = sg; x.beginPath(); x.arc(0, 0, 170, 0, TAU); x.fill(); x.restore();
    const g = x.createRadialGradient(cx0 + lx * R0 * .55, cy0 + ly * R0 * .55, 4, cx0 - lx * 20, cy0 - ly * 20, R0 * 1.25);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.08, '#f3eee6'); g.addColorStop(.45, '#a59d92'); g.addColorStop(.66, '#3f3a35'); g.addColorStop(.85, '#57504a'); g.addColorStop(1, '#7a7168');
    x.fillStyle = g; x.beginPath(); x.arc(cx0, cy0, R0, 0, TAU); x.fill();
    x.fillStyle = 'rgba(20,16,14,.55)'; x.beginPath(); x.ellipse(cx0, 322, 70, 9, 0, 0, TAU); x.fill();
    x.fillStyle = '#ffcf5a'; x.beginPath(); x.arc(cx0 + lx * 260, cy0 + ly * 170, 18, 0, TAU); x.fill();
  }
  setTimeout(() => draw(-135), 0); return h('div', { class: 'lightdemo fig dark' }, cv, sl);
}
async function startPractice(l) {
  const p = l.practice, an = !!p.anim; $('#lesson').classList.remove('on');
  await openNewDoc(an ? 1280 : 1600, an ? 720 : 1200, 'Practice: ' + p.t);
  if (p.guide && FIG[p.guide]) {
    try {
      const img = await svgImg(FIG[p.guide]().replace('<svg ', `<svg width="1200" height="680" `)), t = new Layer(doc.w, doc.h, 'Guide: ' + p.t); const k = Math.min(doc.w * .9 / img.width, doc.h * .9 / img.height);
      t.ctx.drawImage(img, (doc.w - img.width * k) / 2, (doc.h - img.height * k) / 2, img.width * k, img.height * k); t.ref = true; t.locked = true; t.opacity = .35; doc.layers.unshift(t); layersChanged();
    } catch (e) { }
  }
  if (an) Anim.enable(true);
  toast(p.d, 4200);
}
