// The Main Hall: the local leaderboard of 20 rivals plus you, and the final against the Grand Champion once
// all five stadium badges are won.
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { NODE, foeOf } from '../data/world.js';
import { leaderboard, badgeCount, finalOpen } from '../meta/progress.js';
import { drawArena, drawFinish, W } from '../gfx/backdrop.js';
import { SERIF, GOLD, text, panel, rrect } from '../gfx/paint.js';
import { button, topBar } from './widgets.js';

export const hallScene = {
  draw(ctx) {
    const p = app.p;
    drawArena(ctx, 'HALL', clock.t, 0, 0, 0.2);
    ctx.fillStyle = 'rgba(10,5,20,0.45)';
    ctx.fillRect(0, 0, W, 800);
    topBar(ctx, 'MAIN HALL', W);
    panel(ctx, 60, 96, 600, 680, 18, 0.82);
    text(ctx, 'LEADERBOARD', 360, 126, { size: 28, weight: 900, font: SERIF, color: '#ffe7a0' });
    const rows = leaderboard(p);
    rows.forEach((r, i) => {
      const y = 154 + i * 29.5;
      if (r.you) { rrect(ctx, 76, y - 13, 568, 27, 8); ctx.fillStyle = 'rgba(246,196,83,0.28)'; ctx.fill(); }
      text(ctx, `${r.rank}`, 104, y, { size: 17, weight: 900, color: r.rank <= 3 ? GOLD : '#d8d0e8' });
      text(ctx, r.name, 140, y, { size: 17, weight: r.you ? 900 : 600, align: 'left', color: r.you ? '#fff4c8' : '#efe6ff' });
      text(ctx, `${r.rating}`, 620, y, { size: 17, weight: 800, align: 'right', color: '#bff8ff' });
    });
    panel(ctx, 700, 96, 520, 360, 18, 0.82);
    const final = NODE.hall.final;
    text(ctx, 'THE FINAL', 960, 126, { size: 28, weight: 900, font: SERIF, color: '#ffe7a0' });
    text(ctx, final.name, 960, 170, { size: 26, weight: 800, font: SERIF, color: '#ffb08a' });
    text(ctx, `Lv ${final.lv} · FIRE · 45 HP · starts with 3 banked energy`, 960, 202, { size: 16, weight: 700, color: '#efe6ff' });
    text(ctx, `Stadium badges: ${badgeCount(p)}/5`, 960, 250, { size: 22, weight: 800, color: finalOpen(p) ? '#9dffb0' : '#ffd0a0' });
    text(ctx, p.champion ? 'You are the champion. Defend the title any time.' : 'Beat all five stadium owners to step into the final.', 960, 284, { size: 15, weight: 600, color: '#d8d0e8', maxW: 480 });
    button(ctx, 'CHALLENGE THE CHAMPION', 790, 330, 340, 60, () => app.go('battle', { foe: foeOf(NODE.hall), seed: (p.battles + 1) * 104729 }), { primary: true, disabled: !finalOpen(p) });
    panel(ctx, 700, 476, 520, 300, 18, 0.82);
    text(ctx, 'YOUR RECORD', 960, 506, { size: 24, weight: 900, font: SERIF, color: '#ffe7a0' });
    [`Battles ${p.battles} · Wins ${p.wins} · Losses ${p.losses}`, `Rating ${p.rating}`, `Stars ${Object.values(p.stars).reduce((a, s) => a + s, 0)}/15`].forEach((ln, i) => text(ctx, ln, 960, 548 + i * 32, { size: 19, weight: 700, color: '#efe6ff' }));
    button(ctx, 'BACK TO MAP', 860, 690, 200, 54, () => app.go('map'));
    drawFinish(ctx, 0.6);
  },
};
