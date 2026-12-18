// Game data: the five elements, the 15 magic cards, the 100 monsters and the overworld with its rivals.
import { makeRng, hashString } from './core.js';

// The five elements and their cycle: WATER > FIRE > WIND > EARTH > THUNDER > WATER (+/-15% damage).
export const ELEMENTS = ['WATER', 'FIRE', 'WIND', 'EARTH', 'THUNDER'];
export const BEATS = Object.fromEntries(ELEMENTS.map((el, i) => [el, ELEMENTS[(i + 1) % 5]]));
export const ELEMENT_STYLE = {
  WATER: { color: '#38b6ff', deep: '#0a3d78', light: '#c9f1ff', glyph: 'drop' },
  FIRE: { color: '#ff5a26', deep: '#7a1306', light: '#ffd9a1', glyph: 'flame' },
  WIND: { color: '#4fe08a', deep: '#0d5a3a', light: '#dcffe9', glyph: 'swirl' },
  EARTH: { color: '#c98a46', deep: '#4e2f10', light: '#ffe3b8', glyph: 'peak' },
  THUNDER: { color: '#ffd23a', deep: '#6b4a00', light: '#fff6c2', glyph: 'bolt' },
};
export const elementMultiplier = (attacker, defender) => (BEATS[attacker] === defender ? 1 + 0.15 : BEATS[defender] === attacker ? 1 - 0.15 : 1);
// The element that beats whatever beats el.
export const counterCover = (el) => ELEMENTS[(ELEMENTS.indexOf(el) + 3) % 5];

// The 15 magic cards. Each is cast once and then BURNS: it leaves the battle for good.
// target: ally / enemy (a monster on that side), slot (an empty front slot of yours), none.
export const MAGIC = [
  { id: 'shield', name: 'Shield', cost: 2, target: 'ally', icon: 'shield', text: 'Blocks the next hit completely.' },
  { id: 'confusion', name: 'Confusion', cost: 2, target: 'enemy', icon: 'daze', text: 'Its next attack hits its own side.' },
  { id: 'weakened', name: 'Weakened', cost: 2, target: 'enemy', icon: 'broken', text: '-40% ATK for its next 2 attacks.' },
  { id: 'mirror', name: 'Mirror', cost: 3, target: 'ally', icon: 'mirror', text: 'Sends the next hit back at the attacker.' },
  { id: 'haste', name: 'Haste', cost: 1, target: 'ally', icon: 'wing', text: '+3 SPD and it may attack this turn.' },
  { id: 'drain', name: 'Drain', cost: 3, target: 'enemy', icon: 'fang', text: 'Deal 7 and heal your trainer that much.' },
  { id: 'freeze', name: 'Freeze', cost: 3, target: 'enemy', icon: 'snow', text: 'It skips its next attack.' },
  { id: 'rally', name: 'Rally', cost: 3, target: 'none', icon: 'banner', text: 'All your monsters +30% ATK this turn.' },
  { id: 'cleanse', name: 'Cleanse', cost: 1, target: 'ally', icon: 'sparkle', text: 'Clears debuffs and heals 6.' },
  { id: 'decoy', name: 'Decoy', cost: 2, target: 'slot', icon: 'dummy', text: 'A 10 HP dummy blocks a front slot.' },
  { id: 'swap', name: 'Element Swap', cost: 2, target: 'enemy', icon: 'cycle', text: 'It turns weak to the ally facing it.' },
  { id: 'overcharge', name: 'Overcharge', cost: 0, target: 'none', icon: 'battery', text: '+4 energy; your trainer takes 3.' },
  { id: 'revive', name: 'Revive', cost: 3, target: 'ally', icon: 'halo', text: 'If it falls, it rises at 50% HP.' },
  { id: 'sandstorm', name: 'Sandstorm', cost: 4, target: 'none', icon: 'sand', text: '4 damage to every rival (Earth immune).' },
  { id: 'taunt', name: 'Taunt Lock', cost: 3, target: 'ally', icon: 'chain', text: 'Rivals must attack it for 2 turns.' },
];
export const MAGIC_BY_ID = Object.fromEntries(MAGIC.map((m) => [m.id, m]));
export const MAGIC_COUNT = MAGIC.length;

// The 100 monsters: per element 10 R, 6 SR, 3 SSR, 1 Legendary, with stats, cost, body plan and hidden ability.
export const TIER_STYLE = {
  R: { name: 'Rare', frame: ['#f4f6fa', '#9aa3b0', '#5b6470'], glow: '#d8e0ea' },
  SR: { name: 'Super Rare', frame: ['#bfe3ff', '#3f8de0', '#173f80'], glow: '#58aaff' },
  SSR: { name: 'Super Special', frame: ['#f2ccff', '#a24ee6', '#4a167a'], glow: '#c06bff' },
  L: { name: 'Legendary', frame: ['#fff6c4', '#f0b72e', '#8a5a06'], glow: '#ffcf4a' },
};
const NAMES = {
  WATER: 'Puddlop Brinekit Mistmole Tidepup Kelpling Shellbit Dewdrake Ripplet Coralynx Frothfin Glaciereel Maelstroo Tsunamink Abyssquid Pearlguard Rainwraith Leviacrest Hydrazure Undertowl Thalassor',
  FIRE: 'Emberkit Cinderpaw Ashpup Flarefinch Scorchnewt Kindlebug Sootling Blazebat Charhog Pyrolamb Magmaw Infernox Cinderhorn Furnasaur Searwing Volcanape Pyrewyrm Solaraptor Calderex Ignivarre',
  WIND: 'Breezlet Gustling Featherpip Zephyrkit Puffsprout Leafwing Driftmoth Whirlowl Cloudfawn Skitterkite Galecrest Cyclonyx Tempestag Squallraptor Aerofang Thistlewisp Vortexion Monsoonix Skylance Aerithrone',
  EARTH: 'Pebblet Mudmole Rootling Clodhopper Gravelgrub Burrowbun Mossback Cragkit Dunebeetle Loamlizard Bouldrake Terrashell Quarrox Ironbark Canyonox Sandserpent Titanoth Geomaul Obsidrake Gaiaroth',
  THUNDER: 'Zaplet Sparkit Staticat Joltjay Buzzbeetle Fizzlefox Ampup Crackleshrew Ionewt Boltbun Thunderhoof Stormcaller Plasmane Arclion Shockray Galvanox Tempestrix Fulmenox Skyrend Voltaryx',
};
// Body plan per monster in name order: d drake, s serpent, a avian, b blob, g golem, f beast.
const BODY = { WATER: 'bfffsgdbfssdfbgasdas', FIRE: 'fffadbbagfgfddagsadd', WIND: 'baafbaaafaasfafbsdaa', EARTH: 'gfbgsfgfbddgfgfsggdg', THUNDER: 'bffabfffdffaffsgaddd' };
const BODY_NAMES = { d: 'drake', s: 'serpent', a: 'avian', b: 'blob', g: 'golem', f: 'beast' };
export const LEGEND_TITLES = { Thalassor: 'the Drowned Crown', Ignivarre: 'the Ember Sovereign', Aerithrone: 'the Sky Throne', Gaiaroth: 'the Mountain Heart', Voltaryx: 'the Storm Herald' };
export const ABILITIES = {
  thick: { name: 'Thick Hide', text: 'Takes 2 less damage from attacks.' },
  swift: { name: 'Swift', text: '+3 SPD: strikes earlier.' },
  vamp: { name: 'Vampire Bite', text: 'Heals 30% of the damage it deals.' },
  thorns: { name: 'Thorns', text: 'Attackers take 2 damage.' },
  fury: { name: 'Last Stand', text: '+40% ATK below half HP.' },
  guard: { name: 'Bulwark', text: '+3 DEF.' },
  loyal: { name: 'Loyal', text: 'Never captured: it faints instead.' },
  regen: { name: 'Regrowth', text: 'Heals 3 HP at the start of your turn.' },
};
const ABILITY_IDS = Object.keys(ABILITIES);
const BASE = {
  R: { hp: [12, 18], atk: [4, 7], def: [1, 4], spd: [2, 9], cost: [1, 3] },
  SR: { hp: [20, 27], atk: [7, 10], def: [3, 6], spd: [3, 10], cost: [3, 5] },
  SSR: { hp: [28, 36], atk: [10, 14], def: [5, 8], spd: [4, 11], cost: [5, 7] },
  L: { hp: [42, 50], atk: [15, 18], def: [8, 10], spd: [6, 12], cost: [8, 9] },
};
export const MONSTERS = [];
ELEMENTS.forEach((el, e) => NAMES[el].split(' ').forEach((name, i) => {
  const tier = i < 10 ? 'R' : i < 16 ? 'SR' : i < 19 ? 'SSR' : 'L', band = BASE[tier], rng = makeRng(7919 + e * 131 + i * 17);
  const [hp, atk, def, spd] = ['hp', 'atk', 'def', 'spd'].map((k) => rng.int(...band[k]));
  const share = (k, v) => (v - band[k][0]) / Math.max(1, band[k][1] - band[k][0]);
  const power = (share('hp', hp) + share('atk', atk) * 1.5 + share('def', def) + share('spd', spd) * 0.5) / 4;
  MONSTERS.push({
    id: MONSTERS.length, name, el, tier, hp, atk, def, spd, cost: band.cost[0] + Math.round(power * (band.cost[1] - band.cost[0])),
    body: BODY_NAMES[BODY[el][i]], ability: ABILITY_IDS[(i * 3 + e) % ABILITY_IDS.length],
    look: { hue: rng.next() * 2 - 1, horns: rng.int(0, 3), eyes: rng.chance(0.18) ? 3 : 2, spikes: rng.int(0, 4), tail: rng.int(0, 2), wings: rng.chance(0.35), pattern: rng.int(0, 2), size: rng.next() },
  });
}));
export const MONSTER_COUNT = MONSTERS.length;
export const LEGENDARY_COUNT = MONSTERS.filter((m) => m.tier === 'L').length;
export const byName = (name) => MONSTERS.find((m) => m.name === name);
export const monsterExpToNext = (level) => 30 + level * 10;
export function statsAt(sp, level = 1, acc = null, hidden = false) {
  const f = 1 + 0.04 * (Math.max(1, Math.min(30, level)) - 1);
  const s = { hp: Math.round(sp.hp * f), atk: Math.round(sp.atk * f), def: Math.round(sp.def * f), spd: sp.spd + Math.floor((level - 1) / 6) };
  if (acc) s[acc.stat] += acc.bonus;
  if (hidden && sp.ability === 'swift') s.spd += 3;
  if (hidden && sp.ability === 'guard') s.def += 3;
  return s;
}

// The overworld: Main Hall, five stadiums, Training, the Dragon's Hoard and road duels (a lost road duel blocks the road).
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
