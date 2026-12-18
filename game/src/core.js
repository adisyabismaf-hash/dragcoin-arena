// Core: shared app state and scene switch, seeded randomness, the game clock and tweens, pointer and keys, and saves.

// Shared state: the trainer's profile, the scene on screen, and the switch between scenes.
export const app = { p: null, scenes: {}, scene: null, go(name, arg) { this.scene = this.scenes[name]; this.scene.enter?.(arg); } };

// Seeded randomness (mulberry32): every battle, gacha pull and screenshot replays the same from the same seed.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    let t = (s = (s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      return list;
    },
    get state() { return s; },
  };
}
export function hashString(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

// Game clock, easing, tweens and waits: everything animates on clock.t.
export const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};
export const clock = { t: 0, frame: 0 };
const timers = [], tweens = [];
export const wait = (sec) => new Promise((done) => timers.push({ at: clock.t + sec, done }));
export const tween = (dur, fn, e = ease.out) => new Promise((done) => { tweens.push({ t0: clock.t, dur, fn, e, done }); fn(e(0), 0); });
export function tick(dt) {
  clock.t += dt;
  clock.frame++;
  for (const tw of tweens.slice()) {
    const k = Math.min(1, (clock.t - tw.t0) / tw.dur);
    tw.fn(tw.e(k), k);
    if (k >= 1) { tweens.splice(tweens.indexOf(tw), 1); tw.done(); }
  }
  for (const w of timers.slice()) if (clock.t >= w.at) { timers.splice(timers.indexOf(w), 1); w.done(); }
}

// Pointer and keys in 1280x800 space. Immediate-mode buttons: scenes register hit zones while drawing, and a click
// goes to the topmost zone of the last finished frame.
export const pointer = { x: -999, y: -999, down: false };
const pressed = new Set();
let building = [], live = [];
export const over = (x, y, w, h) => pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
export const zone = (x, y, w, h, fn) => { building.push({ x, y, w, h, fn }); };
const hit = () => live.findLast((z) => over(z.x, z.y, z.w, z.h));
export function endFrame(canvas) { live = building; building = []; canvas.style.cursor = hit() ? 'pointer' : 'default'; }
export function bindInput(canvas, W, H) {
  const at = (e) => { const r = canvas.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) * W) / r.width; pointer.y = ((e.clientY - r.top) * H) / r.height; };
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', (e) => { at(e); pointer.down = true; });
  canvas.addEventListener('pointerup', (e) => { at(e); pointer.down = false; const z = hit(); if (z) z.fn(); else pressed.add('click-empty'); });
  canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });
  addEventListener('keydown', (e) => pressed.add(e.key));
}
export const took = (key) => pressed.delete(key);

// Saves: three slots plus an autosave in localStorage, and .json export/import. Nothing leaves the machine; with
// storage switched off every slot reads as empty.
const KEY = 'dragcoin-arena/';
export const SLOTS = ['auto', '1', '2', '3'];
const isProfile = (p) => !!p && p.v === 1 && Array.isArray(p.cards) && Array.isArray(p.deck) && Number.isFinite(p.level);
const parse = (raw) => { try { return JSON.parse(raw); } catch { return null; } };
export function writeSlot(slot, p) {
  try { localStorage.setItem(KEY + slot, JSON.stringify({ at: new Date().toISOString().slice(0, 16).replace('T', ' '), p })); return true; } catch { return false; }
}
const readRaw = (slot) => { try { const r = parse(localStorage.getItem(KEY + slot)); return r && isProfile(r.p) ? r : null; } catch { return null; } };
export const readSlot = (slot) => readRaw(slot)?.p ?? null;
export const slotInfo = (slot) => { const r = readRaw(slot); return r && { at: r.at, level: r.p.level, coins: r.p.coins, badges: Object.keys(r.p.stars).length }; };
export const latestSlot = () => SLOTS.filter(slotInfo).sort((a, b) => (slotInfo(b).at > slotInfo(a).at ? 1 : -1))[0] ?? null;
export function exportFile(p) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' })), download: `dragcoin-arena-lv${p.level}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const importFile = () => new Promise((resolve) => {
  const input = document.getElementById('import-file');
  input.onchange = () => {
    const file = input.files[0], reader = new FileReader();
    input.value = '';
    if (!file) return resolve(null);
    reader.onload = () => { const p = parse(reader.result); resolve(isProfile(p) ? p : null); };
    reader.readAsText(file);
  };
  input.click();
});
