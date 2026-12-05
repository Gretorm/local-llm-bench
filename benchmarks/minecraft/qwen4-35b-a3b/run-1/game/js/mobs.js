// Passive mobs: simple wandering animals built from colored cubes.
// They walk around, avoid water and cliffs, and despawn when far away.

import { BLOCKS, AIR, GRASS } from './blocks.js';
import { WORLD_HEIGHT } from './world.js';
import { mat4Identity, mat4Multiply, mat4TranslateScale, mat4RotateXYZ } from './mathx.js';

const TYPES = {
  cow: {
    color: [0.42, 0.27, 0.15],
    headColor: [0.55, 0.38, 0.22],
    legColor: [0.3, 0.19, 0.1],
    speed: 1.1,
    boxes: [
      { off: [0, 0.55, -0.7], size: [0.9, 0.7, 1.5], color: 'body' },
      { off: [0, 0.75, 0.85], size: [0.55, 0.55, 0.5], color: 'head' },
      { off: [-0.3, 0, 0.55], size: [0.22, 0.55, 0.22], color: 'leg', leg: true },
      { off: [0.3, 0, 0.55], size: [0.22, 0.55, 0.22], color: 'leg', leg: true },
      { off: [-0.3, 0, -0.55], size: [0.22, 0.55, 0.22], color: 'leg', leg: true },
      { off: [0.3, 0, -0.55], size: [0.22, 0.55, 0.22], color: 'leg', leg: true },
    ],
  },
  sheep: {
    color: [0.9, 0.88, 0.85],
    headColor: [0.75, 0.7, 0.65],
    legColor: [0.35, 0.3, 0.25],
    speed: 1.0,
    boxes: [
      { off: [0, 0.6, -0.6], size: [0.8, 0.75, 1.3], color: 'body' },
      { off: [0, 0.8, 0.75], size: [0.5, 0.5, 0.5], color: 'head' },
      { off: [-0.26, 0, 0.45], size: [0.2, 0.6, 0.2], color: 'leg', leg: true },
      { off: [0.26, 0, 0.45], size: [0.2, 0.6, 0.2], color: 'leg', leg: true },
      { off: [-0.26, 0, -0.45], size: [0.2, 0.6, 0.2], color: 'leg', leg: true },
      { off: [0.26, 0, -0.45], size: [0.2, 0.6, 0.2], color: 'leg', leg: true },
    ],
  },
  pig: {
    color: [0.92, 0.6, 0.62],
    headColor: [0.95, 0.66, 0.68],
    legColor: [0.8, 0.5, 0.52],
    speed: 1.15,
    boxes: [
      { off: [0, 0.5, -0.6], size: [0.8, 0.65, 1.3], color: 'body' },
      { off: [0, 0.65, 0.8], size: [0.5, 0.5, 0.5], color: 'head' },
      { off: [-0.26, 0, 0.45], size: [0.2, 0.5, 0.2], color: 'leg', leg: true },
      { off: [0.26, 0, 0.45], size: [0.2, 0.5, 0.2], color: 'leg', leg: true },
      { off: [-0.26, 0, -0.45], size: [0.2, 0.5, 0.2], color: 'leg', leg: true },
      { off: [0.26, 0, -0.45], size: [0.2, 0.5, 0.2], color: 'leg', leg: true },
    ],
  },
};

const MAX_MOBS = 14;
const SPAWN_DIST_MIN = 14, SPAWN_DIST_MAX = 48, DESPAWN_DIST = 64;

export class MobManager {
  constructor(world) {
    this.world = world;
    this.mobs = [];
    this.spawnTimer = 0;
    this.types = Object.keys(TYPES);
  }

  surfaceY(x, z) {
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      const b = this.world.get(Math.floor(x), y, Math.floor(z));
      if (b !== AIR && BLOCKS[b] && BLOCKS[b].solid) return y + 1;
    }
    return -1;
  }

  trySpawn(px, pz, day) {
    if (this.mobs.length >= MAX_MOBS) return;
    if (day < 0.4) return; // mobs spawn in daylight only
    const ang = Math.random() * Math.PI * 2;
    const dist = SPAWN_DIST_MIN + Math.random() * (SPAWN_DIST_MAX - SPAWN_DIST_MIN);
    const x = px + Math.cos(ang) * dist;
    const z = pz + Math.sin(ang) * dist;
    const y = this.surfaceY(x, z);
    if (y < 0) return;
    const ground = this.world.get(Math.floor(x), y - 1, Math.floor(z));
    if (ground !== GRASS && ground !== 26) return; // grass or snow only
    if (this.world.get(Math.floor(x), y, Math.floor(z)) !== AIR) return;
    const type = this.types[Math.floor(Math.random() * this.types.length)];
    this.mobs.push({
      type,
      pos: [x, y, z],
      yaw: Math.random() * Math.PI * 2,
      targetYaw: 0,
      walkPhase: Math.random() * Math.PI * 2,
      think: 1 + Math.random() * 3,
      moving: Math.random() < 0.6,
      speed: TYPES[type].speed,
    });
  }

  update(dt, px, pz, day) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 2.5;
      this.trySpawn(px, pz, day);
    }
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const dx = m.pos[0] - px, dz = m.pos[2] - pz;
      if (dx * dx + dz * dz > DESPAWN_DIST * DESPAWN_DIST) {
        this.mobs.splice(i, 1);
        continue;
      }
      // think
      m.think -= dt;
      if (m.think <= 0) {
        m.think = 2 + Math.random() * 4;
        if (Math.random() < 0.3) m.moving = !m.moving;
        else {
          m.targetYaw = m.yaw + (Math.random() - 0.5) * Math.PI * 1.5;
          m.moving = true;
        }
      }
      if (!m.moving) { m.walkPhase *= 0.95; continue; }
      // turn smoothly
      let dyaw = m.targetYaw - m.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      m.yaw += dyaw * Math.min(1, dt * 3);

      // move forward
      const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
      const nx = m.pos[0] + fx * m.speed * dt;
      const nz = m.pos[2] + fz * m.speed * dt;
      // obstacle / cliff check
      const gy = this.surfaceY(nx, nz);
      const groundHere = m.pos[1];
      const b = this.world.get(Math.floor(nx), Math.floor(groundHere + 0.5), Math.floor(nz));
      const blocked = b !== AIR && BLOCKS[b] && BLOCKS[b].solid;
      if (gy < 0 || gy - groundHere > 1.2 || blocked) {
        m.moving = false;
        m.think = 0.5;
      } else {
        m.pos[0] = nx; m.pos[2] = nz;
        m.pos[1] += (gy - m.pos[1]) * Math.min(1, dt * 10);
        m.walkPhase += dt * 6;
      }
    }
  }

  // build render boxes for the renderer
  renderMobs() {
    return this.mobs.map(m => {
      const t = TYPES[m.type];
      const boxes = [];
      const cos = Math.cos(m.yaw), sin = Math.sin(m.yaw);
      const legSwing = Math.sin(m.walkPhase) * 0.6;
      for (const box of t.boxes) {
        let color;
        if (box.color === 'body') color = t.color;
        else if (box.color === 'head') color = t.headColor;
        else color = t.legColor;
        // local offset rotated by yaw
        const ox = box.off[0] * cos - box.off[2] * sin;
        const oz = box.off[0] * sin + box.off[2] * cos;
        const pivotY = box.leg ? box.size[1] : box.off[1];
        const angle = box.leg ? legSwing * (box.off[2] > 0 ? 1 : -1) : 0;
        const mat = new Float32Array(16);
        buildBoxMat(mat, m.pos, m.yaw, [ox, box.off[1], oz], box.size, angle, pivotY);
        boxes.push({ mat, color });
      }
      return { boxes };
    });
  }
}

function buildBoxMat(out, mobPos, mobYaw, offset, size, rotX, pivotY) {
  // M = T(mobPos) * Ry(mobYaw) * T(offset) * T(0,pivotY,0) * Rx(rotX) * T(0,-pivotY,0) * S(size)
  const M = mat4Identity();
  const tmp = new Float32Array(16);
  setTranslate(tmp, mobPos[0], mobPos[1], mobPos[2]);
  copyMat(M, tmp);
  mat4RotateXYZ(0, mobYaw, 0, tmp);
  matMul(M, tmp);
  setTranslate(tmp, offset[0], offset[1], offset[2]);
  matMul(M, tmp);
  setTranslate(tmp, 0, pivotY, 0);
  matMul(M, tmp);
  mat4RotateXYZ(rotX, 0, 0, tmp);
  matMul(M, tmp);
  setTranslate(tmp, 0, -pivotY, 0);
  matMul(M, tmp);
  setScale(tmp, size[0], size[1], size[2]);
  matMul(M, tmp);
  out.set(M);
}

function setTranslate(m, x, y, z) {
  m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}
function setScale(m, x, y, z) {
  m.set([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
}
function copyMat(a, b) { a.set(b); }
function matMul(a, b) {
  // a = a * b (column-major)
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  a.set(out);
}