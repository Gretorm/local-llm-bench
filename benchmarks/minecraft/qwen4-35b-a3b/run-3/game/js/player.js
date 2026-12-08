/* ============ player.js : first-person controller, survival stats, inventory ============ */
"use strict";

const Player = {
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  yaw: 0, pitch: 0,
  health: 20, hunger: 20, air: 10,
  mode: "survival",
  flying: false,
  onGround: false,
  inWater: false, headInWater: false,
  inventory: new Array(36).fill(null), // {id, count, dur?}
  selected: 0,
  spawnPoint: new THREE.Vector3(),
  dead: false,

  // movement internals
  sprinting: false, sneaking: false,
  fallFrom: null,
  hungerDrain: 0, regenT: 0, starveT: 0, drownT: 0,
  bobPhase: 0, bobAmp: 0,
  fov: 70, targetFov: 70,
  lastSpaceT: 0, lastWPress: 0, wDouble: false,
  eatT: 0, eating: false,
  attackCd: 0,
  swingT: 1, // viewmodel swing animation 0..1 (1 = idle)
  thirdPerson: 0, // 0 first, 1 back, 2 front
  model: null,
  walkAnim: 0,

  hw: 0.3, height: 1.8, eyeH: 1.62,

  init(mode) {
    this.mode = mode;
    this.health = 20; this.hunger = 20; this.air = 10;
    this.inventory = new Array(36).fill(null);
    this.selected = 0;
    this.flying = false;
    this.dead = false;
    this.vel.set(0, 0, 0);
    this.yaw = 0; this.pitch = 0;
    this.fallFrom = null;
    this.hungerDrain = 0; this.eatT = 0; this.eating = false;
    if (!this.model) {
      this.model = Ents.buildPlayer();
      Game.scene.add(this.model);
    }
    this.model.visible = false;
  },

  placeAtSpawn(sp) {
    this.pos.copy(sp);
    // find actual ground
    let y = Math.floor(sp.y);
    for (let yy = WORLD_H - 2; yy > 0; yy--) {
      const id = World.getBlock(Math.floor(sp.x), yy, Math.floor(sp.z));
      if (Blocks.isSolid(id)) { y = yy + 1; break; }
    }
    this.pos.y = y + 0.1;
    this.spawnPoint.copy(this.pos);
  },

  eyePos() {
    const sneakOff = this.sneaking ? -0.12 : 0;
    return new THREE.Vector3(this.pos.x, this.pos.y + this.eyeH + sneakOff, this.pos.z);
  },
  lookDir() {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  },

  /* ---------------- inventory ---------------- */
  getHeld() { return this.inventory[this.selected]; },
  addItem(id, count) {
    const stackSize = Blocks.stackSize(id);
    const isTool = Blocks.isItem(id) && Blocks.items[id] && Blocks.items[id].tool;
    // first pass: merge into existing stacks
    if (!isTool && stackSize > 1) {
      for (let i = 0; i < 36 && count > 0; i++) {
        const s = this.inventory[i];
        if (s && s.id === id && s.count < stackSize) {
          const add = Math.min(stackSize - s.count, count);
          s.count += add; count -= add;
        }
      }
    }
    // second pass: empty slots
    for (let i = 0; i < 36 && count > 0; i++) {
      if (!this.inventory[i]) {
        const add = isTool ? 1 : Math.min(stackSize, count);
        const st = { id, count: add };
        if (isTool) st.dur = Blocks.items[id].tool.durability;
        this.inventory[i] = st;
        count -= add;
      }
    }
    return count; // leftover
  },
  countItem(id) {
    let n = 0;
    for (const s of this.inventory) if (s && s.id === id) n += s.count;
    return n;
  },
  removeItem(id, count) {
    for (let i = 0; i < 36 && count > 0; i++) {
      const s = this.inventory[i];
      if (s && s.id === id) {
        const take = Math.min(s.count, count);
        s.count -= take; count -= take;
        if (s.count <= 0) this.inventory[i] = null;
      }
    }
    return count === 0;
  },
  consumeHeld(n) {
    if (this.mode === "creative") return;
    const s = this.inventory[this.selected];
    if (!s) return;
    s.count -= (n || 1);
    if (s.count <= 0) this.inventory[this.selected] = null;
  },
  damageHeld(amount) {
    if (this.mode === "creative") return;
    const s = this.inventory[this.selected];
    if (!s) return;
    const it = Blocks.items[s.id];
    if (!it || !it.tool) return;
    s.dur -= amount;
    if (s.dur <= 0) {
      this.inventory[this.selected] = null;
      AudioSys.play("tool_break");
      UI.toast("Your tool broke!");
    }
    UI.markDirty();
  },
  durabilityOf(slot) {
    const s = this.inventory[slot];
    if (!s) return null;
    const it = Blocks.items[s.id];
    if (!it || !it.tool) return null;
    return s.dur / it.tool.durability;
  },

  /* ---------------- actions ---------------- */
  startSwing() { this.swingT = 0; },

  tryAttack() {
    if (this.attackCd > 0) return;
    const eye = this.eyePos(), dir = this.lookDir();
    // find nearest mob along ray within reach
    const reach = this.mode === "creative" ? 5 : 4.5;
    let best = null, bestT = reach;
    // block hit distance first
    const blockHit = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, reach);
    if (blockHit) bestT = blockHit.dist;
    for (const e of Ents.list) {
      if (!e.mob || e.dead) continue;
      const c = new THREE.Vector3(e.pos.x, e.pos.y + e.height / 2, e.pos.z);
      const toC = new THREE.Vector3().subVectors(c, eye);
      const t = toC.dot(dir);
      if (t < 0 || t > bestT + 0.5) continue;
      const closest = new THREE.Vector3().addScaledVector(dir, t);
      const d = closest.distanceTo(c);
      if (d < Math.max(e.hw, e.height / 2) + 0.25 && t < bestT) {
        best = e; bestT = t;
      }
    }
    this.startSwing();
    if (best) {
      this.attackCd = 0.35;
      const held = this.getHeld();
      let dmg = 1;
      if (held && Blocks.items[held.id] && Blocks.items[held.id].tool) dmg = Blocks.items[held.id].tool.damage;
      best.hurt(dmg, this.pos.x, this.pos.z);
      if (held && Blocks.items[held.id] && Blocks.items[held.id].tool) this.damageHeld(1);
      return true;
    }
    return false;
  },

  dropHeld(whole) {
    const s = this.inventory[this.selected];
    if (!s) return;
    const n = whole ? s.count : 1;
    const eye = this.eyePos(), dir = this.lookDir();
    Ents.spawnPickup(s.id, n, eye.x + dir.x, eye.y - 0.3 + dir.y, eye.z + dir.z,
      { x: dir.x * 6, y: dir.y * 6 + 2, z: dir.z * 6 });
    s.count -= n;
    if (s.count <= 0) this.inventory[this.selected] = null;
    this.startSwing();
    UI.markDirty();
  },

  pickBlock(id) {
    if (!Blocks.isBlock(id) || id === B.AIR) return;
    let placeId = id;
    if (id === B.FURNACE_LIT) placeId = B.FURNACE;
    const s = this.inventory[this.selected];
    if (s && s.id === placeId) return;
    this.inventory[this.selected] = { id: placeId, count: this.mode === "creative" ? 1 : 1 };
    UI.markDirty();
  },

  /* ---------------- main update ---------------- */
  update(dt, input) {
    if (this.dead) { this.updateCamera(dt); return; }
    const k = input.keys;
    this.attackCd -= dt;
    if (this.swingT < 1) this.swingT = Math.min(1, this.swingT + dt * 4);

    /* ----- look ----- */
    this.yaw -= input.mouseDX * 0.0022;
    this.pitch -= input.mouseDY * 0.0022;
    this.pitch = U.clamp(this.pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
    input.mouseDX = 0; input.mouseDY = 0;

    /* ----- environment ----- */
    const feetBlock = World.getBlock(this.pos.x, this.pos.y + 0.1, this.pos.z);
    const headBlock = World.getBlock(this.pos.x, this.pos.y + this.eyeH, this.pos.z);
    const wasInWater = this.inWater;
    this.inWater = feetBlock === B.WATER || headBlock === B.WATER;
    this.headInWater = headBlock === B.WATER;
    if (this.inWater && !wasInWater && this.vel.y < -8) AudioSys.play("splash");

    /* ----- movement input ----- */
    let mx = 0, mz = 0;
    if (k["KeyW"]) mz += 1;
    if (k["KeyS"]) mz -= 1;
    if (k["KeyA"]) mx -= 1;
    if (k["KeyD"]) mx += 1;
    const moving = mx !== 0 || mz !== 0;
    this.sneaking = !!k["ShiftLeft"] || !!k["ShiftRight"];
    const wantSprint = (k["ControlLeft"] || k["ControlRight"] || this.wDouble) && mz > 0 && !this.sneaking;
    if (k["KeyW"] && !this._wWas) {
      const now = performance.now();
      if (now - this.lastWPress < 280) this.wDouble = true;
      this.lastWPress = now;
    }
    if (!k["KeyW"]) this._wWas = false; else this._wWas = true;
    if (!k["KeyW"]) this.wDouble = false;
    this.sprinting = wantSprint && (this.mode === "creative" || this.hunger > 6);

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // forward = (-sin, -cos)
    let wx = (-sin * mz + cos * mx), wz = (-cos * mz - sin * mx);
    const wl = Math.sqrt(wx * wx + wz * wz);
    if (wl > 0) { wx /= wl; wz /= wl; }

    let speed = this.sneaking ? 1.5 : (this.sprinting ? 5.6 : 4.3);
    if (this.mode === "creative" && this.flying) speed = k["ControlLeft"] || k["ControlRight"] ? 21 : 10.9;
    if (this.inWater && !this.flying) speed *= 0.5;

    /* ----- vertical ----- */
    if (this.flying) {
      const vs = 8;
      this.vel.y = 0;
      if (k["Space"]) this.vel.y = vs;
      else if (this.sneaking) this.vel.y = -vs;
      // horizontal glide
      this.vel.x = U.lerp(this.vel.x, wx * speed, Math.min(1, 10 * dt));
      this.vel.z = U.lerp(this.vel.z, wz * speed, Math.min(1, 10 * dt));
    } else if (this.inWater) {
      this.vel.y -= 6 * dt;
      if (this.vel.y < -3.2) this.vel.y = -3.2;
      if (k["Space"]) this.vel.y = 3.6;
      this.vel.x = U.lerp(this.vel.x, wx * speed, Math.min(1, 8 * dt));
      this.vel.z = U.lerp(this.vel.z, wz * speed, Math.min(1, 8 * dt));
      this.fallFrom = null;
    } else {
      this.vel.y -= 28 * dt;
      if (this.vel.y < -50) this.vel.y = -50;
      const accel = this.onGround ? 12 : 3.5;
      this.vel.x = U.lerp(this.vel.x, wx * speed, Math.min(1, accel * dt));
      this.vel.z = U.lerp(this.vel.z, wz * speed, Math.min(1, accel * dt));
      if (k["Space"] && this.onGround) {
        this.vel.y = 8.6;
        this.onGround = false;
        this.fallFrom = this.pos.y;
        if (this.sprinting) this.hungerDrain += 0.05;
      }
    }

    // sneak ledge protection
    if (this.sneaking && this.onGround && !this.flying) {
      if (!this.groundAt(this.pos.x + (this.vel.x * dt), this.pos.z)) this.vel.x = 0;
      if (!this.groundAt(this.pos.x, this.pos.z + (this.vel.z * dt))) this.vel.z = 0;
    }

    /* ----- integrate & collide ----- */
    const wasOnGround = this.onGround;
    const res = World.collide(this.pos, this.vel, dt, this.hw, this.height);
    this.onGround = res.onGround;
    if (this.onGround) {
      if (this.fallFrom !== null && !this.inWater && this.mode === "survival") {
        const dist = this.fallFrom - this.pos.y;
        if (dist > 3.5) {
          const dmg = Math.floor(dist - 3);
          this.damage(dmg, "fell from a high place");
          AudioSys.play("hurt");
        }
      }
      this.fallFrom = null;
      if (this.flying && this.mode === "creative") { /* keep flying on landing like MC? MC stops */ }
    } else if (this.fallFrom === null && this.vel.y < 0 && !this.inWater && !this.flying) {
      this.fallFrom = this.pos.y;
    }
    if (this.inWater || this.flying) this.fallFrom = null;
    void wasOnGround;

    // world floor safety
    if (this.pos.y < -10) { this.pos.y = WORLD_H; this.vel.y = 0; }

    /* ----- cactus ----- */
    if (World.touchingCactus(this.pos, this.hw + 0.1, this.height) && this.mode === "survival") {
      if (!this._cactusCd || this._cactusCd <= 0) {
        this._cactusCd = 0.5;
        this.damage(1, "was pricked to death");
      }
    }
    if (this._cactusCd > 0) this._cactusCd -= dt;

    /* ----- drowning ----- */
    if (this.mode === "survival") {
      if (this.headInWater) {
        this.air -= dt * 0.55;
        if (this.air <= 0) {
          this.air = 0;
          this.drownT += dt;
          if (this.drownT > 1.5) { this.drownT = 0; this.damage(2, "drowned"); }
        }
      } else {
        if (this.air < 10) this.air = Math.min(10, this.air + dt * 4);
        this.drownT = 0;
      }
    }

    /* ----- hunger & regen ----- */
    if (this.mode === "survival") {
      let drain = 0.016; // base per second
      if (this.sprinting && moving) drain += 0.055;
      if (moving && this.onGround) drain += 0.008;
      if (input.mouseLeft) drain += 0.01;
      this.hungerDrain += drain * dt;
      if (this.hungerDrain >= 1) {
        this.hungerDrain -= 1;
        this.hunger = Math.max(0, this.hunger - 1);
        UI.markDirty();
      }
      if (this.hunger >= 18 && this.health < 20 && this.health > 0) {
        this.regenT += dt;
        if (this.regenT >= 4) {
          this.regenT = 0;
          this.health = Math.min(20, this.health + 1);
          this.hungerDrain += 0.6;
          UI.markDirty();
        }
      } else this.regenT = 0;
      if (this.hunger <= 0 && this.health > 1) {
        this.starveT += dt;
        if (this.starveT >= 4) { this.starveT = 0; this.damage(1, "starved to death"); }
      } else this.starveT = 0;
    }

    /* ----- eating ----- */
    const held = this.getHeld();
    const foodInfo = held && Blocks.isItem(held.id) && Blocks.items[held.id] ? Blocks.items[held.id].food : 0;
    if (this.eating) {
      if (!input.mouseRight || !foodInfo || (this.hunger >= 20 && this.health >= 20)) {
        this.eating = false; this.eatT = 0;
      } else {
        this.eatT += dt;
        if (Math.floor(this.eatT / 0.35) !== Math.floor((this.eatT - dt) / 0.35)) AudioSys.play("eat");
        if (this.eatT >= 1.2) {
          this.eatT = 0; this.eating = false;
          this.hunger = Math.min(20, this.hunger + foodInfo);
          if (foodInfo >= 6) this.health = Math.min(20, this.health + 1);
          this.consumeHeld(1);
          UI.markDirty();
        }
      }
    }

    /* ----- mining ----- */
    Game.updateMining(dt, input);

    /* ----- footsteps & bob ----- */
    const hspeed = Math.sqrt(this.vel.x * this.vel.x + this.vel.z * this.vel.z);
    if (this.onGround && hspeed > 1.2) {
      const prevPhase = this.bobPhase;
      this.bobPhase += dt * hspeed * 1.6;
      if (Math.floor(prevPhase / Math.PI) !== Math.floor(this.bobPhase / Math.PI)) {
        AudioSys.play("step", { vol: this.sneaking ? 0.4 : 1 });
      }
      this.walkAnim += dt * hspeed * 1.4;
    }
    this.bobAmp = U.lerp(this.bobAmp, (this.onGround && hspeed > 1.2 && UI.settings.bob) ? 1 : 0, Math.min(1, 8 * dt));

    /* ----- fov ----- */
    this.targetFov = this.sprinting ? 76 : (this.flying && this.mode === "creative" ? 80 : 70);
    this.fov = U.lerp(this.fov, this.targetFov, Math.min(1, 8 * dt));

    /* ----- model ----- */
    this.updateModel(dt, hspeed);
    this.updateCamera(dt);
  },

  groundAt(nx, nz) {
    // any solid under one of the 4 AABB corners?
    const y = Math.floor(this.pos.y - 0.2);
    for (const [ox, oz] of [[-this.hw, -this.hw], [this.hw, -this.hw], [-this.hw, this.hw], [this.hw, this.hw]]) {
      const id = World.getBlock(nx + ox, y, nz + oz);
      if (Blocks.isSolid(id)) return true;
    }
    return false;
  },

  damage(n, reason) {
    if (this.dead || this.mode === "creative") return;
    this.health -= n;
    UI.damageFlash();
    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
      AudioSys.play("death");
      Game.onPlayerDeath(reason || "died");
    }
    UI.markDirty();
  },

  heal(n) { this.health = Math.min(20, this.health + n); UI.markDirty(); },

  respawn() {
    this.dead = false;
    this.health = 20; this.hunger = 20; this.air = 10;
    /* land on solid ground at the spawn column, never mid-air (a stale or
       floating spawn point would otherwise cause an endless fall-death loop) */
    const sx = Math.floor(this.spawnPoint.x), sz = Math.floor(this.spawnPoint.z);
    let y = Math.min(Math.floor(this.spawnPoint.y), WORLD_H - 3);
    let placed = false;
    while (y > 2) {
      const id = World.getBlockLoaded(sx, y, sz);
      if (id === -1) break; // chunk not streamed yet — use generator height below
      if (Blocks.isSolid(id) && !Blocks.isSolid(World.getBlockLoaded(sx, y + 1, sz)) && !Blocks.isSolid(World.getBlockLoaded(sx, y + 2, sz))) {
        this.pos.set(sx + 0.5, y + 1.1, sz + 0.5);
        placed = true;
        break;
      }
      y--;
    }
    if (!placed) {
      const gh = Math.max(World.columnInfo(sx, sz).h, SEA);
      this.pos.set(sx + 0.5, gh + 1.2, sz + 0.5);
    }
    this.vel.set(0, 0, 0);
    this.fallFrom = null;
    UI.markDirty();
  },

  updateModel(dt, hspeed) {
    const show = this.thirdPerson !== 0;
    this.model.visible = show && !this.dead;
    if (!show) return;
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw + Math.PI; // model faces +Z, camera looks -Z at yaw 0
    const legs = this.model.userData.legs;
    if (legs && hspeed > 0.5) {
      this.model.userData._ph = (this.model.userData._ph || 0) + dt * hspeed * 1.6;
      legs[0].rotation.x = Math.sin(this.model.userData._ph) * 0.7;
      legs[1].rotation.x = -Math.sin(this.model.userData._ph) * 0.7;
    } else if (legs) { legs[0].rotation.x = 0; legs[1].rotation.x = 0; }
  },

  updateCamera(dt) {
    const cam = Game.camera;
    const eye = this.eyePos();
    // view bob
    const bobY = Math.sin(this.bobPhase * 2) * 0.045 * this.bobAmp;
    const bobX = Math.sin(this.bobPhase) * 0.03 * this.bobAmp;
    if (this.thirdPerson === 0) {
      cam.position.set(eye.x + bobX * Math.cos(this.yaw), eye.y + bobY, eye.z - bobX * Math.sin(this.yaw));
      cam.rotation.order = "YXZ";
      cam.rotation.y = this.yaw;
      cam.rotation.x = this.pitch;
      cam.rotation.z = Math.sin(this.bobPhase) * 0.004 * this.bobAmp;
    } else {
      const dir = this.lookDir();
      const back = this.thirdPerson === 1 ? 1 : -1;
      let dist = 4 * back;
      // clip into wall
      const hit = World.raycast(eye.x, eye.y, eye.z, dir.x * back, dir.y * back, dir.z * back, 4.2);
      if (hit) dist = Math.max(0.5, hit.dist - 0.3) * back;
      cam.position.set(eye.x + dir.x * dist, eye.y + dir.y * dist + 0.2, eye.z + dir.z * dist);
      cam.rotation.order = "YXZ";
      cam.rotation.y = this.yaw + (back < 0 ? Math.PI : 0);
      cam.rotation.x = this.pitch + (back < 0 ? 0 : 0);
    }
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
  }
};