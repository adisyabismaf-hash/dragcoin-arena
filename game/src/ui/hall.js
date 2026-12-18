// The Main Hall: leaderboard, and the final against the Grand Champion once all five badges are won.
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { NODE, foeOf } from '../data/world.js';
import { leaderboard, badgeCount, finalOpen } from '../meta/progress.js';
import { drawArena, drawFinish, W } from '../gfx/backdrop.js';
import { SERIF, GOLD, text, panel, rrect, fill } from '../gfx/paint.js';
import { button, topBar } from './widgets.js';

const head = (g, str, y, size = 28) => text(g, str, 960, y, size, '#ffe7a0', { wt: 900, font: SERIF });

export const hallScene = {
  draw(g) {
    const p = app.p, final = NODE.hall.final;
    drawArena(g, 'HALL', clock.t, 0, 0, 0.2, 1);
    g.fillStyle = 'rgba(10,5,20,0.45)';
    g.fillRect(0, 0, W, 800);
    topBar(g, 'MAIN HALL', W);
    panel(g, 60, 96, 600, 680, 18, 0.82);
    text(g, 'LEADERBOARD', 360, 126, 28, '#ffe7a0', { wt: 900, font: SERIF });
    leaderboard(p).forEach((r, i) => {
      const y = 154 + i * 29.5;
      if (r.you) { rrect(g, 76, y - 13, 568, 27, 8); fill(g, 'rgba(246,196,83,0.28)'); }
      text(g, `${r.rank}`, 104, y, 17, r.rank <= 3 ? GOLD : '#d8d0e8', { wt: 900 });
      text(g, r.name, 140, y, 17, r.you ? '#fff4c8' : '#efe6ff', { al: 'left', wt: r.you ? 900 : 600 });
      text(g, `${r.rating}`, 620, y, 17, '#bff8ff', { al: 'right' });
    });
    panel(g, 700, 96, 520, 360, 18, 0.82);
    head(g, 'THE FINAL', 126);
    text(g, final.name, 960, 170, 26, '#ffb08a', { font: SERIF });
    text(g, `Lv ${final.lv} · FIRE · 45 HP · starts with 3 banked energy`, 960, 202, 16, '#efe6ff', { wt: 700 });
    text(g, `Stadium badges: ${badgeCount(p)}/5`, 960, 250, 22, finalOpen(p) ? '#9dffb0' : '#ffd0a0');
    text(g, p.champion ? 'You are the champion. Defend the title any time.' : 'Beat all five stadium owners to step into the final.', 960, 284, 15, '#d8d0e8', { wt: 600, maxW: 480 });
    button(g, 'CHALLENGE THE CHAMPION', 790, 330, 340, 60, () => app.go('battle', { foe: foeOf(NODE.hall), seed: (p.battles + 1) * 104729 }), { primary: true, disabled: !finalOpen(p) });
    panel(g, 700, 476, 520, 300, 18, 0.82);
    head(g, 'YOUR RECORD', 506, 24);
    [`Battles ${p.battles} · Wins ${p.wins} · Losses ${p.losses}`, `Rating ${p.rating}`, `Stars ${Object.values(p.stars).reduce((a, s) => a + s, 0)}/15`].forEach((ln, i) => text(g, ln, 960, 548 + i * 32, 19, '#efe6ff', { wt: 700 }));
    button(g, 'BACK TO MAP', 860, 690, 200, 54, () => app.go('map'));
    drawFinish(g, 0.6);
  },
};
