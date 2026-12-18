// Monster rigs built from Bezier parts (body, head, legs, tail, wings), each with a gradient, a dark outline,
// a rim light in its element's colour and a gloss highlight. They breathe and blink, wind up, lunge, recoil and
// flash white when hit, and wear their element: flame tips, falling drops, leaves, rock plates, sparks.
// Six body plans and per-monster looks give each of the 100 its own silhouette.
import { ELEMENT_STYLE } from '../data/elements.js';
import { TAU, shade, mix, rgba, smoothPath, glow, glyph, grad, circle, fill, stroke } from './paint.js';

const INK = 'rgba(14,7,24,0.92)';
const NO_RIM = { rim: false };
const TIER_SIZE = { R: 0.84, SR: 0.97, SSR: 1.1, L: 1.24 };
const IRIS = { WATER: '#ffcf3a', FIRE: '#ffe14a', WIND: '#ff8a3a', EARTH: '#58e6ff', THUNDER: '#ff4f8f' };
const HORN = { WATER: '#e8fbff', FIRE: '#2a1410', WIND: '#f4ffe0', EARTH: '#efe2c2', THUNDER: '#fff4b8' };

const ell = (cx, cy, rx, ry, n = 10, wob = 0, ph = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU, w = 1 + Math.sin(a * 3 + ph) * wob;
  return [cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w];
});

// n points along a Catmull-Rom spline through the control points.
function along(ctrl, n) {
  const m = ctrl.length;
  return Array.from({ length: n }, (_, i) => {
    const f = (i / (n - 1)) * (m - 1), k = Math.min(m - 2, Math.floor(f)), u = f - k;
    const [p0, p1, p2, p3] = [ctrl[Math.max(0, k - 1)], ctrl[k], ctrl[k + 1], ctrl[Math.min(m - 1, k + 2)]];
    const cr = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u * u * u);
    return [cr(0), cr(1)];
  });
}

// The outline of a limb or tail drawn along a centreline, radius r(u) from u = 0 to 1.
function tube(pts, r) {
  const left = [], right = [], n = pts.length - 1;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, w = r(i / n);
    left.push([p[0] - dy * w, p[1] + dx * w]);
    right.unshift([p[0] + dy * w, p[1] - dx * w]);
  });
  return [...left, ...right];
}

// One body part: gradient fill, a rim light (stroke clipped inside, offset away from the light), dark outline.
function part(g, k, pts, color, y0, y1, o = {}) {
  const path = () => { g.beginPath(); smoothPath(g, pts); };
  path();
  if (k.white) return fill(g, `rgba(255,255,255,${k.white})`);
  g.globalAlpha = k.alpha * (o.alpha ?? 1);
  fill(g, grad(g, 0, y0, 0, y1, [shade(color, 0.32), color, shade(color, -0.52)]));
  if (o.rim !== false) {
    g.save();
    g.clip();
    g.translate(-k.rw * 0.55, k.rw * 0.5);
    path();
    g.globalCompositeOperation = 'lighter';
    stroke(g, rgba(k.rim, 0.55), k.rw);
    g.restore();
    path();
  }
  g.lineJoin = 'round';
  stroke(g, INK, k.ow);
  g.globalAlpha = k.alpha;
}

function gloss(g, k, x, y, rx, ry, a = 0.5) {
  if (k.white) return;
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  glow(g, 0, 0, rx, '#ffffff', a);
  g.restore();
}

function eye(g, k, x, y, r, slit) {
  if (k.white) return;
  g.save();
  g.translate(x, y);
  g.beginPath();
  if (slit) {
    g.ellipse(0, 0, r * 1.3, r * 0.45, -0.15, 0, TAU);
    g.shadowColor = k.el.color;
    g.shadowBlur = 10;
    fill(g, k.el.light);
    return g.restore();
  }
  g.scale(1, Math.max(0.1, 1 - k.blink));
  g.ellipse(0, 0, r, r * 0.92, 0, 0, TAU);
  fill(g, '#fffaf0');
  stroke(g, INK, r * 0.28);
  circle(g, r * 0.22, r * 0.04, r * 0.64);
  fill(g, k.iris);
  g.beginPath();
  g.ellipse(r * 0.3, r * 0.04, r * 0.24, r * 0.42, 0, 0, TAU);
  fill(g, '#0a0612');
  circle(g, -r * 0.05, -r * 0.32, r * 0.24);
  fill(g, '#fff');
  g.restore();
  g.beginPath();
  g.moveTo(x - r * 1.2, y - r * 1.15);
  g.lineTo(x + r * 1.1, y - r * 0.7);
  g.lineCap = 'round';
  stroke(g, INK, r * 0.45);
}

function horns(g, k, x, y, count, len = 16) {
  for (let i = 0; i < count; i++) {
    const ox = x - i * 6, oy = y + i * 2;
    part(g, k, tube(along([[ox, oy], [ox - len * 0.35, oy - len * 0.7], [ox - len, oy - len * 0.95]], 6), (u) => 3.6 * (1 - u) + 0.4), HORN[k.sp.el], oy - len, oy, NO_RIM);
  }
}

function spikes(g, k, from, to, count, h = 9) {
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count, x = from[0] + (to[0] - from[0]) * u, y = from[1] + (to[1] - from[1]) * u;
    part(g, k, [[x - 5, y + 2], [x - 1, y - h], [x + 4, y + 2]], k.accent, y - h, y + 2, NO_RIM);
  }
}

// The element worn on top of the body: a flame tip, a falling drop, a leaf, a rock plate or a crackling spark.
function elementMark(g, k, x, y, s) {
  if (k.white) return;
  const t = k.t, id = k.sp.id;
  switch (k.sp.el) {
    case 'FIRE': {
      const f = 1 + Math.sin(t * 13 + id) * 0.1;
      glow(g, x, y - s * 0.4, s * 2.6, '#ff6a1a', 0.45);
      glyph(g, 'flame', x, y - s * 0.55, s * f, '#ff7a22');
      return glyph(g, 'flame', x, y - s * 0.32, s * 0.55 * f, '#ffe78c');
    }
    case 'THUNDER': {
      const ph = Math.floor(t * 12);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.beginPath();
      for (let i = 0; i < 4; i++) g.lineTo(x + Math.sin(ph * 7 + i * 3) * s * 0.6, y - i * s * 0.45);
      stroke(g, 'rgba(255,240,150,0.9)', 1.6);
      g.restore();
      return glow(g, x, y - s * 0.6, s * 1.8, '#ffe14a', 0.5);
    }
    case 'WATER': {
      const d = (t * 0.8 + id * 0.13) % 1;
      return glyph(g, 'drop', x, y + d * s * 1.4, s * 0.35, rgba('#bff0ff', 1 - d));
    }
    case 'WIND':
      g.save();
      g.translate(x, y);
      g.rotate(Math.sin(t * 2.4 + id) * 0.35);
      part(g, k, [[0, 0], [s * 0.5, -s * 0.5], [0, -s * 1.3], [-s * 0.5, -s * 0.5]], '#9cf26a', -s, 0, NO_RIM);
      return g.restore();
    default:
      part(g, k, [[x - s * 0.6, y], [x - s * 0.3, y - s * 0.9], [x + s * 0.4, y - s * 1.1], [x + s * 0.7, y - s * 0.1]], '#8a6a4a', y - s, y, NO_RIM);
  }
}

function legPair(g, k, hip, foot, color, r = 6.5) {
  part(g, k, tube(along([hip, [(hip[0] + foot[0]) / 2 + 3, (hip[1] + foot[1]) / 2], foot], 6), (u) => r * (1 - u * 0.3)), color, hip[1], foot[1]);
  part(g, k, ell(foot[0] + 3, foot[1] - 2, r * 1.15, r * 0.55, 8), shade(color, -0.1), foot[1] - 6, foot[1]);
}

function wing(g, k, [sx, sy], flap, len = 1) {
  g.save();
  g.translate(sx, sy);
  g.rotate(-0.2 + flap);
  g.scale(len, len);
  part(g, k, [[0, 0], [-6, -38], [-36, -50], [-30, -32], [-44, -30], [-30, -16], [-36, -6], [-14, -4]], mix(k.body, k.el.light, 0.25), -50, 0, { alpha: 0.95 });
  g.restore();
}

function featherFan(g, k, [sx, sy], flap, count, len, color) {
  g.save();
  g.translate(sx, sy);
  g.rotate(flap);
  for (let i = count - 1; i >= 0; i--) {
    const a = -2.2 + i * 0.32, tx = Math.cos(a) * len, ty = Math.sin(a) * len * 0.8;
    part(g, k, [[0, 0], [tx * 0.55 - 5, ty * 0.55 - 4], [tx, ty], [tx * 0.55 + 5, ty * 0.55 + 4]], shade(color, -i * 0.06), -len, 0);
  }
  g.restore();
}

// Body plans, drawn back to front in a 100-unit-tall frame with the feet at y = 0, facing right.
const PLANS = {
  drake(g, k) {
    const sw = Math.sin(k.t * 2.1) * 6;
    const tail = along([[-24, -34], [-50, -30 + sw * 0.4], [-70, -42 + sw], [-82, -62 + sw]], 10);
    part(g, k, tube(tail, (u) => 10 * (1 - u) + 1.8), k.body, -70, -20);
    elementMark(g, k, tail[9][0], tail[9][1], 8);
    legPair(g, k, [-20, -26], [-24, -1], k.dark);
    legPair(g, k, [14, -28], [18, -1], k.dark);
    if (k.wings) wing(g, k, [0, -48], Math.sin(k.t * 3) * 0.18, 1.05);
    part(g, k, ell(-4, -35, 31, 19, 12), k.body, -54, -16);
    part(g, k, ell(0, -26, 20, 8, 10), k.belly, -34, -18, NO_RIM);
    spikes(g, k, [-24, -50], [8, -54], k.look.spikes + 1);
    legPair(g, k, [-16, -24], [-12, 0], k.body, 7);
    legPair(g, k, [18, -26], [24, 0], k.body, 7);
    part(g, k, tube(along([[10, -40], [22, -56], [30, -68]], 6), (u) => 11 - u * 3), k.body, -70, -36);
    part(g, k, [[22, -74], [28, -86], [42, -88], [53, -82], [62, -73], [59, -65], [46, -62], [30, -63]], k.body, -88, -60);
    horns(g, k, 33, -84, k.horns);
    gloss(g, k, 36, -81, 10, 5);
    gloss(g, k, -12, -46, 18, 7, 0.35);
    eye(g, k, 44, -76, 4.4);
  },
  serpent(g, k) {
    const ctrl = [[-64, -6], [-40, -3], [-14, -8], [12, -14], [25, -32], [20, -52], [12, -64], [18, -76]];
    const spine = along(ctrl.map(([x, y], i) => [x + Math.sin(k.t * 1.8 + i * 0.7) * i * 0.7, y]), 22);
    const r = (u) => (u < 0.5 ? 2 + u * 20 : 12 - (u - 0.5) * 6);
    if (k.sp.el !== 'EARTH') {
      const fin = spine.slice(12, 20);
      part(g, k, [...fin.map(([x, y]) => [x - 12, y]), ...fin.reverse().map(([x, y], i) => [x - 22 - Math.sin(i + k.t * 3) * 3, y + 2])], k.accent, -70, -20, { alpha: 0.85, rim: false });
    }
    part(g, k, tube(spine, r), k.body, -80, 0);
    if (!k.white) for (let i = 3; i < 19; i += 2) {
      const [x, y] = spine[i], w = r(i / 21);
      g.beginPath();
      g.ellipse(x + 2, y + 2, w * 0.5, w * 0.3, 0, 0, TAU);
      fill(g, rgba(k.el.light, 0.35));
    }
    elementMark(g, k, spine[0][0], spine[0][1] - 2, 6);
    const [hx, hy] = spine[21];
    part(g, k, [[hx - 10, hy - 2], [hx - 6, hy - 13], [hx + 8, hy - 15], [hx + 22, hy - 8], [hx + 27, hy + 1], [hx + 17, hy + 5], [hx, hy + 6]], k.body, hy - 15, hy + 6);
    horns(g, k, hx + 2, hy - 10, Math.min(k.horns, 2), 13);
    gloss(g, k, hx + 6, hy - 8, 9, 4);
    eye(g, k, hx + 12, hy - 4, 4);
  },
  avian(g, k) {
    const flap = Math.sin(k.t * 4.2) * 0.32;
    legPair(g, k, [-6, -24], [-9, -1], '#e0a040', 2.6);
    legPair(g, k, [7, -24], [8, -1], '#e0a040', 2.6);
    featherFan(g, k, [-22, -36], Math.sin(k.t * 2) * 0.08 + 0.15, 4, 30, k.dark);
    featherFan(g, k, [-2, -50], flap - 0.25, 4, 36, shade(k.body, -0.2));
    part(g, k, ell(-3, -40, 23, 19, 12), k.body, -60, -20);
    part(g, k, ell(2, -34, 14, 11, 10), k.belly, -45, -22, NO_RIM);
    part(g, k, ell(15, -62, 13, 12, 10), k.body, -76, -50);
    part(g, k, [[24, -66], [42, -62], [25, -56]], '#ffc64a', -66, -56, NO_RIM);
    for (let i = 0; i < 2 + (k.horns > 1); i++) part(g, k, [[8 + i * 3, -70], [-4 + i * 5, -86 - i * 3], [14 + i * 3, -73]], k.accent, -88, -70, NO_RIM);
    gloss(g, k, 10, -68, 8, 4);
    eye(g, k, 19, -65, 3.8);
    featherFan(g, k, [-6, -46], flap, 4, 34, mix(k.body, k.el.light, 0.2));
    elementMark(g, k, -30, -22, 6);
  },
  blob(g, k) {
    const sq = Math.sin(k.t * 3.1 + k.sp.id) * 0.04, n = k.look.eyes;
    part(g, k, ell(0, -28, 32 * (1 + sq), 28 * (1 - sq), 14, 0.04, k.t * 2.5).map(([x, y]) => [x, Math.min(y, -1)]), k.body, -58, 0);
    gloss(g, k, -12, -42, 14, 8, 0.7);
    gloss(g, k, 14, -16, 8, 4, 0.25);
    for (let i = 0; i < n; i++) eye(g, k, -8 + i * (22 / Math.max(1, n - 1)) - (n === 3 ? 2 : 0), -32 - (n === 3 && i === 1 ? 7 : 0), n === 3 ? 4 : 5.2);
    if (!k.white) { g.beginPath(); g.arc(4, -20, 5, 0.2, Math.PI - 0.2); stroke(g, INK); }
    elementMark(g, k, 2, -56, 9);
  },
  golem(g, k) {
    const stone = mix(k.body, '#6b6070', 0.35), dim = shade(stone, -0.25);
    part(g, k, ell(-24, -52, 9, 9, 8), dim, -62, -42);
    part(g, k, tube(along([[-24, -50], [-32, -32], [-30, -16]], 5), () => 7), dim, -50, -14);
    part(g, k, ell(-30, -14, 10, 9, 9), shade(stone, -0.3), -24, -4);
    part(g, k, ell(-13, -10, 10, 10, 8), shade(stone, -0.1), -20, 0);
    part(g, k, ell(13, -10, 10, 10, 8), stone, -20, 0);
    part(g, k, [[-26, -24], [-30, -50], [-16, -66], [16, -66], [30, -50], [26, -24], [0, -16]], stone, -66, -16);
    for (let i = 0; i < 2 + Math.min(2, k.horns); i++) {
      const x = -20 + i * 13, y = -62 - (i % 2) * 4;
      part(g, k, [[x - 5, y + 4], [x - 1, y - 14 - i * 2], [x + 5, y + 4]], k.el.color, y - 16, y + 4, { alpha: 0.95 });
      if (!k.white) glow(g, x, y - 6, 14, k.el.color, 0.35);
    }
    part(g, k, ell(6, -72, 12, 10, 9), shade(stone, 0.05), -82, -62);
    eye(g, k, 10, -73, 3.2, true);
    if (!k.white) {
      g.beginPath();
      [[-8, -58], [-2, -48], [-9, -38], [-3, -28]].forEach(([x, y]) => g.lineTo(x, y));
      stroke(g, rgba(k.el.color, 0.8), 1.6);
    }
    gloss(g, k, -10, -56, 14, 6, 0.3);
    part(g, k, ell(24, -52, 10, 10, 8), stone, -62, -42);
    part(g, k, tube(along([[24, -50], [34, -34], [34, -18]], 5), () => 7.5), stone, -50, -14);
    part(g, k, ell(35, -15, 11, 10, 9), shade(stone, 0.05), -26, -4);
    elementMark(g, k, 24, -60, 6);
  },
  beast(g, k) {
    const sw = Math.sin(k.t * 2.6 + k.sp.id) * 7;
    const tail = along([[-24, -36], [-44, -44 + sw * 0.3], [-52, -62 + sw], [-46, -76 + sw]], 9);
    part(g, k, tube(tail, (u) => 7 + Math.sin(u * Math.PI) * 5), k.body, -78, -30);
    elementMark(g, k, tail[8][0], tail[8][1], 7);
    legPair(g, k, [-18, -24], [-20, -1], k.dark, 5.5);
    legPair(g, k, [12, -24], [16, -1], k.dark, 5.5);
    part(g, k, ell(-4, -32, 27, 14, 12), k.body, -46, -18);
    part(g, k, ell(-2, -24, 17, 6, 10), k.belly, -30, -18, NO_RIM);
    legPair(g, k, [-14, -22], [-10, 0], k.body, 6);
    legPair(g, k, [16, -22], [22, 0], k.body, 6);
    if (k.look.pattern !== 1 || k.sp.tier !== 'R') part(g, k, ell(18, -46, 15, 16, 12, 0.16, 1.4), k.accent, -62, -30);
    part(g, k, [[19, -66], [21, -86], [30, -70]], k.body, -86, -66);
    part(g, k, [[29, -68], [35, -88], [38, -68]], k.body, -88, -66);
    part(g, k, [[16, -62], [22, -72], [34, -72], [44, -64], [52, -58], [48, -51], [34, -48], [20, -50]], k.body, -72, -48);
    horns(g, k, 28, -70, Math.max(0, k.horns - 1), 12);
    gloss(g, k, 30, -64, 9, 4);
    gloss(g, k, -12, -40, 14, 5, 0.3);
    eye(g, k, 35, -62, 3.8);
    if (!k.white) { circle(g, 51, -57, 2); fill(g, INK); }
  },
};

function kit(sp, t, st) {
  const el = ELEMENT_STYLE[sp.el], h = sp.look.hue, blink = (t + sp.id * 0.37) % 4.3;
  const body = h > 0 ? mix(el.color, el.deep, 0.15 + h * 0.35) : mix(el.color, el.light, -h * 0.22);
  return {
    sp, t, el, look: sp.look, body, dark: shade(body, -0.32), belly: mix(el.light, body, 0.3),
    accent: sp.tier === 'L' ? '#ffd86a' : sp.tier === 'SSR' ? '#d9a0ff' : mix(el.light, el.color, 0.4),
    rim: el.light, iris: IRIS[sp.el], blink: blink < 0.14 ? Math.sin((blink / 0.14) * Math.PI) : 0,
    horns: sp.look.horns + ({ SSR: 1, L: 2 }[sp.tier] ?? 0),
    wings: sp.look.wings || sp.tier === 'L', white: 0, alpha: st.alpha ?? 1, ow: 2.3, rw: 5,
  };
}

export const creatureHeight = (sp) => 96 * TIER_SIZE[sp.tier];

// st: t (seconds), face (1 right, -1 left), lean (-1 wind-up .. 1 lunge), flash (0..1 white), alpha, gray, noShadow
export function drawCreature(g, sp, x, y, scale, st = {}) {
  const t = st.t ?? 0, face = st.face ?? 1, lean = st.lean ?? 0, k = kit(sp, t, st), br = Math.sin(t * 2.3 + sp.id);
  const size = TIER_SIZE[sp.tier] * (0.95 + sp.look.size * 0.1) * scale;
  g.save();
  g.translate(x, y);
  if (st.gray) g.filter = 'grayscale(1) brightness(0.72)';
  if (!st.noShadow) {
    g.save();
    g.scale(1, 0.24);
    glow(g, 0, 0, 50 * size, '#000000', 0.6 * k.alpha);
    g.restore();
  }
  if ((sp.tier === 'L' || sp.tier === 'SSR') && !st.gray) glow(g, 0, -48 * size, 78 * size, sp.tier === 'L' ? '#ffcf4a' : '#b25cff', (0.28 + Math.sin(t * 2) * 0.08) * k.alpha);
  g.translate(lean * 16 * size * face, 0);
  g.scale(face * size, size);
  g.rotate(lean * 0.1);
  g.scale(1 - br * 0.012, 1 + br * 0.018);
  g.globalAlpha = k.alpha;
  PLANS[sp.body](g, k);
  if (sp.tier === 'L' && !st.gray) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.beginPath();
    g.ellipse(10, -108 + Math.sin(t * 2) * 2, 20, 5, 0, 0, TAU);
    stroke(g, rgba('#ffe58a', 0.8), 2.2);
    g.restore();
  }
  if (st.flash > 0) {
    k.white = st.flash;
    PLANS[sp.body](g, k);
  }
  g.restore();
}
