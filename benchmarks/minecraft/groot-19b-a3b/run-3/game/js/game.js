// game.js - Minecraft game loop, player movement, and interaction

import { World, generateTerrain } from './world.js';
import { MinecraftRenderer } from './renderer.js';
import { MinecraftSounds } from './sounds.js';

export class MinecraftGame {
  constructor(container) {
    this.container = container;
    this.WORLD_W = 256;
    this.WORLD_D = 256;
    this.WORLD_H = 128;

    this.world = new World(this.WORLD_W, this.WORLD_D, this.WORLD_H);
    generateTerrain(this.world);

    this.renderer = new MinecraftRenderer(container);
    this.sounds = new MinecraftSounds();

    // Player state
    this.px = Math.floor(this.WORLD_W / 2);
    this.pz = Math.floor(this.WORLD_D / 2);
    this.py = this.terrainHeight(this.px, this.pz);
    this.angle = 0; // radians, facing +z default

    this.keys = {};
    this.lastMoveTime = 0;
    this.dayFraction = 0.25;

    this.radius = 20; // render radius

    this.setupKeys();
    this.buildInitial();
    this.loop();
  }

  terrainHeight(x, z) {
    // find top block at (x,z)
    for (let y = this.WORLD_H - 1; y >= 0; y--) {
      if (this.world.get(x, y, z) !== 0) return y;
    }
    return 0;
  }

  setupKeys() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.key] = true;
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key] = false;
    });
    // Mouse look
    let dragging = false, lastX = 0, lastY = 0;
    this.container.addEventListener('mousedown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
    window.addEventListener('mouseup', () => dragging = false);
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      this.angle += (e.clientX - lastX) * 0.005;
      lastX = e.clientX; lastY = e.clientY;
    });
    this.container.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  buildInitial() {
    const th = this.terrainHeight(this.px, this.pz);
    this.py = th;
    this.renderer.setPlayerPosition(this.px, this.py, this.pz);
    this.renderer.setPlayerOrientation(this.angle);
    this.renderer.buildWorld(this.world, this.px, this.pz, this.radius);
    this.sounds.start();
  }

  updatePlayer(dt) {
    const speed = 6 * dt; // blocks per second-ish
    let forward = 0, side = 0;

    // w/s or ArrowUp/Down: forward/back
    if (this.keys['w'] || this.keys['W'] || this.keys['ArrowUp']) forward += 1;
    if (this.keys['s'] || this.keys['S'] || this.keys['ArrowDown']) forward -= 1;
    // a/d: side left/right
    if (this.keys['a'] || this.keys['A']) side -= 1;
    if (this.keys['d'] || this.keys['D']) side += 1;

    // ArrowLeft/Right: rotate
    if (this.keys['ArrowLeft']) this.angle -= 0.06;
    if (this.keys['ArrowRight']) this.angle += 0.06;

    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);

    const mvx = (forward * cos - side * sin);
    const mvz = (forward * sin + side * cos);

    let npx = this.px, npz = this.pz;
    if (Math.abs(mvx) > Math.abs(mvz)) {
      npx += Math.sign(mvx) * Math.min(Math.abs(mvx * speed * 8), 1);
    } else {
      npz += Math.sign(mvz) * Math.min(Math.abs(mvz * speed * 8), 1);
    }

    npx = Math.max(1, Math.min(this.WORLD_W - 2, Math.round(npx)));
    npz = Math.max(1, Math.min(this.WORLD_D - 2, Math.round(npz)));

    const moved = (npx !== this.px || npz !== this.pz);
    if (moved) {
      const now = performance.now();
      if (now - this.lastMoveTime > 120) {
        this.sounds.playWalk();
        this.lastMoveTime = now;
      }
      this.px = npx;
      this.pz = npz;
      this.py = this.terrainHeight(this.px, this.pz);
    }

    this.renderer.setPlayerPosition(this.px, this.py, this.pz);
    this.renderer.setPlayerOrientation(this.angle);

    // Rebuild world if moved more than 1 block
    if (moved) {
      this.renderer.buildWorld(this.world, this.px, this.pz, this.radius);
    }
  }

  updateDayNight(dt) {
    this.dayFraction = (this.dayFraction + dt / 60) % 1; // full cycle every 60s
    this.renderer.setDayNight(this.dayFraction);
  }

  loop() {
    const dt = 1 / 60;
    this.updatePlayer(dt);
    this.updateDayNight(dt);
    requestAnimationFrame(() => this.loop());
  }
}
