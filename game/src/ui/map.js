// The overworld from above: the Main Hall in the middle, five stadiums around it, Training and the Bazaar
// below, and road duelists you must beat to pass. Lose to one and its road is chained shut: PATH BLOCKED.
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { zone, over } from '../core/input.js';
import { NODES, NODE, STADIUM_RULES, STAR_RULES, foeOf } from '../data/world.js';
import { ELEMENT_STYLE } from '../data/elements.js';
import { reachable, finalOpen } from '../meta/progress.js';
import { usePass } from '../meta/economy.js';
import { drawMapLand, drawFinish, W, H } from '../gfx/backdrop.js';
import { SERIF, GOLD, TAU, text, panel, glow, elementBadge, rgba, shade } from '../gfx/paint.js';
import { button, say, topBar, slotsPanel, drawSlotsPanel } from './widgets.js';

let sel = null;
const TIER_COLOR = { small: '#6a88b8', trainer: '#a05ad8', owner: '#e0a030' };

function star(ctx, x, y, r, on) {
  ctx.beginPath();
  for (let j = 0; j < 10; j++) ctx.lineTo(x + Math.cos(-Math.PI / 2 + (j * Math.PI) / 5) * (j % 2 ? r * 0.45 : r), y + Math.sin(-Math.PI / 2 + (j * Math.PI) / 5) * (j % 2 ? r * 0.45 : r));
  ctx.closePath();
  ctx.fillStyle = on ? '#ffd23a' : 'rgba(20,10,30,0.6)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = on ? '#fff4c0' : 'rgba(255,255,255,0.5)';
  ctx.stroke();
}

function chain(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#c8b8a8';
  ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(i * 12, 0, 8, 5, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

function road(ctx, a, b, state) {
  const mx = (a.x + b.x) / 2 + (a.y - b.y) * 0.08, my = (a.y + b.y) / 2 + (b.x - a.x) * 0.08;
  const path = () => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y); };
  ctx.save();
  ctx.lineCap = 'round';
  path();
  ctx.lineWidth = 18;
  ctx.strokeStyle = state === 'hidden' ? 'rgba(30,20,10,0.25)' : 'rgba(40,24,10,0.75)';
  ctx.stroke();
  path();
  ctx.lineWidth = 11;
  ctx.strokeStyle = state === 'blocked' ? '#8a3a2a' : state === 'hidden' ? 'rgba(200,170,120,0.25)' : '#d8b47a';
  ctx.stroke();
  if (state === 'done') {
    path();
    ctx.setLineDash([10, 12]);
    ctx.lineDashOffset = -clock.t * 20;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,250,220,0.85)';
    ctx.stroke();
  }
  ctx.restore();
  if (state === 'blocked') chain(ctx, (a.x + 2 * mx + b.x) / 4, (a.y + 2 * my + b.y) / 4);
}

function nodeIcon(ctx, n, seen, hot) {
  const p = app.p;
  const s = hot ? 1.12 : 1;
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.scale(s, s);
  if (!seen) {
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, TAU);
    ctx.fillStyle = 'rgba(20,14,30,0.7)';
    ctx.fill();
    text(ctx, '?', 0, 1, { size: 24, weight: 900, color: '#8a80a0', font: SERIF });
    ctx.restore();
    return;
  }
  if (n.kind === 'stadium' || n.kind === 'hall') {
    const st = n.el ? ELEMENT_STYLE[n.el] : { color: '#f6c453', deep: '#5a3a06', light: '#fff1c4' };
    const r = n.kind === 'hall' ? 62 : 50;
    glow(ctx, 0, 0, r * 2, st.color, 0.35 + (hot ? 0.2 : 0));
    ctx.beginPath();
    ctx.ellipse(0, 8, r, r * 0.62, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.62, 0, 0, TAU);
    const g = ctx.createRadialGradient(0, -6, 4, 0, 0, r);
    g.addColorStop(0, shade(st.color, 0.3));
    g.addColorStop(0.6, st.deep);
    g.addColorStop(1, shade(st.deep, -0.4));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#e8d2a8';
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.fillStyle = 'rgba(40,20,10,0.75)';
      ctx.fillRect(Math.cos(a) * r * 0.86 - 2.5, Math.sin(a) * r * 0.53 - 4, 5, 8);
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.55, r * 0.33, 0, 0, TAU);
    ctx.fillStyle = '#c8a874';
    ctx.fill();
    if (n.kind === 'hall') {
      ctx.beginPath();
      ctx.moveTo(-26, 4); ctx.lineTo(-26, -20); ctx.quadraticCurveTo(0, -56, 26, -20); ctx.lineTo(26, 4); ctx.closePath();
      ctx.fillStyle = '#f6e0b0';
      ctx.fill();
      ctx.strokeStyle = '#5a3a10';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-5, -54); ctx.lineTo(0, -46); ctx.lineTo(5, -54); ctx.lineTo(10, -44); ctx.closePath(); ctx.fill();
    } else {
      elementBadge(ctx, n.el, 0, -r * 0.62 - 6, 17);
      for (let i = 0; i < 3; i++) star(ctx, (i - 1) * 22, r * 0.62 + 12, 10, i < (p.stars[n.id] ?? 0));
    }
  } else if (n.kind === 'duel') {
    const col = TIER_COLOR[n.tier];
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, TAU);
    ctx.fillStyle = p.blocked[n.id] ? '#5a1a1a' : shade(col, -0.35);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = p.cleared[n.id] ? '#7dff9a' : p.blocked[n.id] ? '#ff5a5a' : col;
    ctx.stroke();
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(11, 11); ctx.moveTo(11, -11); ctx.lineTo(-11, 11); ctx.stroke();
    elementBadge(ctx, n.el, 20, -20, 10);
    if (p.blocked[n.id]) chain(ctx, 0, 0);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
    ctx.fillStyle = n.kind === 'shop' ? '#7a2a5a' : '#2a5a4a';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ctx.fillStyle = '#ffe7b8';
    ctx.beginPath();
    if (n.kind === 'shop') { ctx.moveTo(-22, 8); ctx.lineTo(0, -22); ctx.lineTo(22, 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, 12, 7, 0, TAU); ctx.fill(); }
    else { ctx.moveTo(-24, -4); ctx.quadraticCurveTo(0, -24, 24, -4); ctx.lineTo(16, -8); ctx.lineTo(16, 16); ctx.lineTo(-16, 16); ctx.lineTo(-16, -8); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
  const label = n.kind === 'stadium' ? n.name : n.name;
  const ly = n.y + (n.kind === 'stadium' ? 66 : n.kind === 'hall' ? 62 : n.kind === 'duel' ? 40 : 50);
  text(ctx, label, n.x, ly, { size: n.kind === 'duel' ? 15 : 18, weight: 900, font: SERIF, color: p.blocked[n.id] ? '#ffb0a0' : '#fff4dc', stroke: '#140818', lw: 5 });
  if (n.lv) text(ctx, p.blocked[n.id] ? 'PATH BLOCKED' : `Lv ${n.lv}${p.cleared[n.id] ? ' ✓' : ''}`, n.x, ly + 18, { size: 13, weight: 900, color: p.blocked[n.id] ? '#ff6a5a' : p.cleared[n.id] ? '#9dffb0' : '#e8dcff', stroke: '#140818', lw: 4 });
}

function challenge(n) {
  const foe = foeOf(n);
  app.go('battle', { foe, seed: (app.p.battles + 1) * 7919 + n.x });
}

function info(ctx, n) {
  const p = app.p;
  const x = 430, y = 612, w = 420, h = 176;
  panel(ctx, x, y, w, h, 16, 0.86);
  text(ctx, n.name, x + 20, y + 28, { size: 26, weight: 900, font: SERIF, align: 'left', color: '#ffe7a0' });
  const lines = [];
  let act = null;
  if (n.kind === 'stadium') {
    const rule = STADIUM_RULES[n.rule];
    lines.push(`Owner ${n.owner} · Lv ${n.lv} · ${n.el}`, `Rule: ${rule.name}. ${rule.text}`, `Stars: ${STAR_RULES.join(' / ')}`);
    act = ['CHALLENGE', () => challenge(n)];
  } else if (n.kind === 'duel') {
    lines.push(`${n.tier === 'trainer' ? 'Road trainer' : 'Road duelist'} · Lv ${n.lv} · ${n.el}`, 'Win to pass. Lose and this road is chained shut.');
    act = p.blocked[n.id] ? [`TRAIL PASS (${p.passes})`, () => { const r = usePass(p, n.id); say(r.ok ? 'The road is open again' : r.why); }] : ['CHALLENGE', () => challenge(n)];
  } else if (n.kind === 'hall') {
    lines.push('20 rivals on the local leaderboard.', finalOpen(p) ? 'The Grand Champion awaits you!' : 'Win all 5 stadium badges to face the champion.');
    act = ['ENTER', () => app.go('hall')];
  } else {
    lines.push(n.kind === 'shop' ? 'Potions, Trail Passes, gear, magic and the summon gate.' : 'Train monsters, unlock hidden abilities, merge duplicates, build your deck.');
    act = ['ENTER', () => app.go(n.kind === 'shop' ? 'shop' : 'training')];
  }
  lines.forEach((ln, i) => text(ctx, ln, x + 20, y + 62 + i * 22, { size: 14.5, weight: 600, align: 'left', color: '#efe6ff', maxW: w - 40 }));
  button(ctx, act[0], x + w - 210, y + h - 58, 190, 46, act[1], { primary: true });
}

export const mapScene = {
  enter() { sel = null; slotsPanel.open = null; },
  draw(ctx) {
    const p = app.p;
    const open = reachable(p);
    drawMapLand(ctx, NODES, clock.t);
    for (const a of NODES) for (const id of a.links) {
      const b = NODE[id];
      if (a.id > b.id) continue;
      const seen = open.has(a.id) && open.has(b.id);
      const state = p.blocked[a.id] || p.blocked[b.id] ? 'blocked' : !seen ? 'hidden' : (p.cleared[a.id] || ['hall', 'training', 'shop'].includes(a.id)) && (p.cleared[b.id] || ['hall', 'training', 'shop'].includes(b.id)) ? 'done' : 'open';
      road(ctx, a, b, state);
    }
    for (const n of NODES) {
      const seen = open.has(n.id);
      const r = n.kind === 'hall' ? 62 : n.kind === 'stadium' ? 50 : 32;
      const hot = seen && over(n.x - r, n.y - r, r * 2, r * 2);
      if (seen) zone(n.x - r, n.y - r, r * 2, r * 2, () => { sel = n; });
      nodeIcon(ctx, n, seen, hot || sel === n);
    }
    drawFinish(ctx, 0.6);
    topBar(ctx, 'WORLD MAP', W);
    if (sel) info(ctx, sel);
    else {
      panel(ctx, 430, 720, 420, 56, 16, 0.7);
      text(ctx, 'Pick a node on the map. Roads open as you win.', 640, 748, { size: 17, weight: 700, color: '#fff1d8' });
    }
    button(ctx, 'COLLECTION', 1120, 600, 146, 46, () => app.go('training'));
    button(ctx, 'SAVE', 1120, 656, 146, 46, () => { slotsPanel.open = 'save'; });
    button(ctx, 'TITLE', 1120, 712, 146, 46, () => app.go('title'));
    drawSlotsPanel(ctx, W, H);
  },
};
