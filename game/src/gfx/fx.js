// Screen feel: seeded particles, shake, flash, hit-stop, damage pops, banners, letterbox bars and bloom.
import { clock, makeRng } from '../core.js';
import { ELEMENT_STYLE } from '../data.js';
import { SERIF, TAU, text, rgba, grad, glow, glyph, circle, fill, stroke } from './paint.js';

// Particles: element bursts, KO shards, confetti, coins, rings and twinkles.
const parts = [], KIND = { FIRE: 'ember', WATER: 'droplet', WIND: 'leaf', EARTH: 'dust', THUNDER: 'spark' };
const GRAV = { ember: -60, droplet: 520, leaf: 40, dust: -10, spark: 0, shard: 620, confetti: 260, coin: 700, ring: 0, star: 0 };
const ADD = new Set(['ember', 'spark', 'star', 'ring']), FLUTTER = new Set(['leaf', 'confetti']), CONFETTI = ['#ffd84a', '#ff5a7a', '#5ad1ff', '#7dff8a', '#c07bff', '#ffffff'];
let rng = makeRng(7);
export const seedParticles = (seed) => { rng = makeRng(seed); parts.length = 0; };

// o: speed, spread (radians around dir), dir, life, size, color, colors, jitter
export function burst(kind, x, y, n, o = {}) {
  const r = () => rng.next(), j = o.jitter ?? 10;
  for (let i = 0; i < n; i++) {
    const a = (o.dir ?? -Math.PI / 2) + (r() - 0.5) * (o.spread ?? TAU), sp = (o.speed ?? 220) * (0.35 + r() * 0.9);
    parts.push({
      kind, x: x + (r() - 0.5) * j, y: y + (r() - 0.5) * j, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: (o.life ?? 0.9) * (0.6 + r() * 0.6),
      size: (o.size ?? 5) * (0.6 + r() * 0.8), rot: r() * TAU, vr: (r() - 0.5) * 14, color: o.colors ? rng.pick(o.colors) : o.color ?? '#fff', ph: r() * TAU,
    });
  }
}
export function elementBurst(el, x, y, n = 22, speed = 240) {
  if (!el) return burst('dust', x, y, n, { speed, color: '#d8c8a8' });
  const st = ELEMENT_STYLE[el];
  burst(KIND[el], x, y, n, { speed, color: st.color, size: el === 'WIND' ? 6 : 4.5 });
  burst('star', x, y, Math.ceil(n / 4), { speed: speed * 0.6, color: st.light, size: 7, life: 0.5 });
}
export const shatter = (x, y, colors, n = 34) => { burst('shard', x, y, n, { speed: 420, colors, size: 11, life: 1.1, jitter: 50 }); burst('ring', x, y, 1, { speed: 0, color: colors[0], size: 20, life: 0.6 }); };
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
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
}
export function drawParticles(g) {
  g.save();
  for (const p of parts) {
    const k = p.age / p.life, s = p.size, { x, y, kind } = p;
    g.globalCompositeOperation = ADD.has(kind) ? 'lighter' : 'source-over';
    g.globalAlpha = k < 0.1 ? k * 10 : 1 - Math.max(0, (k - 0.55) / 0.45);
    if (kind === 'ember') { glow(g, x, y, s * 3, '#ff7a1a', 0.7); g.fillStyle = k < 0.4 ? '#fff2b0' : '#ffb04a'; g.fillRect(x - s / 3, y - s / 3, s / 1.5, s / 1.5); }
    else if (kind === 'spark') { g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.05, y - p.vy * 0.05); stroke(g, '#fff6b0'); glow(g, x, y, s * 2.5, '#ffe14a', 0.6); }
    else if (kind === 'droplet') glyph(g, 'drop', x, y, s * 0.8, rgba('#bfefff', 0.9));
    else if (kind === 'dust') glow(g, x, y, s * (2 + k * 4), p.color, 0.45);
    else if (kind === 'ring') { g.beginPath(); g.ellipse(x, y, s + k * s * 5, (s + k * s * 5) * 0.45, 0, 0, TAU); stroke(g, p.color, 6 * (1 - k) + 1); }
    else if (kind === 'star') {
      g.beginPath();
      for (let j = 0; j < 8; j++) { const r = j % 2 ? s * 0.25 : s * (1 - k * 0.5); g.lineTo(x + Math.cos((j * Math.PI) / 4) * r, y + Math.sin((j * Math.PI) / 4) * r); }
      fill(g, p.color);
    } else {
      const flip = Math.abs(Math.cos(p.age * (kind === 'coin' ? 8 : 9) + p.ph));
      g.save();
      g.translate(x, y);
      if (kind === 'coin') { g.scale(flip + 0.1, 1); circle(g, 0, 0, s); fill(g, '#f6c453'); stroke(g, '#7a4a06', 1.5); g.fillStyle = '#fff6c8'; g.fillRect(-s * 0.4, -s * 0.5, s * 0.3, s * 0.6); }
      else {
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

export const fx = { shake: 0, flash: 0, flashColor: '#ffffff', stop: 0, bars: 0, pops: [], banners: [] };
export const shake = (amount) => { fx.shake = Math.max(fx.shake, amount); };
export const flash = (a, color = '#ffffff') => { fx.flash = Math.max(fx.flash, a); fx.flashColor = color; };
export const hitStop = (sec) => { fx.stop = Math.max(fx.stop, sec); };
// o: color, size, sub (label above), subColor, life.
export const pop = (str, x, y, o = {}) => fx.pops.push({ str, x, y, t0: clock.t, life: o.life ?? (o.sub ? 1.5 : 1.1), color: o.color ?? '#ffffff', size: o.size ?? 40, sub: o.sub ?? '', subColor: o.subColor ?? '#ffe27a' });
export const banner = (str, o = {}) => fx.banners.push({ str, t0: clock.t, life: o.life ?? 1.4, color: o.color ?? '#ffe7a0', sub: o.sub ?? '', size: o.size ?? 64, y: o.y ?? 360, band: o.band ?? true });
export function updateFx(dt) {
  fx.shake = Math.max(0, fx.shake - dt * 60);
  fx.flash = Math.max(0, fx.flash - dt * 3.2);
  fx.pops = fx.pops.filter((p) => clock.t - p.t0 < p.life);
  fx.banners = fx.banners.filter((b) => clock.t - b.t0 < b.life);
}
export const shakeOffset = () => [Math.sin(clock.t * 91) * fx.shake, Math.cos(clock.t * 73) * fx.shake * 0.7];
const BIG = (color, lw, glow) => ({ wt: 900, font: SERIF, lw, sc: '#140818', glow, gc: rgba(color, 0.85) });

export function drawPops(g) {
  for (const p of fx.pops) {
    const k = (clock.t - p.t0) / p.life, s = k < 0.25 ? 1.6 - Math.sin((k / 0.25) * Math.PI) * 0.2 - (k / 0.25) * 0.6 : 1;
    g.save();
    g.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
    g.translate(p.x, p.y - Math.min(1, k * 3) * 36 - Math.max(0, k - 0.5) * 30);
    g.scale(s, s);
    text(g, p.str, 0, 0, p.size, p.color, BIG(p.color, 6, 16));
    if (p.sub) text(g, p.sub, 0, -p.size * 0.78, 19, p.subColor, { wt: 900, lw: 5, sc: '#140818' });
    g.restore();
  }
}
export function drawBanners(g, W) {
  for (const b of fx.banners) {
    const k = (clock.t - b.t0) / b.life, inK = Math.min(1, k / 0.15), s = 1 + (1 - inK) * 0.4;
    g.save();
    g.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
    if (b.band) { const h = (b.size + (b.sub ? 34 : 0) + 30) * inK; g.fillStyle = grad(g, 0, 0, W, 0, ['rgba(10,4,20,0)', 'rgba(10,4,20,0.78)', 'rgba(10,4,20,0)']); g.fillRect(0, b.y - h / 2, W, h); }
    g.translate(W / 2 - (1 - inK) * 120, b.y - (b.sub ? 14 : 0));
    g.scale(s, s);
    text(g, b.str, 0, 0, b.size, b.color, BIG(b.color, 7, 26));
    if (b.sub) text(g, b.sub, 0, b.size * 0.62, 22, '#fff', { lw: 5, sc: '#1a0a06' });
    g.restore();
  }
}
export function drawScreenFx(g, W, H) {
  const bar = 24 * fx.bars;
  g.fillStyle = 'rgba(0,0,0,0.88)';
  if (bar > 0) { g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar); }
  if (fx.flash <= 0) return;
  g.save(); g.globalAlpha = Math.min(1, fx.flash); g.fillStyle = fx.flashColor; g.fillRect(0, 0, W, H); g.restore();
}

// Bloom: shrink, multiply by itself twice (bright-pass), blur, add back.
let small, soft;
const canvasOf = () => Object.assign(document.createElement('canvas'), { width: 320, height: 200 });
export function bloom(g, canvas, strength = 0.5) {
  small ??= canvasOf();
  soft ??= canvasOf();
  const s = small.getContext('2d'), b = soft.getContext('2d');
  s.globalCompositeOperation = 'copy'; s.drawImage(canvas, 0, 0, 320, 200);
  s.globalCompositeOperation = 'multiply'; s.drawImage(small, 0, 0); s.drawImage(small, 0, 0);
  b.globalCompositeOperation = 'copy'; b.filter = 'blur(5px)'; b.drawImage(small, 0, 0); b.filter = 'none';
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = strength;
  g.drawImage(soft, 0, 0, canvas.width, canvas.height);
  g.restore();
}
