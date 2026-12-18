// Shared UI parts: buttons, toast, logo, top bar, card views, collection grid, save slots.
import { app, clock, pointer, zone, over, readSlot, SLOTS, slotInfo, writeSlot, exportFile, importFile } from '../core.js';
import { MONSTER_COUNT, LEGENDARY_COUNT, ELEMENTS, MAGIC_COUNT, STADIUM_COUNT } from '../data.js';
import { badgeCount, expToNext, capacityAt, GEAR } from '../meta.js';
import { makeMonster, makeMagic } from '../rules/battle.js';
import { drawCard, coinEmblem } from '../gfx/cards.js';
import { SERIF, SANS, GOLD, text, panel, bar, glow, grad, rgba, shade, rrect, circle, fill, stroke } from '../gfx/paint.js';

export const FOOTER = `${MONSTER_COUNT} MONSTERS · ${ELEMENTS.length} ELEMENTS · ${MAGIC_COUNT} MAGIC CARDS · ${STADIUM_COUNT} STADIUMS · ${LEGENDARY_COUNT} LEGENDARIES`;
export const HOOK = 'Every monster that falls joins the side that beat it.';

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
