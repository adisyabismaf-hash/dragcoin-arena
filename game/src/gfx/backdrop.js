import { ELEMENT_STYLE } from '../data.js';
import { TAU, rgba, shade, mix, glow, glyph, clamp, grad, circle, fill, stroke, poly, smoothPath } from './paint.js';
import { makeRng } from '../core.js';

export const W = 1280, H = 800;
const PAD = 40;
const THEMES = {
	THUNDER: { sky: ['#090519', '#271050', '#7a3aa8', '#f2b860'], sun: [960, 250, '#ffe9a8'], ridge: ['#4a2c74', '#1c0e36'], wall: '#2a1a40', floor: ['#6a5880', '#2a1e3a'], mote: 'spark', grass: ['#22301f', '#5a7448'] },
	EARTH: { sky: ['#160904', '#56260e', '#c4682a', '#ffd590'], sun: [320, 255, '#ffe4ac'], ridge: ['#7a4422', '#2e1608'], wall: '#3e2616', floor: ['#a8763e', '#4c2e14'], mote: 'dust', grass: ['#3a4418', '#80903a'] },
	WIND: { sky: ['#041c26', '#125262', '#5cbcae', '#fff2c6'], sun: [640, 215, '#fffbe2'], ridge: ['#2e7470', '#0e3a3e'], wall: '#1e3e42', floor: ['#78a882', '#2a4e3c'], mote: 'leaf', grass: ['#1a5236', '#60c47c'] },
	WATER: { sky: ['#020a1e', '#08285a', '#1d74ac', '#aee6ff'], sun: [880, 225, '#eefcff'], ridge: ['#1e5284', '#0a2244'], wall: '#142c4c', floor: ['#4a7c9a', '#16324c'], mote: 'droplet', grass: ['#163e40', '#3c8c7c'] },
	FIRE: { sky: ['#120202', '#460906', '#b4301a', '#ffb452'], sun: [400, 265, '#ffd690'], ridge: ['#64200f', '#220605'], wall: '#32120a', floor: ['#94502c', '#3c1a0c'], mote: 'ember', grass: ['#3c2810', '#82602a'] },
	HALL: { sky: ['#08051a', '#21114a', '#6c3c9c', '#ffd27e'], sun: [640, 235, '#fff1c4'], ridge: ['#3e2c60', '#160c2a'], wall: '#24183c', floor: ['#7a6a88', '#2c2238'], mote: 'spark', grass: ['#283a28', '#5c704c'] },
};
const layers = new Map(), EL = Object.keys(ELEMENT_STYLE);
export const layer = (w = W + PAD * 2, h = H + PAD) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const top = (x) => 330 - Math.sqrt(Math.max(0, 1 - ((x - 640) / 900) ** 2)) * 70;
const rim = (step) => { const p = []; for (let x = -PAD; x <= W + PAD; x += step) p.push([x, top(x)]); return p; };

function ridge(g, rng, base, amp, color, haze, sun) {
	const f1 = 0.004 + rng.next() * 0.003, f2 = 0.011 + rng.next() * 0.006, p1 = rng.next() * 9, p2 = rng.next() * 9, pts = [];
	for (let x = -PAD; x <= W + PAD; x += 8) pts.push([x + PAD, base - Math.abs(Math.sin(x * f1 + p1)) * amp - Math.sin(x * f2 + p2) * amp * 0.35]);
	poly(g, [[0, H + PAD], ...pts, [W + PAD * 2, H + PAD]]);
	fill(g, grad(g, 0, base - amp, 0, base + 120, [mix(color, haze, 0.35), color]));
	g.beginPath();
	pts.forEach(([x, y]) => g.lineTo(x, y));
	stroke(g, rgba(sun, 0.35));
}

function paintArena(theme) {
	const th = THEMES[theme], el = ELEMENT_STYLE[theme] ?? { glyph: 'bolt', light: '#fff1c4' }, rng = makeRng(theme.length * 977), [sx, sy, sun] = th.sun;
	const [sky, s] = layer(W, H), [far, a] = layer(), [near, b] = layer(), [ring, g] = layer(), [floor, f] = layer();
	s.fillStyle = grad(s, 0, 0, 0, 470, th.sky);
	s.fillRect(0, 0, W, H);
	for (let i = 0; i < 90; i++) { const x = rng.next() * W, y = rng.next() * 220; s.fillStyle = `rgba(255,255,240,${0.15 + rng.next() * 0.5 * (1 - y / 220)})`; s.fillRect(x, y, 1.6, 1.6); }
	glow(s, sx, sy, 330, sun, 0.55);
	glow(s, sx, sy, 70, '#ffffff', 0.9);
	ridge(a, rng, 320, 120, th.ridge[0], th.sky[3], sun);
	ridge(b, rng, 360, 80, th.ridge[1], th.sky[2], sun);
	g.translate(PAD, 0);
	poly(g, [[-PAD, 470], ...rim(10), [W + PAD, 470]]);
	fill(g, grad(g, 0, 250, 0, 470, [shade(th.wall, 0.25), shade(th.wall, -0.45)]));
	for (let i = 0; i < 17; i++) {
		const x = 20 + i * 78 + (i % 2) * 4, y = top(x) + 26;
		g.beginPath(); g.moveTo(x - 16, y + 46); g.arc(x, y + 12, 16, Math.PI, 0); g.lineTo(x + 16, y + 46);
		fill(g, grad(g, 0, y, 0, y + 46, [rgba(sun, 0.55), rgba(shade(th.wall, -0.6), 0.9)]));
		g.fillStyle = rgba(shade(th.wall, -0.5), 0.85);
		g.fillRect(x + 26, y - 8, 10, 62);
	}
	g.beginPath();
	rim(10).forEach(([x, y]) => g.lineTo(x, y));
	stroke(g, rgba(sun, 0.55), 4);
	f.translate(PAD, 0);
	f.save();
	f.beginPath();
	f.ellipse(640, 600, 900, 300, 0, 0, TAU);
	const fg = f.createRadialGradient(640, 520, 40, 640, 600, 900);
	[[0, shade(th.floor[0], 0.18)], [0.55, th.floor[0]], [1, th.floor[1]]].forEach(([k, c]) => fg.addColorStop(k, c));
	fill(f, fg);
	f.clip();
	for (let i = 0; i < 700; i++) { const x = rng.next() * W, y = 330 + rng.next() * 470; f.fillStyle = rng.chance(0.5) ? 'rgba(255,240,210,0.07)' : 'rgba(20,10,0,0.08)'; f.fillRect(x, y, 2 + rng.next() * 7, 1.5); }
	for (const [rx, ry] of [[520, 175], [360, 120]]) { f.beginPath(); f.ellipse(640, 470, rx, ry, 0, 0, TAU); stroke(f, rgba(el.light, 0.12), 3); }
	f.translate(640, 470);
	f.scale(1, 0.34);
	glyph(f, el.glyph, 0, 0, 120, rgba(el.light, 0.08));
	f.restore();
	f.fillStyle = grad(f, 0, 330, 0, 420, ['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)']);
	f.fillRect(-PAD, 330, W + PAD * 2, 90);
	return { sky, far, near, ring, floor, th };
}

let vignette;
export function drawFinish(g, strength = 1) {
	if (!vignette) {
		const [c, v] = layer(W, H), vg = v.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H / 2, H * 0.95);
		vg.addColorStop(0, 'rgba(0,0,0,0)');
		vg.addColorStop(1, 'rgba(0,0,0,0.72)');
		v.fillStyle = vg;
		v.fillRect(0, 0, W, H);
		vignette = c;
	}
	g.save();
	g.globalAlpha = strength;
	g.drawImage(vignette, 0, 0, W, H);
	g.restore();
}

export function godRays(g, x, y, color, t, n, len, a) {
	g.save();
	g.globalCompositeOperation = 'lighter';
	g.translate(x, y);
	for (let i = 0; i < n; i++) {
		const w = 0.05 + ((i * 37) % 7) * 0.012;
		g.save();
		g.rotate((i / n) * TAU + t * 0.05 + Math.sin(t * 0.3 + i) * 0.04);
		poly(g, [[0, 0], [len, -len * w], [len, len * w]]);
		fill(g, grad(g, 0, 0, len, 0, [rgba(color, a * (0.6 + ((i * 13) % 5) * 0.12)), rgba(color, 0)]));
		g.restore();
	}
	g.restore();
}

export function motes(g, kind, t, count = 36, area = [0, 0, W, H], alpha = 1) {
	g.save();
	g.globalCompositeOperation = kind === 'leaf' || kind === 'dust' ? 'source-over' : 'lighter';
	for (let i = 0; i < count; i++) {
		const h1 = (i * 0.6180339) % 1, h2 = (i * 0.4142135) % 1, h3 = (i * 0.7320508) % 1, life = (t * (0.05 + h3 * 0.08) + h2) % 1, fade = Math.sin(life * Math.PI) * alpha;
		let x = area[0] + h1 * area[2], y = area[1] + h2 * area[3];
		if (kind === 'ember') {
			y -= life * 260;
			x += Math.sin(t + i) * 20;
			glow(g, x, y, 7, '#ff8a2a', 0.8 * fade);
			g.fillStyle = rgba('#ffe7a0', fade);
			g.fillRect(x - 1, y - 1, 2.4, 2.4);
		} else if (kind === 'spark') {
			if (Math.sin(t * 9 + i * 3) < 0.6) continue;
			glow(g, x, y, 10, '#ffe14a', 0.7 * fade);
			g.beginPath();
			[[x - 5, y - 4], [x, y], [x - 2, y + 3], [x + 5, y + 6]].forEach(([px, py]) => g.lineTo(px, py));
			stroke(g, rgba('#fff8c8', fade), 1.4);
		} else if (kind === 'droplet') glyph(g, 'drop', x, y + life * 220, 3.4, rgba('#c9f1ff', fade * 0.8));
		else if (kind === 'leaf') {
			g.save();
			g.translate(x + life * 260 + Math.sin(t * 1.5 + i) * 30, y + Math.sin(t + i) * 18);
			g.rotate(t * 2 + i);
			g.beginPath();
			g.ellipse(0, 0, 6, 2.6, 0, 0, TAU);
			fill(g, rgba(i % 2 ? '#9cf26a' : '#5fd07a', fade * 0.85));
			g.restore();
		} else glow(g, x + Math.sin(t * 0.4 + i) * 40, y - life * 60, 6, '#ffe3b8', 0.35 * fade);
	}
	g.restore();
}

function grass(g, t, colors, left) {
	const rng = makeRng(left ? 11 : 23);
	for (let i = 0; i < 70; i++) {
		const x = left ? rng.next() * 250 - 20 : W - rng.next() * 250 + 20, h = 40 + rng.next() * 85 * (1 - Math.abs((left ? x : W - x) - 40) / 400), sway = Math.sin(t * 1.6 + x * 0.04) * h * 0.18;
		g.beginPath();
		g.moveTo(x - 3.5, H + 6);
		g.quadraticCurveTo(x + sway * 0.4, H + 6 - h * 0.6, x + sway, H + 6 - h);
		g.quadraticCurveTo(x + sway * 0.4 + 2, H + 6 - h * 0.55, x + 3.5, H + 6);
		fill(g, mix(colors[0], colors[1], rng.next()));
	}
}

function torch(g, x, y, t, i) {
	const f = 1 + Math.sin(t * 13 + i * 2) * 0.12 + Math.sin(t * 7 + i) * 0.08;
	glow(g, x, y - 8, 60 * f, '#ff9a3a', 0.35);
	glyph(g, 'flame', x, y - 10, 9 * f, '#ff8a2a');
	glyph(g, 'flame', x, y - 7, 5 * f, '#ffe68a');
}

function stands(g, t, wall, crowd, theme) {
	poly(g, [[-PAD, 400], ...rim(20).map(([x, y]) => [x, y - 66]), [W + PAD, 400]]);
	fill(g, shade(wall, -0.5));
	const rng = makeRng(31), n = (50 + crowd * 230) | 0;
	g.beginPath();
	for (let i = 0; i < n; i++) {
		const x = rng.next() * (W + PAD * 2) - PAD, y = top(x) - 6 - ((rng.next() * 3) | 0) * 20 - Math.max(0, Math.sin(t * 5 + i * 1.3)) * 4 * crowd, r = 3.6 + rng.next() * 1.4;
		g.moveTo(x + r, y - 9);
		g.arc(x, y - 9, r, 0, TAU);
		g.ellipse(x, y + 3, r * 2, r * 1.7, 0, Math.PI, TAU);
		if (rng.next() < crowd * 0.18) {
			const fx = x + 6, fy = y - 26 + Math.sin(t * 6 + i) * 3;
			g.fillStyle = (ELEMENT_STYLE[theme] ?? ELEMENT_STYLE[EL[i % 5]]).color;
			g.fillRect(fx, fy, 10, 7);
			g.fillRect(fx - 1, fy, 1.5, 22);
		}
	}
	fill(g, shade(wall, -0.78));
}

function banners(g, t, theme) {
	for (let i = 0; i < 6; i++) {
		const x = 110 + i * 212, y = top(x) + 4, st = ELEMENT_STYLE[ELEMENT_STYLE[theme] ? theme : EL[i % 5]], sw = (u) => Math.sin(t * 1.7 + i + u * 2) * u * 6;
		poly(g, [[x - 18, y], [x + 18, y], [x + 18 + sw(0.5), y + 40], [x + 18 + sw(1), y + 76], [x + sw(0.85), y + 62], [x - 18 + sw(1), y + 76], [x - 18 + sw(0.5), y + 40]]);
		fill(g, grad(g, 0, y, 0, y + 76, [shade(st.color, 0.1), st.deep]));
		stroke(g, theme === 'HALL' ? '#f6c453' : 'rgba(20,10,30,0.8)', theme === 'HALL' ? 2.5 : 1);
		g.fillStyle = '#d8a83a';
		g.fillRect(x - 22, y - 3, 44, 5);
		glyph(g, st.glyph, x + sw(0.4), y + 30, 11, st.light);
	}
}

export function drawArena(g, theme, t, mx = 0, my = 0, flash = 0, crowd = 0.5, lift = 0) {
	if (!layers.has(theme)) layers.set(theme, paintArena(theme));
	const L = layers.get(theme), th = L.th, [sx, sy, sun] = th.sun;
	g.fillStyle = th.floor[1];
	g.fillRect(0, 0, W, H);
	g.save();
	g.translate(0, -lift);
	g.drawImage(L.sky, 0, 0);
	godRays(g, sx, sy, sun, t, 12, 1000, 0.075 + flash * 0.1);
	if (theme === 'HALL') godRays(g, 640, 150, '#ffd27a', -t, 20, 900, 0.06);
	g.drawImage(L.far, -PAD - mx * 8, -my * 4);
	g.drawImage(L.near, -PAD - mx * 14, -my * 6);
	g.save();
	g.translate(-mx * 20, -my * 8);
	stands(g, t, th.wall, crowd, theme);
	g.drawImage(L.ring, -PAD, 0);
	banners(g, t, theme);
	for (let i = 0; i < 5; i++) torch(g, 216 + i * 212, top(216 + i * 212) + 70, t, i);
	g.restore();
	g.drawImage(L.floor, -PAD - mx * 28, -my * 10);
	g.restore();
	const strike = theme === 'THUNDER' ? clamp((Math.sin(t * 0.9) - 0.985) * 60, 0, 0.35) : 0;
	g.save();
	g.fillStyle = `rgba(230,210,255,${strike})`;
	if (strike > 0) g.fillRect(0, 0, W, H);
	g.globalCompositeOperation = 'lighter';
	g.fillStyle = rgba(sun, flash * 0.25);
	if (flash > 0) g.fillRect(0, 0, W, H);
	g.restore();
}

export function drawArenaFront(g, theme, t, mx = 0) {
	const th = THEMES[theme];
	motes(g, th.mote, t, 34);
	g.save();
	g.translate(-mx * 40, 0);
	grass(g, t, th.grass, true);
	grass(g, t, th.grass, false);
	g.restore();
	drawFinish(g);
}

let mapLayer = null;
const RIVER = [[1050, 200], [1010, 300], [962, 400], [985, 520], [1080, 600], [1180, 700], [1240, 810]];
const nearRiver = (x, y) => RIVER.some(([ax, ay], j) => { const [bx, by] = RIVER[j + 1] ?? [ax, ay]; for (let u = 0; u <= 1; u += 0.25) if (Math.hypot(ax + (bx - ax) * u - x, ay + (by - ay) * u - y) < 32) return true; });
function paintMap(nodes) {
	const [c, g] = layer(W, H), rng = makeRng(4242), at = (id) => nodes.find((n) => n.id === id), lake = at('water'), fire = at('fire');
	g.fillStyle = grad(g, 0, 0, 0, H, ['#3e5a3a', '#2a3e2c']);
	g.fillRect(0, 0, W, H);
	for (let i = 0; i < 260; i++) glow(g, rng.next() * W, rng.next() * H, 30 + rng.next() * 90, rng.chance(0.5) ? '#6a8a4a' : '#22361f', 0.18);
	for (const n of nodes) if (n.kind === 'stadium') glow(g, n.x, n.y, 190, mix(ELEMENT_STYLE[n.el].color, '#3e5a3a', 0.35), 0.55);
	g.lineCap = 'round';
	for (const [w, col] of [[30, '#2a3e2a'], [20, '#2f86c0'], [7, 'rgba(200,240,255,0.45)']]) { g.beginPath(); smoothPath(g, RIVER, false); stroke(g, col, w); }
	g.beginPath();
	g.ellipse(lake.x + 90, lake.y - 40, 110, 60, 0.3, 0, TAU);
	fill(g, '#1f6a9a');
	stroke(g, 'rgba(200,240,255,0.5)', 3);
	poly(g, [[1150, 0], [1150, 96], [1190, 118], [1240, 108], [1280, 122], [1280, 0]]); fill(g, '#5a5048');
	poly(g, [[1160, 0], [1162, 84], [1200, 100], [1280, 96], [1280, 0]]); fill(g, '#7e7264');
	g.fillStyle = grad(g, 0, 60, 0, 150, ['#bfe8ff', '#5ab0e0']); g.fillRect(1176, 60, 40, 92);
	for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(1178 + i * 5, 60 + rng.next() * 30, 2, 30 + rng.next() * 50); }
	glow(g, 1196, 152, 44, '#ffffff', 0.85);
	for (const [x, y, a] of [[1028, 251, 0.74], [968, 447, 0]]) {
		g.save(); g.translate(x, y); g.rotate(a);
		g.fillStyle = '#7a5230'; g.fillRect(-26, -13, 52, 26);
		g.fillStyle = '#4a2e16'; for (let i = -24; i < 26; i += 8) g.fillRect(i, -13, 2, 26);
		g.fillStyle = '#c89a60'; g.fillRect(-28, -17, 56, 4); g.fillRect(-28, 13, 56, 4);
		g.restore();
	}
	for (let i = 0; i < 14; i++) {
		const x = fire.x - 60 + rng.next() * 160, y = fire.y + 40 + rng.next() * 140;
		g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y + 6); g.lineTo(x + 20, y + 18);
		stroke(g, 'rgba(255,120,40,0.55)');
	}
	for (const [id, dx, dy, n, col] of [['earth', 0, 0, 12, '#8a6a4a'], ['thunder', -20, 40, 7, '#5a4a7a']]) for (let i = 0; i < n; i++) {
		const x = at(id).x + dx - 120 + rng.next() * 240, y = at(id).y + dy - 90 + rng.next() * 120, s = 18 + rng.next() * 26;
		poly(g, [[x - s, y + s * 0.8], [x, y - s], [x + s, y + s * 0.8]]); fill(g, col);
		poly(g, [[x, y - s], [x + s, y + s * 0.8], [x + s * 0.2, y + s * 0.8]]); fill(g, 'rgba(0,0,0,0.25)');
		poly(g, [[x - s * 0.3, y - s * 0.4], [x, y - s], [x + s * 0.3, y - s * 0.4]]); fill(g, 'rgba(255,255,255,0.7)');
	}
	for (let i = 0; i < 420; i++) {
		const x = rng.next() * W, y = rng.next() * H;
		if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 60) || nearRiver(x, y) || (x > 990 && y < 120)) continue;
		const r = 5 + rng.next() * 7, kind = rng.next();
		g.beginPath();
		g.ellipse(x + 3, y + 4, r, r * 0.6, 0, 0, TAU);
		fill(g, 'rgba(0,0,0,0.3)');
		if (kind < 0.35) {
			g.fillStyle = '#4a2e16'; g.fillRect(x - 1.5, y, 3, r * 0.6);
			for (let j = 0; j < 3; j++) { poly(g, [[x - r * (1 - j * 0.25), y - j * r * 0.55], [x, y - r * (1.1 + j * 0.55)], [x + r * (1 - j * 0.25), y - j * r * 0.55]]); fill(g, mix('#1f4a2c', '#3a7a44', j / 3)); }
			continue;
		}
		circle(g, x, y, r);
		fill(g, kind > 0.95 ? mix('#e07a9a', '#ffc0d0', rng.next()) : kind > 0.88 ? mix('#c8842a', '#e8b040', rng.next()) : mix('#2f6a34', '#5a9a4a', rng.next()));
		circle(g, x - r * 0.3, y - r * 0.35, r * 0.45);
		fill(g, 'rgba(255,255,220,0.18)');
	}
	return c;
}

export function drawMapLand(g, nodes, t) {
	mapLayer ??= paintMap(nodes);
	g.drawImage(mapLayer, 0, 0);
	const rng = makeRng(5);
	for (let i = 0; i < 6; i++) {
		const x = ((rng.next() * (W + 600) + t * 12) % (W + 600)) - 300, y = rng.next() * H, s = 0.7 + rng.next() * 0.5;
		g.beginPath();
		g.ellipse(x + 40, y + 60, 110 * s, 40 * s, 0, 0, TAU);
		fill(g, 'rgba(0,0,0,0.13)');
		g.beginPath();
		for (const [dx, dy, r] of [[-60, 6, 30], [-26, -14, 42], [20, -22, 48], [62, -2, 34], [0, 10, 40]]) { g.moveTo(x + (dx + r) * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
		fill(g, 'rgba(250,252,255,0.78)');
	}
}
