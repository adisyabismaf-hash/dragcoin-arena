// Shared state: the trainer's profile, the scene on screen, and the switch between scenes.
export const app = {
  p: null,
  scenes: {},
  scene: null,
  go(name, arg) {
    this.scene = this.scenes[name];
    this.scene.enter?.(arg);
  },
};
