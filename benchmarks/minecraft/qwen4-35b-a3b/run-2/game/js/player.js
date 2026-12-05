/* ============================================================
 * player.js — first-person player controller.
 * AABB vs voxel collision, gravity, jumping, swimming, creative
 * flight, sneak edge-guard, fall damage and drowning.
 * ============================================================ */
'use strict';

const PLAYER = {
  HALF_W: 0.3,          // half width of the 0.6-wide AABB
  HEIGHT: 1.8,
  EYE: 1.62,
  SNEAK_EYE: 1.32,
  GRAVITY: 28,
  JUMP_V: 8.6,          // ~1.3 block jump, like Minecraft
  WALK: 4.3,
  SPRINT: 5.6,
  SNEAK: 1.6,
  FLY: 11,
  FLY_SPRINT: 20,
  FLY_VERT: 8,
  MAX_FALL: 50,
  REACH: 5,             // block interaction distance
};
const EPS = 0.001;

class Player {
  constructor(world) {
    this.world = world;
    this.pos = { x: 0, y: 80, z: 0 };   // feet position
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;                        // radians, 0 = -Z
    this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.sneaking = false;
    this.sprinting = false;
    this.inWater = false;
    this.headUnderwater = false;
    this.health = 20;
    this.air = 10;                       // seconds of breath left
    this.drownTimer = 0;
    this.fallMax = 0;                    // highest y while airborne
    this.wasAirborne = false;
    this.stepDistance = 0;               // accumulates distance for footstep sounds
    this.alive = true;
    this.spawn = { x: 0, y: 80, z: 0 };
    this.callbacks = {};                 // onStep, onHurt, onDie, onSplash, onJump
  }

  respawn() {
    this.pos.x = this.spawn.x;
    this.pos.y = this.spawn.y;
    this.pos.z = this.spawn.z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.health = 20;
    this.air = 10;
    this.drownTimer = 0;
    this.flying = false;
    this.alive = true;
    this.fallMax = this.pos.y;
  }

  eyeHeight() {
    return this.sneaking ? PLAYER.SNEAK_EYE : PLAYER.EYE;
  }

  /* --- collision helpers --- */

  boxCollides(x, y, z) {
    const w = this.world;
    const x0 = Math.floor(x - PLAYER.HALF_W + 1e-4), x1 = Math.floor(x + PLAYER.HALF_W - 1e-4);
    const y0 = Math.floor(y + 1e-4), y1 = Math.floor(y + PLAYER.HEIGHT - 1e-4);
    const z0 = Math.floor(z - PLAYER.HALF_W + 1e-4), z1 = Math.floor(z + PLAYER.HALF_W - 1e-4);
    for (let ix = x0; ix <= x1; ix++)
      for (let iy = y0; iy <= y1; iy++)
        for (let iz = z0; iz <= z1; iz++)
          if (isSolid(w.getBlock(ix, iy, iz))) return true;
    return false;
  }

  /* move along one axis with collision clamping; returns true if hit */
  moveAxis(axis, d) {
    if (d === 0) return false;
    const p = this.pos;
    p[axis] += d;
    if (!this.boxCollides(p.x, p.y, p.z)) return false;

    // clamp against the blocking voxel face
    if (axis === 'y') {
      if (d < 0) p.y = Math.floor(p.y + EPS) + 1;
      else p.y = Math.floor(p.y + PLAYER.HEIGHT - EPS) - PLAYER.HEIGHT - EPS;
    } else {
      const half = PLAYER.HALF_W;
      if (d > 0) p[axis] = Math.floor(p[axis] + half - EPS) - half - EPS;
      else p[axis] = Math.floor(p[axis] - half + EPS) + half + EPS;
    }
    return true;
  }

  /* --- water --- */

  updateWaterState() {
    const w = this.world;
    const feetBlock = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.4), Math.floor(this.pos.z));
    const eyeBlock = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + this.eyeHeight()), Math.floor(this.pos.z));
    const wasIn = this.inWater;
    this.inWater = feetBlock === BLOCK.WATER;
    this.headUnderwater = eyeBlock === BLOCK.WATER;
    if (this.inWater && !wasIn && Math.abs(this.vel.y) > 3 && this.callbacks.onSplash) {
      this.callbacks.onSplash();
    }
  }

  /* --- main update --- */

  update(dt, input) {
    if (!this.alive) return;
    dt = Math.min(dt, 0.033);
    this.updateWaterState();

    const w = this.world;

    // --- desired horizontal direction from input + yaw ---
    let fx = 0, fz = 0;
    if (input.forward) fz -= 1;
    if (input.backward) fz += 1;
    if (input.left) fx -= 1;
    if (input.right) fx += 1;
    const len = Math.hypot(fx, fz);
    if (len > 0) { fx /= len; fz /= len; }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // yaw 0 looks towards -Z
    const wx = fx * cos - fz * sin;
    const wz = fx * sin + fz * cos;

    // --- speeds ---
    let speed;
    if (this.flying) speed = input.sprint ? PLAYER.FLY_SPRINT : PLAYER.FLY;
    else if (this.inWater) speed = PLAYER.WALK * 0.45;
    else if (this.sneaking) speed = PLAYER.SNEAK;
    else speed = input.sprint ? PLAYER.SPRINT : PLAYER.WALK;
    this.sprinting = input.sprint && len > 0 && !this.sneaking;

    const accel = (this.onGround || this.flying) ? 24 : (this.inWater ? 10 : 7);
    const k = Math.min(1, accel * dt);
    this.vel.x += (wx * speed - this.vel.x) * k;
    this.vel.z += (wz * speed - this.vel.z) * k;

    // --- vertical ---
    if (this.flying) {
      let ty = 0;
      if (input.jump) ty += PLAYER.FLY_VERT;
      if (input.sneak) ty -= PLAYER.FLY_VERT;
      this.vel.y += (ty - this.vel.y) * Math.min(1, 14 * dt);
    } else if (this.inWater) {
      this.vel.y -= 6 * dt;                       // gentle sinking
      if (input.jump) this.vel.y += (4.2 - this.vel.y) * Math.min(1, 9 * dt); // swim up
      if (this.vel.y < -4) this.vel.y = -4;
    } else {
      this.vel.y -= PLAYER.GRAVITY * dt;
      if (this.vel.y < -PLAYER.MAX_FALL) this.vel.y = -PLAYER.MAX_FALL;
      if (input.jump && this.onGround) {
        this.vel.y = PLAYER.JUMP_V;
        this.onGround = false;
        if (this.callbacks.onJump) this.callbacks.onJump();
      }
    }

    // --- integrate with collision, axis by axis ---
    const wasOnGround = this.onGround;
    const prevY = this.pos.y;
    const hitX = this.moveAxis('x', this.vel.x * dt);
    const hitZ = this.moveAxis('z', this.vel.z * dt);
    const hitY = this.moveAxis('y', this.vel.y * dt);

    // sneak: don't walk off ledges
    if (this.sneaking && wasOnGround && !this.flying) {
      if ((hitX || hitZ) && !this.groundBelow()) {
        // revert the horizontal move that would leave us hanging
        if (hitX) this.pos.x -= this.vel.x * dt;
        if (hitZ) this.pos.z -= this.vel.z * dt;
      }
    }

    // ground state
    if (hitY && this.vel.y <= 0) {
      if (!this.onGround) this.land(prevY);
      this.onGround = true;
      this.vel.y = 0;
      this.fallMax = this.pos.y;
    } else {
      if (this.vel.y > 0 || !hitY) {
        // still airborne (or rising)
        if (!this.flying) {
          this.onGround = this.vel.y <= 0 && this.boxCollides(this.pos.x, this.pos.y - 0.02, this.pos.z);
          if (this.onGround && this.vel.y <= 0) {
            if (!wasOnGround) this.land(prevY);
            this.vel.y = 0;
            this.fallMax = this.pos.y;
          }
        }
      }
      if (!this.onGround && !this.flying) this.onGround = false;
      if (this.pos.y > this.fallMax) this.fallMax = this.pos.y;
    }
    if (this.flying) { this.onGround = false; this.fallMax = this.pos.y; }

    // --- footsteps ---
    if ((this.onGround || this.inWater) && !this.flying) {
      const moved = Math.hypot(this.vel.x * dt, this.vel.z * dt);
      this.stepDistance += moved;
      const stride = this.sprinting ? 2.6 : 2.1;
      if (this.stepDistance > stride) {
        this.stepDistance = 0;
        if (this.callbacks.onStep) {
          const below = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.2), Math.floor(this.pos.z));
          this.callbacks.onStep(below);
        }
      }
    } else {
      this.stepDistance = 1.2; // ready to step immediately on landing
    }

    // --- drowning ---
    if (this.headUnderwater) {
      this.air -= dt;
      if (this.air <= 0) {
        this.drownTimer += dt;
        if (this.drownTimer >= 1) {
          this.drownTimer = 0;
          this.damage(1);
        }
      }
    } else {
      this.air = Math.min(10, this.air + dt * 4);
      this.drownTimer = 0;
    }

    // --- lava burn ---
    const bodyBlock = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.4), Math.floor(this.pos.z));
    if (bodyBlock === BLOCK.LAVA) {
      this.lavaTimer = (this.lavaTimer || 0) + dt;
      if (this.lavaTimer >= 0.5) { this.lavaTimer = 0; this.damage(2); }
    } else this.lavaTimer = 0;

    // fell out of the world (safety)
    if (this.pos.y < -10) this.damage(20);
  }

  /* is there ground under the player's feet (for sneak edge guard)? */
  groundBelow() {
    const w = this.world;
    const y = Math.floor(this.pos.y - 0.1);
    const hw = PLAYER.HALF_W + 0.05;
    for (const [dx, dz] of [[-hw, -hw], [hw, -hw], [-hw, hw], [hw, hw], [0, 0]]) {
      if (isSolid(w.getBlock(Math.floor(this.pos.x + dx), y, Math.floor(this.pos.z + dz)))) return true;
    }
    return false;
  }

  land(prevY) {
    const dist = this.fallMax - this.pos.y;
    if (dist > 3.2 && !this.inWater && !this.flying) {
      const dmg = Math.floor(dist - 3);
      if (dmg > 0) this.damage(dmg);
    }
  }

  damage(amount) {
    if (!this.alive || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    if (this.callbacks.onHurt) this.callbacks.onHurt();
    if (this.health <= 0) {
      this.alive = false;
      if (this.callbacks.onDie) this.callbacks.onDie();
    }
  }

  /* look direction unit vector */
  lookDir() {
    const cp = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cp,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp,
    };
  }
}