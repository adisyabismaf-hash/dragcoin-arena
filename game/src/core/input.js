// Pointer and keys in the 1280x800 logical space. Buttons are immediate-mode: a scene registers hit zones
// while it draws, and a click goes to the topmost zone of the last finished frame.
export const pointer = { x: -999, y: -999, down: false };
export const keys = { pressed: new Set() };
let building = [];
let live = [];

export const over = (x, y, w, h) => pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
export const zone = (x, y, w, h, fn) => { building.push({ x, y, w, h, fn }); };

export function endFrame(canvas) {
  live = building;
  building = [];
  canvas.style.cursor = live.some((z) => over(z.x, z.y, z.w, z.h)) ? 'pointer' : 'default';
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
    for (let i = live.length - 1; i >= 0; i--) {
      const z = live[i];
      if (over(z.x, z.y, z.w, z.h)) { z.fn(); return; }
    }
    keys.pressed.add('click-empty');
  });
  canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });
  window.addEventListener('keydown', (e) => keys.pressed.add(e.key));
}

// A key press is consumed once.
export const took = (key) => keys.pressed.delete(key);
export const clearKeys = () => keys.pressed.clear();
