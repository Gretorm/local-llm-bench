/* player.js — first-person controller: AABB collision, gravity, swimming, flying, fall damage. */
"use strict";

class Player {
  constructor() {
    this.pos = new THREE.Vector3(0, 40, 0);   // feet position
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.inWater = false;
    this.headInWater = false;
    this.hp = 20;
    this.fallAccum = 0;
    this.lastDamageTime = -999;
    this.lastRegenTime = 0;
    this.bobPhase = 0;
    this.bobAmt = 0;
    this.horizSpeed = 0;
    this.W = 0.3;    // half width
    this.PH = 1.8;   // height
    this.EYE = 1.62; // eye height
  }

  eyePos(out) {
    return out.set(this.pos.x, this.pos.y + this.EYE + this.bobOffset(), this.pos.z);
  }
  bobOffset() {
    return Math.sin(this.bobPhase * 2) * 0.05 * this.bobAmt;
  }

  blockAtFeet(world) {
    return world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.1), Math.floor(this.pos.z));
  }

  update(dt, input, world, now) {
    // --- environment sampling ---
    const feetId = world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.2), Math.floor(this.pos.z));
    const headId = world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + this.EYE), Math.floor(this.pos.z));
    const wasInWater = this.inWater;
    this.inWater = isLiquid(feetId) || isLiquid(headId);
    this.headInWater = isLiquid(headId);
    if (this.inWater && !wasInWater && this.vel.y < -4) Snd.splashSound();

    // --- desired movement direction (camera relative) ---
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let fx = 0, fz = 0;
    const fwd = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (fwd || strafe) {
      // forward = (-sin, 0, -cos), right = (cos, 0, -sin)
      fx = -sin * fwd + cos * strafe;
      fz = -cos * fwd - sin * strafe;
      const l = Math.hypot(fx, fz);
      fx /= l; fz /= l;
    }

    let speed;
    if (this.flying) speed = input.sprint ? 21.8 : 10.9;
    else if (this.inWater) speed = 3.1;
    else if (input.sneak) speed = 1.6;
    else if (input.sprint) speed = 5.6;
    else speed = 4.3;

    const accel = this.flying ? 14 : (this.onGround ? 14 : (this.inWater ? 10 : 3.2));
    const k = Math.min(1, dt * accel);
    this.vel.x += (fx * speed - this.vel.x) * k;
    this.vel.z += (fz * speed - this.vel.z) * k;
    if (!fx && !strafe && this.onGround && !this.flying) {
      // friction
      const f = Math.max(0, 1 - dt * 12);
      this.vel.x *= f; this.vel.z *= f;
    }

    // --- vertical ---
    if (this.flying) {
      const up = (input.jump ? 1 : 0) - (input.sneak ? 1 : 0);
      this.vel.y += (up * 8.5 - this.vel.y) * Math.min(1, dt * 12);
    } else if (this.inWater) {
      if (input.jump) this.vel.y += (4.2 - this.vel.y) * Math.min(1, dt * 10);
      else this.vel.y = Math.max(this.vel.y - 9 * dt, -2.6);
      this.vel.y = Math.min(this.vel.y, 4.2);
    } else {
      this.vel.y -= 28 * dt; // gravity
      if (this.vel.y < -50) this.vel.y = -50;
      if (input.jump && this.onGround) {
        this.vel.y = 8.4;
        this.onGround = false;
        this.fallAccum = 0;
      }
    }

    // --- integrate & collide, axis by axis ---
    const wasOnGround = this.onGround;
    this.onGround = false;

    // X
    this.pos.x += this.vel.x * dt;
    if (this.collide(world, 0)) this.vel.x = 0;
    // Z
    this.pos.z += this.vel.z * dt;
    if (this.collide(world, 2)) this.vel.z = 0;
    // Y
    const prevVy = this.vel.y;
    this.pos.y += this.vel.y * dt;
    if (this.collide(world, 1)) {
      if (prevVy < 0) this.onGround = true;
      this.vel.y = 0;
    }

    // --- fall damage ---
    if (!this.onGround && !this.flying && !this.inWater && prevVy < 0) {
      this.fallAccum += -prevVy * dt;
    }
    if ((this.onGround || this.inWater || this.flying) && !wasOnGround) {
      if (this.onGround && !this.flying && !this.inWater && !wasInWater) {
        const dmg = Math.floor(this.fallAccum - 3.5);
        if (dmg > 0) this.damage(dmg, now);
      }
      this.fallAccum = 0;
    }
    if (this.inWater) this.fallAccum = 0;

    // --- regeneration ---
    if (this.hp > 0 && this.hp < 20 && now - this.lastDamageTime > 6) {
      if (now - this.lastRegenTime > 2.5) {
        this.hp = Math.min(20, this.hp + 1);
        this.lastRegenTime = now;
        HUD.updateHearts(this.hp);
      }
    }

    // --- view bob & stats ---
    this.horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    const targetBob = (this.onGround && !this.flying) ? Math.min(1, this.horizSpeed / 4.3) : 0;
    this.bobAmt += (targetBob - this.bobAmt) * Math.min(1, dt * 8);
    this.bobPhase += this.horizSpeed * dt * 1.35;

    // fell out of the world (shouldn't happen, bedrock) — safety respawn
    if (this.pos.y < -20) {
      this.damage(4, now);
      this.pos.y = WORLD_H + 2;
      this.vel.set(0, 0, 0);
    }
  }

  // Move-collide along one axis; returns true if a collision occurred.
  collide(world, axis) {
    const EPS = 0.001;
    const minX = this.pos.x - this.W, maxX = this.pos.x + this.W;
    const minY = this.pos.y, maxY = this.pos.y + this.PH;
    const minZ = this.pos.z - this.W, maxZ = this.pos.z + this.W;
    const x0 = Math.floor(minX), x1 = Math.floor(maxX);
    const y0 = Math.floor(minY), y1 = Math.floor(maxY);
    const z0 = Math.floor(minZ), z1 = Math.floor(maxZ);
    let hit = false;
    let snap = null; // most restrictive boundary along movement direction
    const amount = axis === 0 ? this.vel.x : axis === 1 ? this.vel.y : this.vel.z;

    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          if (!isSolid(world.getBlock(bx, by, bz))) continue;
          hit = true;
          let candidate;
          if (axis === 0) candidate = amount > 0 ? bx - this.W - EPS : bx + 1 + this.W + EPS;
          else if (axis === 1) candidate = amount > 0 ? by - this.PH - EPS : by + 1 + EPS;
          else candidate = amount > 0 ? bz - this.W - EPS : bz + 1 + this.W + EPS;
          if (snap === null) snap = candidate;
          else if (amount > 0) snap = Math.min(snap, candidate);
          else snap = Math.max(snap, candidate);
        }
      }
    }
    if (hit && snap !== null) {
      if (axis === 0) this.pos.x = snap;
      else if (axis === 1) this.pos.y = snap;
      else this.pos.z = snap;
    }
    return hit;
  }

  damage(amount, now) {
    if (this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.lastDamageTime = now;
    Snd.hurt();
    HUD.flashDamage();
    HUD.updateHearts(this.hp);
    if (this.hp <= 0) onPlayerDeath();
  }

  // Does the player AABB overlap the block at (bx,by,bz)? (used to prevent placing blocks inside self)
  intersectsBlock(bx, by, bz) {
    const EPS = 0.001;
    return (
      bx + 1 > this.pos.x - this.W + EPS && bx < this.pos.x + this.W - EPS &&
      by + 1 > this.pos.y + EPS && by < this.pos.y + this.PH - EPS &&
      bz + 1 > this.pos.z - this.W + EPS && bz < this.pos.z + this.W - EPS
    );
  }
}