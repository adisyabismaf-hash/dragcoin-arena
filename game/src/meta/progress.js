// The trainer's journey: level 1-21, card capacity 10 + 2 x (level - 1) up to 50, the 12-card deck,
// which roads are open or blocked, stadium stars, rewards after a battle and the local leaderboard.
import { MONSTERS, byName, monsterExpToNext } from '../data/monsters.js';
import { NODE, NPC_RIVALS, rewardFor } from '../data/world.js';

export const MAX_LEVEL = 21;
export const DECK_MAX = 12;
export const capacityAt = (level) => Math.min(50, 10 + 2 * (level - 1));
export const expToNext = (level) => 80 + level * 40;
export const RATING_GAIN = { small: 15, trainer: 30, owner: 80, champion: 200 };
export const SELL_PRICE = { R: 15, SR: 60, SSR: 300, L: 1500, magic: 20 };

const STARTER = ['Sparkit', 'Pebblet', 'Breezlet', 'Puddlop', 'Emberkit', 'Brinekit', 'Cragkit'];
const STARTER_MAGIC = ['shield', 'freeze', 'drain'];
const HUBS = ['hall', 'training', 'shop'];

export function newProfile(seed = 1) {
  const p = {
    v: 1, seed, rng: seed >>> 0 || 1, level: 1, exp: 0, coins: 150, potions: 2, passes: 0, nextUid: 1,
    cards: [], deck: [], pity: { ssr: 0, l: 0 }, cleared: {}, blocked: {}, stars: {}, champion: false,
    rating: 800, wins: 0, losses: 0, battles: 0, gear: [],
  };
  for (const name of STARTER) addCard(p, { id: byName(name).id, lv: 1 });
  for (const id of STARTER_MAGIC) addCard(p, { magic: id });
  return p;
}

export function addCard(p, spec) {
  if (p.cards.length >= capacityAt(p.level)) return null;
  const card = spec.magic ? { uid: p.nextUid++, magic: spec.magic } : { uid: p.nextUid++, id: spec.id, lv: spec.lv ?? 1, exp: 0, hidden: false, acc: null, fainted: false };
  p.cards.push(card);
  if (p.deck.length < DECK_MAX) p.deck.push(card.uid);
  return card;
}

export function removeCard(p, uid) {
  p.cards = p.cards.filter((c) => c.uid !== uid);
  p.deck = p.deck.filter((u) => u !== uid);
}

export const cardByUid = (p, uid) => p.cards.find((c) => c.uid === uid);

export function toggleDeck(p, uid) {
  if (p.deck.includes(uid)) p.deck = p.deck.filter((u) => u !== uid);
  else if (p.deck.length < DECK_MAX) p.deck.push(uid);
}

export function deckSpecs(p, gearTable) {
  return p.deck.map((uid) => cardByUid(p, uid)).filter(Boolean).map((c) => (c.magic ? { magic: c.magic, uid: c.uid }
    : { id: c.id, lv: c.lv, hidden: c.hidden, fainted: c.fainted, acc: c.acc ? gearTable[c.acc] : null, uid: c.uid }));
}

// A deck like a player's at a level: the starters, two SRs once past level 4, and three magic cards.
export function starterDeckSpecs(level = 1, seed = 1) {
  const specs = STARTER.map((name) => ({ id: byName(name).id, lv: level }));
  if (level > 4) {
    const srs = MONSTERS.filter((m) => m.tier === 'SR');
    specs.push({ id: srs[seed % srs.length].id, lv: level }, { id: srs[(seed * 7) % srs.length].id, lv: level });
  }
  return [...specs, ...STARTER_MAGIC.map((magic) => ({ magic }))];
}

export function gainExp(p, amount) {
  p.exp += amount;
  let ups = 0;
  while (p.level < MAX_LEVEL && p.exp >= expToNext(p.level)) {
    p.exp -= expToNext(p.level);
    p.level++;
    ups++;
  }
  if (p.level >= MAX_LEVEL) p.exp = 0;
  return ups;
}

export function giveMonsterExp(card, amount) {
  card.exp += amount;
  while (card.lv < 30 && card.exp >= monsterExpToNext(card.lv)) {
    card.exp -= monsterExpToNext(card.lv);
    card.lv++;
  }
}

const passable = (p, id) => HUBS.includes(id) || (p.cleared[id] && !p.blocked[id]);

// Every node you can see and challenge: neighbours of the hubs and of the nodes you have cleared.
export function reachable(p) {
  const seen = new Set(HUBS);
  const queue = ['hall'];
  while (queue.length) {
    const id = queue.shift();
    for (const next of NODE[id].links) {
      if (seen.has(next)) continue;
      seen.add(next);
      if (passable(p, next)) queue.push(next);
    }
  }
  return seen;
}

export const badgeCount = (p) => ['thunder', 'earth', 'wind', 'water', 'fire'].filter((id) => p.cleared[id]).length;
export const finalOpen = (p) => badgeCount(p) === 5;

export function applyBattleResult(p, foe, outcome, seed = 1) {
  const node = NODE[foe.nodeId];
  const won = outcome.winner === 'P';
  const res = { won, coins: 0, exp: 0, levelUps: 0, newCards: [], sold: [], fainted: [], unlocked: [], blocked: null, stars: 0, prevStars: 0, rating: 0 };
  p.battles++;
  for (const uid of outcome.lost) {
    const c = cardByUid(p, uid);
    if (c && !c.fainted) { c.fainted = true; res.fainted.push(c); }
  }
  if (!won) {
    p.losses++;
    p.rating = Math.max(0, p.rating - 10);
    res.rating = -10;
    if (node.kind === 'duel' && !p.cleared[node.id]) { p.blocked[node.id] = true; res.blocked = node.name; }
    return res;
  }
  const r = rewardFor(foe, seed);
  const repeat = !!p.cleared[node.id] && node.kind !== 'hall';
  res.coins = repeat ? Math.ceil(r.coins / 2) : r.coins;
  res.exp = repeat ? Math.ceil(r.exp / 2) : r.exp;
  p.coins += res.coins;
  res.levelUps = gainExp(p, res.exp);
  for (const cap of outcome.captured) {
    const added = addCard(p, { id: cap.id, lv: cap.lv });
    if (added) res.newCards.push(added);
    else { const price = SELL_PRICE[MONSTERS[cap.id].tier]; p.coins += price; res.sold.push({ id: cap.id, price }); }
  }
  for (const uid of p.deck) {
    const c = cardByUid(p, uid);
    if (c && !c.magic) giveMonsterExp(c, Math.ceil(res.exp / 3));
  }
  const before = reachable(p);
  p.cleared[node.id] = true;
  if (node.kind === 'stadium') {
    const stars = 1 + (outcome.hpLeft >= 0.5 ? 1 : 0) + (outcome.lost.length === 0 ? 1 : 0);
    res.prevStars = p.stars[node.id] ?? 0;
    p.stars[node.id] = Math.max(res.prevStars, stars);
    res.stars = stars;
  }
  if (node.kind === 'hall') p.champion = true;
  const after = reachable(p);
  res.unlocked = [...after].filter((id) => !before.has(id)).map((id) => NODE[id].name);
  p.wins++;
  res.rating = RATING_GAIN[foe.tier] ?? 15;
  p.rating += res.rating;
  return res;
}

export function leaderboard(p) {
  return [...NPC_RIVALS.map((r) => ({ ...r, you: false })), { name: 'You', rating: p.rating, you: true }]
    .sort((a, b) => b.rating - a.rating)
    .map((row, i) => ({ ...row, rank: i + 1 }));
}
