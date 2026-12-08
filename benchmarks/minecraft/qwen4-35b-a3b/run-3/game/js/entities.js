/* ============ entities.js : mobs, pickups, particles ============ */
"use strict";

const Ents = {
  list: [],      // mobs + pickups
  particles: [],
  particleGeo: null,
  matCache: {},

  init() {
    this.particleGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    this.list = []; this.particles = [];
  },

  _mat(color) {
    let m = this.matCache[color];
    if (!m) { m = new THREE.MeshLambertMaterial({ color }); this.matCache[color] = m; }
    return m;
  },
  _box(w, h, d, color, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this._mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  },

  /* ---------------- models ---------------- */
  buildCow() {
    const g = new THREE.Group();
    const brown = 0x4a3524, dark = 0x3a2a1c, white = 0xd8d0c8;
    this._box(0.6, 0.55, 1.05, brown, 0, 0.82, 0, g);           // body
    this._box(0.62, 0.3, 0.4, white, 0, 0.85, 0.15, g);          // patch
    this._box(0.62, 0.22, 0.3, white, 0, 0.72, -0.3, g);         // patch
    this._box(0.45, 0.45, 0.42, dark, 0, 0.98, 0.72, g);         // head
    this._box(0.3, 0.18, 0.1, 0x2a2a2a, 0, 0.88, 0.95, g);       // muzzle
    this._box(0.08, 0.12, 0.08, white, -0.2, 1.24, 0.72, g);     // ear
    this._box(0.08, 0.12, 0.08, white, 0.2, 1.24, 0.72, g);      // ear
    const legs = [];
    for (const [lx, lz] of [[-0.2, 0.38], [0.2, 0.38], [-0.2, -0.38], [0.2, -0.38]]) {
      legs.push(this._box(0.18, 0.55, 0.18, dark, lx, 0.27, lz, g));
    }
    g.userData.legs = legs;
    return g;
  },
  buildPig() {
    const g = new THREE.Group();
    const pink = 0xe8a0a0, dark = 0xd08888;
    this._box(0.55, 0.5, 0.95, pink, 0, 0.6, 0, g);
    this._box(0.42, 0.42, 0.35, pink, 0, 0.68, 0.62, g);
    this._box(0.22, 0.16, 0.1, dark, 0, 0.6, 0.82, g);           // snout
    this._box(0.1, 0.12, 0.06, dark, -0.14, 0.92, 0.62, g);      // ear
    this._box(0.1, 0.12, 0.06, dark, 0.14, 0.92, 0.62, g);
    const legs = [];
    for (const [lx, lz] of [[-0.18, 0.32], [0.18, 0.32], [-0.18, -0.32], [0.18, -0.32]]) {
      legs.push(this._box(0.16, 0.36, 0.16, dark, lx, 0.18, lz, g));
    }
    g.userData.legs = legs;
    return g;
  },
  buildZombie() {
    const g = new THREE.Group();
    const skin = 0x6a9a5a, shirt = 0x3f6f8f, pants = 0x4a4a6a;
    const legs = [];
    legs.push(this._box(0.22, 0.72, 0.22, pants, -0.14, 0.36, 0, g));
    legs.push(this._box(0.22, 0.72, 0.22, pants, 0.14, 0.36, 0, g));
    this._box(0.52, 0.72, 0.28, shirt, 0, 1.08, 0, g);           // body
    const head = this._box(0.46, 0.46, 0.46, skin, 0, 1.67, 0, g);
    this._box(0.1, 0.06, 0.02, 0x1a2a1a, -0.11, 1.72, 0.235, g); // eyes
    this._box(0.1, 0.06, 0.02, 0x1a2a1a, 0.11, 1.72, 0.235, g);
    // arms straight out (classic zombie)
    const armL = this._box(0.2, 0.68, 0.2, shirt, -0.37, 1.32, 0.35, g);
    const armR = this._box(0.2, 0.68, 0.2, shirt, 0.37, 1.32, 0.35, g);
    armL.rotation.x = -Math.PI / 2; armR.rotation.x = -Math.PI / 2;
    g.userData.legs = legs;
    g.userData.headMesh = head;
    return g;
  },
  buildPlayer() {
    const g = new THREE.Group();
    const skin = 0xc9a177, shirt = 0x2a9ab0, pants = 0x3f5f8f, hair = 0x5a4632;
    const legs = [];
    legs.push(this._box(0.24, 0.72, 0.24, pants, -0.13, 0.36, 0, g));
    legs.push(this._box(0.24, 0.72, 0.24, pants, 0.13, 0.36, 0, g));
    this._box(0.5, 0.72, 0.26, shirt, 0, 1.08, 0, g);
    this._box(0.2, 0.66, 0.2, shirt, -0.36, 1.1, 0, g);
    this._box(0.2, 0.66, 0.2, shirt, 0.36, 1.1, 0, g);
    const head = this._box(0.44, 0.44, 0.44, skin, 0, 1.66, 0, g);
    this._box(0.46, 0.14, 0.46, hair, 0, 1.86, 0, g);            // hair top
    this._box(0.09, 0.09, 0.02, 0x4a6a8a, -0.1, 1.7, 0.225, g);  // eyes
    this._box(0.09, 0.09, 0.02, 0x4a6a8a, 0.1, 1.7, 0.225, g);
    g.userData.legs = legs;
    g.userData.headMesh = head;
    return g;
  },

  /* ---------------- spawning ---------------- */
  spawn(type, x, y, z) {
    let e;
    if (type === "cow") e = new Mob("cow", x, y, z, { hw: 0.45, height: 1.3, health: 10, speed: 1.4 });
    else if (type === "pig") e = new Mob("pig", x, y, z, { hw: 0.4, height: 0.95, health: 10, speed: 1.5 });
    else if (type === "zombie") e = new Mob("zombie", x, y, z, { hw: 0.3, height: 1.8, health: 20, speed: 2.4, hostile: true });
    if (!e) return null;
    e.mesh = type === "cow" ? this.buildCow() : type === "pig" ? this.buildPig() : this.buildZombie();
    e.mesh.position.set(x, y, z);
    Game.scene.add(e.mesh);
    this.list.push(e);
    return e;
  },

  countType(type) { return this.list.filter(e => e.type === type && e.mob).length; },

  spawnPickup(itemId, count, x, y, z, vel) {
    const p = new Pickup(itemId, count, x, y, z);
    if (vel) { p.vel.set(vel.x, vel.y, vel.z); }
    this.list.push(p);
    return p;
  },

  /* ---------------- particles ---------------- */
  burst(x, y, z, color, n, spread) {
    n = n || 12; spread = spread || 0.6;
    let m = this.matCache["p" + color];
    if (!m) { m = new THREE.MeshLambertMaterial({ color }); this.matCache["p" + color] = m; }
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, m);
      mesh.position.set(x + Math.random(), y + Math.random(), z + Math.random());
      Game.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4 * spread, Math.random() * 4 * spread + 1, (Math.random() - 0.5) * 4 * spread),
        life: 0.5 + Math.random() * 0.5
      });
    }
    while (this.particles.length > 240) {
      const p = this.particles.shift();
      Game.scene.remove(p.mesh);
    }
  },

  /* ---------------- update ---------------- */
  update(dt, playerPos) {
    // mobs & pickups
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.update(dt, playerPos);
      if (e.dead) {
        if (e.mesh) Game.scene.remove(e.mesh);
        this.list.splice(i, 1);
      }
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        Game.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const b = World.getBlock(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z);
      if (Blocks.isSolid(b)) {
        p.mesh.position.y += 0.05;
        p.vel.y = Math.abs(p.vel.y) * 0.3;
        p.vel.x *= 0.7; p.vel.z *= 0.7;
      }
    }
  },

  clear() {
    for (const e of this.list) if (e.mesh) Game.scene.remove(e.mesh);
    for (const p of this.particles) Game.scene.remove(p.mesh);
    this.list = []; this.particles = [];
  }
};

/* ---------------- Mob ---------------- */
class Mob {
  constructor(type, x, y, z, o) {
    this.type = type; this.mob = true;
    this.pos = new THREE.Vector3(x, y, z);
    this.vel = new THREE.Vector3();
    this.hw = o.hw; this.height = o.height;
    this.health = o.health; this.maxHealth = o.health;
    this.speed = o.speed;
    this.hostile = !!o.hostile;
    this.yaw = Math.random() * Math.PI * 2;
    this.onGround = false;
    this.state = "idle"; this.stateTimer = 1 + Math.random() * 3;
    this.walkPhase = 0;
    this.attackCd = 0;
    this.hurtT = 0;
    this.idleSoundT = 3 + Math.random() * 8;
    this.burnT = 0;
    this.dead = false;
    this.mesh = null;
    this.inWater = false;
  }

  hurt(dmg, fromX, fromZ) {
    this.health -= dmg;
    this.hurtT = 0.25;
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ;
    const l = Math.sqrt(dx * dx + dz * dz) || 1;
    this.vel.x += dx / l * 6; this.vel.z += dz / l * 6;
    this.vel.y = Math.max(this.vel.y, 5);
    if (this.health <= 0) this.die();
    else {
      if (this.type === "zombie") AudioSys.play("zombie", { vol: this._vol() });
      else if (this.type === "cow") AudioSys.play("cow", { vol: this._vol() });
      else AudioSys.play("pig", { vol: this._vol() });
      // panic
      this.state = "panic"; this.stateTimer = 3;
    }
  }

  _vol() {
    const d = this.pos.distanceTo(Game.player.pos);
    return U.clamp(1 - d / 20, 0, 1);
  }

  die() {
    this.dead = true;
    // drops
    const p = this.pos;
    if (this.type === "cow") {
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) Ents.spawnPickup(I.RAW_BEEF, 1, p.x, p.y + 0.5, p.z);
    } else if (this.type === "pig") {
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) Ents.spawnPickup(I.RAW_PORK, 1, p.x, p.y + 0.5, p.z);
    }
    Ents.burst(p.x, p.y + this.height / 2, p.z, 0xcc4444, 10, 0.5);
    AudioSys.play("hurt", { vol: this._vol() * 0.7 });
  }

  skyExposed() {
    const x = Math.floor(this.pos.x), z = Math.floor(this.pos.z);
    for (let y = Math.floor(this.pos.y + this.height); y < WORLD_H; y++) {
      const id = World.getBlock(x, y, z);
      if (Blocks.isSolid(id)) return false;
    }
    return true;
  }

  update(dt, playerPos) {
    const distToPlayer = this.pos.distanceTo(playerPos);
    if (distToPlayer > 110) { this.dead = true; return; }

    // AI decision
    this.stateTimer -= dt;
    this.attackCd -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;

    let moveX = 0, moveZ = 0;
    const speed = this.state === "panic" ? this.speed * 1.6 : this.speed;

    if (this.hostile && Game.isNight() && distToPlayer < 18 && Math.abs(this.pos.y - playerPos.y) < 8) {
      // chase
      this.state = "chase";
      const dx = playerPos.x - this.pos.x, dz = playerPos.z - this.pos.z;
      const l = Math.sqrt(dx * dx + dz * dz) || 1;
      moveX = dx / l; moveZ = dz / l;
      this.yaw = Math.atan2(moveX, moveZ);
      // attack
      if (distToPlayer < 1.6 && this.attackCd <= 0) {
        this.attackCd = 1.0;
        Game.damagePlayer(this.type === "zombie" ? 3 : 2, "was slain by a Zombie", this.pos);
      }
      if (Math.random() < dt * 0.15) AudioSys.play("zombie", { vol: this._vol() });
    } else {
      if (this.stateTimer <= 0) {
        if (this.state === "chase") { this.state = "idle"; this.stateTimer = 2; }
        else if (Math.random() < 0.5) {
          this.state = "walk";
          this.yaw = Math.random() * Math.PI * 2;
          this.stateTimer = 1.5 + Math.random() * 3;
        } else {
          this.state = "idle";
          this.stateTimer = 1 + Math.random() * 3;
        }
      }
      if (this.state === "walk" || this.state === "panic") {
        moveX = Math.sin(this.yaw); moveZ = Math.cos(this.yaw);
      }
      // idle sounds
      this.idleSoundT -= dt;
      if (this.idleSoundT <= 0) {
        this.idleSoundT = 6 + Math.random() * 12;
        if (distToPlayer < 16) {
          if (this.type === "cow") AudioSys.play("cow", { vol: this._vol() * 0.6 });
          else if (this.type === "pig") AudioSys.play("pig", { vol: this._vol() * 0.6 });
        }
      }
    }

    // burn in daylight
    if (this.hostile && !Game.isNight() && this.skyExposed()) {
      this.burnT += dt;
      if (this.burnT > 1) {
        this.burnT = 0;
        this.health -= 2;
        Ents.burst(this.pos.x, this.pos.y + 1, this.pos.z, 0x666666, 2, 0.2);
        if (this.health <= 0) { this.die(); return; }
      }
    } else this.burnT = 0;

    // water check
    const headBlock = World.getBlock(this.pos.x, this.pos.y + this.height - 0.2, this.pos.z);
    this.inWater = headBlock === B.WATER;

    // physics
    this.vel.y -= 26 * dt;
    if (this.vel.y < -50) this.vel.y = -50;
    if (this.inWater) {
      this.vel.y = Math.max(this.vel.y, -3);
      if (moveX || moveZ) this.vel.y = 3; // swim up
    }
    const accel = this.onGround ? 10 : 2;
    this.vel.x = U.lerp(this.vel.x, moveX * speed, Math.min(1, accel * dt));
    this.vel.z = U.lerp(this.vel.z, moveZ * speed, Math.min(1, accel * dt));

    const before = { x: this.pos.x, z: this.pos.z };
    const res = World.collide(this.pos, this.vel, dt, this.hw, this.height);
    this.onGround = res.onGround;
    if (res.hitWall && this.onGround && (moveX || moveZ)) {
      this.vel.y = 8.2; // jump over obstacles
    }
    // avoid walking into deep water while wandering
    if ((this.state === "walk") && res.hitWall) {
      const ahead = World.getBlock(this.pos.x + moveX * 0.8, this.pos.y, this.pos.z + moveZ * 0.8);
      if (ahead === B.WATER) { this.state = "idle"; this.stateTimer = 1; this.vel.x = this.vel.z = 0; }
    }
    void before;

    // cactus damage
    if (World.touchingCactus(this.pos, this.hw, this.height)) {
      this.hurtT = 0;
      if (!this._cactusCd || this._cactusCd <= 0) {
        this._cactusCd = 0.5;
        this.health -= 1;
        if (this.health <= 0) { this.die(); return; }
      }
    }
    if (this._cactusCd > 0) this._cactusCd -= dt;

    // mesh sync
    if (this.mesh) {
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = this.yaw;
      const moving = (moveX || moveZ) && (Math.abs(this.vel.x) + Math.abs(this.vel.z) > 0.3);
      if (moving) this.walkPhase += dt * 8;
      const legs = this.mesh.userData.legs;
      if (legs) {
        legs.forEach((leg, i) => {
          const ph = this.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i < 2 ? 0 : Math.PI / 2);
          leg.rotation.x = moving ? Math.sin(ph) * 0.6 : U.lerp(leg.rotation.x, 0, 0.2);
        });
      }
      // hurt flash
      const flash = this.hurtT > 0;
      this.mesh.traverse(o => {
        if (o.material && o.material.emissive) {
          o.material = o.material; // materials shared; flash via scale instead
        }
      });
      if (flash) this.mesh.scale.setScalar(1.08); else this.mesh.scale.setScalar(1);
    }
  }
}

/* ---------------- Pickup ---------------- */
class Pickup {
  constructor(itemId, count, x, y, z) {
    this.itemId = itemId; this.count = count; this.mob = false;
    this.pos = new THREE.Vector3(x, y + 0.2, z);
    this.vel = new THREE.Vector3((Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2);
    this.age = 0;
    this.dead = false;
    this.onGround = false;
    // billboard sprite
    const tex = new THREE.TextureLoader().load(Tex.icon(itemId));
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
    this.mesh.position.copy(this.pos);
    Game.scene.add(this.mesh);
  }

  update(dt, playerPos) {
    this.age += dt;
    if (this.age > 300) { this.dead = true; return; }
    // magnet
    const d = this.pos.distanceTo(playerPos);
    if (d < 2.2 && Game.player.health > 0) {
      const dir = new THREE.Vector3().subVectors(playerPos, this.pos).normalize();
      this.vel.x = dir.x * 6; this.vel.z = dir.z * 6;
      this.vel.y = dir.y * 6 + 1;
      if (d < 0.7) {
        const left = Game.player.addItem(this.itemId, this.count);
        if (left < this.count) {
          AudioSys.play("pop");
          this.count = left;
          if (left <= 0) { this.dead = true; return; }
        }
      }
    } else {
      this.vel.y -= 20 * dt;
      if (this.vel.y < -30) this.vel.y = -30;
      this.vel.x *= (1 - Math.min(1, 4 * dt));
      this.vel.z *= (1 - Math.min(1, 4 * dt));
    }
    const res = World.collide(this.pos, this.vel, dt, 0.12, 0.24);
    if (res.onGround) { this.vel.y = 0; }
    // billboard + bob
    this.mesh.position.set(this.pos.x, this.pos.y + 0.15 + Math.sin(this.age * 3) * 0.06, this.pos.z);
    this.mesh.quaternion.copy(Game.camera.quaternion);
    // blink before despawn
    if (this.age > 290) this.mesh.visible = (Math.floor(this.age * 8) % 2) === 0;
  }
}