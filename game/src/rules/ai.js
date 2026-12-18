// The rival's mind: it banks energy for its big monster, puts cheap bait in front and its best behind, spends magic
// where a capture or a save is on the line, and says what it is up to (the HUD intent line).
import { RULES, other, laneOf, onBoard, targetsFor, targetOf, strikeDamage, attackOrder } from './battle.js';
import { elementMultiplier as mul } from '../data/elements.js';

const worth = (m) => m.atk * 1.6 + m.hp * 0.55 + m.def * 0.9 + m.spd * 0.2 + (m.tier === 'L' ? 20 : m.tier === 'SSR' ? 10 : 0);
const facing = (side, lane) => side.slots[lane] ?? side.slots[lane + 3];

// Strikes a side would make next clash, for the intent arrows: attacker, aim and predicted damage.
export const predictStrikes = (b, key) => onBoard(b, key).filter((m) => !m.token && m.atk > 0).map((m) => {
  const aim = targetOf(b, m), { dmg, mult } = strikeDamage(m, aim.kind === 'monster' ? aim.card : null);
  return { attacker: m, aim, dmg: m.status.frozen ? 0 : dmg, mult, frozen: m.status.frozen > 0 };
});

const underThreat = (b, key, m) => onBoard(b, other(key)).some((f) => !f.token && f.atk > 0 && targetOf(b, f).card === m);

function scoreMonster(b, key, card, slot) {
  const s = b.sides[key], lane = laneOf(slot), face = facing(b.sides[other(key)], lane);
  let score = 10 + worth(card) * 0.25;
  if (face) score += (mul(card.el, face.el) - 1) * 45 - (mul(face.el, card.el) - 1) * 35;
  // Front: cheap bait that soaks hits. Back: the dear ones, safe behind a front monster.
  if (slot < 3) {
    if (!s.slots[lane + 3] && face) score += 6;
    score += card.tier === 'R' ? 5 : -7;
    return score + (card.hp + card.def * 2) * 0.12;
  }
  if (!s.slots[lane]) score -= 9;
  if (card.tier !== 'R') score += 9;
  return score + card.atk * 0.35;
}

function scoreMagic(b, key, card, t) {
  const s = b.sides[key], foeKey = other(key), m = t && t.slot >= 0 ? b.sides[t.side].slots[t.slot] : null, st = m?.status;
  switch (card.id) {
    case 'shield': case 'mirror': return !st.shield && !st.mirror && underThreat(b, key, m) ? worth(m) * 0.45 : 0;
    case 'revive': return !st.revive && m.tier !== 'R' && underThreat(b, key, m) ? worth(m) * 0.4 : 0;
    case 'freeze': return st.frozen || m.sick ? 0 : m.atk * 1.3 + 2;
    case 'weakened': return st.weak || m.atk < 6 ? 0 : m.atk * 0.9;
    case 'confusion': return st.confused ? 0 : onBoard(b, foeKey).length > 1 ? m.atk * 1.2 : 1;
    case 'drain': return m.hp <= 7 && !st.shield ? worth(m) * 0.8 + 12 : s.hp < s.maxHp * 0.5 ? 5 : 0;
    case 'sandstorm': return onBoard(b, foeKey).reduce((v, x) => (x.el !== 'EARTH' && !x.token ? v + (x.hp <= 4 && !x.status.shield ? worth(x) * 0.7 : 3) : v), -7);
    case 'rally': { const mine = attackOrder(b, key); return mine.length >= 2 ? mine.reduce((a, x) => a + x.atk, 0) * 0.4 : 0; }
    case 'cleanse': return st.frozen || st.weak || st.confused ? 9 : m.hp < m.maxHp - 6 ? 3 : 0;
    case 'decoy': { const lane = laneOf(t.slot), back = s.slots[lane + 3]; return !s.slots[lane] && facing(b.sides[foeKey], lane) ? 8 + (back ? worth(back) * 0.2 : 0) : 0; }
    case 'swap': { const f = facing(s, laneOf(t.slot)); return f && f.el && mul(f.el, m.el) <= 1 ? 6 + f.atk * 0.3 : 0; }
    case 'overcharge': { const big = s.hand.find((c) => c.kind === 'monster' && c.cost > s.energy && c.cost <= s.energy + 4); return big && s.hp > 12 ? 8 + big.cost : 0; }
    case 'haste': return m.sick && m.atk >= 6 ? m.atk : 0;
    case 'taunt': return t.slot < 3 && m.hp + m.def * 2 >= 24 && onBoard(b, foeKey).length >= 2 ? 8 : 0;
  }
  return 0;
}

// One action at a time, so the scene can animate each: returns { card, target } or null to end the turn.
export function chooseAction(b, key) {
  const s = b.sides[key], foe = b.sides[other(key)];
  // Damage the other side's next clash would put straight into this trainer through open lanes.
  const danger = predictStrikes(b, other(key)).filter((p) => p.aim.kind === 'trainer').reduce((sum, p) => sum + p.dmg, 0);
  const pressed = danger >= 4 || s.hp - danger <= s.maxHp * 0.45;
  // The monster it saves for: the dearest one it cannot afford yet but can reach within the bank cap.
  const big = s.hand.filter((c) => c.kind === 'monster' && c.cost >= 5 && c.cost <= RULES.energyCap).sort((x, y) => y.cost - x.cost)[0];
  const reserve = pressed || !big || big.cost <= s.energy ? 0 : Math.min(s.energy, Math.max(0, big.cost - RULES.energyPerTurn));
  let best = null;
  s.intent = reserve > 0 ? `Saving energy for ${big.name} (${big.cost})` : '';
  for (const card of s.hand) {
    if (card.cost > s.energy || (card !== big && s.energy - card.cost < reserve)) continue;
    for (const t of targetsFor(b, key, card)) {
      const lane = laneOf(t.slot);
      let score = card.kind === 'monster' ? scoreMonster(b, key, card, t.slot) : scoreMagic(b, key, card, t);
      if (card === big) score += 25;
      if (pressed && card.kind === 'monster' && !facing(s, lane) && facing(foe, lane)) score += 18;
      if (score > 4 && (!best || score > best.score)) best = { card, target: t, score };
    }
  }
  if (!s.intent) {
    const strikes = predictStrikes(b, key).filter((p) => !p.attacker.sick || p.attacker.status.haste).length;
    s.intent = best ? (best.card.kind === 'monster' ? 'Building its board' : `Readying ${best.card.name}`) : strikes ? `Striking with ${strikes}` : 'Holding';
  }
  return best;
}
