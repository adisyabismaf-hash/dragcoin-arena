// Dragcoin sinks: the Dragon's Hoard, the summon gate (gacha with two saved pity counters) and Training.
import { MONSTERS } from '../data/monsters.js';
import { MAGIC_BY_ID } from '../data/magic.js';
import { makeRng } from '../core/rng.js';
import { addCard, removeCard, cardByUid, capacityAt, giveMonsterExp, SELL_PRICE, DECK_MAX } from './progress.js';

export const GEAR = {
  ember: { name: 'Ember Ring', stat: 'atk', bonus: 3, price: 120 },
  granite: { name: 'Granite Band', stat: 'def', bonus: 3, price: 120 },
  gale: { name: 'Gale Feather', stat: 'spd', bonus: 3, price: 100 },
  heart: { name: 'Heart Locket', stat: 'hp', bonus: 8, price: 120 },
};
export const PRICES = { potion: 30, pass: 80, magic: 50, train: 50, trainExp: 60 };
export const HIDDEN_PRICE = { R: 100, SR: 200, SSR: 400, L: 800 };
export const GACHA = { single: 100, ten: 900, pitySSR: 50, pityL: 100, rates: { R: 0.8169, SR: 0.18, SSR: 0.003, L: 0.0001 } };

const fail = (why) => ({ ok: false, why });
const done = (extra) => ({ ok: true, ...extra });
const NO_COINS = 'Not enough dragcoin';
const monster = (p, uid) => { const c = cardByUid(p, uid); return c && !c.magic ? c : null; };

export function buy(p, item) {
  const price = item === 'potion' || item === 'pass' ? PRICES[item] : GEAR[item]?.price ?? (MAGIC_BY_ID[item] && PRICES.magic);
  if (!price) return fail('Unknown item');
  if (p.coins < price) return fail(NO_COINS);
  if (MAGIC_BY_ID[item] && p.cards.length >= capacityAt(p.level)) return fail('Collection is full: level up or sell');
  p.coins -= price;
  if (item === 'potion') p.potions++;
  else if (item === 'pass') p.passes++;
  else if (GEAR[item]) p.gear.push(item);
  else addCard(p, { magic: item });
  return done();
}

export function usePotion(p) {
  const fainted = p.cards.filter((c) => c.fainted);
  if (!fainted.length) return fail('Nobody has fainted');
  if (!p.potions) return fail("No potions: buy one at the Dragon's Hoard");
  p.potions--;
  for (const c of fainted) c.fainted = false;
  return done({ healed: fainted.length });
}

export function usePass(p, nodeId) {
  if (!p.blocked[nodeId]) return fail('That road is open');
  if (!p.passes) return fail("No Trail Pass: buy one at the Dragon's Hoard");
  p.passes--;
  delete p.blocked[nodeId];
  return done();
}

export const sellPrice = (card) => SELL_PRICE[card.magic ? 'magic' : MONSTERS[card.id].tier];

export function sell(p, uid) {
  const card = cardByUid(p, uid);
  if (!card) return fail('No such card');
  if (p.cards.length <= 8) return fail('Keep at least 8 cards');
  if (card.acc) p.gear.push(card.acc);
  removeCard(p, uid);
  p.coins += sellPrice(card);
  return done({ price: sellPrice(card) });
}

export function equip(p, uid, gearId) {
  const card = monster(p, uid), at = p.gear.indexOf(gearId);
  if (!card || at < 0) return fail('Cannot equip that');
  if (card.acc) p.gear.push(card.acc);
  p.gear.splice(at, 1);
  card.acc = gearId;
  return done();
}

// One pull: the Legendary pity (100) wins over the SSR pity (50); otherwise the posted rates decide.
function rollTier(p, rng) {
  const { L, SSR, SR } = GACHA.rates;
  let tier;
  if (++p.pity.l >= GACHA.pityL) tier = 'L';
  else if (++p.pity.ssr >= GACHA.pitySSR) tier = 'SSR';
  else { const r = rng.next(); tier = r < L ? 'L' : r < L + SSR ? 'SSR' : r < L + SSR + SR ? 'SR' : 'R'; }
  if (tier === 'L') p.pity.l = p.pity.ssr = 0;
  if (tier === 'SSR') p.pity.ssr = 0;
  return tier;
}

export function summon(p, count) {
  const price = count === 10 ? GACHA.ten : GACHA.single * count, rng = makeRng(p.rng), pulled = [];
  if (p.coins < price) return fail(`Needs ${price} dragcoin`);
  if (p.cards.length + count > capacityAt(p.level)) return fail('Collection is full: level up, merge or sell');
  p.coins -= price;
  for (let i = 0; i < count; i++) {
    const tier = rollTier(p, rng);
    pulled.push(addCard(p, { id: rng.pick(MONSTERS.filter((m) => m.tier === tier)).id }));
  }
  p.rng = rng.state;
  return done({ pulled });
}

export function train(p, uid) {
  const card = monster(p, uid);
  if (!card) return fail('Pick a monster');
  if (card.lv >= 30) return fail('Already level 30');
  if (p.coins < PRICES.train) return fail(NO_COINS);
  p.coins -= PRICES.train;
  giveMonsterExp(card, PRICES.trainExp);
  return done();
}

export function unlockHidden(p, uid) {
  const card = monster(p, uid), price = card && HIDDEN_PRICE[MONSTERS[card.id].tier];
  if (!card) return fail('Pick a monster');
  if (card.hidden) return fail('Already unlocked');
  if (p.coins < price) return fail(`Needs ${price} dragcoin`);
  p.coins -= price;
  card.hidden = true;
  return done();
}

// Merge: the lowest-level duplicate is used up for +2 levels.
export function merge(p, uid) {
  const card = monster(p, uid), dupe = card && p.cards.filter((c) => c.uid !== uid && !c.magic && c.id === card.id).sort((a, b) => a.lv - b.lv)[0];
  if (!card) return fail('Pick a monster');
  if (!dupe) return fail('No duplicate to merge');
  if (card.lv >= 30) return fail('Already level 30');
  if (dupe.acc) p.gear.push(dupe.acc);
  removeCard(p, dupe.uid);
  card.lv = Math.min(30, card.lv + 2);
  if (!p.deck.includes(uid) && p.deck.length < DECK_MAX) p.deck.push(uid);
  return done();
}
