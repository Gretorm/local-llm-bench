// renderer.js - Three.js rendering of the Minecraft world

import { BLOCK_AIR, BLOCK_DIRT, BLOCK_WATER, BLOCK_GRASS, BLOCK_SAND, dirtTexture, dirtTopTexture, waterTexture, sandTexture } from './world.js';

const DIRS = [
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },   // +x
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },   // -x
  { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },    // +y top
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },   // -y bottom
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },    // +z
  { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] }    // -z
];

export class MinecraftRenderer {
  constructor(container) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6ba3d4);

    this.camera = new THREE.Camera();
    this.camera.position.set(0, 20, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    this.materials = {};
    this.materials[BLOCK_DIRT] = new THREE.Material({ color: 0xffffff, opacity: 1, transparent: false });
    this.materials[BLOCK_GRASS] = new THREE.Material({ color: 0xffffff, opacity: 1, transparent: false });
    this.materials[BLOCK_WATER] = new THREE.Material({ color: 0x88aaff, opacity: 0.6, transparent: true });
    this.materials[BLOCK_SAND] = new THREE.Material({ color: 0xffffff, opacity: 1, transparent: false });

    this.texDirt = this.makeTex(dirtTexture);
    this.texGrassTop = this.makeTex(dirtTopTexture);
    this.texWater = this.makeTex(waterTexture);
    this.texSand = this.makeTex(sandTexture);
    this.applyTextures();

    this.blockGroups = {};
    for (const t of [BLOCK_DIRT, BLOCK_GRASS, BLOCK_WATER, BLOCK_SAND]) {
      const g = new THREE.Group();
      this.scene.add(g);
      this.blockGroups[t] = g;
    }

    this.sun = new THREE.AmbientLight(0xffffff, 1.0);
    this.scene.add(this.sun);

    window.addEventListener('resize', () => this.onResize());
  }

  makeTex(factory) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    factory(ctx, 64, 64);
    const tex = new THREE.Texture(c);
    tex.needsUpdate = true;
    return tex;
  }

  applyTextures() {
    this.materials[BLOCK_DIRT].texture = this.texDirt;
    this.materials[BLOCK_GRASS].texture = this.texGrassTop;
    this.materials[BLOCK_WATER].texture = this.texWater;
    this.materials[BLOCK_SAND].texture = this.texSand;
  }

  onResize() {
    const c = this.renderer.canvas;
    this.renderer.setSize(c.parentElement.clientWidth, c.parentElement.clientHeight);
  }

  buildWorld(world, px, pz, radius) {
    const x0 = Math.max(0, px - radius);
    const x1 = Math.min(world.width - 1, px + radius);
    const z0 = Math.max(0, pz - radius);
    const z1 = Math.min(world.depth - 1, pz + radius);

    for (const t of [BLOCK_DIRT, BLOCK_GRASS, BLOCK_WATER, BLOCK_SAND]) {
      const g = this.blockGroups[t];
      while (g.children.length) {
        const c = g.children[0];
        g.remove(c);
        if (c.geometry) c.geometry.dispose();
      }
      const geom = this.buildGeometry(world, x0, x1, 0, world.height - 1, z0, z1, t);
      if (geom !== null) {
        const mesh = new THREE.Mesh(geom, this.materials[t]);
        g.add(mesh);
      }
    }
  }

  buildGeometry(world, x0, x1, y0, y1, z0, z1, type) {
    const positions = [];
    const indices = [];
    const faceTypes = [];

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          if (world.get(x, y, z) !== type) continue;
          for (const d of DIRS) {
            if (world.get(x + d.n[0], y + d.n[1], z + d.n[2]) === BLOCK_AIR) {
              const base = [x, y, z];
              const vi = positions.length / 3;
              for (const p of d.v) { positions.push(base[0] + p[0], base[1] + p[1], base[2] + p[2]); }
              indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
              faceTypes.push(3, 3);
            }
          }
        }
      }
    }

    if (positions.length === 0) return null;

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new Float32Array(positions));
    geom.setAttribute('index', new Uint32Array(indices));
    geom.setAttribute('indexType', new Uint8Array(faceTypes));
    geom.computeBoundingBox();
    return geom;
  }

  setPlayerPosition(px, py, pz) {
    this.camera.position.set(px + 0.5, py + 1.5, pz + 0.5);
  }

  setPlayerOrientation(angle) {
    this.camera.rotation.y = angle;
  }

  setDayNight(fraction) {
    let r, g, b;
    const sinT = Math.sin(fraction * Math.PI);
    r = 0.25 + sinT * 0.55;
    g = 0.35 + sinT * 0.45;
    b = 0.55 + sinT * 0.35;
    this.scene.background = new THREE.Color(r, g, b);
    this.sun.intensity = 0.3 + sinT * 0.8;
    this.renderer.render(this.scene, this.camera);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
