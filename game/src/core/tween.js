// Game clock, easing, tweens and waits. Everything animates on clock.t, so the screenshot mode can step it in
// fixed frames and get the same picture every run.
export const ease = {
  lin: (t) => t,
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  elastic: (t) => (t <= 0 || t >= 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * 2.0944) + 1),
};

export const clock = { t: 0, frame: 0 };
const timers = [];
const tweens = [];

export const wait = (sec) => new Promise((done) => timers.push({ at: clock.t + sec, done }));

// fn(eased, raw) runs every frame until done; resolves when it finishes.
export const tween = (dur, fn, e = ease.out) => new Promise((done) => {
  const tw = { t0: clock.t, dur, fn, e, done };
  tweens.push(tw);
  fn(e(0), 0);
});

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
