// Pointer and keys in 1280x800 space. Immediate-mode buttons: scenes register hit zones while drawing.
export const pointer = { x: -999, y: -999, down: false };
const pressed = new Set();
let building = [], live = [];

export const over = (x, y, w, h) => pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
export const zone = (x, y, w, h, fn) => { building.push({ x, y, w, h, fn }); };
const hit = () => live.findLast((z) => over(z.x, z.y, z.w, z.h));

export function endFrame(canvas) {
  live = building;
  building = [];
  canvas.style.cursor = hit() ? 'pointer' : 'default';
}

export function bindInput(canvas, W, H) {
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) * W) / r.width;
    pointer.y = ((e.clientY - r.top) * H) / r.height;
  };
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', (e) => { at(e); pointer.down = true; });
  canvas.addEventListener('pointerup', (e) => {
    at(e);
    pointer.down = false;
    const z = hit();
    if (z) z.fn();
    else pressed.add('click-empty');
  });
  canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });
  addEventListener('keydown', (e) => pressed.add(e.key));
}

export const took = (key) => pressed.delete(key);
