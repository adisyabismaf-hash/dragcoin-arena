// Particle systems: embers for Fire, droplets for Water, leaves for Wind, dust for Earth, sparks for Thunder,
// plus KO shards, confetti, coins, shock rings and twinkles. Seeded, so screenshots repeat exactly.
import { makeRng } from '../core/rng.js';
import { ELEMENT_STYLE } from '../data/elements.js';
import { TAU, rgba, glow, glyph } from './paint.js';

const parts = [];
let rng = makeRng(7);
export const seedParticles = (seed) => { rng = makeRng(seed); parts.length = 0; };
export const clearParticles = () => { parts.length = 0; };

const KIND = { FIRE: 'ember', WATER: 'droplet', WIND: 'leaf', EARTH: 'dust', THUNDER: 'spark' };
const GRAV = { ember: -60, droplet: 520, leaf: 40, dust: -10, spark: 0, shard: 620, confetti: 260, coin: 700, ring: 0, star: 0 };
const CONFETTI = ['#ffd84a', '#ff5a7a', '#5ad1ff', '#7dff8a', '#c07bff', '#ffffff'];

// o: speed, spread (radians around dir), dir, life, size, color, colors
export function burst(kind, x, y, n, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = (o.dir ?? -Math.PI / 2) + (rng.next() - 0.5) * (o.spread ?? TAU);
    const sp = (o.speed ?? 220) * (0.35 + rng.next() * 0.9);
    const life = (o.life ?? 0.9) * (0.6 + rng.next() * 0.6);
    parts.push({
      kind, x: x + (rng.next() - 0.5) * (o.jitter ?? 10), y: y + (rng.next() - 0.5) * (o.jitter ?? 10),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life, size: (o.size ?? 5) * (0.6 + rng.next() * 0.8),
      rot: rng.next() * TAU, vr: (rng.next() - 0.5) * 14, color: o.colors ? rng.pick(o.colors) : o.color ?? '#fff', ph: rng.next() * TAU,
    });
  }
}

export function elementBurst(el, x, y, n = 22, speed = 240) {
  if (!el) { burst('dust', x, y, n, { speed, color: '#d8c8a8' }); return; }
  burst(KIND[el], x, y, n, { speed, color: ELEMENT_STYLE[el].color, size: el === 'WIND' ? 6 : 4.5 });
  burst('star', x, y, Math.ceil(n / 4), { speed: speed * 0.6, color: ELEMENT_STYLE[el].light, size: 7, life: 0.5 });
}

export const shatter = (x, y, colors, n = 34) => {
  burst('shard', x, y, n, { speed: 420, colors, size: 11, life: 1.1, jitter: 50 });
  burst('ring', x, y, 1, { speed: 0, color: colors[0], size: 20, life: 0.6 });
};
export const confetti = (x, y, n = 80) => burst('confetti', x, y, n, { speed: 620, dir: -Math.PI / 2, spread: 1.6, colors: CONFETTI, size: 7, life: 2.6 });
export const coinShower = (x, y, n = 26) => burst('coin', x, y, n, { speed: 520, dir: -Math.PI / 2, spread: 1.3, size: 8, life: 1.8 });
export const ring = (x, y, color, size = 24, life = 0.55) => burst('ring', x, y, 1, { speed: 0, color, size, life });

export function updateParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += dt;
    if (p.age >= p.life) { parts.splice(i, 1); continue; }
    const drag = p.kind === 'leaf' || p.kind === 'confetti' ? 2.2 : p.kind === 'dust' ? 3 : 0.8;
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt * (p.kind === 'confetti' ? 0.5 : 1);
    p.vy += GRAV[p.kind] * dt;
    if (p.kind === 'leaf' || p.kind === 'confetti') p.vx += Math.sin(p.age * 6 + p.ph) * 120 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

export function drawParticles(ctx) {
  ctx.save();
  for (const p of parts) {
    const k = p.age / p.life;
    const fade = k < 0.1 ? k * 10 : 1 - Math.max(0, (k - 0.55) / 0.45);
    const s = p.size;
    ctx.globalCompositeOperation = p.kind === 'ember' || p.kind === 'spark' || p.kind === 'star' || p.kind === 'ring' ? 'lighter' : 'source-over';
    ctx.globalAlpha = fade;
    switch (p.kind) {
      case 'ember':
        glow(ctx, p.x, p.y, s * 3, '#ff7a1a', 0.7);
        ctx.fillStyle = k < 0.4 ? '#fff2b0' : '#ffb04a';
        ctx.fillRect(p.x - s / 3, p.y - s / 3, s / 1.5, s / 1.5);
        break;
      case 'spark':
        ctx.strokeStyle = '#fff6b0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        ctx.stroke();
        glow(ctx, p.x, p.y, s * 2.5, '#ffe14a', 0.6);
        break;
      case 'droplet': glyph(ctx, 'drop', p.x, p.y, s * 0.8, rgba('#bfefff', 0.9)); break;
      case 'leaf':
      case 'confetti':
      case 'shard':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.kind === 'leaf' ? (p.ph > 3 ? '#9cf26a' : '#4fd07a') : p.color;
        ctx.beginPath();
        if (p.kind === 'leaf') ctx.ellipse(0, 0, s * 1.2, s * 0.45, 0, 0, TAU);
        else if (p.kind === 'confetti') ctx.rect(-s / 2, -s / 4 * Math.abs(Math.cos(p.age * 9 + p.ph)) - 1, s, s / 2 * Math.abs(Math.cos(p.age * 9 + p.ph)) + 2);
        else { ctx.moveTo(-s, -s * 0.4); ctx.lineTo(s * 0.8, -s * 0.7); ctx.lineTo(s * 0.2, s * 0.9); }
        ctx.fill();
        if (p.kind === 'shard') { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke(); }
        ctx.restore();
        break;
      case 'dust': glow(ctx, p.x, p.y, s * (2 + k * 4), p.color, 0.45); break;
      case 'coin':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(Math.abs(Math.cos(p.age * 8 + p.ph)) + 0.1, 1);
        ctx.fillStyle = '#f6c453';
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#7a4a06';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fff6c8';
        ctx.fillRect(-s * 0.4, -s * 0.5, s * 0.3, s * 0.6);
        ctx.restore();
        break;
      case 'ring':
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, s + k * s * 5, (s + k * s * 5) * 0.45, 0, 0, TAU);
        ctx.stroke();
        break;
      case 'star':
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const r = j % 2 ? s * 0.25 : s * (1 - k * 0.5);
          ctx.lineTo(p.x + Math.cos((j * Math.PI) / 4) * r, p.y + Math.sin((j * Math.PI) / 4) * r);
        }
        ctx.fill();
        break;
    }
  }
  ctx.restore();
}
