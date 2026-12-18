// The battle table and HUD. It animates, one at a time, the events that rules/battle.js emits.
import { app } from '../app.js';
import { clock, tween, wait, ease } from '../core/tween.js';
import { zone, over, pointer, took } from '../core/input.js';
import { writeSlot } from '../core/store.js';
import { createBattle, beginTurn, playCard, targetsFor, canAfford, attackOrder, resolveAttack, finishClash, battleOutcome } from '../rules/battle.js';
import { chooseAction, predictStrikes } from '../rules/ai.js';
import { ELEMENTS, ELEMENT_STYLE } from '../data/elements.js';
import { STADIUM_RULES, foeDeck } from '../data/world.js';
import { ABILITIES } from '../data/monsters.js';
import { deckSpecs, applyBattleResult } from '../meta/progress.js';
import { GEAR } from '../meta/economy.js';
import { makeRng } from '../core/rng.js';
import { drawArena, drawArenaFront, layer, W, H } from '../gfx/backdrop.js';
import { drawCreature } from '../gfx/creature.js';
import { drawCard, CARD_W, CARD_H } from '../gfx/cards.js';
import { burst, elementBurst, shatter, ring } from '../gfx/particles.js';
import { fx, shake, flash, hitStop, pop, banner, shakeOffset } from '../gfx/fx.js';
import { SERIF, GOLD, TAU, text, panel, bar, rrect, circle, fill, stroke, hexPath, elementBadge, statBadge, magicIcon, rgba, grad, glow, glyph } from '../gfx/paint.js';
import { button, say } from './widgets.js';

// The table: a carved obsidian slab in the colosseum. Per side six monster slots (front 0-2, back 3-5), each
// monster standing in front of its card laid in a carved recess, and three magic slots at the back edge where a
// cast card is set face down, then flips as it activates.
const POS = {
  E: [[430, 352], [640, 352], [850, 352], [455, 282], [640, 282], [825, 282]],
  P: [[400, 476], [640, 476], [880, 476], [375, 584], [640, 584], [905, 584]],
};
const SCALE = { E: [0.62, 0.62, 0.62, 0.52, 0.52, 0.52], P: [0.82, 0.82, 0.82, 0.94, 0.94, 0.94] };
const MSLOT = { E: [[505, 202], [640, 202], [775, 202]], P: [[480, 642], [640, 642], [800, 642]] };
const SQ = 0.42, MS = 0.5;
const flat = (g, x, y, sq, fn) => { g.save(); g.translate(x, y); g.scale(1, sq); fn(); g.restore(); };
const cardSpot = (side, i) => [POS[side][i][0], POS[side][i][1] - 22 * SCALE[side][i], 0.62 * SCALE[side][i]];
const recess = (g, w, h) => { rrect(g, -w / 2, -h / 2, w, h, 8); fill(g, 'rgba(0,0,0,0.6)'); stroke(g, 'rgba(0,0,0,0.8)', 3); rrect(g, -w / 2, -h / 2 + 4, w, h, 8); stroke(g, 'rgba(255,240,220,0.16)', 2); };
const boards = new Map();
function board(theme) {
  if (boards.has(theme)) return boards.get(theme);
  const [c, g] = layer(W, H), el = ELEMENT_STYLE[theme] ?? { light: '#ffe7a0' }, gold = theme === 'HALL', rng = makeRng(77);
  const slab = (d = 0) => { g.beginPath(); [[372 + d, 176 + d], [908 - d, 176 + d], [1046 - d * 1.3, 668 - d], [234 + d * 1.3, 668 - d]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };
  g.beginPath();
  [[234, 668], [1046, 668], [1036, 696], [244, 696]].forEach(([x, y]) => g.lineTo(x, y));
  fill(g, '#050308');
  slab();
  g.shadowColor = '#000';
  g.shadowBlur = 40;
  fill(g, grad(g, 0, 176, 0, 668, ['#262033', '#15111e', '#0b0910']));
  g.shadowBlur = 0;
  g.save();
  g.clip();
  for (let i = 0; i < 1600; i++) { g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.3)'; g.fillRect(234 + rng.next() * 812, 176 + rng.next() * 492, 1 + rng.next() * 3, 1); }
  for (let i = 0; i < 22; i++) {
    let x = 234 + rng.next() * 812, y = 176 + rng.next() * 492;
    g.beginPath();
    for (let j = 0; j < 7; j++) g.lineTo((x += (rng.next() - 0.5) * 90), (y += (rng.next() - 0.5) * 40));
    stroke(g, rgba(el.light, 0.04 + rng.next() * 0.06), 1);
  }
  glow(g, 640, 220, 520, el.light, 0.1);
  g.restore();
  const trim = gold ? '#f6c453' : el.light, k = [[396, 200], [884, 200], [1015, 644], [265, 644]];
  slab(14);
  stroke(g, 'rgba(0,0,0,0.75)', 5);
  slab(16);
  stroke(g, rgba(trim, gold ? 0.9 : 0.35), gold ? 2.5 : 1.5);
  slab(34);
  stroke(g, rgba(trim, 0.16), 1.5);
  k.forEach((a, e) => {
    const b = k[(e + 1) % 4], n = (Math.hypot(b[0] - a[0], b[1] - a[1]) / 26) | 0;
    for (let j = 1; j < n; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / n, y = a[1] + ((b[1] - a[1]) * j) / n;
      g.beginPath();
      [[x, y - 4], [x + 6, y], [x, y + 4], [x - 6, y]].forEach(([px, py]) => g.lineTo(px, py));
      fill(g, 'rgba(0,0,0,0.6)');
      stroke(g, rgba(trim, 0.3), 1);
    }
    flat(g, ...a, 0.6, () => { circle(g, 0, 0, 16); fill(g, '#0a0810'); stroke(g, trim, 2); if (el.glyph) glyph(g, el.glyph, 0, 0, 9, trim); });
  });
  slab();
  stroke(g, gold ? '#ffe08a' : '#4a3e60', 2.5);
  g.beginPath();
  g.moveTo(236, 669);
  g.lineTo(1044, 669);
  stroke(g, rgba(trim, 0.45), 2);
  g.beginPath();
  g.moveTo(318, 414);
  g.lineTo(962, 414);
  stroke(g, 'rgba(0,0,0,0.7)', 5);
  Object.keys(ELEMENT_STYLE).forEach((e, i) => {
    const x = 640 + (i - 2) * 120, st = ELEMENT_STYLE[e];
    flat(g, x, 414, 0.5, () => { circle(g, 0, 0, 26); fill(g, '#0a0810'); stroke(g, rgba(st.color, 0.6), 2); glyph(g, st.glyph, 0, 0, 13, rgba(st.color, 0.85)); });
  });
  for (const side of ['P', 'E']) {
    POS[side].forEach((_, i) => { const [x, y, s] = cardSpot(side, i); flat(g, x, y, SQ, () => recess(g, CARD_W * s + 8, CARD_H * s + 8)); });
    for (const [x, y] of MSLOT[side]) flat(g, x, y, MS, () => { recess(g, CARD_W * 0.5 + 8, CARD_H * 0.5 + 8); magicIcon(g, 'halo', 0, 0, 18, 'rgba(122,247,224,0.45)'); });
  }
  boards.set(theme, c);
  return c;
}
const PLATE = { P: [160, 700], E: [180, 64] };
const DECK = { P: [1200, 716], E: [1200, 64] };
const DRAW_ORDER = [['E', 5], ['E', 3], ['E', 4], ['E', 2], ['E', 0], ['E', 1], ['P', 2], ['P', 0], ['P', 1], ['P', 5], ['P', 3], ['P', 4]];
// status: [icon, how ACTIVE MAGIC names it]
const STATUS = { shield: ['shield', 'Shield'], mirror: ['mirror', 'Mirror'], revive: ['halo', 'Revive'], confused: ['daze', 'Confused'], frozen: ['snow', 'Frozen'], weak: ['broken', 'Weakened'], taunt: ['chain', 'Taunt Lock'], rally: ['banner', 'Rally +30%'], haste: ['wing', 'Haste'] };

export let S = null;
const A = new WeakMap();
const anim = (m) => A.get(m) ?? A.set(m, { dx: 0, dy: 0, lean: 0, flash: 0, born: -9, hit: -9 }).get(m);
const feet = (side, slot) => POS[side][slot];
const hpOf = (m) => S.hp.get(m) ?? m.hp;
function bodyOf(card) {
  for (const side of ['P', 'E']) {
    const i = S.view[side].indexOf(card);
    if (i >= 0) return [POS[side][i][0], POS[side][i][1] - 52 * SCALE[side][i]];
  }
  return null;
}

export function setup(foe, seed, { player, instant = false } = {}) {
  const b = createBattle({
    seed, rule: foe.rule,
    player: player ?? { name: 'You', deck: deckSpecs(app.p, GEAR) },
    rival: { name: foe.name, title: foe.title, el: foe.el, deck: foeDeck(foe, seed) },
  });
  S = {
    b, foe, seed, theme: foe.tier === 'champion' ? 'HALL' : foe.el, view: { P: Array(6).fill(null), E: Array(6).fill(null) },
    hp: new WeakMap(), thp: { P: b.sides.P.hp, E: b.sides.E.hp }, plateHit: { P: -9, E: -9 }, arrived: new WeakSet(),
    flights: [], handPos: new Map(), busy: true, selected: null, showcase: null, switchPulse: -9, mx: 0, my: 0,
    sets: { P: [null, null, null], E: [null, null, null] }, crowd: foe.tier === 'champion' ? 1 : Math.min(1, 0.15 + foe.lv / 20),
  };
  b.sides.E.intent = 'Sizing you up';
  if (instant) for (const k of ['P', 'E']) b.sides[k].hand.forEach((c) => S.arrived.add(c));
  return S;
}

export const battleScene = {
  enter({ foe, seed }) {
    if (app.p.deck.length < 6) { say('Your deck needs at least 6 cards'); return app.go('map'); }
    setup(foe, seed);
    opening();
  },
  update(dt) {
    if (!S) return;
    for (const m of [...S.view.P, ...S.view.E]) if (m) anim(m).flash = Math.max(0, anim(m).flash - dt * 4);
    const k = Math.min(1, dt * 3);
    S.mx += ((pointer.x / W - 0.5) * 2 - S.mx) * k;
    S.my += ((pointer.y / H - 0.5) * 2 - S.my) * k;
    if (took(' ') || took('Enter')) endTurn();
    if (took('Escape') || took('click-empty')) S.selected = null;
  },
  draw: (g) => drawBattle(g),
};

async function opening() {
  const { b, foe } = S, rule = STADIUM_RULES[foe.rule];
  banner(foe.name.toUpperCase(), { sub: foe.title + (rule ? ' · ' + rule.name : ''), size: 54, life: 1.9, y: 400 });
  for (let i = 0; i < b.sides.P.hand.length; i++) {
    deal('P', b.sides.P.hand[i]);
    if (b.sides.E.hand[i]) deal('E', b.sides.E.hand[i]);
    await wait(0.08);
  }
  await wait(0.6);
  beginTurn(b, 'P');
  await playEvents();
  S.busy = false;
}

function handSlots(key) {
  const hand = S.b.sides[key].hand, n = hand.length, P = key === 'P';
  const gap = P ? Math.min(96, 760 / Math.max(1, n)) : Math.min(50, 420 / Math.max(1, n));
  return hand.map((card, i) => {
    const off = i - (n - 1) / 2;
    return P ? { card, x: 640 + off * gap, y: 736 + off * off * 1.3, rot: off * 0.03, s: 0.84, gap } : { card, x: 640 + off * gap, y: 44 - off * off * 0.5, rot: -off * 0.04, s: 0.56, gap };
  });
}
const handTarget = (key, card) => { const h = handSlots(key).find((x) => x.card === card); return h ? [h.x, h.y, h.rot] : [640, key === 'P' ? 736 : 44, 0]; };
const handFrom = (card, side) => S.handPos.get(card.uid) ?? [640, side === 'P' ? 736 : 34];

function flight(card, from, to, o = {}) {
  const s0 = o.s0 ?? 0.6, s1 = o.s1 ?? 0.84, arc = o.arc ?? 70, r1 = to[2] ?? 0;
  const f = { card, x: from[0], y: from[1], s: s0, rot: 0, faceDown: !!o.faceDown, flip: o.flip ? 0 : null }, sy0 = o.sy0 ?? 1, sy1 = o.sy1 ?? 1;
  S.flights.push(f);
  return tween(o.dur ?? 0.42, (k) => {
    const sk = Math.sin(k * Math.PI);
    f.sy = sy0 + (sy1 - sy0) * k;
    f.x = from[0] + (to[0] - from[0]) * k;
    f.y = from[1] + (to[1] - from[1]) * k - sk * arc;
    f.s = s0 + (s1 - s0) * k + (o.spin ? sk * 0.35 : 0);
    f.rot = r1 * k + (o.spin ? Math.sin(k * TAU) * 0.35 : 0);
    if (o.flip) f.flip = k;
    if (o.trail && clock.frame % 2 === 0) burst('star', f.x, f.y, 1, { speed: 30, color: o.trail, size: 9, life: 0.5 });
  }, ease.inOut).then(() => S.flights.splice(S.flights.indexOf(f), 1));
}

const deal = (key, card) => flight(card, DECK[key], handTarget(key, card), { faceDown: key === 'E', flip: key === 'P', s0: 0.5, s1: key === 'P' ? 0.84 : 0.56, arc: 40, dur: 0.38 }).then(() => S.arrived.add(card));

export async function playEvents() {
  const b = S.b;
  while (b.events.length) {
    const ev = b.events.shift();
    await ANIM[ev.t]?.(ev);
  }
  S.thp.P = b.sides.P.hp;
  S.thp.E = b.sides.E.hp;
}

function impact(ev, [x, y]) {
  if (ev.blocked || ev.reflected) {
    pop(ev.blocked ? 'BLOCKED' : 'MIRROR!', x, y, { color: '#8fe8ff', size: 34 });
    return ring(x, y + 30, '#bff4ff', 26);
  }
  const big = ev.dmg >= 10, sup = ev.mult > 1, res = ev.mult < 1;
  hitStop(big ? 0.09 : 0.06);
  shake(big ? 13 : 7);
  if (ev.to) {
    Object.assign(anim(ev.to), { flash: 1, hit: clock.t });
    S.hp.set(ev.to, Math.max(0, hpOf(ev.to) - ev.dmg));
  } else if (ev.trainer) {
    S.thp[ev.trainer] = Math.max(0, S.thp[ev.trainer] - ev.dmg);
    S.plateHit[ev.trainer] = clock.t;
    flash(0.22, ev.trainer === 'P' ? '#ff3030' : '#ffffff');
  }
  elementBurst(ev.from?.el ?? (ev.scorch ? 'FIRE' : null), x, y, sup ? 34 : 20, sup ? 340 : 240);
  const sub = sup ? 'SUPER EFFECTIVE +15%' : res ? 'RESISTED -15%' : ev.thorns ? 'THORNS' : ev.mirrored ? 'MIRRORED' : ev.scorch ? 'SCORCHED' : ev.confused ? 'CONFUSED!' : ev.trainer ? 'DIRECT HIT' : '';
  pop(`-${ev.dmg}`, x, y - 10, { color: sup ? '#ffd23a' : res ? '#aebbd2' : '#ffffff', size: sup ? 58 : 44, sub, subColor: sup ? '#ffe27a' : '#dfe6f5' });
}

const ANIM = {
  async draw(ev) { deal(ev.side, ev.card); await wait(0.12); },
  async energy(ev) {
    pop(`+${ev.gain} ENERGY`, ...(ev.side === 'P' ? [196, 748] : [210, 94]), { color: '#7ff6ff', size: 26, life: 1 });
    if (ev.side === 'P') banner('YOUR TURN', { size: 46, life: 0.9, y: 398, color: '#fff1c4' });
    await wait(0.15);
  },
  async summon({ card, side, slot }) {
    const [x, y] = feet(side, slot), s = SCALE[side][slot], [cx, cy, cs] = cardSpot(side, slot);
    if (!card.token) await flight(card, handFrom(card, side), [cx, cy], { flip: side === 'E', s0: side === 'P' ? 0.84 : 0.56, s1: cs, sy1: SQ, dur: 0.4, arc: 60 });
    S.view[side][slot] = card;
    S.hp.set(card, card.hp);
    Object.assign(anim(card), { born: clock.t, dx: 0, dy: 0, lean: 0 });
    ring(x, y, card.el ? ELEMENT_STYLE[card.el].color : '#d8c8a8', 32 * s);
    elementBurst(card.el, x, y - 40 * s, 26, 260);
    shake(4);
    await wait(0.22);
  },
  // Magic is set face down in a magic slot, flips as it activates, then rises to show what it does and burns.
  async cast({ card, side, target }) {
    const sets = S.sets[side], i = Math.max(0, sets.indexOf(null)), [mx, my] = MSLOT[side][i], set = { card, flip: null };
    await flight(card, handFrom(card, side), [mx, my], { faceDown: true, s0: side === 'P' ? 0.84 : 0.56, s1: 0.5, sy1: MS, dur: 0.36, arc: 40 });
    sets[i] = set;
    await wait(side === 'E' ? 0.5 : 0.2);
    ring(mx, my, '#7af7e0', 26);
    await tween(0.3, (k) => { set.flip = k; });
    await wait(0.15);
    sets[i] = null;
    await flight(card, [mx, my], [640, 392], { s0: 0.5, s1: 1.25, sy0: MS, dur: 0.3, arc: 20 });
    S.showcase = { card, burn: -1 };
    ring(640, 470, '#7af7e0', 40);
    if (target?.slot >= 0) {
      const [tx, ty] = feet(target.side, target.slot);
      burst('star', tx, ty - 50, 14, { speed: 160, color: '#bffff2', size: 9 });
      ring(tx, ty, '#7af7e0', 30);
    }
    if (card.id === 'overcharge') { S.thp[side] -= 3; pop('-3', ...PLATE[side], { color: '#ff8a8a', size: 36 }); }
    if (card.id === 'rally') for (const m of S.view[side]) if (m) burst('star', ...bodyOf(m), 8, { color: '#ffd84a', size: 8, speed: 120 });
    await wait(0.45);
  },
  async burn() {
    if (!S.showcase) return;
    S.showcase.burn = clock.t;
    burst('ember', 640, 392, 46, { speed: 170, jitter: 90, size: 6, life: 1.2 });
    pop('BURNED', 640, 300, { color: '#ffb36a', size: 38, sub: 'MAGIC IS SINGLE USE' });
    await wait(0.5);
    S.showcase = null;
  },
  async swap(ev) {
    const at = bodyOf(ev.card);
    if (at) { elementBurst(ev.to, ...at, 26); pop(`NOW ${ev.to}`, at[0], at[1] - 30, { color: ELEMENT_STYLE[ev.to].light, size: 30 }); }
    await wait(0.35);
  },
  async strike(ev) {
    const to = ev.to ? bodyOf(ev.to) : ev.trainer ? PLATE[ev.trainer] : null, from = ev.from && !ev.thorns ? bodyOf(ev.from) : null;
    if (!to) return;
    if (!from) {
      if (ev.spell) burst('spark', to[0], to[1] - 40, 10, { speed: 260, dir: Math.PI / 2, spread: 0.6 });
      impact(ev, to);
      return wait(0.28);
    }
    const a = anim(ev.from), dx = (to[0] - from[0]) * 0.6, dy = (to[1] - from[1]) * 0.6;
    await tween(0.14, (k) => { a.lean = -0.9 * k; });
    await tween(0.1, (k) => { a.dx = dx * k; a.dy = dy * k; a.lean = -0.9 + 1.9 * k; }, ease.in);
    impact(ev, to);
    tween(0.24, (k) => { a.dx = dx * (1 - k); a.dy = dy * (1 - k); a.lean = 1 - k; });
    await wait(0.3);
  },
  async frozen(ev) {
    const at = bodyOf(ev.card);
    if (at) { pop('FROZEN', ...at, { color: '#bfefff', size: 32 }); burst('star', ...at, 12, { color: '#dff8ff', speed: 140, size: 8 }); }
    await wait(0.4);
  },
  // The hook: the fallen monster shatters and its card flies to the winner's hand.
  async ko(ev) {
    const { card, side, slot } = ev, [x, y] = feet(side, slot), s = SCALE[side][slot];
    const st = card.el ? ELEMENT_STYLE[card.el] : { color: '#c8a878', light: '#f0dcb8', deep: '#6a4a2a' };
    flash(0.4);
    shake(15);
    hitStop(0.1);
    shatter(x, y - 50 * s, [st.color, st.light, '#ffffff', st.deep]);
    S.view[side][slot] = null;
    pop('KO!', x + 96 * s, y - 20 * s, { color: '#ffffff', size: 44 });
    await wait(0.35);
    if (ev.switched && ev.where === 'hand') {
      const mine = ev.by === 'P', col = mine ? '#9dffb0' : '#ff9a8a';
      tween(0.25, (k) => { fx.bars = k; });
      banner(mine ? 'JOINED YOUR SIDE' : 'TAKEN BY RIVAL', { sub: `${card.name} switches sides at 50% HP`, color: col, size: 58, life: 1.7, y: 404, band: false });
      S.switchPulse = clock.t;
      await flight(card, [x, y - 60 * s], handTarget(ev.by, card), { faceDown: !mine, flip: !mine, s0: 0.55, s1: mine ? 0.84 : 0.56, dur: 1, arc: 190, spin: true, trail: col });
      S.arrived.add(card);
      tween(0.3, (k) => { fx.bars = 1 - k; });
    } else if (ev.switched || ev.where) {
      S.arrived.add(card);
      pop(ev.where === 'discard' ? 'HAND FULL: DISCARDED' : 'BACK TO HAND', x, y - 40, { size: 24, color: '#ffe0a0' });
      await wait(0.3);
    } else if (ev.fainted || ev.token) {
      pop(card.token ? 'SMASHED' : 'FAINTED', x, y - 40, { size: 28, color: '#c8c0d8' });
      await wait(0.3);
    }
  },
  async revive(ev) {
    const at = bodyOf(ev.card);
    S.hp.set(ev.card, ev.card.hp);
    if (at) { ring(at[0], at[1] + 40, '#ffe58a', 34); pop('REVIVED', at[0], at[1] - 30, { color: '#ffe58a', size: 34 }); }
    await wait(0.45);
  },
  async heal(ev) {
    const at = bodyOf(ev.card);
    S.hp.set(ev.card, Math.min(ev.card.maxHp, hpOf(ev.card) + ev.amount));
    if (at) pop(`+${ev.amount}`, ...at, { color: '#7dff9a', size: 32 });
    await wait(0.12);
  },
  async healTrainer(ev) { S.thp[ev.side] += ev.amount; pop(`+${ev.amount}`, ...PLATE[ev.side], { color: '#7dff9a', size: 38 }); await wait(0.25); },
  async fatigue(ev) { S.thp[ev.side] -= ev.dmg; pop(`-${ev.dmg}`, ...PLATE[ev.side], { color: '#ff8a8a', size: 36, sub: 'NO CARDS: FATIGUE' }); await wait(0.35); },
  async overdraw(ev) { const [x, y] = handTarget(ev.side, null); pop('HAND FULL', x, y - 60, { size: 26, color: '#ffb36a', sub: `${ev.card.name} DISCARDED` }); await wait(0.2); },
  async over(ev) {
    const won = ev.winner === 'P';
    await wait(0.3);
    banner(won ? 'VICTORY' : 'DEFEAT', { size: 96, life: 1.6, y: 400, color: won ? '#ffe27a' : '#ff8a8a' });
    await wait(1.3);
  },
};

async function playerPlay(card, target) {
  const r = playCard(S.b, 'P', card, target);
  if (!r.ok) return say(r.why);
  S.selected = null;
  S.busy = true;
  await playEvents();
  S.busy = false;
  if (S.b.over) finish();
}

async function clash(key) {
  const b = S.b;
  for (const m of attackOrder(b, key)) {
    if (b.over) break;
    resolveAttack(b, m);
    await playEvents();
  }
  finishClash(b, key);
  await playEvents();
}

// END TURN: your clash, the rival's turn card by card, its clash, then yours again.
async function endTurn() {
  const b = S.b;
  if (S.busy || b.active !== 'P' || b.over) return;
  S.busy = true;
  S.selected = null;
  await clash('P');
  if (!b.over) {
    beginTurn(b, 'E');
    await playEvents();
    for (let guard = 0; guard < 12 && !b.over; guard++) {
      await wait(0.3);
      const act = chooseAction(b, 'E');
      if (!act || !playCard(b, 'E', act.card, act.target).ok) break;
      await playEvents();
    }
  }
  if (!b.over) await clash('E');
  if (!b.over) { beginTurn(b, 'P'); await playEvents(); }
  if (b.over) return finish();
  S.busy = false;
}

function finish() {
  const outcome = battleOutcome(S.b);
  const res = applyBattleResult(app.p, S.foe, outcome, S.seed);
  writeSlot('auto', app.p);
  app.go('result', { res, outcome, foe: S.foe, theme: S.theme });
}

function pick(card) {
  const b = S.b, instant = card.kind === 'magic' && card.magic.target === 'none';
  if (S.busy || b.active !== 'P') return say('Wait for your turn');
  if (S.selected === card) return instant ? playerPlay(card, { side: 'P', slot: -1 }) : (S.selected = null);
  if (!canAfford(b, 'P', card)) return say(`${card.name} costs ${card.cost}: you have ${b.sides.P.energy} energy banked`);
  if (!targetsFor(b, 'P', card).length) return say('No valid target for that card');
  S.selected = card;
  if (instant) say(`Click ${card.name} again to cast it`);
}

// A slot you can target glows in your colour (red on the rival's side).
function glowSlot(g, side, i) {
  const [x, y, s] = cardSpot(side, i);
  flat(g, x, y, SQ, () => {
    rrect(g, (-CARD_W * s) / 2 - 4, (-CARD_H * s) / 2 - 4, CARD_W * s + 8, CARD_H * s + 8, 9);
    g.shadowColor = side === 'P' ? '#6fe3ff' : '#ff7a5a';
    g.shadowBlur = 26;
    stroke(g, rgba('#ffffff', 0.6 + Math.sin(clock.t * 8) * 0.3), 5);
  });
}

// The Decoy magic card's straw target.
const decoy = (g, x, y, s) => magicIcon(g, 'dummy', x, y - 44 * s, 40 * s, '#d8b070');

function monster(g, side, slot, m) {
  const [x, y] = feet(side, slot), s = SCALE[side][slot], a = anim(m);
  const born = Math.min(1, (clock.t - a.born) / 0.35), rk = Math.min(1, (clock.t - a.hit) / 0.3);
  const recoil = rk < 1 ? Math.sin(rk * Math.PI) * 16 * (side === 'P' ? -1 : 1) : 0;
  const sc = s * (0.6 + 0.4 * ease.back(born));
  g.save();
  g.globalAlpha = born;
  if (!m.token) { const [cx, cy, cs] = cardSpot(side, slot); flat(g, cx, cy, SQ, () => drawCard(g, m, 0, 0, cs, { t: clock.t })); }
  if (m.token) decoy(g, x + a.dx, y + a.dy, sc);
  else drawCreature(g, m.sp, x + a.dx + recoil, y + a.dy + recoil * 0.3, sc, { t: clock.t, face: side === 'P' ? 1 : -1, lean: a.lean, flash: a.flash, alpha: born });
  g.restore();
  const icons = Object.keys(STATUS).filter((k) => m.status[k]);
  icons.forEach((k, i) => {
    const ix = x + (i - (icons.length - 1) / 2) * 26 * s, iy = y - 112 * s;
    circle(g, ix, iy, 12);
    fill(g, 'rgba(16,8,30,0.85)');
    stroke(g, '#7af7e0', 1.5);
    magicIcon(g, STATUS[k][0], ix, iy, 8, '#bffff2');
  });
  if (m.status.shield || m.status.frozen) {
    g.save();
    g.beginPath();
    g.ellipse(x, y - 46 * s, 60 * s, 62 * s, 0, 0, TAU);
    if (m.status.frozen) fill(g, 'rgba(170,230,255,0.28)');
    g.globalCompositeOperation = 'lighter';
    if (m.status.shield) stroke(g, rgba('#8fe8ff', 0.5 + Math.sin(clock.t * 4) * 0.2), 3);
    g.restore();
  }
  const hp = hpOf(m), share = hp / m.maxHp, py = y + 14;
  rrect(g, x - 50, py - 9, 100, 18, 9);
  fill(g, 'rgba(10,5,20,0.78)');
  bar(g, x - 30, py - 4, 60, 8, share, share > 0.5 ? '#7dff9a' : share > 0.25 ? '#ffd84a' : '#ff5a5a', '#2a8a4a');
  statBadge(g, 'atk', m.atk, x - 44, py, 15);
  statBadge(g, 'hp', hp, x + 44, py, 15);
  if (m.el) elementBadge(g, m.el, x - 62 * s - 10, y - 86 * s, 11);
  if (m.sick && side === 'P' && !m.token) text(g, 'zZ', x + 40 * s, y - 96 * s, 15, '#cfd8ff', { lw: 3 });
}

function plate(g, key) {
  const s = S.b.sides[key], P = key === 'P', L = { al: 'left', wt: 900 };
  const [x, y, w, h] = P ? [14, 628, 300, 160] : [14, 10, 338, 110];
  const hk = clock.t - S.plateHit[key];
  g.save();
  g.translate(hk < 0.3 ? Math.sin(hk * 60) * 6 * (1 - hk / 0.3) : 0, 0);
  panel(g, x, y, w, h, 14, 0.72, P ? '#7ff6ff' : '#ff8a6a');
  text(g, P ? 'YOU' : s.name, x + 16, y + 26, P ? 26 : 22, '#fff1d0', { ...L, font: SERIF, maxW: 300 });
  if (!P) text(g, s.title, x + 16, y + 48, 14, '#ffb8a0', { al: 'left', wt: 700 });
  const hy = y + (P ? 52 : 60), hp = Math.max(0, S.thp[key]);
  bar(g, x + 16, hy, w - 120, 18, hp / s.maxHp, hp / s.maxHp > 0.35 ? '#ff5a6a' : '#ff2a2a', '#8a1a2a');
  text(g, 'LIFE', x + 22, hy + 10, 13, '#fff', L);
  text(g, `${hp}/${s.maxHp}`, x + w - 16, hy + 10, 22, '#fff', { al: 'right', wt: 900, font: SERIF, lw: 4 });
  const ey = y + (P ? 114 : 92), r = P ? 11 : 8, x0 = x + (P ? 26 : 76);
  text(g, P ? 'ENERGY BANK' : 'BANK', x + 16, P ? y + 82 : ey, P ? 14 : 13, '#7ff6ff', L);
  for (let i = 0; i < 10; i++) {
    const on = i < s.energy;
    hexPath(g, x0 + i * r * 2.1, ey, r);
    g.shadowColor = '#4fe3ff';
    g.shadowBlur = on ? 10 : 0;
    fill(g, on ? '#4fe3ff' : 'rgba(255,255,255,0.08)');
    g.shadowBlur = 0;
    stroke(g, on ? '#dffaff' : 'rgba(255,255,255,0.3)', 1.5);
  }
  text(g, `${s.energy}/10`, x + w - 16, ey, P ? 30 : 20, '#bff8ff', { al: 'right', wt: 900, font: SERIF, lw: 4, sc: '#08121a' });
  if (P) text(g, '+3 each turn · unused energy is banked (max 10)', x + 16, y + 140, 13, '#bcd8e8', { al: 'left', wt: 700 });
  g.restore();
}

function piles(g, key) {
  const s = S.b.sides[key], [x, y] = DECK[key];
  for (let i = Math.min(4, s.deck.length) - 1; i >= 0; i--) drawCard(g, null, x + i * 2, y - i * 2, 0.5, { faceDown: true, rot: 0.04 });
  text(g, String(s.deck.length), x, y, 30, '#fff', { wt: 900, font: SERIF, lw: 5 });
  text(g, `DECK ${s.deck.length} · DISCARD ${s.discard.length} · BURNED ${s.burned.length}`, x - 36, y + (key === 'P' ? -62 : 62), 13, '#e8dcff', { al: 'right', lw: 3 });
}

function hands(g) {
  const b = S.b, mine = b.active === 'P' && !S.busy;
  for (const h of handSlots('E')) {
    S.handPos.set(h.card.uid, [h.x, h.y]);
    if (S.arrived.has(h.card)) drawCard(g, h.card, h.x, h.y, h.s, { faceDown: true, rot: h.rot });
  }
  text(g, `${b.sides.E.hand.length} CARDS`, 640, 104, 15, '#ffd8c8', { wt: 900, lw: 4 });
  const list = handSlots('P');
  let hot = -1;
  list.forEach((h, i) => {
    S.handPos.set(h.card.uid, [h.x, h.y]);
    const w = h.gap / 2 + (i === list.length - 1 ? (CARD_W * h.s) / 2 : h.gap / 2);
    if (over(h.x - h.gap / 2, h.y - 80, w, 160)) hot = i;
    zone(h.x - h.gap / 2, h.y - 80, w, 160, () => pick(h.card));
  });
  const opts = (h, up) => ({ rot: up ? 0 : h.rot, t: clock.t, live: mine && canAfford(b, 'P', h.card), selected: S.selected === h.card, lift: up });
  list.forEach((h, i) => {
    const up = S.selected === h.card ? 1 : 0;
    if (!S.arrived.has(h.card) || (i === hot && !up)) return;
    drawCard(g, h.card, h.x, h.y - up * 58, h.s + up * 0.18, opts(h, up));
  });
  const h = list[hot];
  if (h && S.arrived.has(h.card) && S.selected !== h.card) drawCard(g, h.card, h.x, h.y - 96, 1.12, opts(h, 1));
}

// Dashed arrows: where each rival monster will strike next, and for how much.
function intentArrows(g) {
  g.save();
  g.setLineDash([8, 7]);
  g.lineDashOffset = -clock.t * 30;
  for (const p of predictStrikes(S.b, 'E')) {
    const from = bodyOf(p.attacker), to = p.aim.kind === 'trainer' ? [PLATE.P[0] + 60, PLATE.P[1] - 40] : bodyOf(p.aim.card);
    if (!from || !to || p.frozen) continue;
    const mx = (from[0] + to[0]) / 2 + 40, my = (from[1] + to[1]) / 2;
    g.beginPath();
    g.moveTo(from[0], from[1] + 20);
    g.quadraticCurveTo(mx, my, to[0], to[1]);
    stroke(g, 'rgba(255,90,70,0.6)', 3);
    circle(g, mx - 20, my + 10, 13);
    fill(g, '#5a0e0e');
    text(g, String(p.dmg), mx - 20, my + 11, 14, '#ffd0c8', { wt: 900 });
  }
  g.restore();
}

function sidePanels(g) {
  const b = S.b, rule = STADIUM_RULES[b.rule], L = { al: 'left', wt: 900 };
  panel(g, 14, 128, 338, 40, 12, 0.66, '#ff8a6a');
  text(g, `INTENT: ${b.sides.E.intent}`, 30, 148, 16, '#ffd0c0', { al: 'left', maxW: 310 });
  const active = [];
  for (const side of ['P', 'E']) for (const m of S.view[side]) if (m) for (const k in STATUS) if (m.status[k]) active.push([k, `${STATUS[k][1]} · ${m.name}`, side === 'P']);
  panel(g, 14, 178, 276, 70 + (rule ? 46 : 0) + Math.max(1, Math.min(6, active.length)) * 26, 12, 0.62);
  let y = 200;
  if (rule) {
    text(g, `STADIUM RULE: ${rule.name.toUpperCase()}`, 28, y, 13, GOLD, L);
    text(g, rule.text, 28, y + 20, 13, '#efe6ff', { al: 'left', wt: 600, maxW: 250 });
    y += 46;
  }
  text(g, 'ACTIVE MAGIC', 28, y, 13, '#7af7e0', L);
  if (!active.length) text(g, 'none yet', 28, y + 24, 14, '#9a90b0', { al: 'left', wt: 600 });
  active.slice(0, 6).forEach(([k, label, mine], i) => {
    magicIcon(g, STATUS[k][0], 38, y + 24 + i * 26, 9, mine ? '#9ff6ff' : '#ffb0a0');
    text(g, label, 56, y + 25 + i * 26, 14, mine ? '#dff8ff' : '#ffd8d0', { al: 'left', wt: 700, maxW: 220 });
  });
  const cx = 1140, cy = 230, at = (i) => [cx + Math.cos(-Math.PI / 2 + (i * TAU) / 5) * 58, cy + Math.sin(-Math.PI / 2 + (i * TAU) / 5) * 58];
  panel(g, cx - 126, 130, 252, 176, 14, 0.62);
  text(g, 'ELEMENT CYCLE', cx, 150, 14, GOLD, { wt: 900 });
  ELEMENTS.forEach((el, i) => {
    const [x1, y1] = at(i), [x2, y2] = at(i + 1), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const ex = x2 - ux * 22, ey = y2 - uy * 22;
    g.beginPath();
    g.moveTo(x1 + ux * 20, y1 + uy * 20);
    g.lineTo(ex, ey);
    stroke(g, 'rgba(255,240,200,0.75)');
    g.beginPath();
    g.moveTo(ex, ey);
    g.lineTo(ex - ux * 8 - uy * 5, ey - uy * 8 + ux * 5);
    g.lineTo(ex - ux * 8 + uy * 5, ey - uy * 8 - ux * 5);
    fill(g, 'rgba(255,240,200,0.9)');
  });
  ELEMENTS.forEach((el, i) => elementBadge(g, el, ...at(i), 15));
  text(g, 'beats →', cx, cy - 8, 13, '#fff1cc');
  text(g, '±15%', cx, cy + 10, 16, '#ffd23a', { wt: 900, font: SERIF });
  const pulse = Math.max(0, 1 - (clock.t - S.switchPulse) / 1.2);
  panel(g, 1014, 314, 252, 92, 14, 0.62 + pulse * 0.2, pulse > 0 ? '#9dffb0' : GOLD);
  text(g, 'SIDE SWITCHES', cx, 334, 14, GOLD, { wt: 900 });
  text(g, `YOU ${b.captures.P}  ·  RIVAL ${b.captures.E}`, cx, 362, 24 + pulse * 6, '#fff', { wt: 900, font: SERIF, lw: 4 });
  text(g, 'every monster that falls joins the side that beat it', cx, 388, 11.5, '#d8ffe0', { wt: 700, maxW: 236 });
  panel(g, 1014, 414, 252, 124, 14, 0.58);
  text(g, `TURN ${Math.ceil(b.turn / 2)} · LOG`, 1028, 430, 13, GOLD, L);
  b.log.slice(-5).forEach((line, i) => text(g, line, 1028, 452 + i * 19, 12.5, i === 4 ? '#fff' : '#c8bede', { al: 'left', wt: 600, maxW: 226 }));
}

function tooltip(g) {
  for (const side of ['P', 'E']) S.view[side].forEach((m, i) => {
    const [x, y] = feet(side, i), s = SCALE[side][i];
    if (!m || m.token || !over(x - 55 * s, y - 110 * s, 110 * s, 110 * s)) return;
    const bx = Math.min(W - 270, x + 60), by = y - 150, ab = ABILITIES[m.ability];
    panel(g, bx, by, 250, 96, 12, 0.9, ELEMENT_STYLE[m.el].color);
    text(g, `${m.name} · ${m.tier} · Lv${m.lv}`, bx + 14, by + 20, 17, '#fff', { al: 'left', wt: 900, font: SERIF });
    text(g, `ATK ${m.atk}  DEF ${m.def}  SPD ${m.spd}  HP ${hpOf(m)}/${m.maxHp}`, bx + 14, by + 44, 14, '#efe6ff', { al: 'left', wt: 700 });
    text(g, ab ? `${ab.name}: ${ab.text}` : 'Hidden ability locked (Training)', bx + 14, by + 68, 12.5, '#bff8d0', { al: 'left', wt: 600, maxW: 226 });
  });
}

function drawBattle(g) {
  const b = S.b, t = clock.t, sel = S.selected, myTurn = b.active === 'P' && !S.busy && !b.over;
  const targets = sel ? targetsFor(b, 'P', sel) : [];
  g.save();
  g.translate(...shakeOffset());
  drawArena(g, S.theme, t, S.mx, S.my, fx.flash * 0.5, S.crowd, 125);
  g.drawImage(board(S.theme), 0, 0);
  for (const tg of targets) if (tg.slot >= 0) glowSlot(g, tg.side, tg.slot);
  for (const side of ['E', 'P']) S.sets[side].forEach((st, i) => st && flat(g, ...MSLOT[side][i], MS, () => drawCard(g, st.card, 0, 0, 0.5, st.flip == null ? { faceDown: true } : { flip: st.flip, t })));
  if (myTurn) intentArrows(g);
  for (const [side, slot] of DRAW_ORDER) if (S.view[side][slot]) monster(g, side, slot, S.view[side][slot]);
  for (const tg of targets) {
    if (tg.slot < 0) continue;
    const [x, y] = feet(tg.side, tg.slot), s = SCALE[tg.side][tg.slot];
    zone(x - 75 * s, y - 130 * s, 150 * s, 150 * s, () => playerPlay(sel, tg));
  }
  drawArenaFront(g, S.theme, t, S.mx);
  g.restore();
  plate(g, 'E');
  plate(g, 'P');
  piles(g, 'E');
  piles(g, 'P');
  sidePanels(g);
  button(g, myTurn ? 'END TURN' : b.active === 'E' ? "RIVAL'S TURN" : 'CLASH!', 1014, 548, 252, 64, endTurn, { primary: true, disabled: !myTurn, size: 28 });
  if (myTurn) text(g, 'Space / Enter', 1140, 626, 12, '#c8bede', { wt: 700 });
  hands(g);
  if (sel) text(g, sel.kind === 'magic' && sel.magic.target === 'none' ? `Click ${sel.name} again to cast` : 'Pick a glowing target', 640, 610, 20, '#bffff2', { lw: 4 });
  if (S.showcase) {
    const k = S.showcase.burn > 0 ? Math.min(1, (t - S.showcase.burn) / 0.5) : 0;
    g.save();
    g.globalAlpha = 1 - k;
    drawCard(g, S.showcase.card, 640, 392 - k * 30, 1.25 + k * 0.1, { t, glowBoost: 1 - k });
    g.restore();
  }
  for (const f of S.flights) flat(g, f.x, f.y, f.sy ?? 1, () => drawCard(g, f.card, 0, 0, f.s, { rot: f.rot, faceDown: f.faceDown, flip: f.flip, t, lift: 0.8 }));
  if (!S.busy) tooltip(g);
}
