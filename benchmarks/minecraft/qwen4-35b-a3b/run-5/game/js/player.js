/* Player: FPS controller, AABB voxel collision, swimming, fly mode. */
(function () {
  'use strict';

  const B = window.Blocks;
  const HALF = 0.3;      // AABB half-width
  const HEIGHT = 1.8;    // player height
  const EYE = 1.62;      // eye height from feet
  const EPS = 0.001;

  const GRAVITY = 25;
  const JUMP_V = 8.0;
  const WALK = 4.3;
  const SPRINT = 5.9;
  const SNEAK = 1.4;
  const FLY = 11;
  const FLY_SPRINT = 22;
  const TERMINAL = 50;

  // surface material for footsteps, by block id
  function materialOf(id) {
    switch (id) {
      case 1: case 7: case 16: case 22: return 'grass';
      case 2: case 17: return 'gravel';
      case 3: case 10: case 11: case 12: case 13: case 14: case 15: case 18: return 'stone';
      case 4: return 'sand';
      case 6: case 8: return 'wood';
      default: return 'grass';
    }
  }

  class Player {
    constructor(world) {
      this.world = world;
      this.pos = new THREE.Vector3(8.5, 70, 8.5); // feet
      this.vel = new THREE.Vector3();
      this.yaw = 0;
      this.pitch = 0;
      this.onGround = false;
      this.inWater = false;
      this.fly = false;
      this.sneak = false;
      this.sprint = false;
      this.enabled = false;
      this.stepDist = 0;
      this.onStep = null;    // callback(material)
      this.onSplash = null;  // callback()
      this.wasInWater = false;
    }

    eyeY() { return this.pos.y + (this.sneak ? EYE - 0.15 : EYE); }

    collides(px, py, pz) {
      const w = this.world;
      const x0 = Math.floor(px - HALF), x1 = Math.floor(px + HALF);
      const y0 = Math.floor(py), y1 = Math.floor(py + HEIGHT - EPS);
      const z0 = Math.floor(pz - HALF), z1 = Math.floor(pz + HALF);
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++)
          for (let z = z0; z <= z1; z++)
            if (B.isSolid(w.getBlock(x, y, z))) return true;
      return false;
    }

    // move one axis with voxel-boundary clamping
    moveAxis(axis, amount) {
      if (amount === 0) return;
      const p = this.pos[axis];
      let np = p + amount;
      if (this.collides(
        axis === 'x' ? np : this.pos.x,
        axis === 'y' ? np : this.pos.y,
        axis === 'z' ? np : this.pos.z)) {
        if (axis === 'y' && amount < 0) this.onGround = true;
        if (amount > 0) {
          if (axis === 'y') np = Math.floor(np + HEIGHT) - HEIGHT - EPS;
          else np = Math.floor(np + HALF) - HALF - EPS;
        } else {
          if (axis === 'y') np = Math.floor(np) + 1 + EPS;
          else np = Math.floor(np - HALF) + 1 + HALF + EPS;
        }
        // re-test the clamped position; if still blocked, cancel the move
        if (this.collides(
          axis === 'x' ? np : this.pos.x,
          axis === 'y' ? np : this.pos.y,
          axis === 'z' ? np : this.pos.z)) np = p;
      }
      this.pos[axis] = np;
    }

    update(dt, keys) {
      if (!this.enabled) return;
      const w = this.world;

      // state
      this.sneak = keys['ShiftLeft'] || keys['ShiftRight'];
      this.sprint = (keys['ControlLeft'] || keys['ControlRight']) && !this.sneak;
      const feetBlock = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.4), Math.floor(this.pos.z));
      const headBlock = w.getBlock(Math.floor(this.pos.x), Math.floor(this.eyeY()), Math.floor(this.pos.z));
      this.wasInWater = this.inWater;
      this.inWater = feetBlock === 5 || headBlock === 5;

      // wish direction
      let fx = 0, fz = 0;
      if (keys['KeyW']) fz -= 1;
      if (keys['KeyS']) fz += 1;
      if (keys['KeyA']) fx -= 1;
      if (keys['KeyD']) fx += 1;
      const len = Math.hypot(fx, fz);
      if (len > 0) { fx /= len; fz /= len; }
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      // forward = (-sin, -cos), right = (cos, -sin); W sets fz = -1
      const wx = fx * cos + fz * sin;
      const wz = fz * cos - fx * sin;

      let speed;
      if (this.fly) speed = this.sprint ? FLY_SPRINT : FLY;
      else if (this.inWater) speed = WALK * 0.45;
      else if (this.sneak) speed = SNEAK;
      else if (this.sprint) speed = SPRINT;
      else speed = WALK;

      this.vel.x = wx * speed;
      this.vel.z = wz * speed;

      if (this.fly) {
        let vy = 0;
        if (keys['Space']) vy += speed;
        if (keys['ShiftLeft'] || keys['ShiftRight']) vy -= speed;
        this.vel.y = vy;
      } else if (this.inWater) {
        this.vel.y -= GRAVITY * 0.25 * dt;
        if (this.vel.y < -2.5) this.vel.y = -2.5;
        if (keys['Space']) this.vel.y = 3.6;
      } else {
        this.vel.y -= GRAVITY * dt;
        if (this.vel.y < -TERMINAL) this.vel.y = -TERMINAL;
        if (keys['Space'] && this.onGround) {
          this.vel.y = JUMP_V;
          this.onGround = false;
        }
      }

      // integrate with substeps + per-axis collision
      const dist = this.vel.length() * dt;
      const steps = Math.max(1, Math.ceil(dist / 0.4));
      const sdt = dt / steps;
      this.onGround = false;
      for (let i = 0; i < steps; i++) {
        this.moveAxis('x', this.vel.x * sdt);
        this.moveAxis('y', this.vel.y * sdt);
        this.moveAxis('z', this.vel.z * sdt);
      }

      // fell out of the world -> respawn
      if (this.pos.y < -10) this.respawn();

      // footsteps
      if (this.onGround && !this.fly) {
        const moved = Math.hypot(this.vel.x, this.vel.z) * dt;
        this.stepDist += moved;
        if (this.stepDist > 2.1) {
          this.stepDist = 0;
          const below = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.2), Math.floor(this.pos.z));
          if (this.onStep) this.onStep(materialOf(below));
        }
      }

      // splash into water
      if (this.inWater && !this.wasInWater && this.vel.y < -0.1 && this.onSplash) this.onSplash();
    }

    respawn() {
      const h = this.world.heightAt(Math.floor(this.pos.x), Math.floor(this.pos.z));
      this.pos.y = Math.max(h + 1, World.SEA + 2);
      this.vel.set(0, 0, 0);
    }
  }

  window.Player = Player;
})();