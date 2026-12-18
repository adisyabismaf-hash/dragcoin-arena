// The rival's mind: it banks energy for its big monster, puts cheap bait in front and its best behind,
// spends magic where a capture or a save is on the line, and says what it is up to (the HUD intent line).
import { RULES, other, laneOf, onBoard, targetsFor, targetOf, strikeDamage, attackOrder, slotOf } from './battle.js';
import { elementMultiplier } from '../data/elements.js';

export const worth = (m) => m.atk * 1.6 + m.hp * 0.55 + m.def * 0.9 + m.spd * 0.2 + (m.tier === 'L' ? 20 : m.tier === 'SSR' ? 10 : 0);

// The monster it is saving for: the dearest one it cannot afford yet but can reach within the bank cap.
export function savingFor(b, key) {
  const s = b.sides[key];
  const big = s.hand.filter((c) => c.kind === 'monster' && c.cost >= 5 && c.cost <= RULES.energyCap).sort((x, y) => y.cost - x.cost)[0];
  if (!big || big.cost <= s.energy) return { big, reserve: 0 };
  return { big, reserve: Math.min(s.energy, Math.max(0, big.cost - RULES.energyPerTurn)) };
}

// Strikes a side would make next clash, for the intent arrows: attacker, aim and predicted damage.
export function predictStrikes(b, key) {
  return onBoard(b, key).filter((m) => !m.token && m.atk > 0).map((m) => {
    const aim = targetOf(b, m);
    const def = aim.kind === 'monster' ? aim.card : null;
    const { dmg, mult } = strikeDamage(m, def);
    return { attacker: m, aim, dmg: m.status.frozen ? 0 : dmg, mult, frozen: m.status.frozen > 0 };
  });
}

function underThreat(b, key, m) {
  return onBoard(b, other(key)).some((f) => !f.token && f.atk > 0 && targetOf(b, f).card === m);
}

function scoreMonster(b, key, card, slot) {
  const s = b.sides[key];
  const foe = b.sides[other(key)];
  const lane = laneOf(slot);
  const front = slot < 3;
  const facing = foe.slots[lane] ?? foe.slots[lane + 3];
  let score = 10 + worth(card) * 0.25;
  if (facing) score += (elementMultiplier(card.el, facing.el) - 1) * 45 - (elementMultiplier(facing.el, card.el) - 1) * 35;
  if (front) {
    if (!s.slots[lane + 3] && facing) score += 6;
    score += card.tier === 'R' ? 5 : -7;
    score += (card.hp + card.def * 2) * 0.12;
  } else {
    if (!s.slots[lane]) score -= 9;
    if (card.tier !== 'R') score += 9;
    score += card.atk * 0.35;
  }
  return score;
}

function scoreMagic(b, key, card, t) {
  const s = b.sides[key];
  const foeKey = other(key);
  const m = t && t.slot >= 0 ? b.sides[t.side].slots[t.slot] : null;
  const st = m?.status;
  const mine = attackOrder(b, key);
  switch (card.id) {
    case 'shield': case 'mirror': return !st.shield && !st.mirror && underThreat(b, key, m) ? worth(m) * 0.45 : 0;
    case 'revive': return !st.revive && m.tier !== 'R' && underThreat(b, key, m) ? worth(m) * 0.4 : 0;
    case 'freeze': return st.frozen || m.sick ? 0 : m.atk * 1.3 + 2;
    case 'weakened': return st.weak || m.atk < 6 ? 0 : m.atk * 0.9;
    case 'confusion': return st.confused ? 0 : onBoard(b, foeKey).length > 1 ? m.atk * 1.2 : 1;
    case 'drain': return m.hp <= 7 && !st.shield ? worth(m) * 0.8 + 12 : s.hp < s.maxHp * 0.5 ? 5 : 0;
    case 'sandstorm': {
      let v = -7;
      for (const x of onBoard(b, foeKey)) if (x.el !== 'EARTH' && !x.token) v += x.hp <= 4 && !x.status.shield ? worth(x) * 0.7 : 3;
      return v;
    }
    case 'rally': return mine.length >= 2 ? mine.reduce((a, x) => a + x.atk, 0) * 0.4 : 0;
    case 'cleanse': return st.frozen || st.weak || st.confused ? 9 : m.hp < m.maxHp - 6 ? 3 : 0;
    case 'decoy': {
      const lane = laneOf(t.slot);
      const foe = b.sides[foeKey];
      return !s.slots[lane] && (foe.slots[lane] || foe.slots[lane + 3]) ? 8 + (s.slots[lane + 3] ? worth(s.slots[lane + 3]) * 0.2 : 0) : 0;
    }
    case 'swap': {
      const lane = laneOf(t.slot);
      const facing = s.slots[lane] ?? s.slots[lane + 3];
      return facing && facing.el && elementMultiplier(facing.el, m.el) <= 1 ? 6 + facing.atk * 0.3 : 0;
    }
    case 'overcharge': {
      const big = s.hand.find((c) => c.kind === 'monster' && c.cost > s.energy && c.cost <= s.energy + 4);
      return big && s.hp > 12 ? 8 + big.cost : 0;
    }
    case 'haste': return m.sick && m.atk >= 6 ? m.atk : 0;
    case 'taunt': return t.slot < 3 && m.hp + m.def * 2 >= 24 && onBoard(b, foeKey).length >= 2 ? 8 : 0;
    default: return 0;
  }
}

// One action at a time, so the scene can animate each: returns { card, target } or null to end the turn.
// Damage the other side's next clash would put straight into this trainer through open lanes.
export function dangerTo(b, key) {
  return predictStrikes(b, other(key)).filter((p) => p.aim.kind === 'trainer').reduce((sum, p) => sum + p.dmg, 0);
}

export function chooseAction(b, key) {
  const s = b.sides[key];
  const danger = dangerTo(b, key);
  const pressed = danger >= 4 || s.hp - danger <= s.maxHp * 0.45;
  const saving = savingFor(b, key);
  const big = saving.big;
  const reserve = pressed ? 0 : saving.reserve;
  s.intent = reserve > 0 && big ? `Saving energy for ${big.name} (${big.cost})` : '';
  let best = null;
  for (const card of s.hand) {
    if (card.cost > s.energy) continue;
    const spareAfter = s.energy - card.cost;
    if (card !== big && spareAfter < reserve) continue;
    for (const t of targetsFor(b, key, card)) {
      let score = card.kind === 'monster' ? scoreMonster(b, key, card, t.slot) : scoreMagic(b, key, card, t);
      if (card === big) score += 25;
      if (pressed && card.kind === 'monster') {
        const lane = laneOf(t.slot);
        const foe = b.sides[other(key)];
        if (!s.slots[lane] && !s.slots[lane + 3] && (foe.slots[lane] || foe.slots[lane + 3])) score += 18;
      }
      if (score > 4 && (!best || score > best.score)) best = { card, target: t, score };
    }
  }
  if (!s.intent) {
    const strikes = predictStrikes(b, key).filter((p) => !p.attacker.sick || p.attacker.status.haste);
    s.intent = best ? (best.card.kind === 'monster' ? 'Building its board' : `Readying ${best.card.name}`) : strikes.length ? `Striking with ${strikes.length}` : 'Holding';
  }
  return best;
}

// Headless helper for simulations and tests: the whole turn without animation.
export function takeTurn(b, key, play) {
  for (let guard = 0; guard < 12 && !b.over; guard++) {
    const act = chooseAction(b, key);
    if (!act) break;
    const r = play(b, key, act.card, act.target);
    if (!r.ok) break;
  }
}

export { slotOf };
