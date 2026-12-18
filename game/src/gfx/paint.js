import { ELEMENT_STYLE } from '../data.js';

export const TAU = Math.PI * 2;
export const SERIF = '"Palatino Linotype","Book Antiqua",Palatino,Georgia,serif';
export const SANS = '"Segoe UI","Trebuchet MS",system-ui,sans-serif';
export const GOLD = '#f6c453';
export const INK = '#0b0714';
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
export const mix = (h1, h2, t) => { const b = rgb(h2); return '#' + rgb(h1).map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const shade = (hex, t) => (t < 0 ? mix(hex, '#000000', -t) : mix(hex, '#ffffff', t));
export const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
export const fill = (g, style) => { g.fillStyle = style; g.fill(); };
export const stroke = (g, style, w = 2) => { g.strokeStyle = style; g.lineWidth = w; g.stroke(); };
export const grad = (g, x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; };
export const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };
const PATHS = {};
const path = (d) => (PATHS[d] ??= new Path2D(d));

export function text(g, str, x, y, size = 16, color = '#fff', o = {}) {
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
export function smoothPath(g, pts, closed = true) {
	const n = pts.length, at = (i) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
	g.moveTo(pts[0][0], pts[0][1]);
	for (let i = 0; i < (closed ? n : n - 1); i++) {
		const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
	}
	if (closed) g.closePath();
}
export const canvas = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
export const once = (m, key, make) => m.get(key) ?? m.set(key, make()).get(key);
const glows = new Map();
export function glow(g, x, y, r, color, a = 0.5) {
	const s = once(glows, color, () => { const [c, k] = canvas(128, 128), gr = k.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, color); gr.addColorStop(1, rgba(color, 0)); k.fillStyle = gr; k.fillRect(0, 0, 128, 128); return c; }), ga = g.globalAlpha;
	g.globalAlpha = ga * clamp(a, 0, 1); g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = ga;
}

function icon(g, [f, s, w], x, y, r, color) {
	g.save(); g.translate(x, y); g.scale(r, r);
	g.fillStyle = g.strokeStyle = color;
	g.lineWidth = w;
	g.lineCap = g.lineJoin = 'round';
	if (f) g.fill(path(f));
	if (s) g.stroke(path(s));
	g.restore();
}
const spiral = Array.from({ length: 41 }, (_, i) => { const a = i / 4 + 2.6, r = 0.08 + i * 0.02125; return `${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r * 0.9).toFixed(3)}`; });
const star8 = (cx, cy, s) => 'M' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const k = i % 2 ? s * 0.38 : s, a = (i * Math.PI) / 4; return `${(cx + Math.cos(a) * k).toFixed(3)} ${(cy + Math.sin(a) * k).toFixed(3)}`; }).join('L') + 'Z';

const GLYPH = {
	drop: ['M0-1C.35-.45.75-.05.75.3A.75.75 0 0 1-.75.3C-.75-.05-.35-.45 0-1Z'],
	flame: ['M.05-1C.25-.55.78-.35.72.25C.7.75.32 1 0 1C-.38 1-.72.72-.7.3C-.68-.05-.45-.22-.32-.55C-.2-.28-.08-.22-.02-.36C.06-.6.04-.8.05-1Z'],
	swirl: ['', 'M' + spiral.join('L'), 0.26],
	peak: ['M-1 .78L-.38-.5-.08.02.3-.82 1 .78Z'],
	bolt: ['M.28-1-.58.12H-.06L-.32 1 .62-.22H.1L.46-1Z'],
};
export const glyph = (g, kind, x, y, r, color = '#fff') => icon(g, GLYPH[kind], x, y, r, color);

const ICONS = {
	shield: ['M0-.9L.75-.6Q.75.45 0 .95Q-.75.45-.75-.6Z'],
	daze: [[0, 1, 2].map((i) => star8(Math.cos(i * 2.1) * 0.55, Math.sin(i * 2.1) * 0.45, 0.42)).join(''), 'M.85 0A.85.6 0 1 0-.85 0A.85.6 0 1 0 .85 0', 0.14],
	broken: ['', 'M-.8.8-.15.15M.05-.05.8-.8M-.55.2-.2.55', 0.26],
	mirror: ['', 'M.55-.25A.55.65 0 1 0-.55-.25A.55.65 0 1 0 .55-.25M0 .42V.95M-.2-.55.15-.05', 0.22],
	wing: ['M-.85.6Q-.6-.8.85-.85Q.6-.3.35-.25Q.55.05.15.15Q.3.45-.2.42Z'],
	fang: ['M-.7-.6-.2.9 0-.6.2.9.7-.6 0-.85Z'],
	snow: [star8(0, 0, 0.3), 'M.9 0H-.9M.45.78-.45-.78M-.45.78.45-.78', 0.18],
	banner: ['M-.55-.85.8-.6.45-.3.8 0-.55.05Z', 'M-.6.95V-.9', 0.16],
	sparkle: [star8(0, 0, 0.95) + star8(0.6, -0.6, 0.3)],
	dummy: ['M-.3-.55A.3.3 0 1 0 .3-.55A.3.3 0 1 0-.3-.55', 'M0-.25V.95M-.8-.05H.8', 0.2],
	cycle: ['M-.85.05-.6.35-.35.05ZM.85-.05.6-.35.35-.05Z', 'M.59.18A.62.62 0 0 1-.61.12M-.59-.18A.62.62 0 0 1 .61-.12', 0.2],
	battery: ['M-.2-.95H.2V-.75H-.2ZM.1-.5-.22.1H.05L-.1.6.25-.05H0Z', 'M-.45-.75H.45V.85H-.45Z', 0.16],
	halo: ['M0 .9Q-.9.5-.8-.1Q-.3.2 0 .1Q.3.2.8-.1Q.9.5 0 .9Z', 'M-.6-.55A.6.2 0 1 0 .6-.55A.6.2 0 1 0-.6-.55', 0.16],
	sand: ['', 'M-.8-.6Q0-.85.8-.6M-.68-.2Q0-.45.68-.2M-.56.2Q0-.05.56.2M-.44.6Q0 .35.44.6', 0.15],
	chain: ['', 'M0-.07A.42.26-40 1 0-.64.47A.42.26-40 1 0 0-.07M.64-.47A.42.26-40 1 0 0 .07A.42.26-40 1 0 .64-.47', 0.17],
};
export const magicIcon = (g, kind, x, y, r, color = '#fff') => icon(g, ICONS[kind], x, y, r, color);

export function elementBadge(g, el, x, y, r) {
	if (!el) return;
	const st = ELEMENT_STYLE[el], gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
	[shade(st.color, 0.35), st.color, st.deep].forEach((c, i) => gr.addColorStop([0, 0.7, 1][i], c));
	circle(g, x, y, r); fill(g, gr); stroke(g, INK, Math.max(1.5, r * 0.14));
	glyph(g, st.glyph, x, y + (st.glyph === 'flame' || st.glyph === 'drop' ? r * 0.04 : 0), r * 0.62);
}
export function star(g, x, y, r, on) {
	poly(g, [...Array(10)].map((_, j) => { const a = -Math.PI / 2 + (j * Math.PI) / 5, k = j % 2 ? r * 0.45 : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }));
	fill(g, on ? '#ffd23a' : 'rgba(20,10,30,0.6)');
	stroke(g, on ? '#fff4c0' : 'rgba(255,255,255,0.5)', 1.5);
}
export const hexPath = (g, x, y, r) => poly(g, [0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * r, y + Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * r]));
export function costGem(g, cost, x, y, r, live = true) {
	hexPath(g, x, y, r);
	fill(g, grad(g, x, y - r, x, y + r, live ? ['#c8fbff', '#26c6f0', '#0b3f8c'] : ['#9aa0a8', '#5d636c', '#2b2f36']));
	stroke(g, INK, Math.max(1.5, r * 0.13));
	hexPath(g, x, y - r * 0.12, r * 0.62); fill(g, 'rgba(255,255,255,0.16)');
	text(g, String(cost), x, y + r * 0.06, r * 1.15, '#fff', { lw: r * 0.28, wt: 900 });
}
export function statBadge(g, kind, value, x, y, r) {
	const atk = kind === 'atk', p = path(atk ? 'M0-1 1 0 0 1-1 0Z' : 'M0 .95C-1.35.05-.85-1.15 0-.42C.85-1.15 1.35.05 0 .95Z');
	g.save(); g.translate(x, y); g.scale(r, r);
	g.fillStyle = grad(g, 0, -1, 0, 1, atk ? ['#ff9b8a', '#e0322b', '#6e0c0c'] : ['#b8ffb0', '#2fbf4f', '#0d5a22']);
	g.fill(p);
	g.lineWidth = Math.max(1.4 / r, 0.14); g.strokeStyle = INK; g.stroke(p);
	g.restore();
	text(g, String(value), x, y + r * (atk ? 0.04 : 0.02), r * 1.05, '#fff', { lw: r * 0.3, wt: 900 });
}
export function panel(g, x, y, w, h, r = 12, alpha = 0.62, edge = GOLD) {
	rrect(g, x, y, w, h, r);
	fill(g, grad(g, x, y, x, y + h, [`rgba(30,19,46,${alpha})`, `rgba(8,5,16,${alpha + 0.12})`]));
	stroke(g, rgba(edge, 0.55), 1.5);
	rrect(g, x + 3, y + 2, w - 6, Math.min(24, h / 3), r); fill(g, 'rgba(255,255,255,0.035)');
}
export function bar(g, x, y, w, h, share, colorA, colorB) {
	rrect(g, x, y, w, h, h / 2); fill(g, 'rgba(0,0,0,0.55)');
	const v = clamp(share, 0, 1);
	if (v <= 0) return;
	rrect(g, x + 1, y + 1, Math.max(h - 2, (w - 2) * v), h - 2, (h - 2) / 2); fill(g, grad(g, x, y, x, y + h, [colorA, colorB]));
	rrect(g, x + 2, y + 1.5, Math.max(0, (w - 4) * v), h * 0.32, h * 0.2); fill(g, 'rgba(255,255,255,0.28)');
}
