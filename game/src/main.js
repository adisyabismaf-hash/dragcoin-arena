// Boot: fit the 1280x800 stage to the window (sharp on high-DPI screens), register the scenes and run the
// frame loop: clock, scene, particles, effects, bloom. With ?shot=... it stages a screenshot instead.
import { app } from './app.js';
import { tick } from './core/tween.js';
import { bindInput, endFrame } from './core/input.js';
import { W, H } from './gfx/backdrop.js';
import { updateParticles, drawParticles } from './gfx/particles.js';
import { fx, updateFx, drawPops, drawBanners, drawScreenFx, bloom } from './gfx/fx.js';
import { drawToast } from './ui/widgets.js';
import { titleScene } from './ui/title.js';
import { mapScene } from './ui/map.js';
import { battleScene } from './ui/battle.js';
import { resultScene } from './ui/result.js';
import { hallScene } from './ui/hall.js';
import { shopScene } from './ui/shop.js';
import { trainingScene } from './ui/training.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
let ratio = 1;

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
  ratio = s * Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
}

Object.assign(app.scenes, { title: titleScene, map: mapScene, battle: battleScene, result: resultScene, hall: hallScene, shop: shopScene, training: trainingScene });

export function step(dt) {
  if (fx.stop > 0) fx.stop -= dt;
  else {
    tick(dt);
    app.scene.update?.(dt);
    updateParticles(dt);
  }
  updateFx(dt);
}

export function render() {
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  app.scene.draw(ctx);
  drawParticles(ctx);
  drawPops(ctx);
  drawBanners(ctx, W);
  app.overlay?.(ctx);
  bloom(ctx, canvas, 0.38);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawScreenFx(ctx, W, H);
  drawToast(ctx, W);
  endFrame(canvas);
}

fit();
addEventListener('resize', fit);
bindInput(canvas, W, H);
const query = new URLSearchParams(location.search);
if (query.get('shot')) {
  runShot(query.get('shot'), Number(query.get('seed')) || 1, step, render);
} else {
  app.go('title');
  let last = performance.now();
  const frame = (now) => {
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
