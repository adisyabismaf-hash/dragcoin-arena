// Shared widgets, then the scenes: title, map, Main Hall, Hoard, Training, result.
import { app, clock, pointer, zone, over, latestSlot, readSlot, SLOTS, slotInfo, writeSlot, exportFile, importFile } from '../core.js';
import { MONSTERS, MONSTER_COUNT, LEGENDARY_COUNT, LEGEND_TITLES, ELEMENTS, ELEMENT_STYLE, MAGIC, MAGIC_COUNT, STADIUM_COUNT, NODES, NODE, STADIUM_RULES, STAR_RULES, TIER_STYLE, ABILITIES, foeOf, monsterExpToNext } from '../data.js';
import { newProfile, reachable, finalOpen, usePass, usePotion, leaderboard, badgeCount, expToNext, capacityAt, toggleDeck, DECK_MAX, GEAR, PRICES, HIDDEN_PRICE, GACHA, buy, summon, sell, sellPrice, train, unlockHidden, merge, equip } from '../meta.js';
import { makeMonster, makeMagic } from '../rules/battle.js';
import { drawArena, drawArenaFront, drawMapLand, drawFinish, motes, godRays, W, H } from '../gfx/backdrop.js';
import { drawCreature } from '../gfx/creature.js';
import { drawCard, coinEmblem } from '../gfx/cards.js';
import { burst, ring, confetti, coinShower, banner, flash } from '../gfx/fx.js';
import { SERIF, SANS, GOLD, TAU, text, panel, bar, glow, grad, rgba, shade, rrect, circle, fill, stroke, star, elementBadge } from '../gfx/paint.js';

export function button(g, label, x, y, w, h, fn, o = {}) {
	const off = !!o.disabled, hot = !off && over(x, y, w, h), base = o.color ?? (o.primary ? '#e3a12a' : '#3d2b5e');
	if (!off) zone(x, y, w, h, fn);
	g.save();
	g.translate(0, hot && pointer.down ? 2 : 0);
	g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
	rrect(g, x, y, w, h, Math.min(16, h / 2.4));
	fill(g, off ? '#38323f' : grad(g, 0, y, 0, y + h, [shade(base, hot ? 0.5 : 0.3), shade(base, hot ? 0.12 : 0), shade(base, -0.45)]));
	g.shadowColor = 'transparent';
	stroke(g, off ? '#57506a' : hot ? '#fff4cc' : o.primary ? '#ffe7a0' : rgba(GOLD, 0.65));
	text(g, label, x + w / 2, y + h / 2 + 1, o.size ?? Math.min(24, h * 0.44), off ? '#8b849a' : o.primary ? '#2a1404' : '#fff3d6', { font: SERIF, maxW: w - 14 });
	g.restore();
	return hot;
}

const toast = { msg: '', t0: -99 };
export const say = (msg) => { toast.msg = msg; toast.t0 = clock.t; };
export function drawToast(g, W) {
	const k = clock.t - toast.t0;
	if (k > 2.6 || !toast.msg) return;
	g.save();
	g.globalAlpha = k > 2.2 ? (2.6 - k) / 0.4 : 1;
	g.font = `700 22px ${SANS}`;
	const w = g.measureText(toast.msg).width + 50;
	panel(g, W / 2 - w / 2, 84, w, 44, 22, 0.85);
	text(g, toast.msg, W / 2, 107, 22, '#fff4d8', { wt: 700 });
	g.restore();
}
export function logo(g, x, y, s = 1) {
	const gold = g.createLinearGradient(0, -50, 0, 50);
	[[0, '#fff8d8'], [0.45, '#ffd25a'], [0.55, '#d78a16'], [1, '#ffe08a']].forEach(([o, c]) => gold.addColorStop(o, c));
	g.save(); g.translate(x, y); g.scale(s, s);
	glow(g, 0, 0, 260, '#ffb347', 0.3);
	text(g, 'DRAGCOIN', 0, 0, 104, gold, { wt: 900, font: SERIF, lw: 12, sc: '#2a1206', glow: 30, gc: 'rgba(255,190,80,0.9)' });
	text(g, 'A  R  E  N  A', 0, 70, 44, '#fff1cc', { font: SERIF, lw: 8, sc: '#2a1206', glow: 18, gc: 'rgba(255,160,60,0.8)' });
	g.restore();
}
export function coinCount(g, n, x, y, size = 22) {
	coinEmblem(g, x, y, size * 0.62);
	text(g, String(n), x + size * 0.9, y + 1, size, '#ffe6a0', { al: 'left', font: SERIF });
}
export function topBar(g, title, W) {
	const p = app.p, x0 = 330, L = { al: 'left' };
	g.fillStyle = grad(g, 0, 0, 0, 70, ['rgba(12,6,24,0.92)', 'rgba(12,6,24,0.55)']); g.fillRect(0, 0, W, 68);
	g.fillStyle = rgba(GOLD, 0.6); g.fillRect(0, 67, W, 2);
	text(g, title, 24, 34, 30, '#ffe7a0', { al: 'left', wt: 900, font: SERIF, lw: 5, sc: '#1a0a06' });
	circle(g, x0, 34, 24); fill(g, '#5a2a8a'); stroke(g, GOLD, 3);
	text(g, `${p.level}`, x0, 35, 24, '#fff', { wt: 900, font: SERIF });
	text(g, 'TRAINER LV', x0 + 34, 22, 13, '#d9c8ff', L);
	bar(g, x0 + 34, 34, 150, 12, p.level >= 21 ? 1 : p.exp / expToNext(p.level), '#7de0ff', '#3a7cff');
	text(g, `CARDS ${p.cards.length}/${capacityAt(p.level)}`, x0 + 210, 34, 19, '#e8e0ff', L);
	coinCount(g, p.coins, x0 + 380, 34, 24);
	text(g, `♥ ${p.potions} POTIONS   ❖ ${p.passes} PASSES   ★ ${badgeCount(p)}/5 BADGES`, x0 + 500, 34, 18, '#f3e6ff', { al: 'left', wt: 700 });
}

const views = new Map();
export function cardView(c) {
	const key = `${c.uid}:${c.lv}:${c.acc}:${c.hidden}:${c.fainted}`;
	if (!views.has(key)) {
		const v = c.magic ? makeMagic(c.magic, 'P', c.uid) : makeMonster({ id: c.id, lv: c.lv, acc: c.acc ? GEAR[c.acc] : null, hidden: c.hidden, fainted: c.fainted }, 'P');
		views.set(key, Object.assign(v, { uid: c.uid }));
	}
	return views.get(key);
}
export function collectionGrid(g, x, y, pick, selUid) {
	const p = app.p, tag = { wt: 900, lw: 3 };
	p.cards.forEach((c, i) => {
		const cx = x + (i % 10) * 66 + 33, cy = y + Math.floor(i / 10) * 96 + 46;
		zone(cx - 30, cy - 42, 60, 84, () => pick(c));
		drawCard(g, cardView(c), cx, cy - (over(cx - 30, cy - 42, 60, 84) ? 5 : 0), 0.5, { t: clock.t, selected: c.uid === selUid, live: true, dim: c.fainted ? 0.5 : 0 });
		if (p.deck.includes(c.uid)) text(g, 'DECK', cx, cy + 46, 11, '#9dffb0', tag);
		if (c.fainted) text(g, 'FAINTED', cx, cy, 11, '#ff9a9a', tag);
	});
}

export const slotsPanel = { open: null };
const enterMap = (p, msg) => { app.p = p; slotsPanel.open = null; app.go('map'); say(msg); };
export function drawSlotsPanel(g, W, H) {
	const mode = slotsPanel.open, x = W / 2 - 330, y = 170;
	if (!mode) return;
	g.fillStyle = 'rgba(5,2,12,0.7)'; g.fillRect(0, 0, W, H);
	zone(0, 0, W, H, () => {});
	panel(g, x, y, 660, 460, 18, 0.92);
	text(g, mode === 'save' ? 'SAVE YOUR JOURNEY' : 'LOAD A JOURNEY', W / 2, y + 44, 34, '#ffe7a0', { wt: 900, font: SERIF });
	SLOTS.forEach((slot, i) => {
		const info = slotInfo(slot), ry = y + 86 + i * 72;
		rrect(g, x + 30, ry, 600, 60, 12); fill(g, 'rgba(255,255,255,0.06)');
		text(g, slot === 'auto' ? 'AUTOSAVE' : `SLOT ${slot}`, x + 50, ry + 30, 22, '#ffd98a', { al: 'left', wt: 900, font: SERIF });
		text(g, info ? `Lv ${info.level} · ${info.coins} coins · ${info.badges} badges · ${info.at}` : 'empty', x + 190, ry + 30, 17, info ? '#efe6ff' : '#8c84a0', { al: 'left', wt: 600 });
		if (mode === 'load') button(g, 'LOAD', x + 510, ry + 10, 100, 40, () => enterMap(readSlot(slot), 'Journey loaded'), { disabled: !info });
		else if (slot !== 'auto') button(g, 'SAVE', x + 510, ry + 10, 100, 40, () => say(writeSlot(slot, app.p) ? `Saved to slot ${slot}` : 'Could not save'));
	});
	if (mode === 'save') button(g, 'EXPORT .JSON', x + 30, y + 390, 200, 46, () => exportFile(app.p));
	else button(g, 'IMPORT .JSON', x + 30, y + 390, 200, 46, async () => { const p = await importFile(); if (p) enterMap(p, 'Journey imported'); else say('That file is not a Dragcoin Arena save'); });
	button(g, 'CLOSE', x + 470, y + 390, 160, 46, () => { slotsPanel.open = null; }, { primary: true });
}

// Title screen; the footer counts from the data.
export const FOOTER = `${MONSTER_COUNT} MONSTERS · ${ELEMENTS.length} ELEMENTS · ${MAGIC_COUNT} MAGIC CARDS · ${STADIUM_COUNT} STADIUMS · ${LEGENDARY_COUNT} LEGENDARIES`;
export const HOOK = 'Every monster that falls joins the side that beat it.';
const LEGENDS = MONSTERS.filter((m) => m.tier === 'L');
const STAND = [[250, 640, 1.05, 1], [445, 600, 0.95, 1], [640, 662, 1.3, 1], [835, 600, 0.95, -1], [1030, 640, 1.05, -1]];

export const titleScene = {
	enter() { slotsPanel.open = null; },
	draw(g) {
		const t = clock.t, mx = pointer.x > 0 ? (pointer.x / W - 0.5) * 2 : 0, last = latestSlot(), ink = { lw: 4, sc: '#140818' };
		drawArena(g, 'HALL', t, mx, 0, 0.3, 1);
		LEGENDS.forEach((sp, i) => {
			const [x, y, s, face] = STAND[[1, 2, 3, 0, 4][i]], lx = x - mx * 14;
			glow(g, x, y - 60 * s, 120 * s, '#ffcf6a', 0.18);
			drawCreature(g, sp, lx, y, s, { t: t + i, face });
			text(g, sp.name.toUpperCase(), lx, y + 22, 15, '#ffe7a0', { ...ink, wt: 900, font: SERIF });
			text(g, LEGEND_TITLES[sp.name], lx, y + 40, 12, '#e8dcff', { ...ink, wt: 700, lw: 3, it: true });
		});
		drawArenaFront(g, 'HALL', t, mx);
		g.fillStyle = grad(g, 0, 0, 0, 440, ['rgba(10,4,20,0.7)', 'rgba(10,4,20,0.45)', 'rgba(10,4,20,0)']); g.fillRect(0, 0, W, 440);
		logo(g, 640, 150, 1);
		text(g, HOOK, 640, 290, 30, '#fff3dc', { wt: 700, font: SERIF, it: true, lw: 6, sc: '#1a0a06', glow: 14, gc: 'rgba(255,170,80,0.7)' });
		text(g, 'Protect your best, or bait theirs.', 640, 328, 21, '#ffd98a', { wt: 700, font: SERIF, lw: 5, sc: '#1a0a06' });
		button(g, 'NEW GAME', 330, 372, 200, 56, () => { app.p = newProfile((Date.now() % 100000) + 1); app.go('map'); say('Welcome, trainer! Start with Rookie Pell on the west road.'); }, { primary: true });
		button(g, 'CONTINUE', 545, 372, 190, 56, () => { app.p = readSlot(last); app.go('map'); }, { disabled: !last });
		button(g, 'LOAD', 750, 372, 200, 56, () => { slotsPanel.open = 'load'; });
		g.fillStyle = 'rgba(8,4,16,0.72)'; g.fillRect(0, 752, W, 48);
		g.fillStyle = GOLD; g.fillRect(0, 752, W, 2);
		text(g, FOOTER, 640, 777, 21, '#ffe7a0', { wt: 900, font: SERIF });
		drawSlotsPanel(g, W, 800);
	},
};

// World map: a lost road duel chains that road (PATH BLOCKED).
let sel = null;
const TIER_COLOR = { small: '#6a88b8', trainer: '#a05ad8', owner: '#e0a030' }, HUB = ['hall', 'training', 'shop'];
const line = (g, pts) => pts.forEach(([x, y]) => g.lineTo(x, y)), oval = (g, y, rx, ry) => { g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, TAU); };
function chain(g, x, y) {
	g.save(); g.translate(x, y); g.rotate(-0.5);
	for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(i * 12, 0, 8, 5, 0, 0, TAU); stroke(g, '#c8b8a8', 4); }
	g.restore();
}
function road(g, a, b, state) {
	const mx = (a.x + b.x) / 2 + (a.y - b.y) * 0.08, my = (a.y + b.y) / 2 + (b.x - a.x) * 0.08, path = () => { g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, b.x, b.y); };
	g.save();
	g.lineCap = 'round';
	path(); stroke(g, state === 'hidden' ? 'rgba(30,20,10,0.25)' : 'rgba(40,24,10,0.75)', 18);
	path(); stroke(g, state === 'blocked' ? '#8a3a2a' : state === 'hidden' ? 'rgba(200,170,120,0.25)' : '#d8b47a', 11);
	if (state === 'done') { path(); g.setLineDash([10, 12]); g.lineDashOffset = -clock.t * 20; stroke(g, 'rgba(255,250,220,0.85)', 3); }
	g.restore();
	if (state === 'blocked') chain(g, (a.x + 2 * mx + b.x) / 4, (a.y + 2 * my + b.y) / 4);
}
function nodeIcon(g, n, seen, hot) {
	const p = app.p, blocked = p.blocked[n.id], cleared = p.cleared[n.id];
	g.save(); g.translate(n.x, n.y); g.scale(hot ? 1.12 : 1, hot ? 1.12 : 1);
	if (!seen) { circle(g, 0, 0, 22); fill(g, 'rgba(20,14,30,0.7)'); text(g, '?', 0, 1, 24, '#8a80a0', { wt: 900, font: SERIF }); return g.restore(); }
	if (n.kind === 'stadium' || n.kind === 'hall') {
		const st = n.el ? ELEMENT_STYLE[n.el] : { color: '#f6c453', deep: '#5a3a06' }, r = n.kind === 'hall' ? 62 : 50;
		glow(g, 0, 0, r * 2, st.color, hot ? 0.55 : 0.35);
		oval(g, 8, r, r * 0.62); fill(g, 'rgba(0,0,0,0.45)');
		oval(g, 0, r, r * 0.62);
		const bowl = g.createRadialGradient(0, -6, 4, 0, 0, r);
		bowl.addColorStop(0, shade(st.color, 0.3)); bowl.addColorStop(0.6, st.deep); bowl.addColorStop(1, shade(st.deep, -0.4));
		fill(g, bowl); stroke(g, '#e8d2a8', 6);
		g.fillStyle = 'rgba(40,20,10,0.75)';
		for (let i = 0; i < 12; i++) g.fillRect(Math.cos((i / 12) * TAU) * r * 0.86 - 2.5, Math.sin((i / 12) * TAU) * r * 0.53 - 4, 5, 8);
		oval(g, 0, r * 0.55, r * 0.33); fill(g, '#c8a874');
		if (n.kind === 'hall') {
			g.beginPath(); g.moveTo(-26, 4); g.lineTo(-26, -20); g.quadraticCurveTo(0, -56, 26, -20); g.lineTo(26, 4); g.closePath(); fill(g, '#f6e0b0'); stroke(g, '#5a3a10', 2.5);
			g.beginPath(); line(g, [[-10, -44], [-5, -54], [0, -46], [5, -54], [10, -44]]); fill(g, GOLD);
		} else { elementBadge(g, n.el, 0, -r * 0.62 - 6, 17); for (let i = 0; i < 3; i++) star(g, (i - 1) * 22, r * 0.62 + 12, 10, i < (p.stars[n.id] ?? 0)); }
	} else if (n.kind === 'duel') {
		const col = TIER_COLOR[n.tier];
		circle(g, 0, 0, 25); fill(g, blocked ? '#5a1a1a' : shade(col, -0.35)); stroke(g, cleared ? '#7dff9a' : blocked ? '#ff5a5a' : col, 4);
		g.lineCap = 'round';
		g.beginPath(); g.moveTo(-11, -11); g.lineTo(11, 11); g.moveTo(11, -11); g.lineTo(-11, 11); stroke(g, '#f4ead8', 3.5);
		elementBadge(g, n.el, 20, -20, 10);
		if (blocked) chain(g, 0, 0);
	} else {
		circle(g, 0, 0, 34); fill(g, n.kind === 'shop' ? '#7a2a5a' : '#2a5a4a'); stroke(g, GOLD, 4);
		g.beginPath();
		if (n.kind === 'shop') { line(g, [[-22, 8], [0, -22], [22, 8]]); fill(g, '#ffe7b8'); circle(g, 0, 12, 7); fill(g, GOLD); }
		else { g.moveTo(-24, -4); g.quadraticCurveTo(0, -24, 24, -4); line(g, [[16, -8], [16, 16], [-16, 16], [-16, -8]]); fill(g, '#ffe7b8'); }
	}
	g.restore();
	const ly = n.y + ({ stadium: 66, hall: 62, duel: 40 }[n.kind] ?? 50);
	text(g, n.name, n.x, ly, n.kind === 'duel' ? 15 : 18, blocked ? '#ffb0a0' : '#fff4dc', { wt: 900, font: SERIF, lw: 5 });
	if (n.lv) text(g, blocked ? 'PATH BLOCKED' : `Lv ${n.lv}${cleared ? ' ✓' : ''}`, n.x, ly + 18, 13, blocked ? '#ff6a5a' : cleared ? '#9dffb0' : '#e8dcff', { wt: 900, lw: 4 });
}
const challenge = (n) => app.go('battle', { foe: foeOf(n), seed: (app.p.battles + 1) * 7919 + n.x });
function info(g, n) {
	const p = app.p, x = 430, y = 612, w = 420, h = 176;
	let lines, act = ['CHALLENGE', () => challenge(n)];
	panel(g, x, y, w, h, 16, 0.86);
	text(g, n.name, x + 20, y + 28, 26, '#ffe7a0', { al: 'left', wt: 900, font: SERIF });
	if (n.kind === 'stadium') { const rule = STADIUM_RULES[n.rule]; lines = [`Owner ${n.owner} · Lv ${n.lv} · ${n.el}`, `Rule: ${rule.name}. ${rule.text}`, `Stars: ${STAR_RULES.join(' / ')}`]; }
	else if (n.kind === 'duel') {
		lines = [`${n.tier === 'trainer' ? 'Road trainer' : 'Road duelist'} · Lv ${n.lv} · ${n.el}`, 'Win to pass. Lose and this road is chained shut.'];
		if (p.blocked[n.id]) act = [`TRAIL PASS (${p.passes})`, () => { const r = usePass(p, n.id); say(r.ok ? 'The road is open again' : r.why); }];
	} else if (n.kind === 'hall') {
		lines = ['20 rivals on the local leaderboard.', finalOpen(p) ? 'The Grand Champion awaits you!' : 'Win all 5 stadium badges to face the champion.'];
		act = ['ENTER', () => app.go('hall')];
	} else {
		lines = [n.kind === 'shop' ? 'Potions, Trail Passes, gear, magic and the summon gate.' : 'Train monsters, unlock hidden abilities, merge duplicates, build your deck.'];
		act = ['ENTER', () => app.go(n.kind === 'shop' ? 'shop' : 'training')];
	}
	lines.forEach((ln, i) => text(g, ln, x + 20, y + 62 + i * 22, 14.5, '#efe6ff', { al: 'left', wt: 600, maxW: w - 40 }));
	button(g, act[0], x + w - 210, y + h - 58, 190, 46, act[1], { primary: true });
}
export const mapScene = {
	enter() { sel = null; slotsPanel.open = null; },
	draw(g) {
		const p = app.p, open = reachable(p), done = (id) => p.cleared[id] || HUB.includes(id);
		drawMapLand(g, NODES, clock.t);
		for (const a of NODES) for (const id of a.links) {
			const b = NODE[id];
			if (a.id < b.id) road(g, a, b, p.blocked[a.id] || p.blocked[b.id] ? 'blocked' : !(open.has(a.id) && open.has(b.id)) ? 'hidden' : done(a.id) && done(b.id) ? 'done' : 'open');
		}
		for (const n of NODES) {
			const seen = open.has(n.id), r = n.kind === 'hall' ? 62 : n.kind === 'stadium' ? 50 : 32;
			if (seen) zone(n.x - r, n.y - r, r * 2, r * 2, () => { sel = n; });
			nodeIcon(g, n, seen, sel === n || (seen && over(n.x - r, n.y - r, r * 2, r * 2)));
		}
		drawFinish(g, 0.6);
		topBar(g, 'WORLD MAP', W);
		if (sel) info(g, sel);
		else { panel(g, 430, 720, 420, 56, 16, 0.7); text(g, 'Pick a node on the map. Roads open as you win.', 640, 748, 17, '#fff1d8', { wt: 700 }); }
		button(g, 'COLLECTION', 1120, 600, 146, 46, () => app.go('training'));
		button(g, 'SAVE', 1120, 656, 146, 46, () => { slotsPanel.open = 'save'; });
		button(g, 'TITLE', 1120, 712, 146, 46, () => app.go('title'));
		drawSlotsPanel(g, W, H);
	},
};

// Main Hall: leaderboard and the final (all five badges).
const hallHead = (g, str, y, size = 28) => text(g, str, 960, y, size, '#ffe7a0', { wt: 900, font: SERIF });
export const hallScene = {
	draw(g) {
		const p = app.p, final = NODE.hall.final;
		drawArena(g, 'HALL', clock.t, 0, 0, 0.2, 1);
		g.fillStyle = 'rgba(10,5,20,0.45)'; g.fillRect(0, 0, W, 800);
		topBar(g, 'MAIN HALL', W);
		panel(g, 60, 96, 600, 680, 18, 0.82);
		text(g, 'LEADERBOARD', 360, 126, 28, '#ffe7a0', { wt: 900, font: SERIF });
		leaderboard(p).forEach((r, i) => {
			const y = 154 + i * 29.5;
			if (r.you) { rrect(g, 76, y - 13, 568, 27, 8); fill(g, 'rgba(246,196,83,0.28)'); }
			text(g, `${r.rank}`, 104, y, 17, r.rank <= 3 ? GOLD : '#d8d0e8', { wt: 900 });
			text(g, r.name, 140, y, 17, r.you ? '#fff4c8' : '#efe6ff', { al: 'left', wt: r.you ? 900 : 600 });
			text(g, `${r.rating}`, 620, y, 17, '#bff8ff', { al: 'right' });
		});
		panel(g, 700, 96, 520, 360, 18, 0.82);
		hallHead(g, 'THE FINAL', 126);
		text(g, final.name, 960, 170, 26, '#ffb08a', { font: SERIF });
		text(g, `Lv ${final.lv} · FIRE · 45 HP · starts with 3 banked energy`, 960, 202, 16, '#efe6ff', { wt: 700 });
		text(g, `Stadium badges: ${badgeCount(p)}/5`, 960, 250, 22, finalOpen(p) ? '#9dffb0' : '#ffd0a0');
		text(g, p.champion ? 'You are the champion. Defend the title any time.' : 'Beat all five stadium owners to step into the final.', 960, 284, 15, '#d8d0e8', { wt: 600, maxW: 480 });
		button(g, 'CHALLENGE THE CHAMPION', 790, 330, 340, 60, () => app.go('battle', { foe: foeOf(NODE.hall), seed: (p.battles + 1) * 104729 }), { primary: true, disabled: !finalOpen(p) });
		panel(g, 700, 476, 520, 300, 18, 0.82);
		hallHead(g, 'YOUR RECORD', 506, 24);
		[`Battles ${p.battles} · Wins ${p.wins} · Losses ${p.losses}`, `Rating ${p.rating}`, `Stars ${Object.values(p.stars).reduce((a, s) => a + s, 0)}/15`].forEach((ln, i) => text(g, ln, 960, 548 + i * 32, 19, '#efe6ff', { wt: 700 }));
		button(g, 'BACK TO MAP', 860, 690, 200, 54, () => app.go('map'));
		drawFinish(g, 0.6);
	},
};

// The Dragon's Hoard: supplies, magic, summon gate, selling.
let tab = 'bazaar', pulled = null, pickSell = null;
const magicViews = MAGIC.map((m) => makeMagic(m.id, 'P'));
const did = (r, msg) => say(r.ok ? msg : r.why);
const head = (g, str, x, y, size = 24, color = '#ffe7a0') => text(g, str, x, y, size, color, { wt: 900, font: SERIF });
const RANK = ['R', 'SR', 'SSR', 'L'];
function bazaar(g) {
	const p = app.p, L = { al: 'left' };
	panel(g, 40, 140, 520, 600, 18, 0.82);
	head(g, 'SUPPLIES & GEAR', 300, 170);
	[
		['Potion', 'Heals every fainted monster', PRICES.potion, 'potion', `${p.potions} owned`],
		['Trail Pass', 'Reopens a blocked road', PRICES.pass, 'pass', `${p.passes} owned`],
		...Object.entries(GEAR).map(([id, it]) => [it.name, `+${it.bonus} ${it.stat.toUpperCase()} when equipped`, it.price, id, `${p.gear.filter((x) => x === id).length} owned`]),
	].forEach(([name, desc, price, id, owned], i) => {
		const y = 200 + i * 88;
		text(g, name, 64, y + 18, 22, '#fff1d8', { al: 'left', font: SERIF });
		text(g, `${desc} · ${owned}`, 64, y + 44, 14, '#d8d0e8', { al: 'left', wt: 600 });
		coinEmblem(g, 400, y + 30, 12);
		text(g, String(price), 418, y + 31, 20, '#ffe6a0', L);
		button(g, 'BUY', 460, y + 10, 80, 42, () => did(buy(p, id), `Bought ${name}`), { disabled: p.coins < price });
	});
	panel(g, 590, 140, 650, 600, 18, 0.82);
	head(g, `MAGIC CARDS · ${PRICES.magic} EACH · CLICK TO BUY`, 915, 170, 22, '#7af7e0');
	magicViews.forEach((v, i) => {
		const x = 650 + (i % 5) * 124, y = 268 + Math.floor(i / 5) * 160;
		button(g, '', x - 54, y - 76, 108, 152, () => did(buy(p, v.id), `${v.name} joins your collection`), { color: '#1d3a44' });
		drawCard(g, v, x, y, 0.84, { t: clock.t, live: p.coins >= PRICES.magic });
	});
}
function gate(g) {
	const p = app.p, t = clock.t, cx = 420, cy = 400;
	glow(g, cx, cy, 300, '#b25cff', 0.35);
	for (let i = 0; i < 3; i++) {
		g.save(); g.translate(cx, cy); g.rotate(t * (0.3 + i * 0.2) * (i % 2 ? -1 : 1)); g.setLineDash([30 + i * 10, 16]);
		circle(g, 0, 0, 170 - i * 34); stroke(g, rgba(['#ffd84a', '#c07bff', '#7af7e0'][i], 0.7), 5 - i);
		g.restore();
	}
	coinEmblem(g, cx, cy, 70 + Math.sin(t * 2) * 4);
	text(g, 'SUMMON GATE', cx, 180, 34, '#ffe7a0', { wt: 900, font: SERIF, lw: 6, sc: '#1a0a06' });
	button(g, `SUMMON x1 · ${GACHA.single}`, cx - 250, 620, 240, 60, () => doSummon(1), { primary: true, disabled: p.coins < GACHA.single });
	button(g, `SUMMON x10 · ${GACHA.ten}`, cx + 10, 620, 240, 60, () => doSummon(10), { primary: true, disabled: p.coins < GACHA.ten });
	panel(g, 760, 140, 480, 290, 18, 0.84);
	head(g, 'RATES', 1000, 170);
	['81.69%', '18%', '0.3%', '0.01%'].forEach((rate, i) => {
		const ts = TIER_STYLE[RANK[i]];
		text(g, ts.name.toUpperCase(), 800, 210 + i * 34, 18, ts.glow, { al: 'left' });
		text(g, rate, 1200, 210 + i * 34, 20, '#fff', { al: 'right', wt: 900 });
	});
	text(g, `SSR PITY ${p.pity.ssr}/${GACHA.pitySSR}`, 800, 360, 16, '#d9a0ff', { al: 'left', wt: 900 });
	bar(g, 1000, 352, 200, 14, p.pity.ssr / GACHA.pitySSR, '#d9a0ff', '#8a2ae6');
	text(g, `LEGEND PITY ${p.pity.l}/${GACHA.pityL}`, 800, 396, 16, '#ffd86a', { al: 'left', wt: 900 });
	bar(g, 1000, 388, 200, 14, p.pity.l / GACHA.pityL, '#ffe58a', '#c88a10');
	panel(g, 760, 450, 480, 290, 18, 0.84);
	text(g, pulled ? 'YOU SUMMONED' : 'Pity counters are saved with your journey.', 1000, 478, 18, '#9dffb0', { wt: 900 });
	pulled?.cards.forEach((c, i) => {
		const k = Math.min(1, Math.max(0, (t - pulled.t0 - i * 0.12) / 0.35)), one = pulled.cards.length === 1;
		if (k > 0) drawCard(g, cardView(c), one ? 1000 : 820 + (i % 5) * 90, one ? 600 : 560 + Math.floor(i / 5) * 118, one ? 1 : 0.62, { t, flip: k });
	});
}
function doSummon(count) {
	const r = summon(app.p, count);
	if (!r.ok) return say(r.why);
	pulled = { cards: r.pulled, t0: clock.t };
	const best = RANK[Math.max(...r.pulled.map((c) => RANK.indexOf(cardView(c).tier)))], col = TIER_STYLE[best].glow;
	ring(420, 400, col, 60, 0.8);
	burst('star', 420, 400, 40, { color: col, speed: 420, size: 10 });
	if (best === 'L') { flash(0.8, '#fff2b0'); confetti(420, 300, 120); banner('LEGENDARY!', { color: '#ffe27a', size: 80 }); }
	else if (best === 'SSR') { flash(0.5, '#e8c0ff'); banner('SUPER SPECIAL RARE!', { color: '#e0a8ff', size: 60 }); }
}
function selling(g) {
	const p = app.p, c = p.cards.find((x) => x.uid === pickSell);
	panel(g, 40, 140, 700, 600, 18, 0.82);
	head(g, 'PICK A CARD TO SELL', 390, 166, 20);
	collectionGrid(g, 60, 184, (x) => { pickSell = x.uid; }, pickSell);
	panel(g, 780, 140, 460, 600, 18, 0.82);
	if (!c) return text(g, 'Sold cards are gone for good.', 1010, 400, 18, '#d8d0e8', { wt: 700 });
	drawCard(g, cardView(c), 1010, 380, 1.5, { t: clock.t, live: true });
	button(g, `SELL FOR ${sellPrice(c)}`, 900, 640, 220, 58, () => { const r = sell(p, c.uid); did(r, `Sold for ${r.price}`); pickSell = null; }, { primary: true });
}
export const shopScene = {
	enter() { pulled = null; pickSell = null; },
	draw(g) {
		drawArena(g, 'FIRE', clock.t, 0, 0, 0.1);
		g.fillStyle = 'rgba(12,6,22,0.5)'; g.fillRect(0, 0, W, H);
		topBar(g, "THE DRAGON'S HOARD", W);
		[['bazaar', 'SUPPLIES'], ['gate', 'SUMMON'], ['sell', 'SELL']].forEach(([id, label], i) => button(g, label, 40 + i * 190, 82, 176, 46, () => { tab = id; }, { primary: tab === id }));
		button(g, 'BACK TO MAP', 1060, 82, 180, 46, () => app.go('map'));
		(tab === 'bazaar' ? bazaar : tab === 'gate' ? gate : selling)(g);
		drawFinish(g, 0.5);
	},
};

// Training: EXP, hidden abilities, merging, gear, the deck.
let selUid = null;
const done = (r, msg) => { say(r.ok ? msg : r.why); if (r.ok) burst('star', 1000, 330, 24, { color: '#ffe27a', speed: 260, size: 9 }); };
function monsterPanel(g, p, c) {
	const sp = MONSTERS[c.id], ab = ABILITIES[sp.ability], L = (wt, maxW) => ({ al: 'left', wt, maxW });
	const dupes = p.cards.filter((x) => x.uid !== c.uid && x.id === c.id).length, owned = [...new Set(p.gear)];
	text(g, `Lv ${c.lv}/30`, 1010, 170, 26, '#fff1d8', { al: 'left', wt: 900, font: SERIF });
	bar(g, 1010, 190, 210, 12, c.lv >= 30 ? 1 : c.exp / monsterExpToNext(c.lv), '#7de0ff', '#3a7cff');
	text(g, `${c.exp}/${monsterExpToNext(c.lv)} EXP`, 1010, 216, 14, '#d8d0e8', L(700));
	text(g, 'HIDDEN ABILITY', 1010, 252, 14, GOLD, L(900));
	text(g, c.hidden ? ab.name : `${ab.name} (locked)`, 1010, 276, 18, c.hidden ? '#9dffb0' : '#c8c0d8', L());
	text(g, ab.text, 1010, 300, 13, '#d8d0e8', L(600, 220));
	text(g, c.acc ? `Gear: ${GEAR[c.acc].name}` : 'No gear', 1010, 336, 15, '#ffd8a0', L(700));
	if (c.fainted) text(g, 'FAINTED: plays at half HP until a potion heals it', 1000, 420, 14, '#ff9a9a');
	button(g, `TRAIN · ${PRICES.train} → +${PRICES.trainExp} EXP`, 780, 470, 440, 50, () => done(train(p, c.uid), `${sp.name} trained`), { disabled: p.coins < PRICES.train || c.lv >= 30 });
	button(g, c.hidden ? 'ABILITY UNLOCKED' : `UNLOCK ABILITY · ${HIDDEN_PRICE[sp.tier]}`, 780, 530, 440, 50, () => done(unlockHidden(p, c.uid), `${ab.name} unlocked`), { disabled: c.hidden || p.coins < HIDDEN_PRICE[sp.tier] });
	button(g, `MERGE DUPLICATE (${dupes}) → +2 LV`, 780, 590, 440, 50, () => done(merge(p, c.uid), `${sp.name} grows stronger`), { disabled: !dupes });
	button(g, owned.length ? `EQUIP ${GEAR[owned[0]].name.toUpperCase()}` : "NO GEAR (DRAGON'S HOARD)", 780, 650, 440, 50, () => done(equip(p, c.uid, owned[0]), 'Equipped'), { disabled: !owned.length });
}
export const trainingScene = {
	enter() { selUid = app.p.deck[0] ?? null; },
	draw(g) {
		const p = app.p, c = p.cards.find((x) => x.uid === selUid);
		drawArena(g, 'WIND', clock.t, 0, 0, 0.1);
		g.fillStyle = 'rgba(8,14,20,0.5)'; g.fillRect(0, 0, W, H);
		topBar(g, 'TRAINING', W);
		panel(g, 30, 84, 700, 700, 18, 0.82);
		text(g, `COLLECTION ${p.cards.length}/${capacityAt(p.level)} · capacity 10 + 2 x (Lv - 1), max 50 · DECK ${p.deck.length}/${DECK_MAX}`, 380, 108, 15, '#ffe7a0', { wt: 900 });
		collectionGrid(g, 50, 126, (x) => { selUid = x.uid; }, selUid);
		panel(g, 750, 84, 500, 700, 18, 0.82);
		button(g, 'BACK TO MAP', 1060, 96, 176, 42, () => app.go('map'));
		if (c) {
			const inDeck = p.deck.includes(c.uid);
			drawCard(g, cardView(c), 880, 300, 1.4, { t: clock.t, live: true });
			if (c.magic) text(g, 'Magic cards are cast once per battle and burn.', 1000, 520, 16, '#bffff2', { wt: 700 });
			else monsterPanel(g, p, c);
			button(g, inDeck ? 'REMOVE FROM DECK' : 'ADD TO DECK', 780, 710, 440, 54, () => { toggleDeck(p, c.uid); if (!inDeck && !p.deck.includes(c.uid)) say(`The deck holds ${DECK_MAX} cards`); }, { primary: true });
		} else text(g, 'Pick a card from your collection.', 1000, 400, 18, '#d8d0e8', { wt: 700 });
		drawFinish(g, 0.5);
	},
};

// Result: VICTORY (rewards, stars, captures, roads) or DEFEAT (fainted, PATH BLOCKED).
let R = null;
export const resultScene = {
	enter(arg) {
		R = { ...arg, t0: clock.t, fx: 0 };
		if (R.res.won) { confetti(320, 260); confetti(960, 260); coinShower(640, 330); }
	},
	update() {
		const k = clock.t - R.t0;
		if (R.res.won && k > R.fx + 1.6 && R.fx < 6) { R.fx = Math.floor(k); confetti(200 + ((R.fx * 397) % 880), 200, 40); }
	},
	draw: (g) => (R.res.won ? victory(g) : defeat(g)),
};
function title(g, str, color, sub, k) {
	const s = Math.min(1, k / 0.35);
	g.save(); g.translate(640, 128); g.scale(2 - s, 2 - s); g.globalAlpha = s;
	text(g, str, 0, 0, 118, color, { wt: 900, font: SERIF, lw: 12, sc: '#1a0a06', glow: 40, gc: rgba(color, 0.9) });
	g.restore();
	text(g, sub, 640, 206, 26, '#fff1d8', { wt: 700, font: SERIF, lw: 5 });
}
function stars(g, x, y, n, k) {
	for (let i = 0; i < 3; i++) {
		const on = i < n && k > 0.6 + i * 0.35;
		g.save(); g.shadowColor = '#ffcf4a'; g.shadowBlur = on ? 20 : 0;
		star(g, x + (i - 1) * 64, y - (i === 1 ? 10 : 0), 28, on);
		g.restore();
	}
}
function victory(g) {
	const { res, foe } = R, t = clock.t, k = t - R.t0, p = app.p, stadium = NODE[foe.nodeId].kind === 'stadium', grow = Math.min(1, k / 1.2);
	const n = Math.min(6, res.newCards.length), big = (c, sc) => ({ wt: 900, font: SERIF, lw: 6, sc });
	drawArena(g, R.theme, t, 0, 0, 0.6, 1);
	g.fillStyle = 'rgba(14,6,26,0.45)'; g.fillRect(0, 0, W, H);
	godRays(g, 640, 128, '#ffd27a', t * 3, 18, 520, 0.24);
	title(g, 'VICTORY', '#ffe27a', `You beat ${foe.name}!`, k);
	[[200, 'DRAGCOIN'], [540, 'TRAINER EXP'], [880, stadium ? 'STADIUM STARS' : 'RATING']].forEach(([x, label]) => { panel(g, x, 236, 300, 150, 16, 0.7); text(g, label, x + 150, 258, 16, GOLD, { wt: 900 }); });
	coinEmblem(g, 268, 318, 36);
	text(g, `+${Math.round(res.coins * grow)}`, 420, 318, 56, '#ffe6a0', big('#2a1206'));
	text(g, `${p.coins} in your purse`, 350, 366, 15, '#e8dcff', { wt: 700 });
	text(g, `+${Math.round(res.exp * grow)} EXP`, 690, 306, 44, '#9ff0ff', big('#08121a'));
	bar(g, 570, 338, 240, 14, p.level >= 21 ? 1 : (p.exp / expToNext(p.level)) * Math.min(1, k / 1.4), '#7de0ff', '#3a7cff');
	text(g, res.levelUps ? `LEVEL UP! NOW LV ${p.level}` : `TRAINER LV ${p.level}`, 690, 368, 17, res.levelUps ? '#ffe27a' : '#e8dcff', { wt: 900 });
	if (stadium) stars(g, 1030, 318, res.stars, k);
	else text(g, `+${res.rating}`, 1030, 318, 54, '#ffe6a0', big('#2a1206'));
	text(g, stadium ? 'half HP left · no monster lost' : 'Main Hall leaderboard', 1030, 366, 14, '#e8dcff', { wt: 700 });
	panel(g, 200, 400, 980, 262, 16, 0.6);
	text(g, n ? 'CAPTURED CARDS JOIN YOUR COLLECTION' : 'REWARD', 640, 424, 18, '#9dffb0', { wt: 900 });
	res.newCards.slice(0, 6).forEach((card, i) => {
		const fk = Math.min(1, Math.max(0, (k - 0.9 - i * 0.25) / 0.45));
		if (fk > 0) drawCard(g, cardView(card), 640 + (i - (n - 1) / 2) * 150, 540, 1.1, { t, flip: fk, lift: 0.6 });
	});
	if (!n) text(g, 'Keep R/SR captures in your hand at the end to add them to your collection.', 640, 540, 20, '#efe6ff', { wt: 700 });
	if (res.sold.length) text(g, `Collection full: ${res.sold.length} capture(s) sold for ${res.sold.reduce((a, s) => a + s.price, 0)}`, 640, 648, 15, '#ffd8a0', { wt: 700 });
	if (res.unlocked.length) { panel(g, 300, 672, 680, 50, 25, 0.8, '#9dffb0'); text(g, `ROAD UNLOCKED: ${res.unlocked.join(', ')}`, 640, 698, 22, '#c8ffd4', { wt: 900, font: SERIF, maxW: 650 }); }
	button(g, 'CONTINUE', 540, 734, 200, 54, () => app.go('map'), { primary: true });
	drawFinish(g, 0.7);
}
function defeat(g) {
	const { res, foe } = R, t = clock.t, k = t - R.t0, p = app.p, n = Math.min(5, res.fainted.length);
	drawArena(g, R.theme, t, 0, 0, 0);
	g.fillStyle = 'rgba(30,4,10,0.62)'; g.fillRect(0, 0, W, H);
	glow(g, 640, 130, 420, '#ff2a2a', 0.25);
	motes(g, 'dust', t, 30);
	title(g, 'DEFEAT', '#ff8a8a', `${foe.name} wins this time`, k);
	panel(g, 160, 236, 960, 250, 16, 0.7, '#ff8a8a');
	text(g, n ? 'FAINTED: THEY FIGHT AT HALF HP UNTIL A POTION HEALS THEM' : 'Nobody fainted', 640, 260, 18, '#ffb0b0', { wt: 900 });
	res.fainted.slice(0, 5).forEach((card, i) => {
		const x = 640 + (i - (n - 1) / 2) * 180, sp = MONSTERS[card.id];
		drawCreature(g, sp, x, 420, 1.15, { gray: true });
		text(g, sp.name, x, 444, 18, '#d8d0e0', { font: SERIF });
		text(g, 'FAINTED', x, 466, 13, '#ff9a9a', { wt: 900, lw: 3 });
	});
	if (res.blocked) {
		const y = 548;
		for (let i = 0; i < 24; i++) { g.beginPath(); g.ellipse(236 + i * 34, y + Math.sin(i * 0.7) * 3, 22, i % 2 ? 4 : 12, 0, 0, TAU); stroke(g, i % 2 ? '#cbbcae' : '#857565', 8); }
		panel(g, 330, y - 44, 620, 88, 16, 0.92, '#ff5a5a');
		text(g, 'PATH BLOCKED', 640, y - 12, 44, '#ff6a5a', { wt: 900, font: SERIF, lw: 7, sc: '#1a0606', glow: 20, gc: 'rgba(255,60,40,0.8)' });
		text(g, `${res.blocked} holds the road. A Trail Pass (80) reopens it.`, 640, y + 26, 17, '#ffe0d8', { wt: 700 });
	}
	text(g, `Rating ${res.rating} · ${p.potions} potions · ${p.coins} dragcoin`, 640, 628, 18, '#efe6ff', { wt: 700 });
	button(g, `USE POTION (${p.potions})`, 300, 660, 240, 58, () => {
		const r = usePotion(p);
		if (!r.ok) return say(r.why);
		res.fainted = [];
		burst('star', 640, 380, 30, { color: '#7dff9a', speed: 300, size: 10 });
		say(`${r.healed} monster(s) healed`);
	}, { color: '#2a8a5a' });
	button(g, 'THE HOARD', 560, 660, 180, 58, () => app.go('shop'));
	button(g, 'MAP', 760, 660, 220, 58, () => app.go('map'), { primary: true });
	drawFinish(g, 0.8);
}
