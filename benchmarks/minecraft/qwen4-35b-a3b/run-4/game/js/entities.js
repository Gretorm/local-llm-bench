/* entities.js — mobs, item drops, particles, spawning. */
(function (root) {
  "use strict";

  const GRAVITY = 28;

  // ---------- mob definitions ----------
  // parts: {ox,oy,oz,w,h,d,color:[r,g,b], leg?:bool, arm?:bool}
  // local space: feet at y=0, centered on x/z, facing +Z
  const MOB_DEFS = {
    pig: {
      hp: 10, speed: 1.1, hw: 0.45, height: 1.0, drops: [{ id: 104, min: 1, max: 2 }],
      sound: "pig", passive: true,
      parts: [
        { ox: -0.3, oy: 0.4, oz: -0.45, w: 0.6, h: 0.5, d: 0.9, color: [0.85, 0.55, 0.6] },
        { ox: -0.25, oy: 0, oz: -0.4, w: 0.16, h: 0.4, d: 0.16, color: [0.75, 0.45, 0.5], leg: true },
        { ox: 0.09, oy: 0, oz: -0.4, w: 0.16, h: 0.4, d: 0.16, color: [0.75, 0.45, 0.5], leg: true },
        { ox: -0.25, oy: 0, oz: 0.24, w: 0.16, h: 0.4, d: 0.16, color: [0.75, 0.45, 0.5], leg: true },
        { ox: 0.09, oy: 0, oz: 0.24, w: 0.16, h: 0.4, d: 0.16, color: [0.75, 0.45, 0.5], leg: true },
        { ox: -0.22, oy: 0.55, oz: 0.45, w: 0.44, h: 0.44, d: 0.4, color: [0.88, 0.6, 0.65], head: true },
        { ox: -0.1, oy: 0.62, oz: 0.85, w: 0.2, h: 0.16, d: 0.1, color: [0.8, 0.45, 0.5] },
        { ox: -0.18, oy: 0.85, oz: 0.86, w: 0.07, h: 0.07, d: 0.03, color: [0.1, 0.1, 0.1] },
        { ox: 0.11, oy: 0.85, oz: 0.86, w: 0.07, h: 0.07, d: 0.03, color: [0.1, 0.1, 0.1] },
      ],
    },
    cow: {
      hp: 10, speed: 1.0, hw: 0.5, height: 1.3, drops: [{ id: 105, min: 1, max: 2 }],
      sound: "cow", passive: true,
      parts: [
        { ox: -0.35, oy: 0.5, oz: -0.55, w: 0.7, h: 0.6, d: 1.1, color: [0.35, 0.24, 0.16] },
        { ox: -0.3, oy: 0, oz: -0.5, w: 0.18, h: 0.5, d: 0.18, color: [0.3, 0.2, 0.13], leg: true },
        { ox: 0.12, oy: 0, oz: -0.5, w: 0.18, h: 0.5, d: 0.18, color: [0.3, 0.2, 0.13], leg: true },
        { ox: -0.3, oy: 0, oz: 0.32, w: 0.18, h: 0.5, d: 0.18, color: [0.3, 0.2, 0.13], leg: true },
        { ox: 0.12, oy: 0, oz: 0.32, w: 0.18, h: 0.5, d: 0.18, color: [0.3, 0.2, 0.13], leg: true },
        { ox: -0.28, oy: 0.75, oz: 0.55, w: 0.56, h: 0.5, d: 0.45, color: [0.4, 0.28, 0.18], head: true },
        { ox: -0.14, oy: 0.85, oz: 1.0, w: 0.28, h: 0.2, d: 0.12, color: [0.55, 0.45, 0.4] },
        { ox: -0.24, oy: 1.25, oz: 0.6, w: 0.08, h: 0.12, d: 0.08, color: [0.85, 0.82, 0.75] },
        { ox: 0.16, oy: 1.25, oz: 0.6, w: 0.08, h: 0.12, d: 0.08, color: [0.85, 0.82, 0.75] },
        { ox: -0.22, oy: 1.05, oz: 1.01, w: 0.07, h: 0.07, d: 0.03, color: [0.1, 0.1, 0.1] },
        { ox: 0.15, oy: 1.05, oz: 1.01, w: 0.07, h: 0.07, d: 0.03, color: [0.1, 0.1, 0.1] },
      ],
    },
    sheep: {
      hp: 8, speed: 1.0, hw: 0.45, height: 1.2, drops: [{ id: 22, min: 1, max: 2 }],
      sound: "sheep", passive: true,
      parts: [
        { ox: -0.35, oy: 0.45, oz: -0.45, w: 0.7, h: 0.6, d: 0.9, color: [0.92, 0.92, 0.9] },
        { ox: -0.28, oy: 0, oz: -0.38, w: 0.14, h: 0.45, d: 0.14, color: [0.75, 0.72, 0.68], leg: true },
        { ox: 0.14, oy: 0, oz: -0.38, w: 0.14, h: 0.45, d: 0.14, color: [0.75, 0.72, 0.68], leg: true },
        { ox: -0.28, oy: 0, oz: 0.24, w: 0.14, h: 0.45, d: 0.14, color: [0.75, 0.72, 0.68], leg: true },
        { ox: 0.14, oy: 0, oz: 0.24, w: 0.14, h: 0.45, d: 0.14, color: [0.75, 0.72, 0.68], leg: true },
        { ox: -0.2, oy: 0.6, oz: 0.45, w: 0.4, h: 0.42, d: 0.42, color: [0.85, 0.82, 0.78], head: true },
        { ox: -0.14, oy: 0.82, oz: 0.88, w: 0.07, h: 0.07, d: 0.03, color: [0.1, 0.1, 0.1] },
        { ox: 0.07, oy: 0.82, oz: 0.88, w: 0.07, h: 0.07, d: 0.03, color: [0.1, 0.1, 0.1] },
      ],
    },
    zombie: {
      hp: 20, speed: 2.4, hw: 0.3, height: 1.95, drops: [],
      sound: "zombie", passive: false, hostile: true, damage: 3,
      parts: [
        { ox: -0.25, oy: 0, oz: -0.13, w: 0.24, h: 0.75, d: 0.26, color: [0.16, 0.16, 0.35], leg: true },
        { ox: 0.01, oy: 0, oz: -0.13, w: 0.24, h: 0.75, d: 0.26, color: [0.16, 0.16, 0.35], leg: true },
        { ox: -0.25, oy: 0.75, oz: -0.13, w: 0.5, h: 0.75, d: 0.26, color: [0.1, 0.32, 0.5] },
        { ox: -0.47, oy: 1.35, oz: 0.13, w: 0.2, h: 0.2, d: 0.75, color: [0.3, 0.55, 0.3], arm: true },
        { ox: 0.27, oy: 1.35, oz: 0.13, w: 0.2, h: 0.2, d: 0.75, color: [0.3, 0.55, 0.3], arm: true },
        { ox: -0.24, oy: 1.5, oz: -0.24, w: 0.48, h: 0.45, d: 0.48, color: [0.3, 0.55, 0.3], head: true },
        { ox: -0.16, oy: 1.72, oz: 0.25, w: 0.09, h: 0.09, d: 0.03, color: [0.05, 0.1, 0.05] },
        { ox: 0.07, oy: 1.72, oz: 0.25, w: 0.09, h: 0.09, d: 0.03, color: [0.05, 0.1, 0.05] },
      ],
    },
  };

  // ---------- entity manager ----------
  class EntityManager {
    constructor(world) {
      this.world = world;
      this.drops = [];
      this.mobs = [];
      this.particles = [];
      this.spawnTimer = 3;
      this.rng = Math.random;
    }

    spawnDrop(itemId, count, x, y, z) {
      this.drops.push({
        kind: "item", itemId, count,
        pos: { x, y, z }, vel: { x: (this.rng() - 0.5) * 2, y: 2, z: (this.rng() - 0.5) * 2 },
        hw: 0.14, height: 0.28,
        age: 0, spin: this.rng() * Math.PI * 2,
      });
    }

    spawnMob(type, x, y, z) {
      const def = MOB_DEFS[type];
      this.mobs.push({
        kind: "mob", type, def,
        pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 },
        hw: def.hw, height: def.height,
        yaw: this.rng() * Math.PI * 2,
        hp: def.hp, onGround: false,
        aiTimer: 1 + this.rng() * 3, state: "idle",
        walkPhase: 0, hurtFlash: 0, attackCd: 0,
        soundCd: 2 + this.rng() * 8,
        removing: false,
      });
    }

    spawnParticles(x, y, z, tile, count, speed) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          pos: { x: x + this.rng(), y: y + this.rng(), z: z + this.rng() },
          vel: {
            x: (this.rng() - 0.5) * (speed || 3),
            y: this.rng() * (speed || 3) * 0.8 + 1,
            z: (this.rng() - 0.5) * (speed || 3),
          },
          life: 0.5 + this.rng() * 0.5,
          maxLife: 1,
          tile,
          size: 0.06 + this.rng() * 0.06,
        });
      }
    }

    // ctx: {player, day, damagePlayer(amount, srcX, srcZ), pickup(itemId,count)->bool, hurtMob(mob,dmg,srcX,srcZ)}
    update(dt, ctx) {
      const world = this.world;

      // ---- drops ----
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.age += dt;
        d.spin += dt * 1.5;
        // gravity
        d.vel.y -= GRAVITY * dt;
        if (d.vel.y < -50) d.vel.y = -50;
        // magnet toward player
        const px = ctx.player.pos.x, py = ctx.player.pos.y + 0.9, pz = ctx.player.pos.z;
        const dx = px - d.pos.x, dy = py - d.pos.y, dz = pz - d.pos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (d.age > 0.4 && dist < 2.2) {
          d.vel.x = dx / dist * 4; d.vel.y = dy / dist * 4 + 1; d.vel.z = dz / dist * 4;
        }
        Phys.move(world, d, dt);
        if (d.age > 300 || d.pos.y < -10) this.drops.splice(i, 1);
        else if (d.age > 0.4 && dist < 1.1) {
          if (ctx.pickup(d.itemId, d.count)) this.drops.splice(i, 1);
        }
      }

      // ---- mobs ----
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        if (m.removing) { this.mobs.splice(i, 1); continue; }
        this.updateMob(m, dt, ctx);
        // cull far away
        const ddx = m.pos.x - ctx.player.pos.x, ddz = m.pos.z - ctx.player.pos.z;
        if (ddx * ddx + ddz * ddz > 140 * 140 || m.pos.y < -10) this.mobs.splice(i, 1);
      }

      // ---- particles ----
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vel.y -= 18 * dt;
        p.pos.x += p.vel.x * dt;
        p.pos.y += p.vel.y * dt;
        p.pos.z += p.vel.z * dt;
        if (Phys.blockSolid(world, Math.floor(p.pos.x), Math.floor(p.pos.y), Math.floor(p.pos.z))) {
          p.pos.y -= p.vel.y * dt;
          p.vel.y = 0;
          p.vel.x *= 0.8; p.vel.z *= 0.8;
        }
      }

      // ---- spawning ----
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 3;
        this.trySpawn(ctx);
      }
    }

    updateMob(m, dt, ctx) {
      const world = this.world;
      const def = m.def;
      m.hurtFlash = Math.max(0, m.hurtFlash - dt);
      m.attackCd = Math.max(0, m.attackCd - dt);

      const px = ctx.player.pos.x, pz = ctx.player.pos.z;
      const distToPlayer = Math.hypot(px - m.pos.x, pz - m.pos.z);

      // zombies despawn in daylight
      if (def.hostile && ctx.day > 0.55 && distToPlayer > 24) {
        m.removing = true;
        return;
      }

      // ambient sounds
      m.soundCd -= dt;
      if (m.soundCd <= 0) {
        m.soundCd = 6 + Math.random() * 14;
        if (distToPlayer < 18 && Math.random() < 0.5) AudioSys.mobSound(def.sound);
      }

      // AI
      m.aiTimer -= dt;
      let speed = 0;
      if (def.hostile && distToPlayer < 26 && (ctx.day < 0.35 || distToPlayer < 9)) {
        // chase
        m.state = "chase";
        const dx = px - m.pos.x, dz = pz - m.pos.z;
        m.yaw = Math.atan2(dx, dz);
        speed = def.speed;
        if (distToPlayer < 1.7 && m.attackCd <= 0) {
          m.attackCd = 1.0;
          ctx.damagePlayer(def.damage, m.pos.x, m.pos.z);
          AudioSys.mobSound("zombie");
        }
      } else {
        if (m.aiTimer <= 0) {
          if (m.state === "wander") {
            m.state = "idle";
            m.aiTimer = 2 + Math.random() * 4;
            speed = 0;
          } else {
            m.state = "wander";
            m.aiTimer = 2 + Math.random() * 3;
            m.yaw = Math.random() * Math.PI * 2;
            speed = def.speed * 0.7;
          }
        } else if (m.state === "wander") {
          speed = def.speed * 0.7;
        }
      }

      m.vel.x = Math.sin(m.yaw) * speed;
      m.vel.z = Math.cos(m.yaw) * speed;
      m.vel.y -= GRAVITY * dt;
      if (m.vel.y < -50) m.vel.y = -50;

      // water buoyancy
      if (world.isLiquid(m.pos.x, m.pos.y + m.height * 0.5, m.pos.z)) {
        m.vel.y = Math.max(m.vel.y, -1.5);
        if (ctx.playerInWaterSwim) m.vel.y += 6 * dt;
      }

      const res = Phys.move(world, m, dt);
      m.onGround = res.onGround;
      if ((res.hitX || res.hitZ) && m.onGround && speed > 0) {
        m.vel.y = 7.5; // hop over obstacles
      }
      if (speed > 0) m.walkPhase += dt * speed * 3.2;
    }

    trySpawn(ctx) {
      const world = this.world;
      const p = ctx.player.pos;
      let passive = 0, hostile = 0;
      for (const m of this.mobs) {
        if (m.def.hostile) hostile++; else passive++;
      }

      // passive animals in daytime
      if (passive < 10 && ctx.day > 0.4 && Math.random() < 0.65) {
        for (let attempt = 0; attempt < 10; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 20 + Math.random() * 40;
          const x = Math.floor(p.x + Math.cos(ang) * r);
          const z = Math.floor(p.z + Math.sin(ang) * r);
          const y = world.surfaceY(x, z);
          if (y < 0 || y + 2 >= WorldMod.HEIGHT) continue;
          if (world.getBlock(x, y, z) !== 1) continue; // grass only
          if (world.getBlock(x, y + 1, z) !== 0 || world.getBlock(x, y + 2, z) !== 0) continue;
          const roll = Math.random();
          const type = roll < 0.4 ? "pig" : roll < 0.75 ? "cow" : "sheep";
          this.spawnMob(type, x + 0.5, y + 1, z + 0.5);
          break;
        }
      }

      // zombies at night
      if (hostile < 8 && ctx.day < 0.3) {
        for (let attempt = 0; attempt < 10; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 16 + Math.random() * 32;
          const x = Math.floor(p.x + Math.cos(ang) * r);
          const z = Math.floor(p.z + Math.sin(ang) * r);
          const dist = Math.hypot(x - p.x, z - p.z);
          if (dist < 12) continue;
          const y = world.surfaceY(x, z);
          if (y < 0 || y + 2 >= WorldMod.HEIGHT) continue;
          const ground = world.getBlock(x, y, z);
          if (ground === 0 || ground === 12) continue;
          if (world.getBlock(x, y + 1, z) !== 0 || world.getBlock(x, y + 2, z) !== 0) continue;
          this.spawnMob("zombie", x + 0.5, y + 1, z + 0.5);
          break;
        }
      }
    }

    hurtMob(mob, dmg, srcX, srcZ) {
      mob.hp -= dmg;
      mob.hurtFlash = 0.25;
      const dx = mob.pos.x - srcX, dz = mob.pos.z - srcZ;
      const d = Math.hypot(dx, dz) || 1;
      mob.vel.x = dx / d * 6;
      mob.vel.z = dz / d * 6;
      mob.vel.y = 4;
      AudioSys.mobSound(mob.def.sound);
      if (mob.hp <= 0) {
        mob.removing = true;
        for (const drop of mob.def.drops) {
          const n = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
          this.spawnDrop(drop.id, n, mob.pos.x, mob.pos.y + 0.5, mob.pos.z);
        }
      }
    }

    // ---------- rendering ----------
    render(renderer, params) {
      const gl = renderer.gl;
      const camRight = params.camRight, camUp = params.camUp, camFwd = params.camFwd;

      // item drops
      for (const d of this.drops) {
        const bob = Math.sin(d.age * 2.5) * 0.08;
        if (Blocks.isBlock(d.itemId)) {
          const mesh = this._dropCube(d.itemId);
          // rotate around the cube's center: T(pos) * Ry * T(-0.14,-0.14,-0.14)
          const m = U.M.create();
          U.M.translate(m, d.pos.x, d.pos.y + bob, d.pos.z);
          const R = U.M.create(); U.M.rotateY(R, d.spin);
          U.M.multiply(m, m, R);
          const C = U.M.create(); U.M.translate(C, -0.14, -0.14, -0.14);
          U.M.multiply(m, m, C);
          renderer.drawMesh(mesh, m, { alphaTest: true, noFog: false });
        } else {
          // billboard quad with icon
          const tile = Blocks.iconTile(d.itemId);
          const mesh = renderer.particleMesh(tile);
          const s = 0.4;
          const mat = new Float32Array([
            camRight[0] * s, camRight[1] * s, camRight[2] * s, 0,
            camUp[0] * s, camUp[1] * s, camUp[2] * s, 0,
            -camFwd[0], -camFwd[1], -camFwd[2], 0,
            d.pos.x, d.pos.y + 0.15 + bob, d.pos.z, 1,
          ]);
          renderer.drawMesh(mesh, mat, { alphaTest: true });
        }
      }

      // mobs
      for (const m of this.mobs) {
        this._renderMob(renderer, m, params);
      }

      // particles (billboard quads)
      for (const p of this.particles) {
        const mesh = renderer.particleMesh(p.tile);
        const s = p.size;
        const mat = new Float32Array([
          camRight[0] * s, camRight[1] * s, camRight[2] * s, 0,
          camUp[0] * s, camUp[1] * s, camUp[2] * s, 0,
          -camFwd[0], -camFwd[1], -camFwd[2], 0,
          p.pos.x, p.pos.y, p.pos.z, 1,
        ]);
        renderer.drawMesh(mesh, mat, { alphaTest: true });
      }
    }

    _dropCubeMeshes = new Map();
    _dropCube(itemId) {
      let mesh = this._dropCubeMeshes.get(itemId);
      if (mesh) return mesh;
      const def = Blocks.BLOCKS[itemId];
      const tiles = [
        def.tiles.side, def.tiles.side, def.tiles.top, def.tiles.bottom, def.tiles.side, def.tiles.side,
      ];
      mesh = Mesher.boxMesh(0.28, 0.28, 0.28, tiles);
      // offset so it's centered at origin-ish (we translate to pos)
      this._dropCubeMeshes.set(itemId, mesh);
      return mesh;
    }

    _mobMeshes = new Map();
    _partMesh(part) {
      let mesh = this._mobMeshes.get(part);
      if (mesh) return mesh;
      mesh = Mesher.boxMesh(part.w, part.h, part.d, TEX.T.mob_noise);
      this._mobMeshes.set(part, mesh);
      return mesh;
    }

    _renderMob(renderer, m, params) {
      const def = m.def;
      // model faces +Z locally; rotateY(yaw) maps +Z to (sin yaw, 0, cos yaw) = movement dir
      const base = U.M.create();
      U.M.identity(base);
      U.M.translate(base, m.pos.x, m.pos.y, m.pos.z);
      U.M.rotateY(base, m.yaw);

      const flash = m.hurtFlash > 0 ? 1.8 : 1.0;
      const swing = Math.sin(m.walkPhase) * 0.55;

      for (const part of def.parts) {
        const mesh = this._partMesh(part);
        let mat;
        if (part.leg || part.arm) {
          // rotate around a pivot inside the part
          const px = part.ox + part.w / 2;
          const py = part.arm ? part.oy + part.h / 2 : part.oy + part.h;
          const pz = part.oz + (part.arm ? part.oz + part.d : part.d / 2);
          const ang = part.leg
            ? swing * (part.oz + part.d / 2 > 0 ? 1 : -1)
            : -0.15 + swing * 0.3;
          const T1 = U.M.create(); U.M.translate(T1, px, py, pz);
          const R = U.M.create(); U.M.rotateX(R, ang);
          const T2 = U.M.create(); U.M.translate(T2, -px, -py, -pz);
          const local = U.M.create();
          U.M.multiply(local, T1, R);
          U.M.multiply(local, local, T2);
          mat = U.M.create();
          U.M.multiply(mat, base, local);
        } else {
          mat = U.M.create();
          const T = U.M.create(); U.M.translate(T, part.ox, part.oy, part.oz);
          U.M.multiply(mat, base, T);
        }
        const c = part.color;
        renderer.drawMesh(mesh, mat, {
          alphaTest: false,
          tint: [c[0] * flash, c[1] * flash, c[2] * flash, 1],
        });
      }
    }
  }

  const E = { EntityManager, MOB_DEFS };
  root.Entities = E;
})(typeof window !== "undefined" ? window : globalThis);