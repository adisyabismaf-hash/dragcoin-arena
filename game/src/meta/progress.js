// Trainer progress: level 1-21, capacity 10 + 2 x (level - 1) up to 50, deck, roads, stars, rewards, leaderboard.
import { MONSTERS, byName, monsterExpToNext } from '../data/monsters.js';
import { NODE, NPC_RIVALS, rewardFor } from '../data/world.js';

const MAX_LEVEL = 21, HUBS = ['hall', 'training', 'shop'];
export const DECK_MAX = 12;
export const capacityAt = (level) => Math.min(50, 10 + 2 * (level - 1));
export const expToNext = (level) => 80 + level * 40;
export const SELL_PRICE = { R: 15, SR: 60, SSR: 300, L: 1500, magic: 20 };
const RATING_GAIN = { small: 15, trainer: 30, owner: 80, champion: 200 };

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

export function removeCard(p, uid) {
  p.cards = p.cards.filter((c) => c.uid !== uid);
  p.deck = p.deck.filter((u) => u !== uid);
}

export const cardByUid = (p, uid) => p.cards.find((c) => c.uid === uid);

export function toggleDeck(p, uid) {
  if (p.deck.includes(uid)) p.deck = p.deck.filter((u) => u !== uid);
  else if (p.deck.length < DECK_MAX) p.deck.push(uid);
}

export const deckSpecs = (p, gear) => p.deck.map((uid) => cardByUid(p, uid)).filter(Boolean)
  .map((c) => (c.magic ? { magic: c.magic, uid: c.uid } : { id: c.id, lv: c.lv, hidden: c.hidden, fainted: c.fainted, acc: c.acc ? gear[c.acc] : null, uid: c.uid }));

function gainExp(p, amount) {
  let ups = 0;
  for (p.exp += amount; p.level < MAX_LEVEL && p.exp >= expToNext(p.level); ups++) p.exp -= expToNext(p.level++);
  if (p.level >= MAX_LEVEL) p.exp = 0;
  return ups;
}

export function giveMonsterExp(card, amount) {
  for (card.exp += amount; card.lv < 30 && card.exp >= monsterExpToNext(card.lv); ) card.exp -= monsterExpToNext(card.lv++);
}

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
  for (const uid of outcome.lost) {
    const c = cardByUid(p, uid);
    if (c && !c.fainted) res.fainted.push(Object.assign(c, { fainted: true }));
  }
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
  for (const uid of p.deck) {
    const c = cardByUid(p, uid);
    if (c && !c.magic) giveMonsterExp(c, Math.ceil(res.exp / 3));
  }
  p.cleared[node.id] = true;
  if (node.kind === 'stadium') p.stars[node.id] = Math.max(p.stars[node.id] ?? 0, (res.stars = 1 + (outcome.hpLeft >= 0.5) + (outcome.lost.length === 0)));
  if (node.kind === 'hall') p.champion = true;
  res.unlocked = [...reachable(p)].filter((id) => !before.has(id)).map((id) => NODE[id].name);
  p.wins++;
  p.rating += res.rating = RATING_GAIN[foe.tier] ?? 15;
  return res;
}

export const leaderboard = (p) => [...NPC_RIVALS, { name: 'You', rating: p.rating, you: true }].sort((a, b) => b.rating - a.rating).map((row, i) => ({ ...row, rank: i + 1 }));
