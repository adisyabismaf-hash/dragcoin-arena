// Card faces: a metal frame by rarity (R silver, SR blue, SSR purple, Legendary gold), the monster's portrait
// in an element-lit window, the cost hexagon, the element badge, the ATK diamond and the HP heart. Faces are
// cached as bitmaps; the foil shimmer, the rarity glow and the playable pulse are painted live on top.
import { ELEMENT_STYLE } from '../data/elements.js';
import { TIER_STYLE } from '../data/monsters.js';
import { drawCreature } from './creature.js';
import { TAU, SANS, SERIF, GOLD, INK, rrect, text, costGem, elementBadge, statBadge, magicIcon, shade, rgba, glow } from './paint.js';

export const CARD_W = 120;
export const CARD_H = 168;
const RES = 2;
const faces = new Map();
const MAGIC_FRAME = ['#c9fff0', '#25b39c', '#0b4048'];

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const faceKey = (c, live) => (c.kind === 'magic' ? `m:${c.id}:${live}` : `c:${c.sp.id}:${c.el}:${c.hp}:${c.maxHp}:${c.atk}:${c.def}:${c.spd}:${c.lv}:${live}`);

function frame(g, colors) {
  rrect(g, 1, 1, CARD_W - 2, CARD_H - 2, 11);
  const fg = g.createLinearGradient(0, 0, CARD_W, CARD_H);
  fg.addColorStop(0, colors[0]);
  fg.addColorStop(0.35, colors[1]);
  fg.addColorStop(0.7, shade(colors[1], -0.25));
  fg.addColorStop(1, colors[2]);
  g.fillStyle = fg;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = INK;
  g.stroke();
  rrect(g, 3.5, 3.5, CARD_W - 7, CARD_H - 7, 9);
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.stroke();
  rrect(g, 6, 6, CARD_W - 12, CARD_H - 12, 8);
  g.fillStyle = '#130c1d';
  g.fill();
}

function paintMonster(g, c, live) {
  const tier = TIER_STYLE[c.tier];
  const el = ELEMENT_STYLE[c.el];
  frame(g, tier.frame);
  const ax = 9, ay = 9, aw = CARD_W - 18, ah = 90;
  g.save();
  rrect(g, ax, ay, aw, ah, 6);
  g.clip();
  const bg = g.createRadialGradient(CARD_W / 2, ay + ah * 0.42, 4, CARD_W / 2, ay + ah * 0.5, ah * 0.95);
  bg.addColorStop(0, shade(el.color, 0.25));
  bg.addColorStop(0.5, el.deep);
  bg.addColorStop(1, '#06030a');
  g.fillStyle = bg;
  g.fillRect(ax, ay, aw, ah);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(CARD_W / 2, ay + 10);
    g.rotate(-0.9 + i * 0.36);
    const rg = g.createLinearGradient(0, 0, 0, ah);
    rg.addColorStop(0, rgba(el.light, 0.18));
    rg.addColorStop(1, rgba(el.light, 0));
    g.fillStyle = rg;
    g.fillRect(-4, 0, 8, ah * 1.2);
    g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  g.save();
  g.scale(1, 0.25);
  glow(g, CARD_W / 2, (ay + ah - 8) * 4, 50, '#000000', 0.5);
  g.restore();
  const wide = c.sp.body === 'drake' || c.sp.body === 'serpent' || c.sp.body === 'beast';
  drawCreature(g, c.sp, CARD_W / 2 + (wide ? 6 : 0), ay + ah - 7, wide ? 0.52 : 0.6, { t: 1.2, noShadow: true });
  g.restore();
  rrect(g, ax, ay, aw, ah, 6);
  g.lineWidth = 1.5;
  g.strokeStyle = rgba(tier.frame[0], 0.85);
  g.stroke();
  plate(g, c.name, tier.frame[1]);
  statBadge(g, 'atk', c.atk, 24, 140, 15);
  statBadge(g, 'hp', c.hp, CARD_W - 24, 141, 15);
  text(g, `DEF ${c.def}`, CARD_W / 2, 131, { size: 10.5, color: '#d9d2e6', weight: 700 });
  text(g, `SPD ${c.spd}`, CARD_W / 2, 145, { size: 10.5, color: '#d9d2e6', weight: 700 });
  text(g, `${c.tier} · Lv${c.lv}`, CARD_W / 2, 158, { size: 9.5, color: tier.glow, weight: 800 });
  costGem(g, c.cost, 16, 16, 14, live);
  elementBadge(g, c.el, CARD_W - 16, 16, 11.5);
}

function paintMagic(g, c, live) {
  frame(g, MAGIC_FRAME);
  const ax = 9, ay = 9, aw = CARD_W - 18, ah = 78;
  g.save();
  rrect(g, ax, ay, aw, ah, 6);
  g.clip();
  const bg = g.createRadialGradient(CARD_W / 2, ay + ah / 2, 2, CARD_W / 2, ay + ah / 2, ah);
  bg.addColorStop(0, '#7af7e0');
  bg.addColorStop(0.35, '#1d6c7a');
  bg.addColorStop(1, '#100820');
  g.fillStyle = bg;
  g.fillRect(ax, ay, aw, ah);
  g.strokeStyle = 'rgba(190,255,240,0.25)';
  g.lineWidth = 1;
  for (let r = 14; r < 60; r += 11) { g.beginPath(); g.arc(CARD_W / 2, ay + ah / 2, r, 0, TAU); g.stroke(); }
  g.shadowColor = '#bffff2';
  g.shadowBlur = 14;
  magicIcon(g, c.magic.icon, CARD_W / 2, ay + ah / 2, 24, '#ffffff');
  g.restore();
  plate(g, c.name, MAGIC_FRAME[1], ay + ah + 2);
  const words = c.magic.text.split(' ');
  const lines = [''];
  g.font = `600 10px ${SANS}`;
  for (const w of words) {
    const tryLine = (lines[lines.length - 1] + ' ' + w).trim();
    if (g.measureText(tryLine).width > 96 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = tryLine;
  }
  lines.slice(0, 3).forEach((ln, i) => text(g, ln, CARD_W / 2, 118 + i * 12.5, { size: 10, weight: 600, color: '#e6fff9' }));
  text(g, 'MAGIC · BURNS', CARD_W / 2, 157, { size: 9, color: '#7af7e0', weight: 800 });
  costGem(g, c.cost, 16, 16, 14, live);
}

function plate(g, name, edge, y = 101) {
  rrect(g, 10, y, CARD_W - 20, 16, 4);
  const pg = g.createLinearGradient(0, y, 0, y + 16);
  pg.addColorStop(0, '#2c2140');
  pg.addColorStop(1, '#0e0916');
  g.fillStyle = pg;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = rgba(edge, 0.9);
  g.stroke();
  text(g, name, CARD_W / 2, y + 8.5, { size: 11.5, weight: 800, maxW: CARD_W - 28, font: SANS });
}

function paintBack(g) {
  frame(g, ['#ffe9a8', '#b8862a', '#4a3008']);
  g.save();
  rrect(g, 9, 9, CARD_W - 18, CARD_H - 18, 6);
  g.clip();
  const bg = g.createRadialGradient(CARD_W / 2, CARD_H / 2, 4, CARD_W / 2, CARD_H / 2, CARD_H * 0.6);
  bg.addColorStop(0, '#3a1f5e');
  bg.addColorStop(1, '#0c0618');
  g.fillStyle = bg;
  g.fillRect(0, 0, CARD_W, CARD_H);
  g.strokeStyle = 'rgba(246,196,83,0.18)';
  g.lineWidth = 1;
  for (let i = -CARD_H; i < CARD_W + CARD_H; i += 12) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + CARD_H, CARD_H); g.stroke();
    g.beginPath(); g.moveTo(i + CARD_H, 0); g.lineTo(i, CARD_H); g.stroke();
  }
  g.restore();
  coinEmblem(g, CARD_W / 2, CARD_H / 2, 30);
}

// The dragcoin: a gold coin with a coiled dragon sigil, used on card backs, prices and rewards.
export function coinEmblem(g, x, y, r) {
  g.save();
  const cg = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  cg.addColorStop(0, '#fff3b8');
  cg.addColorStop(0.55, '#f0b72e');
  cg.addColorStop(1, '#7a4a06');
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = cg;
  g.fill();
  g.lineWidth = Math.max(1.2, r * 0.08);
  g.strokeStyle = '#3a2204';
  g.stroke();
  g.beginPath();
  g.arc(x, y, r * 0.78, 0, TAU);
  g.strokeStyle = 'rgba(90,50,4,0.7)';
  g.stroke();
  g.beginPath();
  g.moveTo(x - r * 0.42, y + r * 0.42);
  g.bezierCurveTo(x - r * 0.62, y - r * 0.1, x - r * 0.1, y - r * 0.62, x + r * 0.28, y - r * 0.38);
  g.lineTo(x + r * 0.5, y - r * 0.5);
  g.lineTo(x + r * 0.4, y - r * 0.22);
  g.bezierCurveTo(x + r * 0.1, y - r * 0.2, x - r * 0.25, y, x - r * 0.05, y + r * 0.3);
  g.bezierCurveTo(x + r * 0.15, y + r * 0.5, x + r * 0.45, y + r * 0.2, x + r * 0.35, y + r * 0.05);
  g.lineWidth = r * 0.12;
  g.lineCap = 'round';
  g.strokeStyle = '#5a3404';
  g.stroke();
  g.restore();
}

function face(c, live, back = false) {
  const key = back ? 'back' : faceKey(c, live);
  let img = faces.get(key);
  if (!img) {
    img = canvas(CARD_W * RES, CARD_H * RES);
    const g = img.getContext('2d');
    g.scale(RES, RES);
    if (back) paintBack(g);
    else if (c.kind === 'magic') paintMagic(g, c, live);
    else paintMonster(g, c, live);
    if (faces.size > 400) faces.clear();
    faces.set(key, img);
  }
  return img;
}

// x, y is the card's centre. o: rot, faceDown, flip (0..1: turning over), t, live, lift, dim, selected, glowBoost
export function drawCard(ctx, c, x, y, s = 1, o = {}) {
  const t = o.t ?? 0;
  let sx = s;
  let back = !!o.faceDown;
  if (o.flip != null) {
    sx = s * Math.max(0.02, Math.abs(Math.cos(o.flip * Math.PI)));
    if (o.flip < 0.5) back = !back;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.rot ?? 0);
  ctx.scale(sx, s);
  const lift = o.lift ?? 0;
  const tierGlow = back || !c || c.kind === 'magic' ? null : TIER_STYLE[c.tier];
  if (tierGlow && (c.tier === 'SSR' || c.tier === 'L') || o.selected || o.glowBoost) {
    const col = o.selected ? '#7ff6ff' : tierGlow ? tierGlow.glow : '#7af7e0';
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 18 + Math.sin(t * 3) * 6 + (o.glowBoost ?? 0) * 20;
    rrect(ctx, -CARD_W / 2 + 2, -CARD_H / 2 + 2, CARD_W - 4, CARD_H - 4, 10);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 10 + lift * 14;
  ctx.shadowOffsetY = 5 + lift * 8;
  ctx.drawImage(face(c, !!o.live || back, back), -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H);
  ctx.shadowColor = 'transparent';
  if (!back && c) {
    const foil = c.kind === 'magic' ? 0.18 : { R: 0.16, SR: 0.22, SSR: 0.32, L: 0.5 }[c.tier];
    ctx.save();
    rrect(ctx, -CARD_W / 2 + 1, -CARD_H / 2 + 1, CARD_W - 2, CARD_H - 2, 11);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const sweep = ((t * 0.35 + (c.uid ?? 0) * 0.17) % 1.6) - 0.3;
    const gx = -CARD_W / 2 + sweep * (CARD_W + CARD_H);
    const sh = ctx.createLinearGradient(gx - 40, -CARD_H / 2, gx + 10, CARD_H / 2);
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(0.5, `rgba(255,250,230,${foil})`);
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H);
    if (c.tier === 'L') {
      const hue = ctx.createLinearGradient(-CARD_W / 2, -CARD_H / 2, CARD_W / 2, CARD_H / 2);
      const p = (t * 0.2) % 1;
      hue.addColorStop(0, 'rgba(255,120,200,0)');
      hue.addColorStop(Math.max(0.01, p * 0.98), 'rgba(255,220,120,0.16)');
      hue.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = hue;
      ctx.fillRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H);
    }
    ctx.restore();
  }
  if (o.dim) {
    rrect(ctx, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 11);
    ctx.fillStyle = `rgba(6,3,12,${o.dim})`;
    ctx.fill();
  }
  if (o.selected) {
    rrect(ctx, -CARD_W / 2 - 1, -CARD_H / 2 - 1, CARD_W + 2, CARD_H + 2, 12);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#bffaff';
    ctx.stroke();
  }
  ctx.restore();
}

// A little "?" stand-in used where only a count is shown.
export function cardCountBadge(ctx, n, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, TAU);
  ctx.fillStyle = '#1b1030';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.restore();
  text(ctx, String(n), x, y + 1, { size: 16, weight: 900, color: '#fff', font: SERIF });
}
