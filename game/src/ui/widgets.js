// Shared UI: buttons, the toast line, the trainer's top bar, the logo, collection card views and the
// save/load panel used by the title screen and the map.
import { app } from '../app.js';
import { zone, over, pointer } from '../core/input.js';
import { clock } from '../core/tween.js';
import { SLOTS, slotInfo, readSlot, writeSlot, exportFile, importFile } from '../core/store.js';
import { SERIF, SANS, GOLD, TAU, rrect, text, panel, bar, rgba, shade, glow } from '../gfx/paint.js';
import { coinEmblem, drawCard } from '../gfx/cards.js';
import { makeMonster, makeMagic } from '../rules/battle.js';
import { GEAR } from '../meta/economy.js';
import { capacityAt, expToNext, badgeCount } from '../meta/progress.js';

export function button(ctx, label, x, y, w, h, fn, o = {}) {
  const off = !!o.disabled;
  const hot = !off && over(x, y, w, h);
  if (!off) zone(x, y, w, h, fn);
  const base = o.color ?? (o.primary ? '#e3a12a' : '#3d2b5e');
  ctx.save();
  ctx.translate(0, hot && pointer.down ? 2 : 0);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  rrect(ctx, x, y, w, h, Math.min(16, h / 2.4));
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, hot ? 0.5 : 0.3));
  g.addColorStop(0.5, shade(base, hot ? 0.12 : 0));
  g.addColorStop(1, shade(base, -0.45));
  ctx.fillStyle = off ? '#38323f' : g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2;
  ctx.strokeStyle = off ? '#57506a' : hot ? '#fff4cc' : o.primary ? '#ffe7a0' : rgba(GOLD, 0.65);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size: o.size ?? Math.min(24, h * 0.44), weight: 800, color: off ? '#8b849a' : o.primary ? '#2a1404' : '#fff3d6', font: SERIF, maxW: w - 14 });
  ctx.restore();
  return hot;
}

const toast = { msg: '', t0: -99 };
export const say = (msg) => { toast.msg = msg; toast.t0 = clock.t; };
export function drawToast(ctx, W) {
  const k = clock.t - toast.t0;
  if (k > 2.6 || !toast.msg) return;
  ctx.save();
  ctx.globalAlpha = k > 2.2 ? (2.6 - k) / 0.4 : 1;
  ctx.font = `700 22px ${SANS}`;
  const w = ctx.measureText(toast.msg).width + 50;
  panel(ctx, W / 2 - w / 2, 84, w, 44, 22, 0.85);
  text(ctx, toast.msg, W / 2, 107, { size: 22, weight: 700, color: '#fff4d8' });
  ctx.restore();
}

// The big gold title, used on the title screen and on the battle cover plaque.
export function logo(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  glow(ctx, 0, 0, 260, '#ffb347', 0.3);
  ctx.font = `900 104px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const g = ctx.createLinearGradient(0, -50, 0, 50);
  g.addColorStop(0, '#fff8d8');
  g.addColorStop(0.45, '#ffd25a');
  g.addColorStop(0.55, '#d78a16');
  g.addColorStop(1, '#ffe08a');
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#2a1206';
  ctx.strokeText('DRAGCOIN', 0, 0);
  ctx.shadowColor = 'rgba(255,190,80,0.9)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = g;
  ctx.fillText('DRAGCOIN', 0, 0);
  ctx.shadowBlur = 0;
  ctx.restore();
  text(ctx, 'A  R  E  N  A', x, y + 70 * s, { size: 44 * s, weight: 800, color: '#fff1cc', font: SERIF, stroke: '#2a1206', lw: 8 * s, glow: 18, glowColor: 'rgba(255,160,60,0.8)' });
}

export function coinCount(ctx, n, x, y, size = 22) {
  coinEmblem(ctx, x, y, size * 0.62);
  text(ctx, String(n), x + size * 0.9, y + 1, { size, weight: 800, color: '#ffe6a0', align: 'left', font: SERIF });
}

export function topBar(ctx, title, W) {
  const p = app.p;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, 70);
  g.addColorStop(0, 'rgba(12,6,24,0.92)');
  g.addColorStop(1, 'rgba(12,6,24,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 68);
  ctx.fillStyle = rgba(GOLD, 0.6);
  ctx.fillRect(0, 67, W, 2);
  ctx.restore();
  text(ctx, title, 24, 34, { size: 30, weight: 900, color: '#ffe7a0', align: 'left', font: SERIF, stroke: '#1a0a06', lw: 5 });
  const x0 = 330;
  ctx.beginPath();
  ctx.arc(x0, 34, 24, 0, TAU);
  ctx.fillStyle = '#5a2a8a';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  text(ctx, `${p.level}`, x0, 35, { size: 24, weight: 900, font: SERIF });
  text(ctx, 'TRAINER LV', x0 + 34, 22, { size: 13, weight: 800, color: '#d9c8ff', align: 'left' });
  bar(ctx, x0 + 34, 34, 150, 12, p.level >= 21 ? 1 : p.exp / expToNext(p.level), '#7de0ff', '#3a7cff');
  text(ctx, `CARDS ${p.cards.length}/${capacityAt(p.level)}`, x0 + 210, 34, { size: 19, weight: 800, align: 'left', color: '#e8e0ff' });
  coinCount(ctx, p.coins, x0 + 380, 34, 24);
  text(ctx, `♥ ${p.potions} POTIONS   ❖ ${p.passes} PASSES   ★ ${badgeCount(p)}/5 BADGES`, x0 + 500, 34, { size: 18, weight: 700, align: 'left', color: '#f3e6ff' });
}

const views = new Map();
export function cardView(c) {
  const key = `${c.uid}:${c.lv}:${c.acc}:${c.hidden}:${c.fainted}`;
  let v = views.get(key);
  if (!v) {
    v = c.magic ? makeMagic(c.magic, 'P', c.uid) : makeMonster({ id: c.id, lv: c.lv, acc: c.acc ? GEAR[c.acc] : null, hidden: c.hidden, fainted: c.fainted }, 'P');
    v.uid = c.uid;
    views.set(key, v);
  }
  return v;
}

// The collection as a 10-wide grid of small cards; the deck is marked, fainted cards are dimmed.
export function collectionGrid(ctx, x, y, pick, selUid) {
  const p = app.p;
  p.cards.forEach((c, i) => {
    const cx = x + (i % 10) * 66 + 33, cy = y + Math.floor(i / 10) * 96 + 46;
    const hot = over(cx - 30, cy - 42, 60, 84);
    zone(cx - 30, cy - 42, 60, 84, () => pick(c));
    drawCard(ctx, cardView(c), cx, cy - (hot ? 5 : 0), 0.5, { t: clock.t, selected: c.uid === selUid, live: true, dim: c.fainted ? 0.5 : 0 });
    if (p.deck.includes(c.uid)) text(ctx, 'DECK', cx, cy + 46, { size: 11, weight: 900, color: '#9dffb0', stroke: '#140818', lw: 3 });
    if (c.fainted) text(ctx, 'FAINTED', cx, cy, { size: 11, weight: 900, color: '#ff9a9a', stroke: '#140818', lw: 3 });
  });
}

// Save or load panel: three slots and the autosave, plus .json export and import.
export const slotsPanel = { open: null };
export function drawSlotsPanel(ctx, W, H) {
  const mode = slotsPanel.open;
  if (!mode) return;
  ctx.fillStyle = 'rgba(5,2,12,0.7)';
  ctx.fillRect(0, 0, W, H);
  zone(0, 0, W, H, () => {});
  const x = W / 2 - 330, y = 170;
  panel(ctx, x, y, 660, 460, 18, 0.92);
  text(ctx, mode === 'save' ? 'SAVE YOUR JOURNEY' : 'LOAD A JOURNEY', W / 2, y + 44, { size: 34, weight: 900, color: '#ffe7a0', font: SERIF });
  SLOTS.forEach((slot, i) => {
    const info = slotInfo(slot);
    const ry = y + 86 + i * 72;
    rrect(ctx, x + 30, ry, 600, 60, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    text(ctx, slot === 'auto' ? 'AUTOSAVE' : `SLOT ${slot}`, x + 50, ry + 30, { size: 22, weight: 900, align: 'left', font: SERIF, color: '#ffd98a' });
    text(ctx, info ? `Lv ${info.level} · ${info.coins} coins · ${info.badges} badges · ${info.at}` : 'empty', x + 190, ry + 30, { size: 17, weight: 600, align: 'left', color: info ? '#efe6ff' : '#8c84a0' });
    if (mode === 'load') button(ctx, 'LOAD', x + 510, ry + 10, 100, 40, () => { app.p = readSlot(slot); slotsPanel.open = null; app.go('map'); say('Journey loaded'); }, { disabled: !info });
    else if (slot !== 'auto') button(ctx, 'SAVE', x + 510, ry + 10, 100, 40, () => { say(writeSlot(slot, app.p) ? `Saved to slot ${slot}` : 'Could not save'); });
  });
  if (mode === 'save') button(ctx, 'EXPORT .JSON', x + 30, y + 390, 200, 46, () => exportFile(app.p));
  else button(ctx, 'IMPORT .JSON', x + 30, y + 390, 200, 46, async () => {
    const p = await importFile();
    if (!p) return say('That file is not a Dragcoin Arena save');
    app.p = p;
    slotsPanel.open = null;
    app.go('map');
    say('Journey imported');
  });
  button(ctx, 'CLOSE', x + 470, y + 390, 160, 46, () => { slotsPanel.open = null; }, { primary: true });
}
