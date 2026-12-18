// The Dragon's Hoard (items, selling) and the summon gate (1x 100, 10x 900, pity shown).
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
import { SERIF, text, panel, bar, glow, rgba, circle, stroke } from '../gfx/paint.js';
import { button, say, topBar, cardView, collectionGrid } from './widgets.js';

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
    g.save();
    g.translate(cx, cy);
    g.rotate(t * (0.3 + i * 0.2) * (i % 2 ? -1 : 1));
    g.setLineDash([30 + i * 10, 16]);
    circle(g, 0, 0, 170 - i * 34);
    stroke(g, rgba(['#ffd84a', '#c07bff', '#7af7e0'][i], 0.7), 5 - i);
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
    g.fillStyle = 'rgba(12,6,22,0.5)';
    g.fillRect(0, 0, W, H);
    topBar(g, "THE DRAGON'S HOARD", W);
    [['bazaar', 'SUPPLIES'], ['gate', 'SUMMON'], ['sell', 'SELL']].forEach(([id, label], i) => button(g, label, 40 + i * 190, 82, 176, 46, () => { tab = id; }, { primary: tab === id }));
    button(g, 'BACK TO MAP', 1060, 82, 180, 46, () => app.go('map'));
    (tab === 'bazaar' ? bazaar : tab === 'gate' ? gate : selling)(g);
    drawFinish(g, 0.5);
  },
};
