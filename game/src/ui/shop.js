// The Dragcoin Bazaar: potions, Trail Passes, gear and magic; the summon gate (1x 100, 10x 900) with both pity
// counters on show; and selling cards back for dragcoin.
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { MAGIC } from '../data/magic.js';
import { TIER_STYLE } from '../data/monsters.js';
import { GEAR, PRICES, GACHA, buy, summon, sell, sellPrice } from '../meta/economy.js';
import { makeMagic } from '../rules/battle.js';
import { drawArena, drawFinish, W, H } from '../gfx/backdrop.js';
import { drawCard, coinEmblem } from '../gfx/cards.js';
import { burst, ring, confetti } from '../gfx/particles.js';
import { banner, flash } from '../gfx/fx.js';
import { SERIF, GOLD, TAU, text, panel, bar, glow, rgba } from '../gfx/paint.js';
import { button, say, topBar, cardView, collectionGrid } from './widgets.js';

let tab = 'bazaar';
let pulled = null;
let pickSell = null;
const magicViews = MAGIC.map((m) => makeMagic(m.id, 'P'));
const did = (r, msg) => say(r.ok ? msg : r.why);

function bazaar(ctx) {
  const p = app.p;
  panel(ctx, 40, 140, 520, 600, 18, 0.82);
  text(ctx, 'SUPPLIES & GEAR', 300, 170, { size: 24, weight: 900, font: SERIF, color: '#ffe7a0' });
  const rows = [
    ['Potion', 'Heals every fainted monster', PRICES.potion, 'potion', `${p.potions} owned`],
    ['Trail Pass', 'Reopens a blocked road', PRICES.pass, 'pass', `${p.passes} owned`],
    ...Object.entries(GEAR).map(([id, g]) => [g.name, `+${g.bonus} ${g.stat.toUpperCase()} when equipped`, g.price, id, `${p.gear.filter((x) => x === id).length} owned`]),
  ];
  rows.forEach(([name, desc, price, id, owned], i) => {
    const y = 200 + i * 88;
    text(ctx, name, 64, y + 18, { size: 22, weight: 800, font: SERIF, align: 'left', color: '#fff1d8' });
    text(ctx, `${desc} · ${owned}`, 64, y + 44, { size: 14, weight: 600, align: 'left', color: '#d8d0e8' });
    coinEmblem(ctx, 400, y + 30, 12);
    text(ctx, String(price), 418, y + 31, { size: 20, weight: 800, align: 'left', color: '#ffe6a0' });
    button(ctx, 'BUY', 460, y + 10, 80, 42, () => did(buy(p, id), `Bought ${name}`), { disabled: p.coins < price });
  });
  panel(ctx, 590, 140, 650, 600, 18, 0.82);
  text(ctx, `MAGIC CARDS · ${PRICES.magic} EACH · CLICK TO BUY`, 915, 170, { size: 22, weight: 900, font: SERIF, color: '#7af7e0' });
  magicViews.forEach((v, i) => {
    const x = 650 + (i % 5) * 124, y = 268 + Math.floor(i / 5) * 160;
    button(ctx, '', x - 54, y - 76, 108, 152, () => did(buy(p, v.id), `${v.name} joins your collection`), { color: '#1d3a44' });
    drawCard(ctx, v, x, y, 0.84, { t: clock.t, live: p.coins >= PRICES.magic });
  });
}

function gate(ctx) {
  const p = app.p;
  const t = clock.t;
  const cx = 420, cy = 400;
  glow(ctx, cx, cy, 300, '#b25cff', 0.35);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * (0.3 + i * 0.2) * (i % 2 ? -1 : 1));
    ctx.strokeStyle = rgba(['#ffd84a', '#c07bff', '#7af7e0'][i], 0.7);
    ctx.lineWidth = 5 - i;
    ctx.setLineDash([30 + i * 10, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, 170 - i * 34, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  coinEmblem(ctx, cx, cy, 70 + Math.sin(t * 2) * 4);
  text(ctx, 'SUMMON GATE', cx, 180, { size: 34, weight: 900, font: SERIF, color: '#ffe7a0', stroke: '#1a0a06', lw: 6 });
  button(ctx, `SUMMON x1 · ${GACHA.single}`, cx - 250, 620, 240, 60, () => doSummon(1), { primary: true, disabled: p.coins < GACHA.single });
  button(ctx, `SUMMON x10 · ${GACHA.ten}`, cx + 10, 620, 240, 60, () => doSummon(10), { primary: true, disabled: p.coins < GACHA.ten });
  panel(ctx, 760, 140, 480, 290, 18, 0.84);
  text(ctx, 'RATES', 1000, 170, { size: 24, weight: 900, font: SERIF, color: '#ffe7a0' });
  [['R', '81.69%'], ['SR', '18%'], ['SSR', '0.3%'], ['L', '0.01%']].forEach(([tier, rate], i) => {
    text(ctx, TIER_STYLE[tier].name.toUpperCase(), 800, 210 + i * 34, { size: 18, weight: 800, align: 'left', color: TIER_STYLE[tier].glow });
    text(ctx, rate, 1200, 210 + i * 34, { size: 20, weight: 900, align: 'right', color: '#fff' });
  });
  text(ctx, `SSR PITY ${p.pity.ssr}/${GACHA.pitySSR}`, 800, 360, { size: 16, weight: 900, align: 'left', color: '#d9a0ff' });
  bar(ctx, 1000, 352, 200, 14, p.pity.ssr / GACHA.pitySSR, '#d9a0ff', '#8a2ae6');
  text(ctx, `LEGEND PITY ${p.pity.l}/${GACHA.pityL}`, 800, 396, { size: 16, weight: 900, align: 'left', color: '#ffd86a' });
  bar(ctx, 1000, 388, 200, 14, p.pity.l / GACHA.pityL, '#ffe58a', '#c88a10');
  panel(ctx, 760, 450, 480, 290, 18, 0.84);
  text(ctx, pulled ? 'YOU SUMMONED' : 'Pity counters are saved with your journey.', 1000, 478, { size: 18, weight: 900, color: '#9dffb0' });
  if (pulled) pulled.cards.forEach((c, i) => {
    const k = Math.min(1, Math.max(0, (t - pulled.t0 - i * 0.12) / 0.35));
    if (k <= 0) return;
    const n = pulled.cards.length;
    const x = n === 1 ? 1000 : 820 + (i % 5) * 90, y = n === 1 ? 600 : 560 + Math.floor(i / 5) * 118;
    drawCard(ctx, cardView(c), x, y, n === 1 ? 1 : 0.62, { t, flip: k, faceDown: false });
  });
}

function doSummon(count) {
  const r = summon(app.p, count);
  if (!r.ok) return say(r.why);
  pulled = { cards: r.pulled, t0: clock.t };
  const best = r.pulled.map((c) => cardView(c).tier).sort((a, b) => ['R', 'SR', 'SSR', 'L'].indexOf(b) - ['R', 'SR', 'SSR', 'L'].indexOf(a))[0];
  ring(420, 400, TIER_STYLE[best].glow, 60, 0.8);
  burst('star', 420, 400, 40, { color: TIER_STYLE[best].glow, speed: 420, size: 10 });
  if (best === 'L') { flash(0.8, '#fff2b0'); confetti(420, 300, 120); banner('LEGENDARY!', { color: '#ffe27a', size: 80 }); }
  else if (best === 'SSR') { flash(0.5, '#e8c0ff'); banner('SUPER SPECIAL RARE!', { color: '#e0a8ff', size: 60 }); }
}

function selling(ctx) {
  const p = app.p;
  panel(ctx, 40, 140, 700, 600, 18, 0.82);
  text(ctx, 'PICK A CARD TO SELL', 390, 166, { size: 20, weight: 900, font: SERIF, color: '#ffe7a0' });
  collectionGrid(ctx, 60, 184, (c) => { pickSell = c.uid; }, pickSell);
  panel(ctx, 780, 140, 460, 600, 18, 0.82);
  const c = p.cards.find((x) => x.uid === pickSell);
  if (!c) return text(ctx, 'Sold cards are gone for good.', 1010, 400, { size: 18, weight: 700, color: '#d8d0e8' });
  drawCard(ctx, cardView(c), 1010, 380, 1.5, { t: clock.t, live: true });
  button(ctx, `SELL FOR ${sellPrice(c)}`, 900, 640, 220, 58, () => { const r = sell(p, c.uid); did(r, `Sold for ${r.price}`); pickSell = null; }, { primary: true });
}

export const shopScene = {
  enter() { pulled = null; pickSell = null; },
  draw(ctx) {
    drawArena(ctx, 'FIRE', clock.t, 0, 0, 0.1);
    ctx.fillStyle = 'rgba(12,6,22,0.5)';
    ctx.fillRect(0, 0, W, H);
    topBar(ctx, 'DRAGCOIN BAZAAR', W);
    [['bazaar', 'BAZAAR'], ['gate', 'SUMMON'], ['sell', 'SELL']].forEach(([id, label], i) => button(ctx, label, 40 + i * 190, 82, 176, 46, () => { tab = id; }, { primary: tab === id }));
    button(ctx, 'BACK TO MAP', 1060, 82, 180, 46, () => app.go('map'));
    if (tab === 'bazaar') bazaar(ctx);
    else if (tab === 'gate') gate(ctx);
    else selling(ctx);
    drawFinish(ctx, 0.5);
  },
};
