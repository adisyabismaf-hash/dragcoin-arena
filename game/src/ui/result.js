// After a battle. VICTORY counts up dragcoin and EXP, fills stadium stars, flips in the captured cards that join
// the collection and names the roads that opened, under confetti and a coin shower. DEFEAT shows who fainted,
// the PATH BLOCKED chain when a road duel was lost, and the way back: a potion or the Bazaar.
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { MONSTERS } from '../data/monsters.js';
import { NODE } from '../data/world.js';
import { usePotion } from '../meta/economy.js';
import { expToNext } from '../meta/progress.js';
import { drawArena, drawFinish, W, H } from '../gfx/backdrop.js';
import { drawCreature } from '../gfx/creature.js';
import { drawCard, coinEmblem } from '../gfx/cards.js';
import { confetti, coinShower, burst } from '../gfx/particles.js';
import { SERIF, GOLD, TAU, text, panel, bar, glow, rgba } from '../gfx/paint.js';
import { button, say, cardView } from './widgets.js';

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
  draw(ctx) { R.res.won ? victory(ctx) : defeat(ctx); },
};

function sunburst(ctx, x, y, color, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.15);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    ctx.rotate(TAU / 18);
    const g = ctx.createLinearGradient(0, 0, 520, 0);
    g.addColorStop(0, rgba(color, 0.22));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(520, -46);
    ctx.lineTo(520, 46);
    ctx.fill();
  }
  ctx.restore();
}

function title(ctx, str, color, sub, k) {
  const s = Math.min(1, k / 0.35);
  ctx.save();
  ctx.translate(640, 128);
  ctx.scale(2 - s, 2 - s);
  ctx.globalAlpha = s;
  text(ctx, str, 0, 0, { size: 118, weight: 900, font: SERIF, color, stroke: '#1a0a06', lw: 12, glow: 40, glowColor: rgba(color, 0.9) });
  ctx.restore();
  text(ctx, sub, 640, 206, { size: 26, weight: 700, font: SERIF, color: '#fff1d8', stroke: '#140818', lw: 5 });
}

function stars(ctx, x, y, n, of, k) {
  for (let i = 0; i < of; i++) {
    const on = i < n && k > 0.6 + i * 0.35;
    ctx.save();
    ctx.translate(x + (i - (of - 1) / 2) * 64, y - (i === 1 ? 10 : 0));
    ctx.beginPath();
    for (let j = 0; j < 10; j++) ctx.lineTo(Math.cos(-Math.PI / 2 + (j * Math.PI) / 5) * (j % 2 ? 12 : 28), Math.sin(-Math.PI / 2 + (j * Math.PI) / 5) * (j % 2 ? 12 : 28));
    ctx.closePath();
    ctx.fillStyle = on ? '#ffd23a' : 'rgba(255,255,255,0.12)';
    if (on) { ctx.shadowColor = '#ffcf4a'; ctx.shadowBlur = 20; }
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = on ? '#fff4c0' : 'rgba(255,255,255,0.35)';
    ctx.stroke();
    ctx.restore();
  }
}

function victory(ctx) {
  const { res, foe } = R;
  const t = clock.t, k = t - R.t0;
  drawArena(ctx, R.theme, t, 0, 0, 0.6);
  ctx.fillStyle = 'rgba(14,6,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  sunburst(ctx, 640, 128, '#ffd27a', t);
  title(ctx, 'VICTORY', '#ffe27a', `You beat ${foe.name}!`, k);
  const tiles = [[200, 'DRAGCOIN'], [540, 'TRAINER EXP'], [880, NODE[foe.nodeId].kind === 'stadium' ? 'STADIUM STARS' : 'RATING']];
  tiles.forEach(([x, label]) => { panel(ctx, x, 236, 300, 150, 16, 0.7); text(ctx, label, x + 150, 258, { size: 16, weight: 900, color: GOLD }); });
  const c = Math.round(res.coins * Math.min(1, k / 1.2));
  coinEmblem(ctx, 268, 318, 36);
  text(ctx, `+${c}`, 420, 318, { size: 56, weight: 900, font: SERIF, color: '#ffe6a0', stroke: '#2a1206', lw: 6 });
  text(ctx, `${app.p.coins} in your purse`, 350, 366, { size: 15, weight: 700, color: '#e8dcff' });
  text(ctx, `+${Math.round(res.exp * Math.min(1, k / 1.2))} EXP`, 690, 306, { size: 44, weight: 900, font: SERIF, color: '#9ff0ff', stroke: '#08121a', lw: 6 });
  bar(ctx, 570, 338, 240, 14, app.p.level >= 21 ? 1 : (app.p.exp / expToNext(app.p.level)) * Math.min(1, k / 1.4), '#7de0ff', '#3a7cff');
  text(ctx, res.levelUps ? `LEVEL UP! NOW LV ${app.p.level}` : `TRAINER LV ${app.p.level}`, 690, 368, { size: 17, weight: 900, color: res.levelUps ? '#ffe27a' : '#e8dcff' });
  if (NODE[foe.nodeId].kind === 'stadium') stars(ctx, 1030, 318, res.stars, 3, k);
  else text(ctx, `+${res.rating}`, 1030, 318, { size: 54, weight: 900, font: SERIF, color: '#ffe6a0', stroke: '#2a1206', lw: 6 });
  text(ctx, NODE[foe.nodeId].kind === 'stadium' ? 'half HP left · no monster lost' : 'Main Hall leaderboard', 1030, 366, { size: 14, weight: 700, color: '#e8dcff' });
  panel(ctx, 200, 400, 980, 262, 16, 0.6);
  text(ctx, res.newCards.length ? 'CAPTURED CARDS JOIN YOUR COLLECTION' : 'REWARD', 640, 424, { size: 18, weight: 900, color: '#9dffb0' });
  if (res.newCards.length) {
    const n = res.newCards.length;
    res.newCards.slice(0, 6).forEach((card, i) => {
      const fk = Math.min(1, Math.max(0, (k - 0.9 - i * 0.25) / 0.45));
      if (fk <= 0) return;
      drawCard(ctx, cardView(card), 640 + (i - (Math.min(6, n) - 1) / 2) * 150, 540, 1.1, { t, flip: fk, faceDown: false, lift: 0.6 });
    });
  } else {
    text(ctx, 'Keep R/SR captures in your hand at the end to add them to your collection.', 640, 540, { size: 20, weight: 700, color: '#efe6ff' });
  }
  if (res.sold.length) text(ctx, `Collection full: ${res.sold.length} capture(s) sold for ${res.sold.reduce((a, s) => a + s.price, 0)}`, 640, 648, { size: 15, weight: 700, color: '#ffd8a0' });
  if (res.unlocked.length) {
    panel(ctx, 300, 672, 680, 50, 25, 0.8, '#9dffb0');
    text(ctx, `ROAD UNLOCKED: ${res.unlocked.join(', ')}`, 640, 698, { size: 22, weight: 900, font: SERIF, color: '#c8ffd4', maxW: 650 });
  }
  button(ctx, 'CONTINUE', 540, 734, 200, 54, () => app.go('map'), { primary: true });
  drawFinish(ctx, 0.7);
}

function defeat(ctx) {
  const { res, foe } = R;
  const t = clock.t, k = t - R.t0;
  drawArena(ctx, R.theme, t, 0, 0, 0);
  ctx.fillStyle = 'rgba(30,4,10,0.62)';
  ctx.fillRect(0, 0, W, H);
  glow(ctx, 640, 130, 420, '#ff2a2a', 0.25);
  title(ctx, 'DEFEAT', '#ff8a8a', `${foe.name} wins this time`, k);
  panel(ctx, 160, 236, 960, 250, 16, 0.7, '#ff8a8a');
  text(ctx, res.fainted.length ? 'FAINTED: THEY FIGHT AT HALF HP UNTIL A POTION HEALS THEM' : 'Nobody fainted', 640, 260, { size: 18, weight: 900, color: '#ffb0b0' });
  res.fainted.slice(0, 5).forEach((card, i) => {
    const x = 640 + (i - (Math.min(5, res.fainted.length) - 1) / 2) * 180;
    drawCreature(ctx, MONSTERS[card.id], x, 430, 1, { t: 0, gray: true, face: 1 });
    text(ctx, MONSTERS[card.id].name, x, 452, { size: 18, weight: 800, font: SERIF, color: '#d8d0e0' });
    text(ctx, 'FAINTED', x, 300, { size: 16, weight: 900, color: '#ff9a9a', stroke: '#140818', lw: 4 });
  });
  if (res.blocked) {
    const y = 548;
    ctx.save();
    ctx.strokeStyle = '#9a8a7a';
    ctx.lineWidth = 9;
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.ellipse(250 + i * 52, y + Math.sin(i) * 3, 22, 12, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
    panel(ctx, 330, y - 44, 620, 88, 16, 0.92, '#ff5a5a');
    text(ctx, 'PATH BLOCKED', 640, y - 12, { size: 44, weight: 900, font: SERIF, color: '#ff6a5a', stroke: '#1a0606', lw: 7, glow: 20, glowColor: 'rgba(255,60,40,0.8)' });
    text(ctx, `${res.blocked} holds the road. A Trail Pass (80) reopens it.`, 640, y + 26, { size: 17, weight: 700, color: '#ffe0d8' });
  }
  text(ctx, `Rating ${res.rating} · ${app.p.potions} potions · ${app.p.coins} dragcoin`, 640, 628, { size: 18, weight: 700, color: '#efe6ff' });
  button(ctx, `USE POTION (${app.p.potions})`, 300, 660, 240, 58, () => {
    const r = usePotion(app.p);
    if (!r.ok) return say(r.why);
    res.fainted = [];
    burst('star', 640, 380, 30, { color: '#7dff9a', speed: 300, size: 10 });
    say(`${r.healed} monster(s) healed`);
  }, { color: '#2a8a5a' });
  button(ctx, 'BAZAAR', 560, 660, 180, 58, () => app.go('shop'));
  button(ctx, 'MAP', 760, 660, 220, 58, () => app.go('map'), { primary: true });
  drawFinish(ctx, 0.8);
}
