// Dev-only screenshot staging. tools/serve.ts serves this file at /tools/stage.js next to game/, and tools/shoot.ts
// imports it into a page opened with ?shot=cover|victory|lost|defeat|bag|title|scene&seed=N. It builds a real game state, runs the
// game's own rules and animation code on a fixed 60 fps clock, stops on the chosen frame and sets
// window.__SHOT_READY. Imports use the dev server's absolute paths, so they share the page's game modules.
import { app } from '/src/core.js';
import { byName, NODE, foeOf, MONSTERS } from '/src/data.js';
import { makeMonster, makeMagic, resolveAttack } from '/src/rules/battle.js';
import { newProfile, applyBattleResult, addCard } from '/src/meta.js';
import { seedParticles } from '/src/gfx/fx.js';
import { setup, playEvents, S } from '/src/ui/battle.js';

const mon = (name, lv, side, rule) => makeMonster({ id: byName(name).id, lv }, side, rule);
const specs = (names, lv) => names.map((n) => ({ id: byName(n).id, lv }));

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
    P.hand = [mon('Rainwraith', 15, 'P'), mon('Ironbark', 14, 'P'), makeMagic('freeze', 'P'), mon('Tidepup', 14, 'P'), mon('Galecrest', 14, 'P'), makeMagic('rally', 'P'), mon('Voltaryx', 14, 'P')];
    S.sets.E[1] = { card: makeMagic('mirror', 'E'), flip: null };
    E.hand = E.hand.slice(0, 6);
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
  },
  // Victory at the Earth Stadium: real rewards from applyBattleResult; three captures take the collection to 38 species.
  async victory(seed, advance) {
    const p = (app.p = newProfile(seed)), foe = foeOf(NODE.earth), skip = ['Bouldrake', 'Mossback', 'Clodhopper'];
    Object.assign(p, { level: 19, exp: 800, coins: 340 });
    for (const m of MONSTERS) if (new Set(p.cards.map((c) => c.id)).size < 36 && !skip.includes(m.name) && m.tier !== 'L' && !p.cards.some((c) => c.id === m.id)) addCard(p, { id: m.id, lv: 8 });
    Object.assign(p.cleared, { d1: true, thunder: true, d2: true, d3: true });
    p.stars.thunder = 3;
    const outcome = { winner: 'P', turns: 12, hpLeft: 0.7, lost: [], captured: specs(['Bouldrake', 'Mossback', 'Clodhopper'], 7), switches: { P: 3, E: 1 } };
    app.go('result', { res: applyBattleResult(p, foe, outcome, seed), outcome, foe, theme: 'EARTH' });
    await advance(2.4);
  },
  // Defeat on the east road, drawn over the world map: three monsters fainted and Stoker Bram's road chained shut.
  async defeat(seed, advance) {
    const p = (app.p = newProfile(seed)), foe = foeOf(NODE.d9);
    Object.assign(p, { level: 7, coins: 260, potions: 2 });
    Object.assign(p.cleared, { d1: true, thunder: true, d3: true, earth: true, d5: true, d7: true });
    Object.assign(p.stars, { thunder: 3, earth: 2 });
    const lost = p.cards.filter((c) => !c.magic).slice(0, 3).map((c) => c.uid);
    app.go('result', { res: applyBattleResult(p, foe, { winner: 'E', turns: 9, hpLeft: 0, lost, captured: [], switches: { P: 1, E: 3 } }, seed), outcome: null, foe, theme: 'THUNDER' });
    await advance(1.5);
  },
  // Defeat inside the arena at the Thunder Stadium: both hands, the rival's monster finds the open middle lane and
  // the real rules take your trainer to 0, so the game's own DEFEAT banner plays over the table.
  async lost(seed, advance) {
    app.p = newProfile(seed);
    setup(foeOf(NODE.thunder), seed, { player: { name: 'You', deck: specs(['Sparkit', 'Pebblet', 'Breezlet', 'Puddlop', 'Emberkit', 'Brinekit', 'Cragkit', 'Gustling', 'Ashpup', 'Tidepup', 'Featherpip', 'Mistmole'], 4) }, instant: true });
    const b = S.b, P = b.sides.P, E = b.sides.E, striker = mon('Arclion', 5, 'E', 'static');
    const place = (side, slot, m) => { m.sick = false; b.sides[side].slots[slot] = S.view[side][slot] = m; };
    b.active = 'E';
    b.turn = 8;
    [[0, 'Pebblet'], [2, 'Emberkit'], [3, 'Puddlop']].forEach(([i, n]) => place('P', i, mon(n, 4, 'P')));
    [[0, 'Joltjay'], [1, striker], [2, 'Sparkit'], [4, 'Staticat']].forEach(([i, m]) => place('E', i, typeof m === 'string' ? mon(m, 5, 'E', 'static') : m));
    P.slots[0].hp -= 5;
    P.hand = P.hand.slice(0, 5);
    E.hand = E.hand.slice(0, 4);
    for (const c of [...P.hand, ...E.hand]) S.arrived.add(c);
    P.energy = 2;
    E.energy = 3;
    P.hp = S.thp.P = 3;
    E.hp = S.thp.E = 19;
    b.captures = { P: 1, E: 3 };
    E.intent = 'Going for the open lane';
    app.scene = app.scenes.battle;
    await advance(0.4);
    resolveAttack(b, striker);
    playEvents();
    await advance(1.5);
  },
  // Bag > Encyclopedia mid-run: the victory profile's 38 species owned, rivals' decks seen, real pity counters.
  async bag(seed, advance) {
    await SHOTS.victory(seed, async () => {});
    seedParticles(seed);
    const p = app.p;
    p.seen = MONSTERS.filter((m, i) => i % 3 === 0 || m.name === 'Ignivarre').map((m) => m.id);
    addCard(p, { id: byName('Thalassor').id, lv: 10 });
    Object.assign(p.pity, { ssr: 31, l: 64 });
    app.go('bag');
    await advance(1);
  },
  // Any other scene on a fresh profile, for checking: ?shot=scene&name=shop (&deck=1 opens Training as the deck
  // builder, &faint=1 faints the first monster to show the potion button)
  async scene(seed, advance) {
    const q = new URLSearchParams(location.search);
    app.p = newProfile(seed);
    if (q.get('faint')) app.p.cards[0].fainted = true;
    app.go(q.get('name'), q.get('deck') ? { deck: 1, back: 'bag' } : undefined);
    await advance(0.5);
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
