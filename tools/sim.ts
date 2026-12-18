// Dev-only balance check: AI against AI on the real rules, no browser. `node tools/sim.ts [battles]`
// Each side's turn runs headless here, the way the battle scene plays it with animation in between.
import { createBattle, beginTurn, playCard, attackOrder, resolveAttack, finishClash, other, RULES } from '../game/src/rules/battle.js';
import { chooseAction } from '../game/src/rules/ai.js';
import { NODES, foeOf, foeDeck } from '../game/src/data/world.js';
import { MONSTERS } from '../game/src/data/monsters.js';
import { newProfile } from '../game/src/meta/progress.js';

// A deck like a player's at a level: the starters, two SRs once past level 4, and the three starter magic cards.
function starterDeckSpecs(level: number, seed: number) {
  const cards = newProfile(seed).cards, srs = MONSTERS.filter((m) => m.tier === 'SR');
  const specs: object[] = cards.filter((c: any) => !c.magic).map((c: any) => ({ id: c.id, lv: level }));
  if (level > 4) specs.push({ id: srs[seed % srs.length].id, lv: level }, { id: srs[(seed * 7) % srs.length].id, lv: level });
  return [...specs, ...cards.filter((c: any) => c.magic).map((c: any) => ({ magic: c.magic }))];
}

function playTurn(b: any, key: string) {
  for (let guard = 0; guard < 12 && !b.over; guard++) {
    const act = chooseAction(b, key);
    if (!act || !playCard(b, key, act.card, act.target).ok) break;
  }
  for (const m of attackOrder(b, key)) {
    if (b.over) break;
    resolveAttack(b, m);
  }
  finishClash(b, key);
  if (!b.over) beginTurn(b, other(key));
}

const runs = Number(process.argv[2] ?? 40);
const rows: string[] = [];
for (const node of NODES.filter((n) => n.kind === 'duel' || n.kind === 'stadium' || n.kind === 'hall')) {
  const foe = foeOf(node);
  let wins = 0, turns = 0, swaps = 0, maxTurns = 0;
  for (let i = 0; i < runs; i++) {
    const player = { name: 'Sim', deck: starterDeckSpecs(Math.max(1, foe.lv - 1), i + 1) };
    const b = createBattle({ seed: 1000 + i, player, rival: { name: foe.name, deck: foeDeck(foe, i + 1) }, rule: foe.rule });
    beginTurn(b, 'P');
    for (let guard = 0; !b.over && guard < 200; guard++) playTurn(b, b.active);
    if (b.winner === 'P') wins++;
    turns += b.turn;
    maxTurns = Math.max(maxTurns, b.turn);
    swaps += b.captures.P + b.captures.E;
  }
  rows.push(`${node.id.padEnd(8)} foe lv${String(foe.lv).padStart(2)} | player(lv-1) wins ${(wins / runs * 100).toFixed(0).padStart(3)}% | turns avg ${(turns / runs).toFixed(1)} max ${maxTurns} | side switches/battle ${(swaps / runs).toFixed(1)}`);
}
console.log(`rules: hp ${RULES.trainerHp}, +${RULES.energyPerTurn} energy banked to ${RULES.energyCap}`);
console.log(rows.join('\n'));
