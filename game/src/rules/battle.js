// Battle rules, no drawing here. Six slots a side: front 0-2 block their lane, back 3-5 are hit only once the
// front of their lane is empty. +3 energy a turn, banked up to 10. Start with 7 cards, draw 2 a turn, hold 10,
// from a 12-card deck. A side's monsters strike in SPD order at the end of its turn for
// ATK x (1 +/- 0.15) - DEF/2 (min 1). The hook: a monster that falls joins the side that beat it, at 50% HP,
// straight into that side's hand, ready to play. Magic is cast once and burns.
import { MONSTERS, statsAt } from '../data/monsters.js';
import { MAGIC_BY_ID } from '../data/magic.js';
import { BEATS, elementMultiplier } from '../data/elements.js';
import { makeRng } from '../core/rng.js';

export const RULES = {
  startHand: 7, drawPerTurn: 2, maxHand: 10, deckSize: 12,
  energyPerTurn: 3, energyCap: 10, trainerHp: 30, capturedHpShare: 0.5, fatigue: 2, // trainer HP 30: about 7 turns a side
};

export const other = (side) => (side === 'P' ? 'E' : 'P');
export const laneOf = (slot) => slot % 3;
export const isFront = (slot) => slot < 3;

let nextUid = 1;
const blankStatus = () => ({ shield: false, mirror: false, revive: false, confused: false, frozen: 0, weak: 0, taunt: 0, rally: false, haste: false });

export function makeMonster(spec, side, rule = null) {
  const sp = MONSTERS[spec.id];
  const st = statsAt(sp, spec.lv ?? 1, spec.acc ?? null, !!spec.hidden);
  if (rule === 'static' && sp.el === 'THUNDER') st.atk += 2;
  if (rule === 'bedrock') st.def += 2;
  if (rule === 'gale' && sp.el === 'WIND') st.spd += 3;
  return {
    uid: nextUid++, kind: 'monster', sp, name: sp.name, el: sp.el, tier: sp.tier, cost: sp.cost, lv: spec.lv ?? 1,
    maxHp: st.hp, hp: spec.fainted ? Math.ceil(st.hp / 2) : st.hp, atk: st.atk, def: st.def, spd: st.spd,
    ability: spec.hidden ? sp.ability : null, owner: side, side, ref: spec.uid ?? null, sick: true, status: blankStatus(),
  };
}

export function makeMagic(id, side, ref = null) {
  const m = MAGIC_BY_ID[id];
  return { uid: nextUid++, kind: 'magic', id, name: m.name, cost: m.cost, magic: m, owner: side, side, ref };
}

function makeDecoy(side) {
  return { uid: nextUid++, kind: 'monster', token: true, name: 'Decoy', el: null, tier: 'R', cost: 0, lv: 1, maxHp: 10, hp: 10, atk: 0, def: 2, spd: 0, owner: side, side, sick: true, status: blankStatus() };
}

export function createBattle({ seed = 1, player, rival, rule = null }) {
  const rng = makeRng(seed);
  const b = { rng, rule, turn: 0, active: null, over: false, winner: null, log: [], events: [], captures: { P: 0, E: 0 }, sides: {} };
  for (const [key, who] of [['P', player], ['E', rival]]) {
    const deck = who.deck.map((spec) => (spec.magic ? makeMagic(spec.magic, key, spec.uid) : makeMonster(spec, key, rule)));
    rng.shuffle(deck);
    const champion = rule === 'crown' && key === 'E';
    const hp = champion ? 45 : who.hp ?? RULES.trainerHp;
    b.sides[key] = {
      key, name: who.name, title: who.title ?? '', el: who.el ?? null, hp, maxHp: hp, energy: champion ? 3 : 0,
      deck, hand: [], burned: [], discard: [], slots: Array(6).fill(null), turns: 0, intent: '',
    };
  }
  drawCards(b, 'P', RULES.startHand);
  drawCards(b, 'E', RULES.startHand);
  b.events.length = 0;
  return b;
}

function emit(b, ev) {
  b.events.push(ev);
  if (ev.text) {
    b.log.push(ev.text);
    if (b.log.length > 30) b.log.shift();
  }
}

export const onBoard = (b, key) => b.sides[key].slots.filter(Boolean);
export const slotOf = (b, m) => b.sides[m.side].slots.indexOf(m);
export const isOnBoard = (b, m) => slotOf(b, m) >= 0;

function drawCards(b, key, n) {
  const s = b.sides[key];
  for (let i = 0; i < n; i++) {
    if (s.deck.length === 0) {
      damageTrainer(b, key, RULES.fatigue);
      emit(b, { t: 'fatigue', side: key, dmg: RULES.fatigue, text: `${s.name} has no cards left: ${RULES.fatigue} fatigue` });
      continue;
    }
    const card = s.deck.shift();
    if (s.hand.length >= RULES.maxHand) {
      s.discard.push(card);
      emit(b, { t: 'overdraw', side: key, card, text: `${s.name}'s hand is full: ${card.name} is discarded` });
      continue;
    }
    s.hand.push(card);
    emit(b, { t: 'draw', side: key, card });
  }
}

export function beginTurn(b, key) {
  if (b.over) return;
  b.active = key;
  b.turn++;
  const s = b.sides[key];
  const before = s.energy;
  s.energy = Math.min(RULES.energyCap, s.energy + RULES.energyPerTurn);
  emit(b, { t: 'energy', side: key, gain: s.energy - before, banked: before });
  if (s.turns > 0) drawCards(b, key, RULES.drawPerTurn);
  s.turns++;
  for (const m of onBoard(b, key)) {
    m.sick = false;
    if (b.rule === 'tide') heal(b, m, 2);
    if (m.ability === 'regen') heal(b, m, 3);
  }
  checkOver(b);
}

export function targetsFor(b, key, card) {
  const s = b.sides[key];
  const foe = b.sides[other(key)];
  const list = [];
  if (card.kind === 'monster') {
    s.slots.forEach((m, i) => { if (!m) list.push({ side: key, slot: i }); });
    return list;
  }
  const t = card.magic.target;
  if (t === 'none') return [{ side: key, slot: -1 }];
  if (t === 'slot') [0, 1, 2].forEach((i) => { if (!s.slots[i]) list.push({ side: key, slot: i }); });
  if (t === 'ally') s.slots.forEach((m, i) => { if (m && !m.token) list.push({ side: key, slot: i }); });
  if (t === 'enemy') foe.slots.forEach((m, i) => { if (m && !m.token) list.push({ side: foe.key, slot: i }); });
  return list;
}

export const canAfford = (b, key, card) => card.cost <= b.sides[key].energy;
export const isPlayable = (b, key, card) => canAfford(b, key, card) && targetsFor(b, key, card).length > 0;

export function playCard(b, key, card, target) {
  const s = b.sides[key];
  if (b.over || b.active !== key) return { ok: false, why: 'Not your turn' };
  if (!s.hand.includes(card)) return { ok: false, why: 'That card is not in hand' };
  if (card.cost > s.energy) return { ok: false, why: `Needs ${card.cost} energy` };
  const valid = targetsFor(b, key, card).some((t) => target && t.side === target.side && t.slot === target.slot);
  if (!valid) return { ok: false, why: 'Not a valid target' };
  s.energy -= card.cost;
  s.hand.splice(s.hand.indexOf(card), 1);
  if (card.kind === 'monster') {
    s.slots[target.slot] = card;
    card.side = key;
    card.sick = true;
    emit(b, { t: 'summon', side: key, card, slot: target.slot, text: `${s.name} plays ${card.name}` });
  } else {
    castMagic(b, key, card, target);
  }
  checkOver(b);
  return { ok: true };
}

function castMagic(b, key, card, target) {
  const s = b.sides[key];
  const m = target && target.slot >= 0 ? b.sides[target.side].slots[target.slot] : null;
  emit(b, { t: 'cast', side: key, card, target, text: `${s.name} casts ${card.name}${m ? ' on ' + m.name : ''}` });
  switch (card.id) {
    case 'shield': m.status.shield = true; break;
    case 'confusion': m.status.confused = true; break;
    case 'weakened': m.status.weak = 2; break;
    case 'mirror': m.status.mirror = true; break;
    case 'haste': m.status.haste = true; m.sick = false; m.spd += 3; break;
    case 'drain': healTrainer(b, key, spellHit(b, key, m, 7)); break;
    case 'freeze': m.status.frozen = 1; break;
    case 'rally': for (const a of onBoard(b, key)) a.status.rally = true; break;
    case 'cleanse': Object.assign(m.status, { frozen: 0, weak: 0, confused: false }); heal(b, m, 6); break;
    case 'decoy': {
      const dummy = makeDecoy(key);
      s.slots[target.slot] = dummy;
      emit(b, { t: 'summon', side: key, card: dummy, slot: target.slot });
      break;
    }
    case 'swap': {
      const lane = laneOf(target.slot);
      const facing = s.slots[lane] ?? s.slots[lane + 3];
      const to = facing && facing.el ? BEATS[facing.el] : BEATS[m.el];
      emit(b, { t: 'swap', card: m, from: m.el, to, text: `${m.name} turns ${to}` });
      m.el = to;
      break;
    }
    case 'overcharge': s.energy = Math.min(RULES.energyCap, s.energy + 4); damageTrainer(b, key, 3); break;
    case 'revive': m.status.revive = true; break;
    case 'sandstorm': for (const t of onBoard(b, other(key))) if (t.el !== 'EARTH') spellHit(b, key, t, 4); break;
    case 'taunt': m.status.taunt = 2; break;
  }
  s.burned.push(card);
  emit(b, { t: 'burn', side: key, card, text: `${card.name} burns away` });
}

function spellHit(b, byKey, t, amount) {
  if (!t || !isOnBoard(b, t)) return 0;
  if (t.status.shield) {
    t.status.shield = false;
    emit(b, { t: 'strike', to: t, dmg: 0, blocked: true, spell: true });
    return 0;
  }
  const dealt = Math.min(t.hp, amount);
  emit(b, { t: 'strike', to: t, dmg: amount, mult: 1, spell: true });
  t.hp -= amount;
  if (t.hp <= 0) knockOut(b, t, byKey);
  return dealt;
}

// Where a monster strikes right now: a monster (taunt, then its lane's front, then back) or the trainer.
export function targetOf(b, m) {
  const foe = b.sides[other(m.side)];
  if (m.status.confused) {
    const mates = onBoard(b, m.side).filter((x) => x !== m);
    const lane = laneOf(slotOf(b, m));
    const mate = mates.find((x) => laneOf(slotOf(b, x)) === lane) ?? mates.sort((x, y) => y.atk - x.atk)[0];
    return { kind: 'monster', card: mate ?? m, confused: true };
  }
  const taunter = onBoard(b, foe.key).find((x) => x.status.taunt > 0);
  if (taunter) return { kind: 'monster', card: taunter };
  const lane = laneOf(slotOf(b, m));
  const t = foe.slots[lane] ?? foe.slots[lane + 3];
  return t ? { kind: 'monster', card: t } : { kind: 'trainer', side: foe.key };
}

export function strikeDamage(att, def) {
  let atk = att.atk;
  if (att.status.weak > 0) atk *= 0.6;
  if (att.status.rally) atk *= 1.3;
  if (att.ability === 'fury' && att.hp * 2 < att.maxHp) atk *= 1.4;
  if (!def) return { dmg: Math.max(1, Math.round(atk)), mult: 1 };
  const mult = elementMultiplier(att.el, def.el);
  let dmg = Math.round(atk * mult - def.def / 2);
  if (def.ability === 'thick') dmg -= 2;
  return { dmg: Math.max(1, dmg), mult };
}

export const multLabel = (mult) => (mult > 1 ? 'SUPER EFFECTIVE' : mult < 1 ? 'RESISTED' : '');

export function attackOrder(b, key) {
  return onBoard(b, key)
    .filter((m) => !m.token && !m.sick && m.atk > 0)
    .sort((x, y) => y.spd - x.spd || slotOf(b, x) - slotOf(b, y));
}

export function resolveAttack(b, m) {
  const res = { attacker: m };
  if (b.over || !isOnBoard(b, m)) return { ...res, skipped: true };
  if (m.status.frozen > 0) {
    m.status.frozen = 0;
    emit(b, { t: 'frozen', card: m, text: `${m.name} is frozen and cannot strike` });
    return { ...res, skipped: true, frozen: true };
  }
  const aim = targetOf(b, m);
  m.status.confused = false;
  res.aim = aim;
  if (aim.kind === 'trainer') {
    const { dmg } = strikeDamage(m, null);
    emit(b, { t: 'strike', from: m, trainer: aim.side, dmg, text: `${m.name} hits ${b.sides[aim.side].name} for ${dmg}` });
    damageTrainer(b, aim.side, dmg);
    if (m.ability === 'vamp') heal(b, m, Math.round(dmg * 0.3));
  } else {
    const def = aim.card;
    const { dmg, mult } = strikeDamage(m, def);
    if (def.status.shield) {
      def.status.shield = false;
      emit(b, { t: 'strike', from: m, to: def, dmg: 0, blocked: true, text: `${def.name}'s shield blocks ${m.name}` });
    } else if (def.status.mirror && def !== m) {
      def.status.mirror = false;
      emit(b, { t: 'strike', from: m, to: def, dmg: 0, reflected: true, text: `${def.name}'s mirror turns the blow` });
      emit(b, { t: 'strike', from: def, to: m, dmg, mult: 1, mirrored: true });
      m.hp -= dmg;
      if (m.hp <= 0) knockOut(b, m, def.side);
    } else {
      emit(b, { t: 'strike', from: m, to: def, dmg, mult, label: multLabel(mult), confused: aim.confused, text: `${m.name} hits ${def.name} for ${dmg}${mult > 1 ? ' (super effective)' : mult < 1 ? ' (resisted)' : ''}` });
      def.hp -= dmg;
      if (m.ability === 'vamp') heal(b, m, Math.round(dmg * 0.3));
      if (def.ability === 'thorns' && isOnBoard(b, m)) {
        emit(b, { t: 'strike', from: def, to: m, dmg: 2, mult: 1, thorns: true });
        m.hp -= 2;
        if (m.hp <= 0) knockOut(b, m, def.side);
      }
      if (def.hp <= 0) knockOut(b, def, m.side);
    }
  }
  checkOver(b);
  return res;
}

// The hook. A fallen monster changes hands to whoever beat it, at half HP, playable at once.
function knockOut(b, victim, bySide) {
  const owner = victim.side;
  const s = b.sides[owner];
  const slot = s.slots.indexOf(victim);
  if (slot < 0) return;
  if (victim.status.revive) {
    victim.status.revive = false;
    victim.hp = Math.ceil(victim.maxHp / 2);
    emit(b, { t: 'revive', card: victim, text: `${victim.name} rises again!` });
    return;
  }
  s.slots[slot] = null;
  if (victim.token) {
    emit(b, { t: 'ko', card: victim, side: owner, slot, by: bySide, token: true, text: 'The decoy is smashed' });
    return;
  }
  victim.hp = Math.max(1, Math.ceil(victim.maxHp * RULES.capturedHpShare));
  victim.status = blankStatus();
  victim.sick = true;
  if (!bySide || victim.ability === 'loyal') {
    s.discard.push(victim);
    emit(b, { t: 'ko', card: victim, side: owner, slot, by: bySide, fainted: true, text: `${victim.name} faints` });
    return;
  }
  const taker = b.sides[bySide];
  const switched = bySide !== owner;
  if (switched) b.captures[bySide]++;
  victim.side = bySide;
  const where = taker.hand.length < RULES.maxHand ? 'hand' : 'discard';
  (where === 'hand' ? taker.hand : taker.discard).push(victim);
  emit(b, { t: 'ko', card: victim, side: owner, slot, by: bySide, switched, where,
    text: switched ? `${victim.name} joins ${taker.name}!` : `${victim.name} falls back to ${taker.name}'s hand` });
}

function heal(b, m, amount) {
  const before = m.hp;
  m.hp = Math.min(m.maxHp, m.hp + amount);
  if (m.hp > before) emit(b, { t: 'heal', card: m, amount: m.hp - before });
}

function healTrainer(b, key, amount) {
  const s = b.sides[key];
  const before = s.hp;
  s.hp = Math.min(s.maxHp, s.hp + amount);
  if (s.hp > before) emit(b, { t: 'healTrainer', side: key, amount: s.hp - before });
}

function damageTrainer(b, key, dmg) {
  const s = b.sides[key];
  s.hp = Math.max(0, s.hp - dmg);
  checkOver(b);
}

// After a side's clash: rally ends, weakness wears down, the rival's taunts tick, Scorched Sand bites.
export function finishClash(b, key) {
  for (const m of onBoard(b, key)) {
    m.status.rally = false;
    if (m.status.weak > 0) m.status.weak--;
  }
  for (const m of onBoard(b, other(key))) if (m.status.taunt > 0) m.status.taunt--;
  if (b.rule === 'scorch' && !b.over) {
    for (const m of [...onBoard(b, 'P'), ...onBoard(b, 'E')]) {
      if (m.token) continue;
      m.hp -= 1;
      emit(b, { t: 'strike', to: m, dmg: 1, mult: 1, spell: true, scorch: true });
      if (m.hp <= 0) knockOut(b, m, null);
    }
  }
  checkOver(b);
}

function checkOver(b) {
  if (b.over) return;
  const pDown = b.sides.P.hp <= 0;
  const eDown = b.sides.E.hp <= 0;
  if (!pDown && !eDown) return;
  b.over = true;
  b.winner = pDown && eDown ? other(b.active) : pDown ? 'E' : 'P';
  emit(b, { t: 'over', winner: b.winner, text: `${b.sides[b.winner].name} wins!` });
}

// Headless turn, as the scene plays it with animation in between.
export function runClash(b, key) {
  for (const m of attackOrder(b, key)) {
    if (b.over) break;
    resolveAttack(b, m);
  }
  finishClash(b, key);
}

export function endTurn(b, key) {
  runClash(b, key);
  if (!b.over) beginTurn(b, other(key));
}

// What the battle leaves behind for the overworld: your monsters the rival still holds faint, and the
// R/SR rivals still in your hand at a victory join your collection.
export function battleOutcome(b) {
  const all = (key) => { const s = b.sides[key]; return [...s.hand, ...s.deck, ...s.discard, ...s.slots.filter(Boolean)]; };
  const lostByPlayer = all('E').filter((c) => c.kind === 'monster' && c.owner === 'P' && !c.token).concat(b.sides.P.discard.filter((c) => c.owner === 'P' && c.kind === 'monster'));
  const captured = b.winner === 'P' ? b.sides.P.hand.filter((c) => c.kind === 'monster' && c.owner === 'E' && (c.tier === 'R' || c.tier === 'SR')) : [];
  return {
    winner: b.winner, turns: b.turn, hpLeft: b.sides.P.hp / b.sides.P.maxHp,
    lost: lostByPlayer.map((c) => c.ref).filter((r) => r != null), lostCards: lostByPlayer,
    captured: captured.map((c) => ({ id: c.sp.id, lv: c.lv })), capturedCards: captured,
    switches: { P: b.captures.P, E: b.captures.E },
  };
}
