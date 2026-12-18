// Title: the five legendaries, the hook, NEW GAME / CONTINUE / LOAD, and a footer counted from the data.
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { pointer } from '../core/input.js';
import { latestSlot, readSlot } from '../core/store.js';
import { MONSTERS, MONSTER_COUNT, LEGENDARY_COUNT, LEGEND_TITLES } from '../data/monsters.js';
import { ELEMENTS } from '../data/elements.js';
import { MAGIC_COUNT } from '../data/magic.js';
import { STADIUM_COUNT } from '../data/world.js';
import { newProfile } from '../meta/progress.js';
import { drawArena, drawArenaFront, W } from '../gfx/backdrop.js';
import { drawCreature } from '../gfx/creature.js';
import { SERIF, GOLD, text, glow, grad } from '../gfx/paint.js';
import { button, say, logo, slotsPanel, drawSlotsPanel } from './widgets.js';

export const FOOTER = `${MONSTER_COUNT} MONSTERS · ${ELEMENTS.length} ELEMENTS · ${MAGIC_COUNT} MAGIC CARDS · ${STADIUM_COUNT} STADIUMS · ${LEGENDARY_COUNT} LEGENDARIES`;
export const HOOK = 'Every monster that falls joins the side that beat it.';
const LEGENDS = MONSTERS.filter((m) => m.tier === 'L');
const STAND = [[250, 640, 1.05, 1], [445, 600, 0.95, 1], [640, 662, 1.3, 1], [835, 600, 0.95, -1], [1030, 640, 1.05, -1]];

export const titleScene = {
  enter() { slotsPanel.open = null; },
  draw(g) {
    const t = clock.t, mx = pointer.x > 0 ? (pointer.x / W - 0.5) * 2 : 0, last = latestSlot(), ink = { lw: 4, sc: '#140818' };
    drawArena(g, 'HALL', t, mx, 0, 0.3, 1);
    LEGENDS.forEach((sp, i) => {
      const [x, y, s, face] = STAND[[1, 2, 3, 0, 4][i]], lx = x - mx * 14;
      glow(g, x, y - 60 * s, 120 * s, '#ffcf6a', 0.18);
      drawCreature(g, sp, lx, y, s, { t: t + i, face });
      text(g, sp.name.toUpperCase(), lx, y + 22, 15, '#ffe7a0', { ...ink, wt: 900, font: SERIF });
      text(g, LEGEND_TITLES[sp.name], lx, y + 40, 12, '#e8dcff', { ...ink, wt: 700, lw: 3, it: true });
    });
    drawArenaFront(g, 'HALL', t, mx);
    g.fillStyle = grad(g, 0, 0, 0, 440, ['rgba(10,4,20,0.7)', 'rgba(10,4,20,0.45)', 'rgba(10,4,20,0)']);
    g.fillRect(0, 0, W, 440);
    logo(g, 640, 150, 1);
    text(g, HOOK, 640, 290, 30, '#fff3dc', { wt: 700, font: SERIF, it: true, lw: 6, sc: '#1a0a06', glow: 14, gc: 'rgba(255,170,80,0.7)' });
    text(g, 'Protect your best, or bait theirs.', 640, 328, 21, '#ffd98a', { wt: 700, font: SERIF, lw: 5, sc: '#1a0a06' });
    button(g, 'NEW GAME', 330, 372, 200, 56, () => { app.p = newProfile((Date.now() % 100000) + 1); app.go('map'); say('Welcome, trainer! Start with Rookie Pell on the west road.'); }, { primary: true });
    button(g, 'CONTINUE', 545, 372, 190, 56, () => { app.p = readSlot(last); app.go('map'); }, { disabled: !last });
    button(g, 'LOAD', 750, 372, 200, 56, () => { slotsPanel.open = 'load'; });
    g.fillStyle = 'rgba(8,4,16,0.72)';
    g.fillRect(0, 752, W, 48);
    g.fillStyle = GOLD;
    g.fillRect(0, 752, W, 2);
    text(g, FOOTER, 640, 777, 21, '#ffe7a0', { wt: 900, font: SERIF });
    drawSlotsPanel(g, W, 800);
  },
};
