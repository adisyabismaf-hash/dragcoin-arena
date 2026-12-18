// Screenshot staging: ?shot=cover|victory|defeat|title&seed=N builds a real game state, runs the real rules and
// animation code on a fixed 60 fps clock, stops on the chosen frame and sets window.__SHOT_READY.
import { app } from './app.js';
import { byName } from './data/monsters.js';
import { NODE, foeOf } from './data/world.js';
import { makeMonster, makeMagic, resolveAttack } from './rules/battle.js';
import { newProfile, applyBattleResult } from './meta/progress.js';
import { seedParticles } from './gfx/particles.js';
import { SERIF, text, panel } from './gfx/paint.js';
import { setup, playEvents, S } from './ui/battle.js';
import { logo } from './ui/widgets.js';
import { FOOTER, HOOK } from './ui/title.js';

const mon = (name, lv, side, rule) => makeMonster({ id: byName(name).id, lv }, side, rule);

const SHOTS = {
  // A Fire Stadium battle: both hands, banked energy, shield and weakness in play, and a capture in flight.
  async cover(seed, advance) {
    app.p = newProfile(seed);
    const foe = foeOf(NODE.fire);
    const deck = ['Kelpling', 'Ripplet', 'Coralynx', 'Frothfin', 'Shellbit', 'Dewdrake', 'Mistmole', 'Brinekit', 'Pearlguard', 'Galecrest', 'Ironbark', 'Joltjay'].map((n) => ({ id: byName(n).id, lv: 14 }));
    setup(foe, seed, { player: { name: 'You', deck }, instant: true });
    const b = S.b;
    b.active = 'P';
    b.turn = 9;
    const P = b.sides.P, E = b.sides.E;
    const place = (side, slot, m) => { m.sick = false; b.sides[side].slots[slot] = m; S.view[side][slot] = m; };
    const striker = mon('Leviacrest', 17, 'P');
    place('P', 0, mon('Glaciereel', 16, 'P'));
    place('P', 1, striker);
    place('P', 2, mon('Bouldrake', 15, 'P'));
    place('P', 3, mon('Arclion', 15, 'P'));
    place('E', 0, mon('Cinderhorn', 18, 'E', 'scorch'));
    const victim = mon('Magmaw', 18, 'E', 'scorch');
    victim.hp = 9;
    place('E', 1, victim);
    place('E', 2, mon('Searwing', 18, 'E', 'scorch'));
    place('E', 3, mon('Pyrewyrm', 18, 'E', 'scorch'));
    place('E', 4, mon('Volcanape', 18, 'E', 'scorch'));
    P.slots[0].status.shield = true;
    E.slots[0].status.weak = 2;
    P.slots[3].hp -= 6;
    P.hand = [mon('Thalassor', 16, 'P'), mon('Rainwraith', 15, 'P'), makeMagic('freeze', 'P'), mon('Tidepup', 14, 'P'), makeMagic('rally', 'P'), mon('Puddlop', 14, 'P')];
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
    app.overlay = (ctx) => {
      panel(ctx, 742, 6, 412, 122, 16, 0.78);
      logo(ctx, 948, 40, 0.36);
      text(ctx, HOOK, 948, 92, { size: 15.5, weight: 700, font: SERIF, italic: true, color: '#fff3dc', maxW: 396 });
      text(ctx, FOOTER, 948, 114, { size: 12.5, weight: 900, color: '#ffd98a', maxW: 396 });
    };
    await advance(0.4);
    resolveAttack(b, striker);
    playEvents();
    await advance(1.38);
  },
  // Victory at the Earth Stadium: real rewards from applyBattleResult, three captures joining the collection.
  async victory(seed, advance) {
    const p = (app.p = newProfile(seed));
    p.level = 6;
    p.exp = 200;
    p.coins = 340;
    Object.assign(p.cleared, { d1: true, thunder: true, d2: true, d3: true });
    p.stars.thunder = 3;
    const outcome = { winner: 'P', turns: 12, hpLeft: 0.7, lost: [], captured: ['Bouldrake', 'Mossback', 'Clodhopper'].map((n) => ({ id: byName(n).id, lv: 7 })), switches: { P: 3, E: 1 } };
    const foe = foeOf(NODE.earth);
    const res = applyBattleResult(p, foe, outcome, seed);
    app.go('result', { res, outcome, foe, theme: 'EARTH' });
    await advance(2.4);
  },
  // Defeat on the west road: three monsters fainted and the road chained shut.
  async defeat(seed, advance) {
    const p = (app.p = newProfile(seed));
    const lost = p.cards.filter((c) => !c.magic).slice(0, 3).map((c) => c.uid);
    const foe = foeOf(NODE.d1);
    const res = applyBattleResult(p, foe, { winner: 'E', turns: 9, hpLeft: 0, lost, captured: [], switches: { P: 1, E: 3 } }, seed);
    app.go('result', { res, outcome: null, foe, theme: 'THUNDER' });
    await advance(1.5);
  },
  async title(seed, advance) {
    app.go('title');
    await advance(2.2);
  },
};

export async function runShot(name, seed, step, render) {
  seedParticles(seed);
  const advance = async (sec) => {
    for (let i = 0; i < Math.round(sec * 60); i++) {
      step(1 / 60);
      for (let j = 0; j < 6; j++) await null;
    }
  };
  await (SHOTS[name] ?? SHOTS.title)(seed, advance);
  render();
  window.__SHOT_READY = true;
}
