// The trainer's run: level 1-21, collection capacity, deck, roads, stars, rewards and leaderboard, plus the dragcoin
// sinks: the Dragon's Hoard, the summon gate (gacha with two saved pity counters) and Training.
import { MONSTERS, MAGIC_BY_ID, byName, monsterExpToNext, NODE, NPC_RIVALS, rewardFor } from './data.js';
import { makeRng } from './core.js';

const MAX_LEVEL = 21, HUBS = ['hall', 'training', 'shop'], RATING_GAIN = { small: 15, trainer: 30, owner: 80, champion: 200 };
export const DECK_MAX = 12;
export const capacityAt = (level) => Math.min(50, 10 + 2 * (level - 1));
export const expToNext = (level) => 80 + level * 40;
export const SELL_PRICE = { R: 15, SR: 60, SSR: 300, L: 1500, magic: 20 };

export function newProfile(seed = 1) {
  const p = {
    v: 1, seed, rng: seed >>> 0 || 1, level: 1, exp: 0, coins: 150, potions: 2, passes: 0, nextUid: 1, cards: [], deck: [], pity: { ssr: 0, l: 0 },
    cleared: {}, blocked: {}, stars: {}, champion: false, rating: 800, wins: 0, losses: 0, battles: 0, gear: [],
  };
  for (const name of ['Sparkit', 'Pebblet', 'Breezlet', 'Puddlop', 'Emberkit', 'Brinekit', 'Cragkit']) addCard(p, { id: byName(name).id });
  for (const id of ['shield', 'freeze', 'drain']) addCard(p, { magic: id });
  return p;
}
export function addCard(p, spec) {
  if (p.cards.length >= capacityAt(p.level)) return null;
  const card = spec.magic ? { uid: p.nextUid++, magic: spec.magic } : { uid: p.nextUid++, id: spec.id, lv: spec.lv ?? 1, exp: 0, hidden: false, acc: null, fainted: false };
  p.cards.push(card);
  if (p.deck.length < DECK_MAX) p.deck.push(card.uid);
  return card;
}
export function removeCard(p, uid) { p.cards = p.cards.filter((c) => c.uid !== uid); p.deck = p.deck.filter((u) => u !== uid); }
export const cardByUid = (p, uid) => p.cards.find((c) => c.uid === uid);
export function toggleDeck(p, uid) { if (p.deck.includes(uid)) p.deck = p.deck.filter((u) => u !== uid); else if (p.deck.length < DECK_MAX) p.deck.push(uid); }
export const deckSpecs = (p, gear) => p.deck.map((uid) => cardByUid(p, uid)).filter(Boolean)
  .map((c) => (c.magic ? { magic: c.magic, uid: c.uid } : { id: c.id, lv: c.lv, hidden: c.hidden, fainted: c.fainted, acc: c.acc ? gear[c.acc] : null, uid: c.uid }));

function gainExp(p, amount) {
  let ups = 0;
  for (p.exp += amount; p.level < MAX_LEVEL && p.exp >= expToNext(p.level); ups++) p.exp -= expToNext(p.level++);
  if (p.level >= MAX_LEVEL) p.exp = 0;
  return ups;
}
export function giveMonsterExp(card, amount) { for (card.exp += amount; card.lv < 30 && card.exp >= monsterExpToNext(card.lv); ) card.exp -= monsterExpToNext(card.lv++); }

// Open nodes: neighbours of the hubs and of cleared nodes.
export function reachable(p) {
  const seen = new Set(HUBS), queue = ['hall'];
  while (queue.length) for (const next of NODE[queue.shift()].links) {
    if (seen.has(next)) continue;
    seen.add(next);
    if (HUBS.includes(next) || (p.cleared[next] && !p.blocked[next])) queue.push(next);
  }
  return seen;
}
export const badgeCount = (p) => ['thunder', 'earth', 'wind', 'water', 'fire'].filter((id) => p.cleared[id]).length;
export const finalOpen = (p) => badgeCount(p) === 5;

export function applyBattleResult(p, foe, outcome, seed = 1) {
  const node = NODE[foe.nodeId], won = outcome.winner === 'P', res = { won, coins: 0, exp: 0, levelUps: 0, newCards: [], sold: [], fainted: [], unlocked: [], blocked: null, stars: 0, rating: 0 };
  p.battles++;
  for (const uid of outcome.lost) { const c = cardByUid(p, uid); if (c && !c.fainted) res.fainted.push(Object.assign(c, { fainted: true })); }
  if (!won) {
    p.losses++;
    p.rating = Math.max(0, p.rating - 10);
    res.rating = -10;
    if (node.kind === 'duel' && !p.cleared[node.id]) res.blocked = (p.blocked[node.id] = true) && node.name;
    return res;
  }
  // A repeat win pays half.
  const r = rewardFor(foe, seed), half = !!p.cleared[node.id] && node.kind !== 'hall', before = reachable(p);
  res.coins = half ? Math.ceil(r.coins / 2) : r.coins;
  res.exp = half ? Math.ceil(r.exp / 2) : r.exp;
  p.coins += res.coins;
  res.levelUps = gainExp(p, res.exp);
  for (const cap of outcome.captured) {
    const added = addCard(p, { id: cap.id, lv: cap.lv }), price = SELL_PRICE[MONSTERS[cap.id].tier];
    if (added) res.newCards.push(added);
    else { p.coins += price; res.sold.push({ id: cap.id, price }); }
  }
  for (const uid of p.deck) { const c = cardByUid(p, uid); if (c && !c.magic) giveMonsterExp(c, Math.ceil(res.exp / 3)); }
  p.cleared[node.id] = true;
  if (node.kind === 'stadium') p.stars[node.id] = Math.max(p.stars[node.id] ?? 0, (res.stars = 1 + (outcome.hpLeft >= 0.5) + (outcome.lost.length === 0)));
  if (node.kind === 'hall') p.champion = true;
  res.unlocked = [...reachable(p)].filter((id) => !before.has(id)).map((id) => NODE[id].name);
  p.wins++;
  p.rating += res.rating = RATING_GAIN[foe.tier] ?? 15;
  return res;
}
export const leaderboard = (p) => [...NPC_RIVALS, { name: 'You', rating: p.rating, you: true }].sort((a, b) => b.rating - a.rating).map((row, i) => ({ ...row, rank: i + 1 }));

// The shop, the gate and Training.
export const GEAR = {
  ember: { name: 'Ember Ring', stat: 'atk', bonus: 3, price: 120 },
  granite: { name: 'Granite Band', stat: 'def', bonus: 3, price: 120 },
  gale: { name: 'Gale Feather', stat: 'spd', bonus: 3, price: 100 },
  heart: { name: 'Heart Locket', stat: 'hp', bonus: 8, price: 120 },
};
export const PRICES = { potion: 30, pass: 80, magic: 50, train: 50, trainExp: 60 };
export const HIDDEN_PRICE = { R: 100, SR: 200, SSR: 400, L: 800 };
export const GACHA = { single: 100, ten: 900, pitySSR: 50, pityL: 100, rates: { R: 0.8169, SR: 0.18, SSR: 0.003, L: 0.0001 } };
const fail = (why) => ({ ok: false, why }), done = (extra) => ({ ok: true, ...extra }), NO_COINS = 'Not enough dragcoin';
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
  for (let i = 0; i < count; i++) { const tier = rollTier(p, rng); pulled.push(addCard(p, { id: rng.pick(MONSTERS.filter((m) => m.tier === tier)).id })); }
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
