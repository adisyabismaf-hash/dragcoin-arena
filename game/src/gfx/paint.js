// Canvas toolkit for every view: colour maths, outlined text, smooth shapes, element glyphs (drop, flame,
// swirl, peak, bolt), the hexagon cost gem, the ATK diamond and HP heart, the 15 magic icons, panels and bars.
import { ELEMENT_STYLE } from '../data/elements.js';

export const TAU = Math.PI * 2;
export const SERIF = '"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';
export const SANS = '"Segoe UI","Trebuchet MS",system-ui,sans-serif';
export const GOLD = '#f6c453';
export const INK = '#0b0714';
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
export const mix = (h1, h2, t) => { const b = rgb(h2); return '#' + rgb(h1).map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join(''); };
export const shade = (hex, t) => (t < 0 ? mix(hex, '#000000', -t) : mix(hex, '#ffffff', t));
export const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
export const fill = (g, style) => { g.fillStyle = style; g.fill(); };
export const stroke = (g, style, w = 2) => { g.strokeStyle = style; g.lineWidth = w; g.stroke(); };

// text(g, 'HP', x, y, size, color, { al: 'left', wt: 900, font, lw (outline), sc (outline colour), glow, gc, maxW, it })
export function text(g, str, x, y, size = 16, color = '#fff', o = {}) {
  if (typeof size === 'object') { const p = size; return text(g, str, x, y, p.size ?? 20, p.color ?? '#fff', { al: p.align, wt: p.weight ?? 700, font: p.font, lw: p.lw, sc: p.stroke, glow: p.glow, gc: p.glowColor, maxW: p.maxW, it: p.italic }); }
  const font = (s) => `${o.it ? 'italic ' : ''}${o.wt ?? 800} ${s}px ${o.font ?? SANS}`;
  g.save();
  g.font = font(size);
  g.textAlign = o.al ?? 'center';
  g.textBaseline = 'middle';
  if (o.maxW) { const w = g.measureText(str).width; if (w > o.maxW) g.font = font(Math.floor((size * o.maxW) / w)); }
  if (o.lw) { g.lineJoin = 'round'; g.lineWidth = o.lw; g.strokeStyle = o.sc ?? 'rgba(10,5,18,0.92)'; g.strokeText(str, x, y); }
  if (o.glow) { g.shadowColor = o.gc ?? color; g.shadowBlur = o.glow; }
  g.fillStyle = color;
  g.fillText(str, x, y);
  g.restore();
}

// A smooth closed (or open) curve through points: Catmull-Rom as Bezier segments.
export function smoothPath(g, pts, closed = true) {
  const n = pts.length, at = (i) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) g.closePath();
}

export function glow(g, x, y, r, color, a = 0.5) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, a));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export const grad = (g, x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };

// Element shapes, unit size: shape and colour both tell the elements apart.
const GLYPH = {
  drop: (g) => { g.moveTo(0, -1); g.bezierCurveTo(0.35, -0.45, 0.75, -0.05, 0.75, 0.3); g.arc(0, 0.3, 0.75, 0, Math.PI); g.bezierCurveTo(-0.75, -0.05, -0.35, -0.45, 0, -1); },
  flame: (g) => { g.moveTo(0.05, -1); g.bezierCurveTo(0.25, -0.55, 0.78, -0.35, 0.72, 0.25); g.bezierCurveTo(0.7, 0.75, 0.32, 1, 0, 1); g.bezierCurveTo(-0.38, 1, -0.72, 0.72, -0.7, 0.3); g.bezierCurveTo(-0.68, -0.05, -0.45, -0.22, -0.32, -0.55); g.bezierCurveTo(-0.2, -0.28, -0.08, -0.22, -0.02, -0.36); g.bezierCurveTo(0.06, -0.6, 0.04, -0.8, 0.05, -1); },
  peak: (g) => [[-1, 0.78], [-0.38, -0.5], [-0.08, 0.02], [0.3, -0.82], [1, 0.78]].forEach(([x, y]) => g.lineTo(x, y)),
  bolt: (g) => [[0.28, -1], [-0.58, 0.12], [-0.06, 0.12], [-0.32, 1], [0.62, -0.22], [0.1, -0.22], [0.46, -1]].forEach(([x, y]) => g.lineTo(x, y)),
};

export function glyph(g, kind, x, y, r, color = '#fff') {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.beginPath();
  if (kind === 'swirl') {
    for (let i = 0; i <= 40; i++) { const t = (i / 40) * 10, rad = 0.08 + (i / 40) * 0.85; g.lineTo(Math.cos(t + 2.6) * rad, Math.sin(t + 2.6) * rad * 0.9); }
    g.lineWidth = 0.26; g.lineCap = 'round'; g.strokeStyle = color; g.stroke();
  } else { GLYPH[kind](g); g.closePath(); g.fillStyle = color; g.fill(); }
  g.restore();
}

export function elementBadge(g, el, x, y, r) {
  if (!el) return;
  const st = ELEMENT_STYLE[el];
  circle(g, x, y, r);
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, shade(st.color, 0.35)); gr.addColorStop(0.7, st.color); gr.addColorStop(1, st.deep);
  g.fillStyle = gr; g.fill();
  g.lineWidth = Math.max(1.5, r * 0.14); g.strokeStyle = INK; g.stroke();
  glyph(g, st.glyph, x, y + (st.glyph === 'flame' || st.glyph === 'drop' ? r * 0.04 : 0), r * 0.62);
}

export const hexPath = (g, x, y, r) => poly(g, [0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * r, y + Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * r]));

// Energy cost: a cyan hexagon crystal, grey when you cannot pay it.
export function costGem(g, cost, x, y, r, live = true) {
  hexPath(g, x, y, r);
  g.fillStyle = grad(g, x, y - r, x, y + r, live ? ['#c8fbff', '#26c6f0', '#0b3f8c'] : ['#9aa0a8', '#5d636c', '#2b2f36']);
  g.fill();
  g.lineWidth = Math.max(1.5, r * 0.13); g.strokeStyle = INK; g.stroke();
  hexPath(g, x, y - r * 0.12, r * 0.62);
  g.fillStyle = 'rgba(255,255,255,0.16)'; g.fill();
  text(g, String(cost), x, y + r * 0.06, r * 1.15, '#fff', { lw: r * 0.28, wt: 900 });
}

// ATK is a red diamond, HP a green heart: each stat has its own shape and colour.
export function statBadge(g, kind, value, x, y, r) {
  g.beginPath();
  if (kind === 'atk') poly(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]]);
  else { g.moveTo(x, y + r * 0.95); g.bezierCurveTo(x - r * 1.35, y + r * 0.05, x - r * 0.85, y - r * 1.15, x, y - r * 0.42); g.bezierCurveTo(x + r * 0.85, y - r * 1.15, x + r * 1.35, y + r * 0.05, x, y + r * 0.95); }
  g.fillStyle = grad(g, x, y - r, x, y + r, kind === 'atk' ? ['#ff9b8a', '#e0322b', '#6e0c0c'] : ['#b8ffb0', '#2fbf4f', '#0d5a22']);
  g.fill();
  g.lineWidth = Math.max(1.4, r * 0.14); g.strokeStyle = INK; g.stroke();
  text(g, String(value), x, y + r * (kind === 'hp' ? 0.02 : 0.04), r * 1.05, '#fff', { lw: r * 0.3, wt: 900 });
}

export function magicIcon(g, icon, x, y, r, color = '#fff') {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.fillStyle = g.strokeStyle = color;
  g.lineWidth = 0.14; g.lineCap = g.lineJoin = 'round';
  const star = (cx, cy, s) => { poly(g, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [cx + Math.cos((i * Math.PI) / 4) * (i % 2 ? s * 0.38 : s), cy + Math.sin((i * Math.PI) / 4) * (i % 2 ? s * 0.38 : s)])); g.fill(); };
  const line = (w, ...pts) => { g.beginPath(); pts.forEach(([a, b], i) => (i % 2 ? g.lineTo(a, b) : g.moveTo(a, b))); g.lineWidth = w; g.stroke(); };
  g.beginPath();
  switch (icon) {
    case 'shield': g.moveTo(0, -0.9); g.lineTo(0.75, -0.6); g.quadraticCurveTo(0.75, 0.45, 0, 0.95); g.quadraticCurveTo(-0.75, 0.45, -0.75, -0.6); g.fill(); break;
    case 'daze': for (let i = 0; i < 3; i++) star(Math.cos(i * 2.1) * 0.55, Math.sin(i * 2.1) * 0.45, 0.42); g.beginPath(); g.ellipse(0, 0, 0.85, 0.6, 0, 0, TAU); g.stroke(); break;
    case 'broken': line(0.26, [-0.8, 0.8], [-0.15, 0.15], [0.05, -0.05], [0.8, -0.8], [-0.55, 0.2], [-0.2, 0.55]); break;
    case 'mirror': g.ellipse(0, -0.25, 0.55, 0.65, 0, 0, TAU); g.lineWidth = 0.2; g.stroke(); line(0.24, [0, 0.42], [0, 0.95], [-0.2, -0.55], [0.15, -0.05]); break;
    case 'wing': g.moveTo(-0.85, 0.6); g.quadraticCurveTo(-0.6, -0.8, 0.85, -0.85); g.quadraticCurveTo(0.6, -0.3, 0.35, -0.25); g.quadraticCurveTo(0.55, 0.05, 0.15, 0.15); g.quadraticCurveTo(0.3, 0.45, -0.2, 0.42); g.fill(); break;
    case 'fang': poly(g, [[-0.7, -0.6], [-0.2, 0.9], [0, -0.6], [0.2, 0.9], [0.7, -0.6], [0, -0.85]]); g.fill(); break;
    case 'snow': line(0.18, ...[0, 1, 2].flatMap((i) => [[Math.cos(i * 1.05) * 0.9, Math.sin(i * 1.05) * 0.9], [-Math.cos(i * 1.05) * 0.9, -Math.sin(i * 1.05) * 0.9]])); star(0, 0, 0.3); break;
    case 'banner': line(0.16, [-0.6, 0.95], [-0.6, -0.9]); poly(g, [[-0.55, -0.85], [0.8, -0.6], [0.45, -0.3], [0.8, 0], [-0.55, 0.05]]); g.fill(); break;
    case 'sparkle': star(0, 0, 0.95); star(0.6, -0.6, 0.3); break;
    case 'dummy': g.arc(0, -0.55, 0.3, 0, TAU); g.fill(); line(0.2, [0, -0.25], [0, 0.95], [-0.8, -0.05], [0.8, -0.05]); break;
    case 'cycle': g.arc(0, 0, 0.62, 0.3, Math.PI - 0.2); g.moveTo(-0.62, -0.05); g.arc(0, 0, 0.62, Math.PI + 0.3, TAU - 0.2); g.lineWidth = 0.2; g.stroke(); poly(g, [[-0.85, 0.05], [-0.6, 0.35], [-0.35, 0.05]]); g.fill(); poly(g, [[0.85, -0.05], [0.6, -0.35], [0.35, -0.05]]); g.fill(); break;
    case 'battery': g.roundRect(-0.45, -0.75, 0.9, 1.6, 0.15); g.lineWidth = 0.16; g.stroke(); g.fillRect(-0.2, -0.95, 0.4, 0.2); poly(g, [[0.1, -0.5], [-0.22, 0.1], [0.05, 0.1], [-0.1, 0.6], [0.25, -0.05], [0, -0.05]]); g.fill(); break;
    case 'halo': g.ellipse(0, -0.55, 0.6, 0.2, 0, 0, TAU); g.lineWidth = 0.16; g.stroke(); g.beginPath(); g.moveTo(0, 0.9); g.quadraticCurveTo(-0.9, 0.5, -0.8, -0.1); g.quadraticCurveTo(-0.3, 0.2, 0, 0.1); g.quadraticCurveTo(0.3, 0.2, 0.8, -0.1); g.quadraticCurveTo(0.9, 0.5, 0, 0.9); g.fill(); break;
    case 'sand': for (let i = 0; i < 4; i++) { g.moveTo(-0.8 + i * 0.12, -0.6 + i * 0.4); g.quadraticCurveTo(0, -0.85 + i * 0.4, 0.8 - i * 0.12, -0.6 + i * 0.4); } g.lineWidth = 0.15; g.stroke(); break;
    case 'chain': g.ellipse(-0.32, 0.2, 0.42, 0.26, -0.7, 0, TAU); g.moveTo(0.72, -0.2); g.ellipse(0.32, -0.2, 0.42, 0.26, -0.7, 0, TAU); g.lineWidth = 0.17; g.stroke(); break;
  }
  g.restore();
}

// Dark translucent panel with a thin coloured edge: the house style for every HUD box.
export function panel(g, x, y, w, h, r = 12, alpha = 0.62, edge = GOLD) {
  rrect(g, x, y, w, h, r);
  g.fillStyle = grad(g, x, y, x, y + h, [`rgba(30,19,46,${alpha})`, `rgba(8,5,16,${alpha + 0.12})`]);
  g.fill();
  g.lineWidth = 1.5; g.strokeStyle = rgba(edge, 0.55); g.stroke();
  rrect(g, x + 3, y + 2, w - 6, Math.min(24, h / 3), r);
  g.fillStyle = 'rgba(255,255,255,0.035)'; g.fill();
}

export function bar(g, x, y, w, h, share, colorA, colorB) {
  rrect(g, x, y, w, h, h / 2);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fill();
  const v = clamp(share, 0, 1);
  if (v <= 0) return;
  rrect(g, x + 1, y + 1, Math.max(h - 2, (w - 2) * v), h - 2, (h - 2) / 2);
  g.fillStyle = grad(g, x, y, x, y + h, [colorA, colorB]); g.fill();
  rrect(g, x + 2, y + 1.5, Math.max(0, (w - 4) * v), h * 0.32, h * 0.2);
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.fill();
}
