// Card faces cached as bitmaps; foil and glow drawn live.
import { ELEMENT_STYLE, TIER_STYLE } from '../data.js';
import { drawCreature } from './creature.js';
import { SANS, INK, rrect, circle, fill, stroke, grad, text, costGem, elementBadge, statBadge, magicIcon, shade, rgba, glow } from './paint.js';

export const CARD_W = 120, CARD_H = 168;
const RES = 2, faces = new Map(), MAGIC_FRAME = ['#c9fff0', '#25b39c', '#0b4048'], PRISM = ['#ff7ad9', '#ffd86a', '#7dffb0', '#6ad8ff', '#b88aff', '#ff7ad9'];
const faceKey = (c, live) => (c.kind === 'magic' ? `m:${c.id}:${live}` : `c:${c.sp.id}:${c.el}:${c.hp}:${c.maxHp}:${c.atk}:${c.def}:${c.spd}:${c.lv}:${live}`);
function frame(g, [c0, c1, c2]) {
	rrect(g, 1, 1, CARD_W - 2, CARD_H - 2, 11); fill(g, grad(g, 0, 0, CARD_W, CARD_H, [c0, c1, shade(c1, -0.25), c2])); stroke(g, INK);
	rrect(g, 3.5, 3.5, CARD_W - 7, CARD_H - 7, 9); stroke(g, 'rgba(255,255,255,0.45)', 1);
	rrect(g, 6, 6, CARD_W - 12, CARD_H - 12, 8); fill(g, '#130c1d');
}
// Opens a clipped save(); the caller restores.
function artWindow(g, h, stops) {
	g.save(); rrect(g, 9, 9, CARD_W - 18, h, 6); g.clip();
	const bg = g.createRadialGradient(60, 9 + h * 0.42, 3, 60, 9 + h * 0.5, h * 0.95);
	stops.forEach((c, i) => bg.addColorStop(i / (stops.length - 1), c));
	g.fillStyle = bg; g.fillRect(9, 9, CARD_W - 18, h);
}
function plate(g, name, edge, y) {
	rrect(g, 10, y, CARD_W - 20, 16, 4); fill(g, grad(g, 0, y, 0, y + 16, ['#2c2140', '#0e0916'])); stroke(g, rgba(edge, 0.9), 1);
	text(g, name, 60, y + 8.5, 11.5, '#fff', { maxW: CARD_W - 28 });
}

function paintMonster(g, c, live) {
	const tier = TIER_STYLE[c.tier], el = ELEMENT_STYLE[c.el], ah = 90, L = c.tier === 'L', wide = ['drake', 'serpent', 'beast'].includes(c.sp.body);
	frame(g, tier.frame);
	if (L) { rrect(g, 2, 2, CARD_W - 4, CARD_H - 4, 10); stroke(g, grad(g, 0, 0, CARD_W, CARD_H, PRISM), 5); }
	artWindow(g, ah, [shade(el.color, 0.25), el.deep, '#06030a']);
	g.globalCompositeOperation = 'lighter';
	for (let i = 0; i < 6; i++) { g.save(); g.translate(60, 19); g.rotate(-0.9 + i * 0.36); g.fillStyle = grad(g, 0, 0, 0, ah, [rgba(el.light, 0.18), rgba(el.light, 0)]); g.fillRect(-4, 0, 8, ah * 1.2); g.restore(); }
	if (L) {
		glow(g, 60, 58, 64, '#fff2b0', 0.6);
		for (const d of [-1, 1]) { g.beginPath(); g.moveTo(60, 62); for (let i = 0; i < 4; i++) { g.lineTo(60 + d * (26 + i * 8), 18 + i * 13); g.lineTo(60 + d * (18 + i * 6), 30 + i * 13); } fill(g, 'rgba(255,240,190,0.5)'); }
	}
	g.globalCompositeOperation = 'source-over';
	g.save(); g.scale(1, 0.25); glow(g, 60, (ah + 1) * 4, 50, '#000000', 0.5); g.restore();
	drawCreature(g, c.sp, 60 + (wide ? 6 : 0), ah + 2, L ? 0.7 : wide ? 0.52 : 0.6, { t: 1.2, noShadow: true });
	g.restore();
	rrect(g, 9, 9, CARD_W - 18, ah, 6); stroke(g, L ? grad(g, 0, 9, CARD_W, ah, PRISM) : rgba(tier.frame[0], 0.85), L ? 2.5 : 1.5);
	if (L) { g.beginPath(); [[42, 16], [44, 3], [52, 10], [60, 1], [68, 10], [76, 3], [78, 16]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fill(g, grad(g, 0, 1, 0, 16, ['#fff8d0', '#f0b72e', '#8a5a06'])); stroke(g, INK, 1.2); }
	plate(g, c.name, tier.frame[1], 101);
	statBadge(g, 'atk', c.atk, 24, 140, 15);
	statBadge(g, 'hp', c.hp, CARD_W - 24, 141, 15);
	text(g, `DEF ${c.def}`, 60, 131, 10.5, '#d9d2e6', { wt: 700 });
	text(g, `SPD ${c.spd}`, 60, 145, 10.5, '#d9d2e6', { wt: 700 });
	text(g, `${c.tier} · Lv${c.lv}`, 60, 158, 9.5, tier.glow);
	costGem(g, c.cost, 16, 16, 14, live);
	elementBadge(g, c.el, CARD_W - 16, 16, 11.5);
}
function paintMagic(g, c, live) {
	const ah = 78, cy = 9 + ah / 2, lines = [''];
	frame(g, MAGIC_FRAME);
	artWindow(g, ah, ['#7af7e0', '#1d6c7a', '#100820']);
	for (let r = 14; r < 60; r += 11) { circle(g, 60, cy, r); stroke(g, 'rgba(190,255,240,0.25)', 1); }
	g.shadowColor = '#bffff2'; g.shadowBlur = 14;
	magicIcon(g, c.magic.icon, 60, cy, 24, '#ffffff');
	g.restore();
	plate(g, c.name, MAGIC_FRAME[1], ah + 11);
	g.font = `600 10px ${SANS}`;
	for (const w of c.magic.text.split(' ')) {
		const next = (lines.at(-1) + ' ' + w).trim();
		if (g.measureText(next).width > 96 && lines.at(-1)) lines.push(w);
		else lines[lines.length - 1] = next;
	}
	lines.slice(0, 3).forEach((ln, i) => text(g, ln, 60, 118 + i * 12.5, 10, '#e6fff9', { wt: 600 }));
	text(g, 'MAGIC · BURNS', 60, 157, 9, '#7af7e0');
	costGem(g, c.cost, 16, 16, 14, live);
}
function paintBack(g) {
	frame(g, ['#ffe9a8', '#b8862a', '#4a3008']);
	artWindow(g, CARD_H - 18, ['#3a1f5e', '#0c0618']);
	g.beginPath();
	for (let i = -CARD_H; i < CARD_W + CARD_H; i += 12) { g.moveTo(i, 0); g.lineTo(i + CARD_H, CARD_H); g.moveTo(i + CARD_H, 0); g.lineTo(i, CARD_H); }
	stroke(g, 'rgba(246,196,83,0.18)', 1);
	g.restore();
	coinEmblem(g, 60, 84, 30);
}

export function coinEmblem(g, x, y, r) {
	const cg = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r), w = Math.max(1.2, r * 0.08);
	cg.addColorStop(0, '#fff3b8'); cg.addColorStop(0.55, '#f0b72e'); cg.addColorStop(1, '#7a4a06');
	g.save();
	circle(g, x, y, r); fill(g, cg); stroke(g, '#3a2204', w);
	circle(g, x, y, r * 0.78); stroke(g, 'rgba(90,50,4,0.7)', w);
	g.beginPath();
	g.moveTo(x - r * 0.42, y + r * 0.42);
	g.bezierCurveTo(x - r * 0.62, y - r * 0.1, x - r * 0.1, y - r * 0.62, x + r * 0.28, y - r * 0.38);
	g.lineTo(x + r * 0.5, y - r * 0.5); g.lineTo(x + r * 0.4, y - r * 0.22);
	g.bezierCurveTo(x + r * 0.1, y - r * 0.2, x - r * 0.25, y, x - r * 0.05, y + r * 0.3);
	g.bezierCurveTo(x + r * 0.15, y + r * 0.5, x + r * 0.45, y + r * 0.2, x + r * 0.35, y + r * 0.05);
	g.lineCap = 'round'; stroke(g, '#5a3404', r * 0.12);
	g.restore();
}
function face(c, live, back) {
	const key = back ? 'back' : faceKey(c, live);
	if (!faces.has(key)) {
		const img = Object.assign(document.createElement('canvas'), { width: CARD_W * RES, height: CARD_H * RES }), g = img.getContext('2d');
		g.scale(RES, RES);
		(back ? paintBack : c.kind === 'magic' ? paintMagic : paintMonster)(g, c, live);
		if (faces.size > 400) faces.clear();
		faces.set(key, img);
	}
	return faces.get(key);
}

// (x, y) = centre. o: rot, faceDown, flip 0..1, t, live, lift, dim, selected, glowBoost
export function drawCard(g, c, x, y, s = 1, o = {}) {
	const t = o.t ?? 0, lift = o.lift ?? 0, hw = CARD_W / 2, hh = CARD_H / 2;
	let back = !!o.faceDown, sx = s;
	if (o.flip != null) { sx = s * Math.max(0.02, Math.abs(Math.cos(o.flip * Math.PI))); if (o.flip < 0.5) back = !back; }
	g.save(); g.translate(x, y); g.rotate(o.rot ?? 0); g.scale(sx, s);
	const ts = !back && c && c.kind !== 'magic' ? TIER_STYLE[c.tier] : null;
	if ((ts && (c.tier === 'SSR' || c.tier === 'L')) || o.selected || o.glowBoost) {
		const col = o.selected ? '#7ff6ff' : ts ? ts.glow : '#7af7e0';
		g.save(); g.shadowColor = col; g.shadowBlur = (c?.tier === 'L' ? 34 : 18) + Math.sin(t * 3) * 6 + (o.glowBoost ?? 0) * 20;
		rrect(g, -hw + 2, -hh + 2, CARD_W - 4, CARD_H - 4, 10); fill(g, col); g.restore();
	}
	g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 10 + lift * 14; g.shadowOffsetY = 5 + lift * 8;
	g.drawImage(face(c, !!o.live || back, back), -hw, -hh, CARD_W, CARD_H);
	g.shadowColor = 'transparent';
	if (!back && c) {
		const foil = c.kind === 'magic' ? 0.18 : { R: 0.16, SR: 0.22, SSR: 0.32, L: 0.5 }[c.tier], gx = -hw + (((t * 0.35 + (c.uid ?? 0) * 0.17) % 1.6) - 0.3) * (CARD_W + CARD_H);
		g.save(); rrect(g, -hw + 1, -hh + 1, CARD_W - 2, CARD_H - 2, 11); g.clip();
		g.globalCompositeOperation = 'lighter';
		g.fillStyle = grad(g, gx - 40, -hh, gx + 10, hh, ['rgba(255,255,255,0)', `rgba(255,250,230,${foil})`, 'rgba(255,255,255,0)']);
		g.fillRect(-hw, -hh, CARD_W, CARD_H);
		if (c.tier === 'L') {
			const sheen = g.createLinearGradient(-hw, -hh, hw, hh);
			sheen.addColorStop(0, 'rgba(255,120,200,0)'); sheen.addColorStop(Math.max(0.01, ((t * 0.2) % 1) * 0.98), 'rgba(255,220,120,0.16)'); sheen.addColorStop(1, 'rgba(120,200,255,0)');
			g.fillStyle = sheen; g.fillRect(-hw, -hh, CARD_W, CARD_H);
		}
		g.restore();
	}
	if (o.dim) { rrect(g, -hw, -hh, CARD_W, CARD_H, 11); fill(g, `rgba(6,3,12,${o.dim})`); }
	if (o.selected) { rrect(g, -hw - 1, -hh - 1, CARD_W + 2, CARD_H + 2, 12); stroke(g, '#bffaff', 3); }
	g.restore();
}
