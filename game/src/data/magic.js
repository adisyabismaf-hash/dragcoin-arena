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
