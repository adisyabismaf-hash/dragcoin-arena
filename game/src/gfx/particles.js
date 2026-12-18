// Seeded particles: element bursts, KO shards, confetti, coins, rings and twinkles.
import { makeRng } from '../core/rng.js';
import { ELEMENT_STYLE } from '../data/elements.js';
import { TAU, rgba, glow, glyph, circle, fill, stroke } from './paint.js';

const parts = [];
let rng = makeRng(7);
export const seedParticles = (seed) => { rng = makeRng(seed); parts.length = 0; };

const KIND = { FIRE: 'ember', WATER: 'droplet', WIND: 'leaf', EARTH: 'dust', THUNDER: 'spark' };
const GRAV = { ember: -60, droplet: 520, leaf: 40, dust: -10, spark: 0, shard: 620, confetti: 260, coin: 700, ring: 0, star: 0 };
const ADD = new Set(['ember', 'spark', 'star', 'ring']), FLUTTER = new Set(['leaf', 'confetti']);
const CONFETTI = ['#ffd84a', '#ff5a7a', '#5ad1ff', '#7dff8a', '#c07bff', '#ffffff'];

// o: speed, spread (radians around dir), dir, life, size, color, colors, jitter
export function burst(kind, x, y, n, o = {}) {
  const r = () => rng.next(), j = o.jitter ?? 10;
  for (let i = 0; i < n; i++) {
    const a = (o.dir ?? -Math.PI / 2) + (r() - 0.5) * (o.spread ?? TAU), sp = (o.speed ?? 220) * (0.35 + r() * 0.9);
    parts.push({
      kind, x: x + (r() - 0.5) * j, y: y + (r() - 0.5) * j, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0,
      life: (o.life ?? 0.9) * (0.6 + r() * 0.6), size: (o.size ?? 5) * (0.6 + r() * 0.8), rot: r() * TAU, vr: (r() - 0.5) * 14,
      color: o.colors ? rng.pick(o.colors) : o.color ?? '#fff', ph: r() * TAU,
    });
  }
}

export function elementBurst(el, x, y, n = 22, speed = 240) {
  if (!el) return burst('dust', x, y, n, { speed, color: '#d8c8a8' });
  const st = ELEMENT_STYLE[el];
  burst(KIND[el], x, y, n, { speed, color: st.color, size: el === 'WIND' ? 6 : 4.5 });
  burst('star', x, y, Math.ceil(n / 4), { speed: speed * 0.6, color: st.light, size: 7, life: 0.5 });
}

export const shatter = (x, y, colors, n = 34) => {
  burst('shard', x, y, n, { speed: 420, colors, size: 11, life: 1.1, jitter: 50 });
  burst('ring', x, y, 1, { speed: 0, color: colors[0], size: 20, life: 0.6 });
};
export const confetti = (x, y, n = 80) => burst('confetti', x, y, n, { speed: 620, spread: 1.6, colors: CONFETTI, size: 7, life: 2.6 });
export const coinShower = (x, y, n = 26) => burst('coin', x, y, n, { speed: 520, spread: 1.3, size: 8, life: 1.8 });
export const ring = (x, y, color, size = 24, life = 0.55) => burst('ring', x, y, 1, { speed: 0, color, size, life });

export function updateParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i], drag = FLUTTER.has(p.kind) ? 2.2 : p.kind === 'dust' ? 3 : 0.8;
    if ((p.age += dt) >= p.life) { parts.splice(i, 1); continue; }
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt * (p.kind === 'confetti' ? 0.5 : 1);
    p.vy += GRAV[p.kind] * dt;
    if (FLUTTER.has(p.kind)) p.vx += Math.sin(p.age * 6 + p.ph) * 120 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

export function drawParticles(g) {
  g.save();
  for (const p of parts) {
    const k = p.age / p.life, s = p.size, { x, y, kind } = p;
    g.globalCompositeOperation = ADD.has(kind) ? 'lighter' : 'source-over';
    g.globalAlpha = k < 0.1 ? k * 10 : 1 - Math.max(0, (k - 0.55) / 0.45);
    if (kind === 'ember') {
      glow(g, x, y, s * 3, '#ff7a1a', 0.7);
      g.fillStyle = k < 0.4 ? '#fff2b0' : '#ffb04a';
      g.fillRect(x - s / 3, y - s / 3, s / 1.5, s / 1.5);
    } else if (kind === 'spark') {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - p.vx * 0.05, y - p.vy * 0.05);
      stroke(g, '#fff6b0');
      glow(g, x, y, s * 2.5, '#ffe14a', 0.6);
    } else if (kind === 'droplet') glyph(g, 'drop', x, y, s * 0.8, rgba('#bfefff', 0.9));
    else if (kind === 'dust') glow(g, x, y, s * (2 + k * 4), p.color, 0.45);
    else if (kind === 'ring') {
      g.beginPath();
      g.ellipse(x, y, s + k * s * 5, (s + k * s * 5) * 0.45, 0, 0, TAU);
      stroke(g, p.color, 6 * (1 - k) + 1);
    } else if (kind === 'star') {
      g.beginPath();
      for (let j = 0; j < 8; j++) { const r = j % 2 ? s * 0.25 : s * (1 - k * 0.5); g.lineTo(x + Math.cos((j * Math.PI) / 4) * r, y + Math.sin((j * Math.PI) / 4) * r); }
      fill(g, p.color);
    } else {
      const flip = Math.abs(Math.cos(p.age * (kind === 'coin' ? 8 : 9) + p.ph));
      g.save();
      g.translate(x, y);
      if (kind === 'coin') {
        g.scale(flip + 0.1, 1);
        circle(g, 0, 0, s);
        fill(g, '#f6c453');
        stroke(g, '#7a4a06', 1.5);
        g.fillStyle = '#fff6c8';
        g.fillRect(-s * 0.4, -s * 0.5, s * 0.3, s * 0.6);
      } else {
        g.rotate(p.rot);
        g.beginPath();
        if (kind === 'leaf') g.ellipse(0, 0, s * 1.2, s * 0.45, 0, 0, TAU);
        else if (kind === 'confetti') g.rect(-s / 2, (-s / 4) * flip - 1, s, (s / 2) * flip + 2);
        else { g.moveTo(-s, -s * 0.4); g.lineTo(s * 0.8, -s * 0.7); g.lineTo(s * 0.2, s * 0.9); }
        fill(g, kind === 'leaf' ? (p.ph > 3 ? '#9cf26a' : '#4fd07a') : p.color);
        if (kind === 'shard') stroke(g, 'rgba(255,255,255,0.7)', 1);
      }
      g.restore();
    }
  }
  g.restore();
}
