// First-person player: movement physics, collision, raycasting, mining/placing, health.

import { BLOCKS, AIR, WATER } from './blocks.js';
import { WORLD_HEIGHT, CHUNK_SIZE } from './world.js';
import { audio } from './audio.js';

const PLAYER_W = 0.6, PLAYER_H = 1.8, EYE_H = 1.62;
const GRAVITY = 28;
const JUMP_VEL = 8.6;
const WALK = 4.3, SPRINT = 6.4, SNEAK = 1.4, FLY = 11;
const REACH = 5;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = [0, 80, 0]; // feet
    this.vel = [0, 0, 0];
    this.yaw = 0; this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.sneaking = false;
    this.sprinting = false;
    this.inWater = false;
    this.headInWater = false;
    this.health = 20;
    this.air = 300; // ticks (20/s)
    this.dead = false;
    this.spawn = [0, 0, 0];
    this.hotbar = [1, 2, 3, 4, 5, 12, 10, 13, 25];
    this.hotbarSlot = 0;
    this.mining = null; // {x,y,z,progress}
    this.useCooldown = 0;
    this.swing = 0;
    this.bobPhase = 0;
    this.stepTimer = 0;
    this.fallStart = null;
    this.lastSpace = 0;
    this.keys = {};
    this.mouse = { left: false, right: false };
    this.mouseSensitivity = 0.0022;
    this.invertY = false;
  }

  eye() {
    return [this.pos[0], this.pos[1] + EYE_H, this.pos[2]];
  }

  dir() {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    return [-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp];
  }

  // ------------------------------------------------------------------ input
  handleKey(e, down) {
    this.keys[e.code] = down;
  }

  look(dx, dy) {
    this.yaw -= dx * this.mouseSensitivity;
    this.pitch -= dy * this.mouseSensitivity * (this.invertY ? -1 : 1);
    const lim = Math.PI / 2 - 0.01;
    this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
  }

  scroll(dir) {
    this.hotbarSlot = (this.hotbarSlot + dir + 9) % 9;
  }

  selectSlot(i) {
    if (i >= 0 && i < 9) this.hotbarSlot = i;
  }

  // ------------------------------------------------------------------ physics
  blockAt(x, y, z) { return this.world.get(Math.floor(x), Math.floor(y), Math.floor(z)); }

  isSolidAt(x, y, z) {
    const b = this.blockAt(x, y, z);
    return b !== AIR && BLOCKS[b] && BLOCKS[b].solid;
  }

  collides(x, y, z) {
    const r = PLAYER_W / 2;
    const minX = Math.floor(x - r), maxX = Math.floor(x + r);
    const minY = Math.floor(y), maxY = Math.floor(y + PLAYER_H - 0.001);
    const minZ = Math.floor(z - r), maxZ = Math.floor(z + r);
    for (let bx = minX; bx <= maxX; bx++)
      for (let by = minY; by <= maxY; by++)
        for (let bz = minZ; bz <= maxZ; bz++)
          if (this.isSolidAt(bx, by, bz)) return true;
    return false;
  }

  resolveAxis(axis, delta) {
    if (axis === 1 && delta === 0) {
      // ground probe: standing still but supported?
      const r = PLAYER_W / 2;
      const y = Math.floor(this.pos[1] - 0.02);
      for (let bx = Math.floor(this.pos[0] - r); bx <= Math.floor(this.pos[0] + r); bx++)
        for (let bz = Math.floor(this.pos[2] - r); bz <= Math.floor(this.pos[2] + r); bz++)
          if (this.isSolidAt(bx, y, bz)) { this.onGround = true; return; }
      return;
    }
    if (delta === 0) return;
    const p = this.pos;
    p[axis] += delta;
    const r = PLAYER_W / 2;
    const ext = axis === 1 ? null : r;
    // voxel range overlapped by player AABB
    let minX, maxX, minY, maxY, minZ, maxZ;
    minX = Math.floor(p[0] - r); maxX = Math.floor(p[0] + r);
    minZ = Math.floor(p[2] - r); maxZ = Math.floor(p[2] + r);
    if (axis === 1) {
      minY = Math.floor(p[1]); maxY = Math.floor(p[1] + PLAYER_H - 0.001);
    } else {
      minY = Math.floor(p[1]); maxY = Math.floor(p[1] + PLAYER_H - 0.001);
    }
    let hit = false, bound = null;
    const s = Math.sign(delta);
    for (let bx = minX; bx <= maxX; bx++)
      for (let by = minY; by <= maxY; by++)
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (!this.isSolidAt(bx, by, bz)) continue;
          // does this cell overlap the player AABB?
          if (bx + 1 <= p[0] - r || bx >= p[0] + r) continue;
          if (bz + 1 <= p[2] - r || bz >= p[2] + r) continue;
          if (by + 1 <= p[1] || by >= p[1] + PLAYER_H - 0.001) continue;
          hit = true;
          if (axis === 1) {
            if (s < 0) bound = Math.max(bound === null ? -1e9 : bound, by + 1);
            else bound = Math.min(bound === null ? 1e9 : bound, by);
          } else {
            if (s < 0) bound = Math.max(bound === null ? -1e9 : bound, bx + 1);
            else bound = Math.min(bound === null ? 1e9 : bound, bx);
          }
        }
    if (hit) {
      const eps = 0.001;
      if (axis === 1) {
        if (s < 0) { p[1] = bound + eps; this.onGround = true; this.vel[1] = 0; }
        else { p[1] = bound - eps - PLAYER_H + 0.001; this.vel[1] = 0; }
      } else {
        if (s < 0) p[axis] = bound + eps + r;
        else p[axis] = bound - eps - r;
        this.vel[axis] = 0;
      }
    }
  }

  update(dt, input) {
    if (this.dead) return;
    const w = this.world;
    dt = Math.min(dt, 0.05);

    // water check
    const fb = this.blockAt(this.pos[0], this.pos[1] + 0.1, this.pos[2]);
    const hb = this.blockAt(this.pos[0], this.pos[1] + EYE_H, this.pos[2]);
    const wasInWater = this.inWater;
    this.inWater = fb === WATER;
    this.headInWater = hb === WATER;
    if (this.inWater && !wasInWater && Math.abs(this.vel[1]) > 2) audio.splash();
    if (!this.inWater && wasInWater && this.onGround) audio.step('sand');

    // input direction
    let mx = 0, mz = 0;
    if (input.forward) mz += 1;
    if (input.backward) mz -= 1;
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // forward vector (yaw only): (-sin, -cos)
    let wx = mx * cos - mz * sin;
    let wz = -mx * sin - mz * cos;
    const len = Math.hypot(wx, wz);
    if (len > 0) { wx /= len; wz /= len; }

    this.sneaking = input.sneak && !this.flying;
    this.sprinting = input.sprint && !this.sneaking && mz > 0;

    let speed = this.sneaking ? SNEAK : (this.sprinting ? SPRINT : WALK);
    if (this.inWater) speed *= 0.6;

    if (this.flying) {
      // fly: direct velocity control
      const targetX = wx * speed * 1.6, targetZ = wz * speed * 1.6;
      this.vel[0] += (targetX - this.vel[0]) * Math.min(1, dt * 10);
      this.vel[2] += (targetZ - this.vel[2]) * Math.min(1, dt * 10);
      let vy = 0;
      if (input.jump) vy += FLY;
      if (input.sneak) vy -= FLY;
      this.vel[1] += (vy - this.vel[1]) * Math.min(1, dt * 10);
    } else {
      // ground acceleration
      const accel = this.onGround ? 14 : 6;
      this.vel[0] += (wx * speed - this.vel[0]) * Math.min(1, dt * accel);
      this.vel[2] += (wz * speed - this.vel[2]) * Math.min(1, dt * accel);
      // gravity / jump / swim
      if (this.inWater) {
        this.vel[1] += -GRAVITY * 0.25 * dt;
        this.vel[1] = Math.max(this.vel[1], -3);
        if (input.jump) this.vel[1] = Math.min(this.vel[1] + 20 * dt, 4);
        this.vel[0] *= Math.max(0, 1 - dt * 2);
        this.vel[2] *= Math.max(0, 1 - dt * 2);
      } else {
        this.vel[1] -= GRAVITY * dt;
        this.vel[1] = Math.max(this.vel[1], -60);
        if (input.jump && this.onGround) {
          this.vel[1] = JUMP_VEL;
          this.onGround = false;
          audio.jump();
          const now = performance.now();
          if (now - this.lastSpace < 280) {
            this.flying = !this.flying;
            this.vel[1] = 0;
          }
          this.lastSpace = now;
        }
      }
    }

    // fall damage tracking
    if (!this.onGround && this.vel[1] < 0 && !this.inWater && !this.flying) {
      if (this.fallStart === null) this.fallStart = this.pos[1];
    }

    // integrate with collision
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.resolveAxis(1, this.vel[1] * dt);
    this.resolveAxis(0, this.vel[0] * dt);
    this.resolveAxis(2, this.vel[2] * dt);

    if (this.onGround && !wasOnGround) {
      // landed
      if (this.fallStart !== null) {
        const fall = this.fallStart - this.pos[1];
        if (fall > 3.2 && !this.inWater && !this.flying) {
          this.damage(Math.floor(fall - 3));
        }
        if (fall > 0.8) audio.fall();
        this.fallStart = null;
      }
      // footsteps
      const hspeed = Math.hypot(this.vel[0], this.vel[2]);
      if (hspeed > 1) {
        this.stepTimer -= dt * (hspeed / 3);
        if (this.stepTimer <= 0) {
          this.stepTimer = 0.45;
          const below = this.blockAt(this.pos[0], this.pos[1] - 0.2, this.pos[2]);
          audio.step(BLOCKS[below] ? BLOCKS[below].material : 'stone');
        }
      }
    }
    if (!this.onGround) this.fallStart = this.pos[1];
    if (this.flying) this.fallStart = null;

    // bob
    const hspeed = Math.hypot(this.vel[0], this.vel[2]);
    if (this.onGround && hspeed > 0.5) this.bobPhase += dt * hspeed * 1.6;
    else this.bobPhase *= Math.max(0, 1 - dt * 6);

    // drowning
    if (this.headInWater) {
      this.air -= dt * 20;
      if (this.air < 0) {
        this._drownTimer = (this._drownTimer || 0) + dt;
        if (this._drownTimer >= 2) { this._drownTimer = 0; this.damage(1); }
      }
    } else {
      this.air = Math.min(300, this.air + dt * 100);
      this._drownTimer = 0;
    }

    // swing decay
    this.swing = Math.max(0, this.swing - dt * 4);
    this.useCooldown = Math.max(0, this.useCooldown - dt);

    // mining progress
    if (input.mine && this.useCooldown <= 0) {
      const hit = this.raycast(REACH);
      if (hit && BLOCKS[hit.block] && BLOCKS[hit.block].hardness >= 0) {
        if (!this.mining || this.mining.x !== hit.x || this.mining.y !== hit.y || this.mining.z !== hit.z) {
          this.mining = { x: hit.x, y: hit.y, z: hit.z, progress: 0 };
        }
        const hardness = BLOCKS[hit.block].hardness;
        this.mining.progress += dt / hardness;
        this.swing = Math.max(this.swing, 0.5);
        // dig sound loop
        this._digTimer = (this._digTimer || 0) - dt;
        if (this._digTimer <= 0) {
          this._digTimer = 0.25;
          audio.dig(BLOCKS[hit.block].material);
        }
        if (this.mining.progress >= 1) {
          this.breakBlock(hit);
          this.mining = null;
        }
      } else {
        this.mining = null;
      }
    } else if (!input.mine) {
      this.mining = null;
      this._digTimer = 0;
    }

    // placing
    if (input.place && this.useCooldown <= 0) {
      const hit = this.raycast(REACH);
      if (hit) {
        const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
        const current = w.get(px, py, pz);
        const replaceable = current === AIR || current === WATER || (BLOCKS[current] && !BLOCKS[current].solid);
        if (replaceable && !this.intersectsPlayer(px, py, pz)) {
          const id = this.hotbar[this.hotbarSlot];
          if (id && id !== AIR) {
            w.set(px, py, pz, id);
            audio.place(BLOCKS[id].material);
            this.swing = 1;
            this.useCooldown = 0.25;
          }
        }
      }
    }
  }

  intersectsPlayer(bx, by, bz) {
    const r = PLAYER_W / 2;
    const p = this.pos;
    return !(bx + 1 <= p[0] - r || bx >= p[0] + r ||
      bz + 1 <= p[2] - r || bz >= p[2] + r ||
      by + 1 <= p[1] || by >= p[1] + PLAYER_H);
  }

  breakBlock(hit) {
    const b = this.world.get(hit.x, hit.y, hit.z);
    const def = BLOCKS[b];
    if (!def || def.hardness < 0) return;
    this.world.set(hit.x, hit.y, hit.z, AIR);
    audio.breakBlock(def.material);
    this.swing = 1;
    this.useCooldown = 0.15;
  }

  damage(n) {
    if (this.dead) return;
    this.health -= n;
    audio.hurt();
    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
      audio.death();
    }
  }

  respawn() {
    this.dead = false;
    this.health = 20;
    this.air = 300;
    this.vel = [0, 0, 0];
    this.pos = [this.spawn[0], this.spawn[1], this.spawn[2]];
    this.flying = false;
  }

  // ------------------------------------------------------------------ raycast (DDA)
  raycast(maxDist) {
    const eye = this.eye();
    const d = this.dir();
    let x = eye[0], y = eye[1], z = eye[2];
    const step = 0.02;
    let px = Math.floor(x), py = Math.floor(y), pz = Math.floor(z);
    let traveled = 0;
    let lastX = px, lastY = py, lastZ = pz;
    while (traveled < maxDist) {
      x += d[0] * step; y += d[1] * step; z += d[2] * step;
      traveled += step;
      const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
      if (cx !== lastX || cy !== lastY || cz !== lastZ) {
        const b = this.world.get(cx, cy, cz);
        if (b !== AIR) {
          const def = BLOCKS[b];
          if (def && (def.solid || def.cross)) {
            // determine face normal by which side we entered
            const nx = cx - lastX, ny = cy - lastY, nz = cz - lastZ;
            return { x: cx, y: cy, z: cz, block: b, nx: nx || 0, ny: ny || 0, nz: nz || 0 };
          }
        }
        lastX = cx; lastY = cy; lastZ = cz;
      }
    }
    return null;
  }
}