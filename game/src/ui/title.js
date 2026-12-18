// Title screen: the Main Hall arena at dusk, the five legendaries standing guard, the hook, NEW GAME /
// CONTINUE / LOAD, and a footer whose numbers are counted from the game data itself.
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
import { SERIF, GOLD, text, glow } from '../gfx/paint.js';
import { button, say, logo, slotsPanel, drawSlotsPanel } from './widgets.js';

export const FOOTER = `${MONSTER_COUNT} MONSTERS · ${ELEMENTS.length} ELEMENTS · ${MAGIC_COUNT} MAGIC CARDS · ${STADIUM_COUNT} STADIUMS · ${LEGENDARY_COUNT} LEGENDARIES`;
export const HOOK = 'Every monster that falls joins the side that beat it.';
const LEGENDS = MONSTERS.filter((m) => m.tier === 'L');
const STAND = [[250, 640, 1.05, 1], [445, 600, 0.95, 1], [640, 662, 1.3, 1], [835, 600, 0.95, -1], [1030, 640, 1.05, -1]];

export const titleScene = {
  enter() { slotsPanel.open = null; },
  draw(ctx) {
    const t = clock.t;
    const mx = pointer.x > 0 ? (pointer.x / W - 0.5) * 2 : 0;
    drawArena(ctx, 'HALL', t, mx, 0, 0.3);
    LEGENDS.forEach((sp, i) => {
      const [x, y, s, face] = STAND[[1, 2, 3, 0, 4][i]];
      glow(ctx, x, y - 60 * s, 120 * s, '#ffcf6a', 0.18);
      drawCreature(ctx, sp, x - mx * 14, y, s, { t: t + i, face });
      text(ctx, sp.name.toUpperCase(), x - mx * 14, y + 22, { size: 15, weight: 900, color: '#ffe7a0', stroke: '#140818', lw: 4, font: SERIF });
      text(ctx, LEGEND_TITLES[sp.name], x - mx * 14, y + 40, { size: 12, weight: 700, color: '#e8dcff', stroke: '#140818', lw: 3, italic: true });
    });
    drawArenaFront(ctx, 'HALL', t, mx);
    logo(ctx, 640, 150, 1);
    text(ctx, HOOK, 640, 290, { size: 30, weight: 700, font: SERIF, italic: true, color: '#fff3dc', stroke: '#1a0a06', lw: 6, glow: 14, glowColor: 'rgba(255,170,80,0.7)' });
    text(ctx, 'Protect your best, or bait theirs.', 640, 328, { size: 21, weight: 700, font: SERIF, color: '#ffd98a', stroke: '#1a0a06', lw: 5 });
    const last = latestSlot();
    button(ctx, 'NEW GAME', 330, 372, 200, 56, () => { app.p = newProfile((Date.now() % 100000) + 1); app.go('map'); say('Welcome, trainer! Start with Rookie Pell on the west road.'); }, { primary: true });
    button(ctx, 'CONTINUE', 545, 372, 190, 56, () => { app.p = readSlot(last); app.go('map'); }, { disabled: !last });
    button(ctx, 'LOAD', 750, 372, 200, 56, () => { slotsPanel.open = 'load'; });
    ctx.fillStyle = 'rgba(8,4,16,0.72)';
    ctx.fillRect(0, 752, W, 48);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 752, W, 2);
    text(ctx, FOOTER, 640, 777, { size: 21, weight: 900, font: SERIF, color: '#ffe7a0' });
    drawSlotsPanel(ctx, W, 800);
  },
};
