// The overworld: Main Hall in the middle, five stadiums around it, Training and the Bazaar below,
// and duel nodes on the roads. Losing a duel on a road blocks that road (a Trail Pass reopens it).
import { ELEMENTS, counterCover } from './elements.js';
import { MONSTERS } from './monsters.js';
import { MAGIC } from './magic.js';
import { makeRng, hashString } from '../core/rng.js';

export const STADIUM_RULES = {
  static: { name: 'Static Field', text: 'Thunder monsters +2 ATK.' },
  bedrock: { name: 'Bedrock', text: 'Every monster +2 DEF.' },
  gale: { name: 'Tailwind', text: 'Wind monsters +3 SPD.' },
  tide: { name: 'High Tide', text: 'Monsters heal 2 HP each turn.' },
  scorch: { name: 'Scorched Sand', text: 'Every monster takes 1 after each clash.' },
  crown: { name: "Champion's Crown", text: 'The champion starts with 45 HP and 3 banked energy.' },
};

export const STAR_RULES = ['Win the duel', 'Win with half your HP left', 'Win without losing a monster'];

export const REWARDS = {
  small: { coins: [20, 40], exp: 35 },
  trainer: { coins: [60, 60], exp: 70 },
  owner: { coins: [200, 200], exp: 160 },
  champion: { coins: [200, 200], exp: 300 },
};

export const NODES = [
  { id: 'hall', kind: 'hall', name: 'Main Hall', x: 640, y: 440, links: ['training', 'shop', 'd1', 'd3', 'd5', 'd7', 'd9'],
    final: { name: 'Grand Champion Aurex', el: 'FIRE', lv: 20, rule: 'crown', tier: 'champion' } },
  { id: 'training', kind: 'training', name: 'Training Grounds', x: 285, y: 675, links: ['hall'] },
  { id: 'shop', kind: 'shop', name: 'Dragcoin Bazaar', x: 995, y: 675, links: ['hall'] },
  { id: 'd1', kind: 'duel', tier: 'small', name: 'Rookie Pell', el: 'THUNDER', lv: 2, x: 405, y: 440, links: ['hall', 'thunder'] },
  { id: 'thunder', kind: 'stadium', tier: 'owner', el: 'THUNDER', lv: 4, name: 'Thunder Stadium', owner: 'Volt Marshal Ione', rule: 'static', x: 170, y: 430, links: ['d1', 'd2'] },
  { id: 'd2', kind: 'duel', tier: 'trainer', name: 'Ace Corvin', el: 'EARTH', lv: 6, x: 205, y: 290, links: ['thunder', 'earth'] },
  { id: 'd3', kind: 'duel', tier: 'small', name: 'Hiker Moss', el: 'EARTH', lv: 5, x: 480, y: 320, links: ['hall', 'earth'] },
  { id: 'earth', kind: 'stadium', tier: 'owner', el: 'EARTH', lv: 7, name: 'Earth Stadium', owner: 'Warden Brakka', rule: 'bedrock', x: 315, y: 190, links: ['d2', 'd3', 'd4'] },
  { id: 'd4', kind: 'duel', tier: 'trainer', name: 'Ace Liri', el: 'WIND', lv: 9, x: 470, y: 120, links: ['earth', 'wind'] },
  { id: 'd5', kind: 'duel', tier: 'small', name: 'Kite Kid Juno', el: 'WIND', lv: 8, x: 640, y: 285, links: ['hall', 'wind'] },
  { id: 'wind', kind: 'stadium', tier: 'owner', el: 'WIND', lv: 10, name: 'Wind Stadium', owner: 'Sky Captain Sorrel', rule: 'gale', x: 640, y: 125, links: ['d4', 'd5', 'd6'] },
  { id: 'd6', kind: 'duel', tier: 'trainer', name: 'Ace Marlo', el: 'WATER', lv: 13, x: 810, y: 120, links: ['wind', 'water'] },
  { id: 'd7', kind: 'duel', tier: 'small', name: 'Angler Tess', el: 'WATER', lv: 12, x: 800, y: 320, links: ['hall', 'water'] },
  { id: 'water', kind: 'stadium', tier: 'owner', el: 'WATER', lv: 15, name: 'Water Stadium', owner: 'Tidemistress Nerine', rule: 'tide', x: 965, y: 190, links: ['d6', 'd7', 'd8'] },
  { id: 'd8', kind: 'duel', tier: 'trainer', name: 'Ace Vesper', el: 'FIRE', lv: 16, x: 1075, y: 290, links: ['water', 'fire'] },
  { id: 'd9', kind: 'duel', tier: 'small', name: 'Stoker Bram', el: 'FIRE', lv: 15, x: 875, y: 440, links: ['hall', 'fire'] },
  { id: 'fire', kind: 'stadium', tier: 'owner', el: 'FIRE', lv: 18, name: 'Fire Stadium', owner: 'Pyre Lord Cassius', rule: 'scorch', x: 1110, y: 430, links: ['d8', 'd9'] },
];

export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const STADIUMS = NODES.filter((n) => n.kind === 'stadium');
export const STADIUM_COUNT = STADIUMS.length;

export const NPC_RIVALS = [
  ['Aurex', 2400], ['Cassius', 2240], ['Nerine', 2100], ['Vesper', 1980], ['Sorrel', 1870], ['Marlo', 1760], ['Brakka', 1650],
  ['Odile', 1560], ['Liri', 1480], ['Ione', 1400], ['Fenwick', 1330], ['Corvin', 1270], ['Rhosyn', 1210], ['Bram', 1150],
  ['Tess', 1100], ['Tavi', 1050], ['Juno', 1000], ['Quill', 950], ['Moss', 900], ['Pell', 850],
].map(([name, rating]) => ({ name, rating }));

// Who you face at a node, as a battle side: name, title, element, level, rule, reward tier.
export function foeOf(node) {
  if (node.kind === 'hall') return { ...node.final, title: 'Final of the Main Hall', nodeId: 'hall' };
  if (node.kind === 'stadium') return { name: node.owner, title: `${node.name} owner`, el: node.el, lv: node.lv, rule: node.rule, tier: 'owner', nodeId: node.id };
  return { name: node.name, title: node.tier === 'trainer' ? 'Road trainer' : 'Road duelist', el: node.el, lv: node.lv, rule: null, tier: node.tier, nodeId: node.id };
}

// A foe's 12-card deck: 50% its element, 30% the cover for its counter, 20% mixed.
// Owners bring one SSR and more magic; the champion brings a Legendary.
export function foeDeck(foe, seed = 1) {
  const rng = makeRng((seed ^ hashString(foe.name)) >>> 0);
  const owner = foe.tier === 'owner' || foe.tier === 'champion';
  const magicCount = owner ? 4 : foe.tier === 'trainer' ? 3 : 2;
  const count = (foe.tier === 'small' ? 10 : 12) - magicCount; // road duelists carry a starter-sized deck
  const cover = counterCover(foe.el);
  const tiers = Array(count).fill('R');
  if (foe.tier === 'trainer') tiers[0] = tiers[1] = 'SR';
  if (foe.tier === 'owner') { tiers[0] = 'SSR'; tiers[1] = tiers[2] = 'SR'; }
  if (foe.tier === 'champion') { tiers[0] = 'L'; tiers[1] = 'SSR'; tiers[2] = tiers[3] = tiers[4] = 'SR'; }
  const cards = [];
  for (let i = 0; i < count; i++) {
    const share = i / count;
    const el = share < 0.5 ? foe.el : share < 0.8 ? cover : rng.pick(ELEMENTS);
    const pool = MONSTERS.filter((m) => m.tier === tiers[i] && m.el === el);
    cards.push({ id: rng.pick(pool).id, lv: foe.lv, hidden: tiers[i] !== 'R' });
  }
  const spells = rng.shuffle(MAGIC.map((m) => m.id)).slice(0, magicCount);
  return [...cards, ...spells.map((magic) => ({ magic }))];
}

export function rewardFor(foe, seed = 1) {
  const r = REWARDS[foe.tier] ?? REWARDS.small;
  const rng = makeRng(seed);
  return { coins: rng.int(r.coins[0], r.coins[1]), exp: r.exp };
}
