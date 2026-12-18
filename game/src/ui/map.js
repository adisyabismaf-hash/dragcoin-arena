// The overworld map: lose a road duel and that road is chained shut (PATH BLOCKED).
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { zone, over } from '../core/input.js';
import { NODES, NODE, STADIUM_RULES, STAR_RULES, foeOf } from '../data/world.js';
import { ELEMENT_STYLE } from '../data/elements.js';
import { reachable, finalOpen } from '../meta/progress.js';
import { usePass } from '../meta/economy.js';
import { drawMapLand, drawFinish, W, H } from '../gfx/backdrop.js';
import { SERIF, GOLD, TAU, text, panel, glow, elementBadge, shade, circle, fill, stroke, star } from '../gfx/paint.js';
import { button, say, topBar, slotsPanel, drawSlotsPanel } from './widgets.js';

let sel = null;
const TIER_COLOR = { small: '#6a88b8', trainer: '#a05ad8', owner: '#e0a030' };
const HUB = ['hall', 'training', 'shop'];
const line = (g, pts) => pts.forEach(([x, y]) => g.lineTo(x, y));

function chain(g, x, y) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.5);
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(i * 12, 0, 8, 5, 0, 0, TAU); stroke(g, '#c8b8a8', 4); }
  g.restore();
}

function road(g, a, b, state) {
  const mx = (a.x + b.x) / 2 + (a.y - b.y) * 0.08, my = (a.y + b.y) / 2 + (b.x - a.x) * 0.08;
  const path = () => { g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, b.x, b.y); };
  g.save();
  g.lineCap = 'round';
  path();
  stroke(g, state === 'hidden' ? 'rgba(30,20,10,0.25)' : 'rgba(40,24,10,0.75)', 18);
  path();
  stroke(g, state === 'blocked' ? '#8a3a2a' : state === 'hidden' ? 'rgba(200,170,120,0.25)' : '#d8b47a', 11);
  if (state === 'done') {
    path();
    g.setLineDash([10, 12]);
    g.lineDashOffset = -clock.t * 20;
    stroke(g, 'rgba(255,250,220,0.85)', 3);
  }
  g.restore();
  if (state === 'blocked') chain(g, (a.x + 2 * mx + b.x) / 4, (a.y + 2 * my + b.y) / 4);
}

function nodeIcon(g, n, seen, hot) {
  const p = app.p, blocked = p.blocked[n.id], cleared = p.cleared[n.id];
  g.save();
  g.translate(n.x, n.y);
  g.scale(hot ? 1.12 : 1, hot ? 1.12 : 1);
  if (!seen) {
    circle(g, 0, 0, 22);
    fill(g, 'rgba(20,14,30,0.7)');
    text(g, '?', 0, 1, 24, '#8a80a0', { wt: 900, font: SERIF });
    return g.restore();
  }
  if (n.kind === 'stadium' || n.kind === 'hall') {
    const st = n.el ? ELEMENT_STYLE[n.el] : { color: '#f6c453', deep: '#5a3a06' }, r = n.kind === 'hall' ? 62 : 50;
    glow(g, 0, 0, r * 2, st.color, hot ? 0.55 : 0.35);
    g.beginPath();
    g.ellipse(0, 8, r, r * 0.62, 0, 0, TAU);
    fill(g, 'rgba(0,0,0,0.45)');
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.62, 0, 0, TAU);
    const bowl = g.createRadialGradient(0, -6, 4, 0, 0, r);
    bowl.addColorStop(0, shade(st.color, 0.3));
    bowl.addColorStop(0.6, st.deep);
    bowl.addColorStop(1, shade(st.deep, -0.4));
    fill(g, bowl);
    stroke(g, '#e8d2a8', 6);
    g.fillStyle = 'rgba(40,20,10,0.75)';
    for (let i = 0; i < 12; i++) g.fillRect(Math.cos((i / 12) * TAU) * r * 0.86 - 2.5, Math.sin((i / 12) * TAU) * r * 0.53 - 4, 5, 8);
    g.beginPath();
    g.ellipse(0, 0, r * 0.55, r * 0.33, 0, 0, TAU);
    fill(g, '#c8a874');
    if (n.kind === 'hall') {
      g.beginPath();
      g.moveTo(-26, 4);
      g.lineTo(-26, -20);
      g.quadraticCurveTo(0, -56, 26, -20);
      g.lineTo(26, 4);
      g.closePath();
      fill(g, '#f6e0b0');
      stroke(g, '#5a3a10', 2.5);
      g.beginPath();
      line(g, [[-10, -44], [-5, -54], [0, -46], [5, -54], [10, -44]]);
      fill(g, GOLD);
    } else {
      elementBadge(g, n.el, 0, -r * 0.62 - 6, 17);
      for (let i = 0; i < 3; i++) star(g, (i - 1) * 22, r * 0.62 + 12, 10, i < (p.stars[n.id] ?? 0));
    }
  } else if (n.kind === 'duel') {
    const col = TIER_COLOR[n.tier];
    circle(g, 0, 0, 25);
    fill(g, blocked ? '#5a1a1a' : shade(col, -0.35));
    stroke(g, cleared ? '#7dff9a' : blocked ? '#ff5a5a' : col, 4);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-11, -11);
    g.lineTo(11, 11);
    g.moveTo(11, -11);
    g.lineTo(-11, 11);
    stroke(g, '#f4ead8', 3.5);
    elementBadge(g, n.el, 20, -20, 10);
    if (blocked) chain(g, 0, 0);
  } else {
    circle(g, 0, 0, 34);
    fill(g, n.kind === 'shop' ? '#7a2a5a' : '#2a5a4a');
    stroke(g, GOLD, 4);
    g.beginPath();
    if (n.kind === 'shop') {
      line(g, [[-22, 8], [0, -22], [22, 8]]);
      fill(g, '#ffe7b8');
      circle(g, 0, 12, 7);
      fill(g, GOLD);
    } else {
      g.moveTo(-24, -4);
      g.quadraticCurveTo(0, -24, 24, -4);
      line(g, [[16, -8], [16, 16], [-16, 16], [-16, -8]]);
      fill(g, '#ffe7b8');
    }
  }
  g.restore();
  const ly = n.y + ({ stadium: 66, hall: 62, duel: 40 }[n.kind] ?? 50);
  text(g, n.name, n.x, ly, n.kind === 'duel' ? 15 : 18, blocked ? '#ffb0a0' : '#fff4dc', { wt: 900, font: SERIF, lw: 5 });
  if (n.lv) text(g, blocked ? 'PATH BLOCKED' : `Lv ${n.lv}${cleared ? ' ✓' : ''}`, n.x, ly + 18, 13, blocked ? '#ff6a5a' : cleared ? '#9dffb0' : '#e8dcff', { wt: 900, lw: 4 });
}

const challenge = (n) => app.go('battle', { foe: foeOf(n), seed: (app.p.battles + 1) * 7919 + n.x });

function info(g, n) {
  const p = app.p, x = 430, y = 612, w = 420, h = 176;
  let lines, act = ['CHALLENGE', () => challenge(n)];
  panel(g, x, y, w, h, 16, 0.86);
  text(g, n.name, x + 20, y + 28, 26, '#ffe7a0', { al: 'left', wt: 900, font: SERIF });
  if (n.kind === 'stadium') {
    const rule = STADIUM_RULES[n.rule];
    lines = [`Owner ${n.owner} · Lv ${n.lv} · ${n.el}`, `Rule: ${rule.name}. ${rule.text}`, `Stars: ${STAR_RULES.join(' / ')}`];
  } else if (n.kind === 'duel') {
    lines = [`${n.tier === 'trainer' ? 'Road trainer' : 'Road duelist'} · Lv ${n.lv} · ${n.el}`, 'Win to pass. Lose and this road is chained shut.'];
    if (p.blocked[n.id]) act = [`TRAIL PASS (${p.passes})`, () => { const r = usePass(p, n.id); say(r.ok ? 'The road is open again' : r.why); }];
  } else if (n.kind === 'hall') {
    lines = ['20 rivals on the local leaderboard.', finalOpen(p) ? 'The Grand Champion awaits you!' : 'Win all 5 stadium badges to face the champion.'];
    act = ['ENTER', () => app.go('hall')];
  } else {
    lines = [n.kind === 'shop' ? 'Potions, Trail Passes, gear, magic and the summon gate.' : 'Train monsters, unlock hidden abilities, merge duplicates, build your deck.'];
    act = ['ENTER', () => app.go(n.kind === 'shop' ? 'shop' : 'training')];
  }
  lines.forEach((ln, i) => text(g, ln, x + 20, y + 62 + i * 22, 14.5, '#efe6ff', { al: 'left', wt: 600, maxW: w - 40 }));
  button(g, act[0], x + w - 210, y + h - 58, 190, 46, act[1], { primary: true });
}

export const mapScene = {
  enter() { sel = null; slotsPanel.open = null; },
  draw(g) {
    const p = app.p, open = reachable(p), done = (id) => p.cleared[id] || HUB.includes(id);
    drawMapLand(g, NODES, clock.t);
    for (const a of NODES) for (const id of a.links) {
      const b = NODE[id];
      if (a.id > b.id) continue;
      road(g, a, b, p.blocked[a.id] || p.blocked[b.id] ? 'blocked' : !(open.has(a.id) && open.has(b.id)) ? 'hidden' : done(a.id) && done(b.id) ? 'done' : 'open');
    }
    for (const n of NODES) {
      const seen = open.has(n.id), r = n.kind === 'hall' ? 62 : n.kind === 'stadium' ? 50 : 32;
      if (seen) zone(n.x - r, n.y - r, r * 2, r * 2, () => { sel = n; });
      nodeIcon(g, n, seen, sel === n || (seen && over(n.x - r, n.y - r, r * 2, r * 2)));
    }
    drawFinish(g, 0.6);
    topBar(g, 'WORLD MAP', W);
    if (sel) info(g, sel);
    else {
      panel(g, 430, 720, 420, 56, 16, 0.7);
      text(g, 'Pick a node on the map. Roads open as you win.', 640, 748, 17, '#fff1d8', { wt: 700 });
    }
    button(g, 'COLLECTION', 1120, 600, 146, 46, () => app.go('training'));
    button(g, 'SAVE', 1120, 656, 146, 46, () => { slotsPanel.open = 'save'; });
    button(g, 'TITLE', 1120, 712, 146, 46, () => app.go('title'));
    drawSlotsPanel(g, W, H);
  },
};
