// Boot: fit the 1280x800 stage to the window (sharp on high-DPI screens), register the scenes and run the frame
// loop: clock, scene, particles, effects, bloom.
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

const canvas = document.getElementById('stage'), g = canvas.getContext('2d');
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

function step(dt) {
  if (fx.stop > 0) fx.stop -= dt;
  else {
    tick(dt);
    app.scene.update?.(dt);
    updateParticles(dt);
  }
  updateFx(dt);
}

function render() {
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  app.scene.draw(g);
  drawParticles(g);
  drawPops(g);
  drawBanners(g, W);
  bloom(g, canvas, 0.32);
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawScreenFx(g, W, H);
  drawToast(g, W);
  endFrame(canvas);
}

fit();
addEventListener('resize', fit);
bindInput(canvas, W, H);
// Opened with ?shot=..., the repo's dev tools (screenshots, smoke test) drive the frames themselves.
if (location.search.includes('shot=')) window.__frames = { step, render };
else {
  let last = performance.now();
  const frame = (now) => {
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    render();
    requestAnimationFrame(frame);
  };
  app.go('title');
  requestAnimationFrame(frame);
}
