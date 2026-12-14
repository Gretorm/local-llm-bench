"use strict";
/*
 * player.js — First person controller: AABB collisions, gravity, jumping,
 * swimming, sneaking, sprinting and creative flying.
 */

const PLAYER = {
  width: 0.6,
  height: 1.8,
  eyeHeight: 1.62,
  gravity: 28,
  jumpVelocity: 8.6,
  walkSpeed: 4.3,
  sprintSpeed: 6.6,
  sneakSpeed: 1.5,
  flySpeed: 11,
  flySprintSpeed: 22,
  swimSpeed: 3.2,
  terminalVelocity: -50,
};

class Player {
  constructor(world) {
    this.world = world;
    this.pos = { x: 0, y: 40, z: 0 };   // feet center
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;                        // radians, 0 looks toward -z
    this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.sneaking = false;
    this.sprinting = false;
    this.inWater = false;
    this.headInWater = false;
    this.lastSpaceTap = 0;
    this.spawn = { x: 0.5, y: 40, z: 0.5 };
    this.fallStart = null;
  }

  eyePos() {
    return { x: this.pos.x, y: this.pos.y + PLAYER.eyeHeight, z: this.pos.z };
  }

  lookDir() {
    const cp = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cp,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp,
    };
  }

  // input: { fwd, back, left, right, jump, sneak, sprint }
  update(dt, input) {
    const world = this.world;

    // --- environment sampling ---
    const feetId = world.getBlock(this.pos.x, this.pos.y + 0.1, this.pos.z);
    const midId = world.getBlock(this.pos.x, this.pos.y + 0.9, this.pos.z);
    const headId = world.getBlock(this.pos.x, this.pos.y + PLAYER.eyeHeight, this.pos.z);
    const wasInWater = this.inWater;
    this.inWater = feetId === B.WATER || midId === B.WATER;
    this.headInWater = headId === B.WATER;
    if (this.inWater && !wasInWater && this.vel.y < -6) {
      if (window.Sfx) Sfx.splash();
    }

    // --- desired horizontal movement ---
    let mx = 0, mz = 0;
    if (input.fwd) mz -= 1;
    if (input.back) mz += 1;
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }

    this.sneaking = input.sneak && !this.flying;
    this.sprinting = input.sprint && len > 0 && !this.sneaking;

    // rotate by yaw: forward is -z when yaw=0
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = mx * cos - mz * sin;
    const wz = mx * sin + mz * cos;

    let speed;
    if (this.flying) speed = this.sprinting ? PLAYER.flySprintSpeed : PLAYER.flySpeed;
    else if (this.inWater) speed = PLAYER.swimSpeed;
    else if (this.sneaking) speed = PLAYER.sneakSpeed;
    else if (this.sprinting) speed = PLAYER.sprintSpeed;
    else speed = PLAYER.walkSpeed;

    // horizontal acceleration (instant in air too, but damped)
    const accel = this.onGround || this.flying || this.inWater ? 14 : 5;
    const tx = wx * speed, tz = wz * speed;
    this.vel.x += (tx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (tz - this.vel.z) * Math.min(1, accel * dt);

    // --- vertical ---
    if (this.flying) {
      let vy = 0;
      if (input.jump) vy += PLAYER.flySpeed * 0.8;
      if (input.sneak) vy -= PLAYER.flySpeed * 0.8;
      this.vel.y += (vy - this.vel.y) * Math.min(1, 12 * dt);
    } else if (this.inWater) {
      this.vel.y -= PLAYER.gravity * 0.25 * dt;
      if (input.jump) this.vel.y = Math.min(this.vel.y + 24 * dt, 4.2);
      this.vel.y = Math.max(this.vel.y, -3.2);
      this.vel.x *= (1 - Math.min(1, 2.2 * dt));
      this.vel.z *= (1 - Math.min(1, 2.2 * dt));
    } else {
      this.vel.y -= PLAYER.gravity * dt;
      if (this.vel.y < PLAYER.terminalVelocity) this.vel.y = PLAYER.terminalVelocity;
      if (input.jump && this.onGround) {
        this.vel.y = PLAYER.jumpVelocity;
        this.onGround = false;
        if (window.Sfx) Sfx.jump();
      }
    }

    // --- double-tap space toggles flying (creative) ---
    const now = performance.now();
    if (input.jump && !input._jumpHeld) {
      if (now - this.lastSpaceTap < 280) {
        this.flying = !this.flying;
        this.vel.y = 0;
        if (window.Sfx) Sfx.click();
      }
      this.lastSpaceTap = now;
    }
    input._jumpHeld = input.jump;

    // --- integrate with collisions, substepped to avoid tunneling ---
    const totalY = this.vel.y * dt;
    const steps = Math.max(1, Math.ceil((Math.abs(this.vel.x) + Math.abs(this.vel.z) + Math.abs(totalY)) * dt / 0.35));
    const sdt = dt / steps;
    this.onGround = false;
    for (let i = 0; i < steps; i++) {
      this.moveAxis("y", this.vel.y * sdt);
      this.moveAxis("x", this.vel.x * sdt);
      this.moveAxis("z", this.vel.z * sdt);
    }

    // fall damage is disabled (creative style), but track for possible use
    // world edge safety: if somehow below the world, respawn
    if (this.pos.y < -20) this.respawn();

    // footstep sounds
    if ((this.onGround || this.inWater) && (Math.abs(this.vel.x) + Math.abs(this.vel.z)) > 1.2) {
      this.stepTimer = (this.stepTimer || 0) + dt * (this.sprinting ? 1.4 : 1);
      const stride = this.sneaking ? 0.65 : 0.45;
      if (this.stepTimer > stride) {
        this.stepTimer = 0;
        const groundId = world.getBlock(this.pos.x, this.pos.y - 0.2, this.pos.z);
        if (groundId > 0 && window.Sfx) {
          Sfx.step(BLOCKS[groundId] ? BLOCKS[groundId].sound : "stone", this.inWater);
        }
      }
    } else {
      this.stepTimer = 0.2;
    }
  }

  solidAt(x, y, z) {
    const id = this.world.getBlock(x, y, z);
    if (id === -1) return true;            // unloaded: treat as solid (safety)
    return BLOCKS[id] ? BLOCKS[id].solid : false;
  }

  moveAxis(axis, amount) {
    if (amount === 0) return;
    const p = this.pos;
    p[axis] += amount;

    const hw = PLAYER.width / 2;
    const minX = Math.floor(p.x - hw), maxX = Math.floor(p.x + hw);
    const minY = Math.floor(p.y), maxY = Math.floor(p.y + PLAYER.height - 0.001);
    const minZ = Math.floor(p.z - hw), maxZ = Math.floor(p.z + hw);

    let hit = false;
    for (let bx = minX; bx <= maxX; bx++) {
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (!this.solidAt(bx, by, bz)) continue;
          hit = true;
          if (axis === "x") {
            p.x = amount > 0 ? bx - hw - 0.001 : bx + 1 + hw + 0.001;
            this.vel.x = 0;
          } else if (axis === "y") {
            if (amount > 0) {
              p.y = by - PLAYER.height - 0.001;
            } else {
              p.y = by + 1 + 0.001;
              this.onGround = true;
            }
            this.vel.y = 0;
          } else {
            p.z = amount > 0 ? bz - hw - 0.001 : bz + 1 + hw + 0.001;
            this.vel.z = 0;
          }
          // recompute bounds after clamp to catch multiple hits
          return;
        }
      }
    }
    // standing check for ground detection when not moving down
    if (axis === "y" && amount === 0) {
      // nothing
    }
  }

  // true if a solid block would intersect the player at the given position
  intersectsPlayer(bx, by, bz) {
    const hw = PLAYER.width / 2 + 0.001;
    const p = this.pos;
    return (
      bx + 1 > p.x - hw && bx < p.x + hw &&
      by + 1 > p.y && by < p.y + PLAYER.height &&
      bz + 1 > p.z - hw && bz < p.z + hw
    );
  }

  respawn() {
    this.pos.x = this.spawn.x;
    this.pos.y = this.spawn.y + 0.5;
    this.pos.z = this.spawn.z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.flying = false;
  }

  save() {
    return {
      x: this.pos.x, y: this.pos.y, z: this.pos.z,
      yaw: this.yaw, pitch: this.pitch,
      flying: this.flying,
    };
  }

  load(d) {
    if (!d) return;
    this.pos.x = d.x; this.pos.y = d.y; this.pos.z = d.z;
    this.yaw = d.yaw || 0; this.pitch = d.pitch || 0;
    this.flying = !!d.flying;
    this.vel.x = this.vel.y = this.vel.z = 0;
  }
}