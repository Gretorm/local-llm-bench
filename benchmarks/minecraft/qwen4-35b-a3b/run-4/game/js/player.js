/* player.js — player controller: physics, input, mining/placing, inventory, survival stats. */
(function (root) {
  "use strict";

  const EYE = 1.62;
  const HW = 0.3;
  const HEIGHT = 1.8;
  const GRAVITY = 28;
  const JUMP_V = 8.4;
  const REACH = 4.5;

  class Player {
    constructor(world, game) {
      this.world = world;
      this.game = game;
      this.pos = { x: 0.5, y: 70, z: 0.5 }; // feet
      this.vel = { x: 0, y: 0, z: 0 };
      this.yaw = 0;
      this.pitch = 0;
      this.onGround = false;
      this.hw = HW;
      this.height = HEIGHT;
      this.health = 20;
      this.food = 20;
      this.foodDrain = 0;
      this.regenTimer = 0;
      this.starveTimer = 0;
      this.fallStart = null;
      this.spawn = { x: 0.5, y: 70, z: 0.5 };
      this.inventory = new Array(36).fill(null); // {id, count, dur}
      this.selected = 0;
      this.dead = false;
      this.swing = 0;          // 0..1 animation
      this.mineProgress = 0;
      this.mineTarget = null;
      this.digSoundTimer = 0;
      this.attackCd = 0;
      this.inWater = false;
      this.wasInWater = false;
      this.sneakEdgeGuard = false;
    }

    eyePos() {
      return { x: this.pos.x, y: this.pos.y + EYE, z: this.pos.z };
    }

    viewDir() {
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      return { x: Math.sin(this.yaw) * cp, y: -sp, z: -Math.cos(this.yaw) * cp };
    }

    heldItem() {
      return this.inventory[this.selected];
    }

    // ---------- inventory ----------
    addItem(id, count) {
      const stackSize = Blocks.isItem(id) && Blocks.ITEMS[id].tool ? 1 : 64;
      let left = count;
      // merge into existing
      for (let i = 0; i < 36 && left > 0; i++) {
        const s = this.inventory[i];
        if (s && s.id === id && s.count < stackSize) {
          const add = Math.min(stackSize - s.count, left);
          s.count += add;
          left -= add;
        }
      }
      // empty slots
      for (let i = 0; i < 36 && left > 0; i++) {
        if (!this.inventory[i]) {
          const add = Math.min(stackSize, left);
          this.inventory[i] = { id, count: add };
          if (Blocks.isItem(id) && Blocks.ITEMS[id].tool) {
            this.inventory[i].dur = Blocks.ITEMS[id].tool.durability;
          }
          left -= add;
        }
      }
      return left === 0;
    }

    consumeSelected(count) {
      const s = this.inventory[this.selected];
      if (!s) return;
      s.count -= count;
      if (s.count <= 0) this.inventory[this.selected] = null;
    }

    // ---------- damage / survival ----------
    takeDamage(amount, srcX, srcZ) {
      if (this.dead) return;
      this.health -= amount;
      AudioSys.hurt();
      this.game.flashHurt();
      const dx = this.pos.x - srcX, dz = this.pos.z - srcZ;
      const d = Math.hypot(dx, dz) || 1;
      this.vel.x = dx / d * 7;
      this.vel.z = dz / d * 7;
      this.vel.y = Math.max(this.vel.y, 5);
      if (this.health <= 0) {
        this.health = 0;
        this.dead = true;
        this.game.onPlayerDeath();
      }
    }

    respawn() {
      this.dead = false;
      this.health = 20;
      this.food = Math.max(this.food, 6);
      this.vel = { x: 0, y: 0, z: 0 };
      this.pos.x = this.spawn.x;
      this.pos.y = this.spawn.y;
      this.pos.z = this.spawn.z;
      this.game.onRespawn();
    }

    findSpawn() {
      // search outward from 0,0 for a grass surface above sea level
      for (let r = 0; r < 64; r++) {
        for (let a = 0; a < 8; a++) {
          const x = Math.round(Math.cos(a * Math.PI / 4) * r);
          const z = Math.round(Math.sin(a * Math.PI / 4) * r);
          const y = this.world.surfaceY(x, z);
          if (y > WorldMod.SEA_LEVEL && this.world.getBlock(x, y, z) === 1) {
            this.spawn = { x: x + 0.5, y: y + 1, z: z + 0.5 };
            this.pos.x = this.spawn.x;
            this.pos.y = this.spawn.y;
            this.pos.z = this.spawn.z;
            return;
          }
        }
      }
      // fallback: any solid surface near origin
      const y = this.world.surfaceY(0, 0);
      this.spawn = { x: 0.5, y: Math.max(y + 1, 2), z: 0.5 };
      this.pos.x = this.spawn.x;
      this.pos.y = this.spawn.y;
      this.pos.z = this.spawn.z;
    }

    // ---------- main update ----------
    update(dt, input) {
      if (this.dead) return;
      const world = this.world;

      // --- environment ---
      const headBlock = world.getBlock(this.pos.x, this.pos.y + EYE, this.pos.z);
      const footBlock = world.getBlock(this.pos.x, this.pos.y + 0.4, this.pos.z);
      this.inWater = footBlock === 12 || headBlock === 12;
      if (this.inWater && !this.wasInWater && this.vel.y < -4) AudioSys.splash();
      this.wasInWater = this.inWater;

      // --- horizontal movement ---
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      // forward = (sy, 0, -cy), right = (cy, 0, sy)
      let dx = 0, dz = 0;
      if (input.forward) { dx += sy; dz += -cy; }
      if (input.back) { dx += -sy; dz += cy; }
      if (input.right) { dx += cy; dz += sy; }
      if (input.left) { dx += -cy; dz += -sy; }
      const len = Math.hypot(dx, dz);
      if (len > 0) { dx /= len; dz /= len; }

      this.sneak = !!input.sneak;
      let speed = 4.3;
      if (this.inWater) speed = 2.4;
      else if (this.sneak) speed = 1.4;
      else if (input.sprint && input.forward && this.food > 6) speed = 5.6;

      const accel = this.onGround ? 12 : 2.5;
      const k = Math.min(1, accel * dt);
      this.vel.x += (dx * speed - this.vel.x) * k;
      this.vel.z += (dz * speed - this.vel.z) * k;

      // --- vertical ---
      if (this.inWater) {
        this.vel.y -= 5 * dt;
        if (this.vel.y < -2.5) this.vel.y = -2.5;
        if (input.jump) this.vel.y = 3.2;
      } else {
        this.vel.y -= GRAVITY * dt;
        if (this.vel.y < -50) this.vel.y = -50;
        if (input.jump && this.onGround) {
          this.vel.y = JUMP_V;
          this.onGround = false;
        }
      }

      // --- integrate with collision ---
      const oldX = this.pos.x, oldZ = this.pos.z;
      const res = Phys.move(world, this, dt);
      this.onGround = res.onGround;

      // sneak: don't walk off edges
      if (this.sneak && this.onGround && !this.inWater) {
        if (!this.groundBelow(this.pos.x, this.pos.y, this.pos.z)) {
          this.pos.x = oldX;
          this.pos.z = oldZ;
          this.vel.x = 0;
          this.vel.z = 0;
        }
      }

      // --- fall damage ---
      if (this.onGround) {
        if (this.fallStart !== null) {
          const dist = this.fallStart - this.pos.y;
          if (dist > 3.5 && !this.inWater) {
            this.takeDamage(Math.floor(dist - 3.5), this.pos.x, this.pos.z + 0.001);
          }
          this.fallStart = null;
        }
      } else {
        if (this.fallStart === null) this.fallStart = this.pos.y;
        else this.fallStart = Math.max(this.fallStart, this.pos.y);
      }

      // --- survival stats ---
      const exertion = (input.sprint && input.forward ? 0.06 : 0) + (this.mouse0Held ? 0.05 : 0) + (Math.hypot(this.vel.x, this.vel.z) > 4.5 ? 0.04 : 0);
      this.foodDrain += dt * (0.045 + exertion);
      if (this.foodDrain >= 1) {
        this.foodDrain -= 1;
        this.food = Math.max(0, this.food - 1);
      }
      if (this.food <= 0) {
        this.starveTimer += dt;
        if (this.starveTimer >= 4) {
          this.starveTimer = 0;
          this.takeDamage(1, this.pos.x, this.pos.z + 0.001);
        }
      } else if (this.food >= 18 && this.health < 20) {
        this.regenTimer += dt;
        if (this.regenTimer >= 4) {
          this.regenTimer = 0;
          this.health = Math.min(20, this.health + 1);
          this.foodDrain += 0.5;
        }
      } else {
        this.regenTimer = 0;
      }

      // --- look target ---
      this.attackCd = Math.max(0, this.attackCd - dt);
      this.swing = Math.max(0, this.swing - dt * 3.2);
      const eye = this.eyePos();
      const dir = this.viewDir();
      this.target = Phys.raycast(world, eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, REACH);

      // --- mining / attacking ---
      this.mouse0Held = !!input.mouse0;
      if (this.mouse0Held) {
        // attack mobs first
        const mob = this.raycastMob(eye, dir, 3.6);
        if (mob) {
          if (this.attackCd <= 0) {
            this.attackCd = 0.5;
            this.swing = 1;
            const held = this.heldItem();
            this.game.entities.hurtMob(mob, Blocks.heldDamage(held ? held.id : 0), this.pos.x, this.pos.z);
            this.useToolDurability(1);
          }
          this.mineTarget = null;
          this.mineProgress = 0;
        } else if (this.target) {
          this.mine(dt);
        } else {
          this.mineTarget = null;
          this.mineProgress = 0;
        }
      } else {
        this.mineTarget = null;
        this.mineProgress = 0;
      }
    }

    groundBelow(x, y, z) {
      const hw = this.hw - 0.02;
      const yy = Math.floor(y - 0.05);
      for (const cx of [x - hw, x + hw]) {
        for (const cz of [z - hw, z + hw]) {
          if (Phys.blockSolid(this.world, Math.floor(cx), yy, Math.floor(cz))) return true;
        }
      }
      return false;
    }

    raycastMob(eye, dir, maxDist) {
      let best = null, bestT = maxDist;
      for (const m of this.game.entities.mobs) {
        const min = [m.pos.x - m.hw, m.pos.y, m.pos.z - m.hw];
        const max = [m.pos.x + m.hw, m.pos.y + m.height, m.pos.z + m.hw];
        const t = Phys.rayAABB(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, min, max, maxDist);
        if (t !== null && t < bestT) { bestT = t; best = m; }
      }
      return best;
    }

    mine(dt) {
      const t = this.target;
      const def = Blocks.BLOCKS[t.id];
      if (!this.mineTarget || this.mineTarget.x !== t.x || this.mineTarget.y !== t.y || this.mineTarget.z !== t.z) {
        this.mineTarget = { x: t.x, y: t.y, z: t.z };
        this.mineProgress = 0;
        this.digSoundTimer = 0;
      }
      if (def.hardness < 0) return; // unbreakable
      const held = this.heldItem();
      const speed = Blocks.miningSpeed(held ? held.id : 0, t.id);
      const time = Math.max(0.05, def.hardness / speed);
      this.mineProgress += dt;
      this.swing = Math.max(this.swing, 0.6);
      this.digSoundTimer -= dt;
      if (this.digSoundTimer <= 0) {
        this.digSoundTimer = 0.24;
        AudioSys.dig(def.sound);
      }
      if (this.mineProgress >= time) {
        this.mineProgress = 0;
        this.breakBlock(t);
      }
    }

    breakBlock(t) {
      const def = Blocks.BLOCKS[t.id];
      const held = this.heldItem();
      AudioSys.breakBlock(def.sound);
      this.game.entities.spawnParticles(t.x + 0.5, t.y + 0.5, t.z + 0.5, def.tiles.all !== undefined ? def.tiles.all : def.tiles.side, 14, 3);
      this.world.setBlock(t.x, t.y, t.z, 0);
      if (Blocks.canDrop(held ? held.id : 0, t.id)) {
        const dropId = def.drop;
        if (dropId !== null) {
          this.game.entities.spawnDrop(dropId, 1, t.x + 0.5, t.y + 0.3, t.z + 0.5);
        }
      }
      this.useToolDurability(1);
      this.swing = 1;
    }

    useToolDurability(amount) {
      const s = this.heldItem();
      if (!s) return;
      const it = Blocks.ITEMS[s.id];
      if (!it || !it.tool) return;
      s.dur = (s.dur === undefined ? it.tool.durability : s.dur) - amount;
      if (s.dur <= 0) {
        this.inventory[this.selected] = null;
        AudioSys.breakBlock("wood");
      }
    }

    // right click: place / use / open crafting table
    usePressed() {
      if (this.dead) return;
      const held = this.heldItem();

      // eat food
      if (held && Blocks.isItem(held.id) && Blocks.ITEMS[held.id].food > 0 && this.food < 20) {
        this.food = Math.min(20, this.food + Blocks.ITEMS[held.id].food);
        this.consumeSelected(1);
        AudioSys.eat();
        this.swing = 1;
        return;
      }

      const t = this.target;
      if (!t) return;

      // crafting table -> open UI
      if (t.id === 21) {
        this.game.openCrafting(3);
        return;
      }

      if (!held || !Blocks.isBlock(held.id)) return;
      const px = t.x + t.nx, py = t.y + t.ny, pz = t.z + t.nz;
      const existing = this.world.getBlock(px, py, pz);
      if (existing !== 0 && !Blocks.BLOCKS[existing].replaceable) return;
      // don't place inside the player
      const bx0 = px, bx1 = px + 1, by0 = py, by1 = py + 1, bz0 = pz, bz1 = pz + 1;
      const pxx0 = this.pos.x - this.hw, pxx1 = this.pos.x + this.hw;
      const pyy0 = this.pos.y, pyy1 = this.pos.y + this.height;
      const pzz0 = this.pos.z - this.hw, pzz1 = this.pos.z + this.hw;
      if (bx0 < pxx1 && bx1 > pxx0 && by0 < pyy1 && by1 > pyy0 && bz0 < pzz1 && bz1 > pzz0) return;
      // don't place inside mobs
      for (const m of this.game.entities.mobs) {
        const m0 = [m.pos.x - m.hw, m.pos.y, m.pos.z - m.hw];
        const m1 = [m.pos.x + m.hw, m.pos.y + m.height, m.pos.z + m.hw];
        if (bx0 < m1[0] && bx1 > m0[0] && by0 < m1[1] && by1 > m0[1] && bz0 < m1[2] && bz1 > m0[2]) return;
      }
      this.world.setBlock(px, py, pz, held.id);
      AudioSys.place(Blocks.BLOCKS[held.id].sound);
      this.consumeSelected(1);
      this.swing = 1;
    }
  }

  root.PlayerClass = Player;
  root.PLAYER_CONST = { EYE, HW, HEIGHT, REACH };
})(typeof window !== "undefined" ? window : globalThis);