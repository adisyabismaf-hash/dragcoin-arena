// The 100 monsters: per element 10 R, 6 SR, 3 SSR, 1 Legendary, with stats, cost, body plan and hidden ability.
import { ELEMENTS } from './elements.js';
import { makeRng } from '../core/rng.js';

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
