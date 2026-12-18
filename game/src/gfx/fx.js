// Screen feel: camera shake, flash, hit-stop, bouncing damage numbers and labels, centre banners, letterbox
// bars for the side-switch moment, and the bloom pass that makes light bleed.
import { clock } from '../core/tween.js';
import { SERIF, text, rgba, grad } from './paint.js';

export const fx = { shake: 0, flash: 0, flashColor: '#ffffff', stop: 0, bars: 0, pops: [], banners: [] };
export const shake = (amount) => { fx.shake = Math.max(fx.shake, amount); };
export const flash = (a, color = '#ffffff') => { fx.flash = Math.max(fx.flash, a); fx.flashColor = color; };
export const hitStop = (sec) => { fx.stop = Math.max(fx.stop, sec); };
export const clearFx = () => { fx.pops.length = fx.banners.length = 0; fx.shake = fx.flash = fx.stop = fx.bars = 0; };

// A number or word that pops, bounces and drifts up. o: color, size, sub (small label above it), subColor, life.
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
    const k = (clock.t - p.t0) / p.life;
    const s = k < 0.25 ? 1.6 - Math.sin((k / 0.25) * Math.PI) * 0.2 - (k / 0.25) * 0.6 : 1;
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
    if (b.band) {
      const h = (b.size + (b.sub ? 34 : 0) + 30) * inK;
      g.fillStyle = grad(g, 0, 0, W, 0, ['rgba(10,4,20,0)', 'rgba(10,4,20,0.78)', 'rgba(10,4,20,0)']);
      g.fillRect(0, b.y - h / 2, W, h);
    }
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
  g.save();
  g.globalAlpha = Math.min(1, fx.flash);
  g.fillStyle = fx.flashColor;
  g.fillRect(0, 0, W, H);
  g.restore();
}

// Bloom: shrink the frame, multiply it by itself twice (a soft bright-pass), blur it, and add it back.
let small, soft;
const canvasOf = () => Object.assign(document.createElement('canvas'), { width: 320, height: 200 });
export function bloom(g, canvas, strength = 0.5) {
  small ??= canvasOf();
  soft ??= canvasOf();
  const s = small.getContext('2d'), b = soft.getContext('2d');
  s.globalCompositeOperation = 'copy';
  s.drawImage(canvas, 0, 0, 320, 200);
  s.globalCompositeOperation = 'multiply';
  s.drawImage(small, 0, 0);
  s.drawImage(small, 0, 0);
  b.globalCompositeOperation = 'copy';
  b.filter = 'blur(5px)';
  b.drawImage(small, 0, 0);
  b.filter = 'none';
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = strength;
  g.drawImage(soft, 0, 0, canvas.width, canvas.height);
  g.restore();
}
