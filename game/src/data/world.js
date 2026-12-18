// The overworld: Main Hall, five stadiums, Training, the Dragon's Hoard and road duels (a lost road duel blocks the road).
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
// Per foe tier: [least coins, most coins, EXP].
const REWARDS = { small: [20, 40, 35], trainer: [60, 60, 70], owner: [200, 200, 160], champion: [200, 200, 300] };

const duel = (id, tier, name, el, lv, x, y, links) => ({ id, kind: 'duel', tier, name, el, lv, x, y, links: links.split(' ') });
const stadium = (el, lv, owner, rule, x, y, links) => ({ id: el.toLowerCase(), kind: 'stadium', tier: 'owner', el, lv, name: `${el[0] + el.slice(1).toLowerCase()} Stadium`, owner, rule, x, y, links: links.split(' ') });
export const NODES = [
  { id: 'hall', kind: 'hall', name: 'Main Hall', x: 640, y: 440, links: ['training', 'shop', 'd1', 'd3', 'd5', 'd7', 'd9'], final: { name: 'Grand Champion Aurex', el: 'FIRE', lv: 20, rule: 'crown', tier: 'champion' } },
  { id: 'training', kind: 'training', name: 'Training Grounds', x: 285, y: 675, links: ['hall'] },
  { id: 'shop', kind: 'shop', name: "The Dragon's Hoard", x: 995, y: 675, links: ['hall'] },
  duel('d1', 'small', 'Rookie Pell', 'THUNDER', 2, 405, 440, 'hall thunder'),
  stadium('THUNDER', 4, 'Volt Marshal Ione', 'static', 170, 430, 'd1 d2'),
  duel('d2', 'trainer', 'Ace Corvin', 'EARTH', 6, 205, 290, 'thunder earth'),
  duel('d3', 'small', 'Hiker Moss', 'EARTH', 5, 480, 320, 'hall earth'),
  stadium('EARTH', 7, 'Warden Brakka', 'bedrock', 315, 190, 'd2 d3 d4'),
  duel('d4', 'trainer', 'Ace Liri', 'WIND', 9, 470, 120, 'earth wind'),
  duel('d5', 'small', 'Kite Kid Juno', 'WIND', 8, 640, 285, 'hall wind'),
  stadium('WIND', 10, 'Sky Captain Sorrel', 'gale', 640, 125, 'd4 d5 d6'),
  duel('d6', 'trainer', 'Ace Marlo', 'WATER', 13, 810, 120, 'wind water'),
  duel('d7', 'small', 'Angler Tess', 'WATER', 12, 800, 320, 'hall water'),
  stadium('WATER', 15, 'Tidemistress Nerine', 'tide', 965, 190, 'd6 d7 d8'),
  duel('d8', 'trainer', 'Ace Vesper', 'FIRE', 16, 1075, 290, 'water fire'),
  duel('d9', 'small', 'Stoker Bram', 'FIRE', 15, 875, 440, 'hall fire'),
  stadium('FIRE', 18, 'Pyre Lord Cassius', 'scorch', 1110, 430, 'd8 d9'),
];
export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const STADIUM_COUNT = NODES.filter((n) => n.kind === 'stadium').length;

export const NPC_RIVALS = [
  ['Aurex', 2400], ['Cassius', 2240], ['Nerine', 2100], ['Vesper', 1980], ['Sorrel', 1870], ['Marlo', 1760], ['Brakka', 1650],
  ['Odile', 1560], ['Liri', 1480], ['Ione', 1400], ['Fenwick', 1330], ['Corvin', 1270], ['Rhosyn', 1210], ['Bram', 1150],
  ['Tess', 1100], ['Tavi', 1050], ['Juno', 1000], ['Quill', 950], ['Moss', 900], ['Pell', 850],
].map(([name, rating]) => ({ name, rating }));

export function foeOf(n) {
  if (n.kind === 'hall') return { ...n.final, title: 'Final of the Main Hall', nodeId: 'hall' };
  if (n.kind === 'stadium') return { name: n.owner, title: `${n.name} owner`, el: n.el, lv: n.lv, rule: n.rule, tier: 'owner', nodeId: n.id };
  return { name: n.name, title: n.tier === 'trainer' ? 'Road trainer' : 'Road duelist', el: n.el, lv: n.lv, rule: null, tier: n.tier, nodeId: n.id };
}

export function foeDeck(foe, seed = 1) {
  const rng = makeRng((seed ^ hashString(foe.name)) >>> 0), t = foe.tier, magic = t === 'owner' || t === 'champion' ? 4 : t === 'trainer' ? 3 : 2;
  const count = (t === 'small' ? 10 : 12) - magic, cover = counterCover(foe.el);
  const tiers = ({ trainer: ['SR', 'SR'], owner: ['SSR', 'SR', 'SR'], champion: ['L', 'SSR', 'SR', 'SR', 'SR'] }[t] ?? []).concat(Array(count).fill('R')).slice(0, count);
  const cards = tiers.map((tier, i) => {
    const el = i / count < 0.5 ? foe.el : i / count < 0.8 ? cover : rng.pick(ELEMENTS);
    return { id: rng.pick(MONSTERS.filter((m) => m.tier === tier && m.el === el)).id, lv: foe.lv, hidden: tier !== 'R' };
  });
  return [...cards, ...rng.shuffle(MAGIC.map((m) => m.id)).slice(0, magic).map((id) => ({ magic: id }))];
}

export function rewardFor(foe, seed = 1) {
  const [lo, hi, exp] = REWARDS[foe.tier] ?? REWARDS.small;
  return { coins: makeRng(seed).int(lo, hi), exp };
}
