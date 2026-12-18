// Dev-only balance check: AI against AI on the real rules, no browser. `node tools/sim.ts [battles]`
import { createBattle, beginTurn, endTurn, playCard, RULES } from '../game/src/rules/battle.js';
import { takeTurn } from '../game/src/rules/ai.js';
import { NODES, foeOf, foeDeck } from '../game/src/data/world.js';
import { starterDeckSpecs } from '../game/src/meta/progress.js';

const runs = Number(process.argv[2] ?? 40);
const rows: string[] = [];
for (const node of NODES.filter((n) => n.kind === 'duel' || n.kind === 'stadium' || n.kind === 'hall')) {
  const foe = foeOf(node);
  let wins = 0, turns = 0, swaps = 0, maxTurns = 0;
  for (let i = 0; i < runs; i++) {
    const lv = Math.max(1, foe.lv - 1);
    const player = { name: 'Sim', deck: starterDeckSpecs(lv, i + 1) };
    const b = createBattle({ seed: 1000 + i, player, rival: { name: foe.name, deck: foeDeck(foe, i + 1) }, rule: foe.rule });
    beginTurn(b, 'P');
    let guard = 0;
    while (!b.over && guard++ < 200) {
      const key = b.active;
      takeTurn(b, key, playCard);
      endTurn(b, key);
    }
    if (b.winner === 'P') wins++;
    turns += b.turn;
    maxTurns = Math.max(maxTurns, b.turn);
    swaps += b.captures.P + b.captures.E;
  }
  rows.push(`${node.id.padEnd(8)} foe lv${String(foe.lv).padStart(2)} | player(lv-1) wins ${(wins / runs * 100).toFixed(0).padStart(3)}% | turns avg ${(turns / runs).toFixed(1)} max ${maxTurns} | side switches/battle ${(swaps / runs).toFixed(1)}`);
}
console.log(`rules: hp ${RULES.trainerHp}, +${RULES.energyPerTurn} energy banked to ${RULES.energyCap}`);
console.log(rows.join('\n'));
