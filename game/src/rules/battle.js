// Battle rules. Six slots a side: front 0-2 guard their lane's back slot 3-5. +3 energy a turn, banked to 10. Hand 7,
// draw 2, max 10. Monsters strike in SPD order at turn end for ATK x (1 +/- 0.15) - DEF/2. A fallen monster joins
// the side that beat it at 50% HP, into that hand. Magic is cast once and burns.
import { MONSTERS, statsAt } from '../data/monsters.js';
import { MAGIC_BY_ID } from '../data/magic.js';
import { BEATS, elementMultiplier } from '../data/elements.js';
import { makeRng } from '../core/rng.js';

export const RULES = { startHand: 7, drawPerTurn: 2, maxHand: 10, deckSize: 12, energyPerTurn: 3, energyCap: 10, trainerHp: 30, capturedHpShare: 0.5, fatigue: 2 };
export const other = (side) => (side === 'P' ? 'E' : 'P');
export const laneOf = (slot) => slot % 3;
export const onBoard = (b, key) => b.sides[key].slots.filter(Boolean);
export const slotOf = (b, m) => b.sides[m.side].slots.indexOf(m);
export const canAfford = (b, key, card) => card.cost <= b.sides[key].energy;
const isOnBoard = (b, m) => slotOf(b, m) >= 0;
const blankStatus = () => ({ shield: false, mirror: false, revive: false, confused: false, frozen: 0, weak: 0, taunt: 0, rally: false, haste: false });
// Stadium rules that change stats: [element it applies to (null: all), stat, bonus].
const RULE_BONUS = { static: ['THUNDER', 'atk', 2], bedrock: [null, 'def', 2], gale: ['WIND', 'spd', 3] };
let nextUid = 1;

export function makeMonster(spec, side, rule = null) {
  const sp = MONSTERS[spec.id], lv = spec.lv ?? 1, st = statsAt(sp, lv, spec.acc ?? null, !!spec.hidden), bonus = RULE_BONUS[rule];
  if (bonus && (!bonus[0] || bonus[0] === sp.el)) st[bonus[1]] += bonus[2];
  return {
    uid: nextUid++, kind: 'monster', sp, name: sp.name, el: sp.el, tier: sp.tier, cost: sp.cost, lv, maxHp: st.hp, hp: spec.fainted ? Math.ceil(st.hp / 2) : st.hp,
    atk: st.atk, def: st.def, spd: st.spd, ability: spec.hidden ? sp.ability : null, owner: side, side, ref: spec.uid ?? null, sick: true, status: blankStatus(),
  };
}

export function makeMagic(id, side, ref = null) {
  const m = MAGIC_BY_ID[id];
  return { uid: nextUid++, kind: 'magic', id, name: m.name, cost: m.cost, magic: m, owner: side, side, ref };
}

export function createBattle({ seed = 1, player, rival, rule = null }) {
  const rng = makeRng(seed), b = { rng, rule, turn: 0, active: null, over: false, winner: null, log: [], events: [], captures: { P: 0, E: 0 }, sides: {} };
  for (const [key, who] of [['P', player], ['E', rival]]) {
    const deck = rng.shuffle(who.deck.map((spec) => (spec.magic ? makeMagic(spec.magic, key, spec.uid) : makeMonster(spec, key, rule))));
    const champ = rule === 'crown' && key === 'E', hp = champ ? 45 : who.hp ?? RULES.trainerHp;
    b.sides[key] = { key, name: who.name, title: who.title ?? '', el: who.el ?? null, hp, maxHp: hp, energy: champ ? 3 : 0, deck, hand: [], burned: [], discard: [], slots: Array(6).fill(null), turns: 0, intent: '' };
  }
  drawCards(b, 'P', RULES.startHand);
  drawCards(b, 'E', RULES.startHand);
  b.events.length = 0;
  return b;
}

function emit(b, ev) {
  b.events.push(ev);
  if (ev.text && b.log.push(ev.text) > 30) b.log.shift();
}

function drawCards(b, key, n) {
  const s = b.sides[key];
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) {
      damageTrainer(b, key, RULES.fatigue);
      emit(b, { t: 'fatigue', side: key, dmg: RULES.fatigue, text: `${s.name} has no cards left: ${RULES.fatigue} fatigue` });
      continue;
    }
    const card = s.deck.shift(), full = s.hand.length >= RULES.maxHand;
    (full ? s.discard : s.hand).push(card);
    emit(b, full ? { t: 'overdraw', side: key, card, text: `${s.name}'s hand is full: ${card.name} is discarded` } : { t: 'draw', side: key, card });
  }
}

export function beginTurn(b, key) {
  if (b.over) return;
  const s = b.sides[key], before = s.energy;
  b.active = key;
  b.turn++;
  s.energy = Math.min(RULES.energyCap, before + RULES.energyPerTurn);
  emit(b, { t: 'energy', side: key, gain: s.energy - before, banked: before });
  if (s.turns++ > 0) drawCards(b, key, RULES.drawPerTurn);
  for (const m of onBoard(b, key)) {
    m.sick = false;
    if (b.rule === 'tide') heal(b, m, 2);
    if (m.ability === 'regen') heal(b, m, 3);
  }
  checkOver(b);
}

export function targetsFor(b, key, card) {
  const t = card.kind === 'monster' ? 'empty' : card.magic.target, side = b.sides[t === 'enemy' ? other(key) : key], list = [];
  if (t === 'none') return [{ side: key, slot: -1 }];
  side.slots.forEach((m, i) => {
    if (t === 'empty' ? !m : t === 'slot' ? !m && i < 3 : m && !m.token) list.push({ side: side.key, slot: i });
  });
  return list;
}

export function playCard(b, key, card, target) {
  const s = b.sides[key];
  if (b.over || b.active !== key) return { ok: false, why: 'Not your turn' };
  if (!s.hand.includes(card)) return { ok: false, why: 'That card is not in hand' };
  if (card.cost > s.energy) return { ok: false, why: `Needs ${card.cost} energy` };
  if (!target || !targetsFor(b, key, card).some((t) => t.side === target.side && t.slot === target.slot)) return { ok: false, why: 'Not a valid target' };
  s.energy -= card.cost;
  s.hand.splice(s.hand.indexOf(card), 1);
  if (card.kind === 'monster') {
    s.slots[target.slot] = card;
    card.side = key;
    card.sick = true;
    emit(b, { t: 'summon', side: key, card, slot: target.slot, text: `${s.name} plays ${card.name}` });
  } else castMagic(b, key, card, target);
  checkOver(b);
  return { ok: true };
}

function castMagic(b, key, card, target) {
  const s = b.sides[key], m = target?.slot >= 0 ? b.sides[target.side].slots[target.slot] : null, st = m?.status;
  emit(b, { t: 'cast', side: key, card, target, text: `${s.name} casts ${card.name}${m ? ' on ' + m.name : ''}` });
  switch (card.id) {
    case 'shield': case 'mirror': case 'revive': st[card.id] = true; break;
    case 'confusion': st.confused = true; break;
    case 'weakened': st.weak = 2; break;
    case 'taunt': st.taunt = 2; break;
    case 'freeze': st.frozen = 1; break;
    case 'haste': st.haste = true; m.sick = false; m.spd += 3; break;
    case 'drain': mend(b, s, spellHit(b, key, m, 7), { t: 'healTrainer', side: key }); break;
    case 'rally': for (const a of onBoard(b, key)) a.status.rally = true; break;
    case 'cleanse': Object.assign(st, { frozen: 0, weak: 0, confused: false }); heal(b, m, 6); break;
    case 'overcharge': s.energy = Math.min(RULES.energyCap, s.energy + 4); damageTrainer(b, key, 3); break;
    case 'sandstorm': for (const t of onBoard(b, other(key))) if (t.el !== 'EARTH') spellHit(b, key, t, 4); break;
    case 'decoy': {
      const dummy = { uid: nextUid++, kind: 'monster', token: true, name: 'Decoy', el: null, tier: 'R', cost: 0, lv: 1, maxHp: 10, hp: 10, atk: 0, def: 2, spd: 0, owner: key, side: key, sick: true, status: blankStatus() };
      s.slots[target.slot] = dummy;
      emit(b, { t: 'summon', side: key, card: dummy, slot: target.slot });
      break;
    }
    case 'swap': {
      const lane = laneOf(target.slot), to = BEATS[(s.slots[lane] ?? s.slots[lane + 3])?.el ?? m.el];
      emit(b, { t: 'swap', card: m, from: m.el, to, text: `${m.name} turns ${to}` });
      m.el = to;
    }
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
  if ((t.hp -= amount) <= 0) knockOut(b, t, byKey);
  return dealt;
}

// Strike target: a taunter, its lane's front, then back, else the trainer.
export function targetOf(b, m) {
  const foe = b.sides[other(m.side)], lane = laneOf(slotOf(b, m));
  if (m.status.confused) {
    const mates = onBoard(b, m.side).filter((x) => x !== m);
    return { kind: 'monster', card: mates.find((x) => laneOf(slotOf(b, x)) === lane) ?? mates.sort((x, y) => y.atk - x.atk)[0] ?? m, confused: true };
  }
  const t = onBoard(b, foe.key).find((x) => x.status.taunt > 0) ?? foe.slots[lane] ?? foe.slots[lane + 3];
  return t ? { kind: 'monster', card: t } : { kind: 'trainer', side: foe.key };
}

export function strikeDamage(att, def) {
  const st = att.status, atk = att.atk * (st.weak > 0 ? 0.6 : 1) * (st.rally ? 1.3 : 1) * (att.ability === 'fury' && att.hp * 2 < att.maxHp ? 1.4 : 1);
  if (!def) return { dmg: Math.max(1, Math.round(atk)), mult: 1 };
  const mult = elementMultiplier(att.el, def.el);
  return { dmg: Math.max(1, Math.round(atk * mult - def.def / 2) - (def.ability === 'thick' ? 2 : 0)), mult };
}

export const attackOrder = (b, key) => onBoard(b, key).filter((m) => !m.token && !m.sick && m.atk > 0).sort((x, y) => y.spd - x.spd || slotOf(b, x) - slotOf(b, y));

export function resolveAttack(b, m) {
  const res = { attacker: m };
  if (b.over || !isOnBoard(b, m)) return { ...res, skipped: true };
  if (m.status.frozen > 0) {
    m.status.frozen = 0;
    emit(b, { t: 'frozen', card: m, text: `${m.name} is frozen and cannot strike` });
    return { ...res, skipped: true, frozen: true };
  }
  const aim = (res.aim = targetOf(b, m)), def = aim.card, { dmg, mult } = strikeDamage(m, def ?? null);
  const backlash = (by, n) => { if ((m.hp -= n) <= 0) knockOut(b, m, by.side); };
  m.status.confused = false;
  if (!def) {
    emit(b, { t: 'strike', from: m, trainer: aim.side, dmg, text: `${m.name} hits ${b.sides[aim.side].name} for ${dmg}` });
    damageTrainer(b, aim.side, dmg);
    if (m.ability === 'vamp') heal(b, m, Math.round(dmg * 0.3));
  } else if (def.status.shield) {
    def.status.shield = false;
    emit(b, { t: 'strike', from: m, to: def, dmg: 0, blocked: true, text: `${def.name}'s shield blocks ${m.name}` });
  } else if (def.status.mirror && def !== m) {
    def.status.mirror = false;
    emit(b, { t: 'strike', from: m, to: def, dmg: 0, reflected: true, text: `${def.name}'s mirror turns the blow` });
    emit(b, { t: 'strike', from: def, to: m, dmg, mult: 1, mirrored: true });
    backlash(def, dmg);
  } else {
    emit(b, { t: 'strike', from: m, to: def, dmg, mult, confused: aim.confused, text: `${m.name} hits ${def.name} for ${dmg}${mult > 1 ? ' (super effective)' : mult < 1 ? ' (resisted)' : ''}` });
    def.hp -= dmg;
    if (m.ability === 'vamp') heal(b, m, Math.round(dmg * 0.3));
    if (def.ability === 'thorns' && isOnBoard(b, m)) {
      emit(b, { t: 'strike', from: def, to: m, dmg: 2, mult: 1, thorns: true });
      backlash(def, 2);
    }
    if (def.hp <= 0) knockOut(b, def, m.side);
  }
  checkOver(b);
  return res;
}

// The hook: a fallen monster goes to whoever beat it, at half HP, playable at once.
function knockOut(b, victim, bySide) {
  const owner = victim.side, s = b.sides[owner], slot = s.slots.indexOf(victim), ko = { t: 'ko', card: victim, side: owner, slot, by: bySide };
  if (slot < 0) return;
  if (victim.status.revive) {
    victim.status.revive = false;
    victim.hp = Math.ceil(victim.maxHp / 2);
    return emit(b, { t: 'revive', card: victim, text: `${victim.name} rises again!` });
  }
  s.slots[slot] = null;
  if (victim.token) return emit(b, { ...ko, token: true, text: 'The decoy is smashed' });
  Object.assign(victim, { hp: Math.max(1, Math.ceil(victim.maxHp * RULES.capturedHpShare)), status: blankStatus(), sick: true });
  if (!bySide || victim.ability === 'loyal') {
    s.discard.push(victim);
    return emit(b, { ...ko, fainted: true, text: `${victim.name} faints` });
  }
  const taker = b.sides[bySide], switched = bySide !== owner, where = taker.hand.length < RULES.maxHand ? 'hand' : 'discard';
  if (switched) b.captures[bySide]++;
  victim.side = bySide;
  taker[where].push(victim);
  emit(b, { ...ko, switched, where, text: switched ? `${victim.name} joins ${taker.name}!` : `${victim.name} falls back to ${taker.name}'s hand` });
}

function mend(b, o, amount, ev) {
  const before = o.hp;
  o.hp = Math.min(o.maxHp, o.hp + amount);
  if (o.hp > before) emit(b, { ...ev, amount: o.hp - before });
}
const heal = (b, m, amount) => mend(b, m, amount, { t: 'heal', card: m });

function damageTrainer(b, key, dmg) {
  b.sides[key].hp = Math.max(0, b.sides[key].hp - dmg);
  checkOver(b);
}

export function finishClash(b, key) {
  for (const m of onBoard(b, key)) {
    m.status.rally = false;
    if (m.status.weak > 0) m.status.weak--;
  }
  for (const m of onBoard(b, other(key))) if (m.status.taunt > 0) m.status.taunt--;
  if (b.rule === 'scorch' && !b.over) for (const m of [...onBoard(b, 'P'), ...onBoard(b, 'E')]) {
    if (m.token) continue;
    m.hp--;
    emit(b, { t: 'strike', to: m, dmg: 1, mult: 1, spell: true, scorch: true });
    if (m.hp <= 0) knockOut(b, m, null);
  }
  checkOver(b);
}

function checkOver(b) {
  const p = b.sides.P.hp <= 0, e = b.sides.E.hp <= 0;
  if (b.over || (!p && !e)) return;
  b.over = true;
  b.winner = p && e ? other(b.active) : p ? 'E' : 'P';
  emit(b, { t: 'over', winner: b.winner, text: `${b.sides[b.winner].name} wins!` });
}

// Aftermath: your monsters the rival holds faint; R/SR rivals in your hand at a win join your collection.
export function battleOutcome(b) {
  const { P, E } = b.sides, mon = (c) => c.kind === 'monster', all = (s) => [...s.hand, ...s.deck, ...s.discard, ...s.slots.filter(Boolean)];
  const lost = all(E).filter((c) => mon(c) && c.owner === 'P' && !c.token).concat(P.discard.filter((c) => c.owner === 'P' && mon(c)));
  const captured = b.winner === 'P' ? P.hand.filter((c) => mon(c) && c.owner === 'E' && (c.tier === 'R' || c.tier === 'SR')) : [];
  return {
    winner: b.winner, turns: b.turn, hpLeft: P.hp / P.maxHp, lost: lost.map((c) => c.ref).filter((r) => r != null),
    captured: captured.map((c) => ({ id: c.sp.id, lv: c.lv })), switches: { ...b.captures },
  };
}
