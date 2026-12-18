// VICTORY (rewards, stars, captured cards, opened roads) and DEFEAT (fainted monsters, PATH BLOCKED).
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { MONSTERS } from '../data/monsters.js';
import { NODE } from '../data/world.js';
import { usePotion } from '../meta/economy.js';
import { expToNext } from '../meta/progress.js';
import { drawArena, drawFinish, motes, W, H } from '../gfx/backdrop.js';
import { drawCreature } from '../gfx/creature.js';
import { drawCard, coinEmblem } from '../gfx/cards.js';
import { confetti, coinShower, burst } from '../gfx/particles.js';
import { SERIF, GOLD, TAU, text, panel, bar, glow, rgba, grad, fill, stroke, star } from '../gfx/paint.js';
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
  draw: (g) => (R.res.won ? victory(g) : defeat(g)),
};

function sunburst(g, x, y, color, t) {
  g.save();
  g.translate(x, y);
  g.rotate(t * 0.15);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    g.rotate(TAU / 18);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(520, -46);
    g.lineTo(520, 46);
    fill(g, grad(g, 0, 0, 520, 0, [rgba(color, 0.22), rgba(color, 0)]));
  }
  g.restore();
}

function title(g, str, color, sub, k) {
  const s = Math.min(1, k / 0.35);
  g.save();
  g.translate(640, 128);
  g.scale(2 - s, 2 - s);
  g.globalAlpha = s;
  text(g, str, 0, 0, 118, color, { wt: 900, font: SERIF, lw: 12, sc: '#1a0a06', glow: 40, gc: rgba(color, 0.9) });
  g.restore();
  text(g, sub, 640, 206, 26, '#fff1d8', { wt: 700, font: SERIF, lw: 5 });
}

function stars(g, x, y, n, k) {
  for (let i = 0; i < 3; i++) {
    const on = i < n && k > 0.6 + i * 0.35;
    g.save();
    g.shadowColor = '#ffcf4a';
    g.shadowBlur = on ? 20 : 0;
    star(g, x + (i - 1) * 64, y - (i === 1 ? 10 : 0), 28, on);
    g.restore();
  }
}

function victory(g) {
  const { res, foe } = R, t = clock.t, k = t - R.t0, p = app.p, stadium = NODE[foe.nodeId].kind === 'stadium', grow = Math.min(1, k / 1.2);
  const n = Math.min(6, res.newCards.length), big = (c, sc) => ({ wt: 900, font: SERIF, lw: 6, sc });
  drawArena(g, R.theme, t, 0, 0, 0.6, 1);
  g.fillStyle = 'rgba(14,6,26,0.45)';
  g.fillRect(0, 0, W, H);
  sunburst(g, 640, 128, '#ffd27a', t);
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
  if (res.unlocked.length) {
    panel(g, 300, 672, 680, 50, 25, 0.8, '#9dffb0');
    text(g, `ROAD UNLOCKED: ${res.unlocked.join(', ')}`, 640, 698, 22, '#c8ffd4', { wt: 900, font: SERIF, maxW: 650 });
  }
  button(g, 'CONTINUE', 540, 734, 200, 54, () => app.go('map'), { primary: true });
  drawFinish(g, 0.7);
}

function defeat(g) {
  const { res, foe } = R, t = clock.t, k = t - R.t0, p = app.p, n = Math.min(5, res.fainted.length);
  drawArena(g, R.theme, t, 0, 0, 0);
  g.fillStyle = 'rgba(30,4,10,0.62)';
  g.fillRect(0, 0, W, H);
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
    for (let i = 0; i < 24; i++) {
      g.beginPath();
      g.ellipse(236 + i * 34, y + Math.sin(i * 0.7) * 3, 22, i % 2 ? 4 : 12, 0, 0, TAU);
      stroke(g, i % 2 ? '#cbbcae' : '#857565', 8);
    }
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
