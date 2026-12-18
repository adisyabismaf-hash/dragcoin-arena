// Dragcoin sinks: the Bazaar (potions, Trail Passes, accessories, magic, selling), the summon gate (gacha
// with two pity counters that are saved) and Training (coins to EXP, hidden abilities, merging duplicates).
import { MONSTERS, TIERS } from '../data/monsters.js';
import { MAGIC_BY_ID } from '../data/magic.js';
import { makeRng } from '../core/rng.js';
import { addCard, removeCard, cardByUid, capacityAt, giveMonsterExp, SELL_PRICE } from './progress.js';

export const GEAR = {
  ember: { name: 'Ember Ring', stat: 'atk', bonus: 3, price: 120 },
  granite: { name: 'Granite Band', stat: 'def', bonus: 3, price: 120 },
  gale: { name: 'Gale Feather', stat: 'spd', bonus: 3, price: 100 },
  heart: { name: 'Heart Locket', stat: 'hp', bonus: 8, price: 120 },
};
export const PRICES = { potion: 30, pass: 80, magic: 50, train: 50, trainExp: 60 };
export const HIDDEN_PRICE = { R: 100, SR: 200, SSR: 400, L: 800 };

export const GACHA = {
  single: 100, ten: 900, pitySSR: 50, pityL: 100,
  rates: { R: 0.8169, SR: 0.18, SSR: 0.003, L: 0.0001 },
};

const fail = (why) => ({ ok: false, why });
const done = (extra = {}) => ({ ok: true, ...extra });

export function buy(p, item) {
  if (item === 'potion' || item === 'pass') {
    if (p.coins < PRICES[item]) return fail('Not enough dragcoin');
    p.coins -= PRICES[item];
    if (item === 'potion') p.potions++; else p.passes++;
    return done();
  }
  if (GEAR[item]) {
    if (p.coins < GEAR[item].price) return fail('Not enough dragcoin');
    p.coins -= GEAR[item].price;
    p.gear.push(item);
    return done();
  }
  if (MAGIC_BY_ID[item]) {
    if (p.coins < PRICES.magic) return fail('Not enough dragcoin');
    if (p.cards.length >= capacityAt(p.level)) return fail('Collection is full: level up or sell');
    p.coins -= PRICES.magic;
    addCard(p, { magic: item });
    return done();
  }
  return fail('Unknown item');
}

export function usePotion(p) {
  const fainted = p.cards.filter((c) => c.fainted);
  if (!fainted.length) return fail('Nobody has fainted');
  if (!p.potions) return fail('No potions: buy one at the Bazaar');
  p.potions--;
  for (const c of fainted) c.fainted = false;
  return done({ healed: fainted.length });
}

export function usePass(p, nodeId) {
  if (!p.blocked[nodeId]) return fail('That road is open');
  if (!p.passes) return fail('No Trail Pass: buy one at the Bazaar');
  p.passes--;
  delete p.blocked[nodeId];
  return done();
}

export const sellPrice = (card) => (card.magic ? SELL_PRICE.magic : SELL_PRICE[MONSTERS[card.id].tier]);

export function sell(p, uid) {
  const card = cardByUid(p, uid);
  if (!card) return fail('No such card');
  if (p.cards.length <= 8) return fail('Keep at least 8 cards');
  const price = sellPrice(card);
  if (card.acc) p.gear.push(card.acc);
  removeCard(p, uid);
  p.coins += price;
  return done({ price });
}

export function equip(p, uid, gearId) {
  const card = cardByUid(p, uid);
  const at = p.gear.indexOf(gearId);
  if (!card || card.magic || at < 0) return fail('Cannot equip that');
  if (card.acc) p.gear.push(card.acc);
  p.gear.splice(at, 1);
  card.acc = gearId;
  return done();
}

function rollTier(p, rng) {
  p.pity.ssr++;
  p.pity.l++;
  let tier;
  if (p.pity.l >= GACHA.pityL) tier = 'L';
  else if (p.pity.ssr >= GACHA.pitySSR) tier = 'SSR';
  else {
    const r = rng.next();
    const { L, SSR, SR } = GACHA.rates;
    tier = r < L ? 'L' : r < L + SSR ? 'SSR' : r < L + SSR + SR ? 'SR' : 'R';
  }
  if (tier === 'L') { p.pity.l = 0; p.pity.ssr = 0; }
  if (tier === 'SSR') p.pity.ssr = 0;
  return tier;
}

export function summon(p, count) {
  const price = count === 10 ? GACHA.ten : GACHA.single * count;
  if (p.coins < price) return fail(`Needs ${price} dragcoin`);
  if (p.cards.length + count > capacityAt(p.level)) return fail('Collection is full: level up, merge or sell');
  p.coins -= price;
  const rng = makeRng(p.rng);
  const pulled = [];
  for (let i = 0; i < count; i++) {
    const tier = rollTier(p, rng);
    const pool = MONSTERS.filter((m) => m.tier === tier);
    pulled.push(addCard(p, { id: rng.pick(pool).id, lv: 1 }));
  }
  p.rng = rng.state;
  return done({ pulled });
}

export function train(p, uid) {
  const card = cardByUid(p, uid);
  if (!card || card.magic) return fail('Pick a monster');
  if (card.lv >= 30) return fail('Already level 30');
  if (p.coins < PRICES.train) return fail('Not enough dragcoin');
  p.coins -= PRICES.train;
  giveMonsterExp(card, PRICES.trainExp);
  return done();
}

export function unlockHidden(p, uid) {
  const card = cardByUid(p, uid);
  if (!card || card.magic) return fail('Pick a monster');
  if (card.hidden) return fail('Already unlocked');
  const price = HIDDEN_PRICE[MONSTERS[card.id].tier];
  if (p.coins < price) return fail(`Needs ${price} dragcoin`);
  p.coins -= price;
  card.hidden = true;
  return done();
}

// Merge a duplicate into this card: the copy is used up and the card gains 2 levels.
export function merge(p, uid) {
  const card = cardByUid(p, uid);
  if (!card || card.magic) return fail('Pick a monster');
  const dupe = p.cards.filter((c) => c.uid !== uid && !c.magic && c.id === card.id).sort((a, b) => a.lv - b.lv)[0];
  if (!dupe) return fail('No duplicate to merge');
  if (card.lv >= 30) return fail('Already level 30');
  if (dupe.acc) p.gear.push(dupe.acc);
  removeCard(p, dupe.uid);
  card.lv = Math.min(30, card.lv + 2);
  if (!p.deck.includes(uid) && p.deck.length < 12) p.deck.push(uid);
  return done();
}

export const tierIndex = (tier) => TIERS.indexOf(tier);
