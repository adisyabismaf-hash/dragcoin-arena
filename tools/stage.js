// Dev-only screenshot staging. tools/serve.ts serves this file at /tools/stage.js next to game/, and tools/shoot.ts
// imports it into a page opened with ?shot=cover|victory|defeat|title&seed=N. It builds a real game state, runs the
// game's own rules and animation code on a fixed 60 fps clock, stops on the chosen frame and sets
// window.__SHOT_READY. Imports use the dev server's absolute paths, so they share the page's game modules.
import { app } from '/src/app.js';
import { byName } from '/src/data/monsters.js';
import { NODE, foeOf } from '/src/data/world.js';
import { makeMonster, makeMagic, resolveAttack } from '/src/rules/battle.js';
import { newProfile, applyBattleResult } from '/src/meta/progress.js';
import { seedParticles } from '/src/gfx/particles.js';
import { SERIF, text, panel } from '/src/gfx/paint.js';
import { setup, playEvents, S } from '/src/ui/battle.js';
import { logo } from '/src/ui/widgets.js';
import { FOOTER, HOOK } from '/src/ui/title.js';

const mon = (name, lv, side, rule) => makeMonster({ id: byName(name).id, lv }, side, rule);
const specs = (names, lv) => names.map((n) => ({ id: byName(n).id, lv }));

// The cover's title plaque, drawn over the finished frame in the free strip between the rival's hand and deck.
function plaque(g) {
  panel(g, 792, 4, 368, 112, 16, 0.8);
  logo(g, 976, 34, 0.32);
  text(g, HOOK, 976, 80, 14, '#fff3dc', { wt: 700, font: SERIF, it: true, maxW: 350 });
  text(g, FOOTER, 976, 101, 11.5, '#ffd98a', { wt: 900, maxW: 350 });
}

const SHOTS = {
  // A Fire Stadium battle: both hands, banked energy, a Legendary on the table, the rival's magic set face down,
  // shield and weakness in play, and a capture in flight.
  async cover(seed, advance) {
    app.p = newProfile(seed);
    setup(foeOf(NODE.fire), seed, { player: { name: 'You', deck: specs(['Kelpling', 'Ripplet', 'Coralynx', 'Frothfin', 'Shellbit', 'Dewdrake', 'Mistmole', 'Brinekit', 'Pearlguard', 'Galecrest', 'Ironbark', 'Joltjay'], 14) }, instant: true });
    const b = S.b, P = b.sides.P, E = b.sides.E, striker = mon('Leviacrest', 17, 'P'), victim = mon('Magmaw', 18, 'E', 'scorch');
    const place = (side, slot, m) => { m.sick = false; b.sides[side].slots[slot] = S.view[side][slot] = m; };
    b.active = 'P';
    b.turn = 9;
    victim.hp = 9;
    [mon('Glaciereel', 16, 'P'), striker, mon('Bouldrake', 15, 'P'), mon('Arclion', 15, 'P'), mon('Thalassor', 16, 'P')].forEach((m, i) => place('P', i, m));
    [mon('Cinderhorn', 18, 'E', 'scorch'), victim, ...['Searwing', 'Pyrewyrm', 'Volcanape'].map((n) => mon(n, 18, 'E', 'scorch'))].forEach((m, i) => place('E', i, m));
    P.slots[0].status.shield = true;
    E.slots[0].status.weak = 2;
    P.slots[3].hp -= 6;
    P.hand = [mon('Rainwraith', 15, 'P'), mon('Ironbark', 14, 'P'), makeMagic('freeze', 'P'), mon('Tidepup', 14, 'P'), makeMagic('rally', 'P'), mon('Joltjay', 14, 'P')];
    S.sets.E[1] = { card: makeMagic('mirror', 'E'), flip: null };
    E.hand = E.hand.slice(0, 5);
    for (const c of [...P.hand, ...E.hand]) S.arrived.add(c);
    P.energy = 7;
    E.energy = 6;
    P.hp = S.thp.P = 23;
    E.hp = S.thp.E = 16;
    b.captures = { P: 1, E: 1 };
    E.intent = 'Saving energy for Ignivarre (9)';
    b.log.push('Pyre Lord Cassius plays Volcanape', 'You cast Shield on Glaciereel', 'Cinderhorn is Weakened', 'Your clash begins');
    P.burned.push(makeMagic('shield', 'P'));
    E.burned.push(makeMagic('weakened', 'E'));
    app.scene = app.scenes.battle;
    await advance(0.4);
    resolveAttack(b, striker);
    playEvents();
    await advance(1.38);
    return plaque;
  },
  // Victory at the Earth Stadium: real rewards from applyBattleResult, three captures joining the collection.
  async victory(seed, advance) {
    const p = (app.p = newProfile(seed)), foe = foeOf(NODE.earth);
    Object.assign(p, { level: 6, exp: 200, coins: 340 });
    Object.assign(p.cleared, { d1: true, thunder: true, d2: true, d3: true });
    p.stars.thunder = 3;
    const outcome = { winner: 'P', turns: 12, hpLeft: 0.7, lost: [], captured: specs(['Bouldrake', 'Mossback', 'Clodhopper'], 7), switches: { P: 3, E: 1 } };
    app.go('result', { res: applyBattleResult(p, foe, outcome, seed), outcome, foe, theme: 'EARTH' });
    await advance(2.4);
  },
  // Defeat on the west road: three monsters fainted and the road chained shut.
  async defeat(seed, advance) {
    const p = (app.p = newProfile(seed)), foe = foeOf(NODE.d1);
    const lost = p.cards.filter((c) => !c.magic).slice(0, 3).map((c) => c.uid);
    app.go('result', { res: applyBattleResult(p, foe, { winner: 'E', turns: 9, hpLeft: 0, lost, captured: [], switches: { P: 1, E: 3 } }, seed), outcome: null, foe, theme: 'THUNDER' });
    await advance(1.5);
  },
  async title(seed, advance) {
    app.go('title');
    await advance(2.2);
  },
};

export async function run() {
  const q = new URLSearchParams(location.search), seed = Number(q.get('seed')) || 1, { step, render } = window.__frames;
  seedParticles(seed);
  const advance = async (sec) => {
    for (let i = 0; i < Math.round(sec * 60); i++) {
      step(1 / 60);
      for (let j = 0; j < 6; j++) await null;
    }
  };
  const after = await (SHOTS[q.get('shot')] ?? SHOTS.title)(seed, advance);
  render();
  after?.(document.getElementById('stage').getContext('2d'));
  window.__SHOT_READY = true;
}
