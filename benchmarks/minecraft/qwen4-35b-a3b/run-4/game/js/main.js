/* main.js — game orchestrator: state machine, main loop, chunk streaming,
 * input handling, camera, day/night cycle, save/load. */
(function (root) {
  "use strict";

  const SAVE_KEY = "mcclone_save_v1";
  const SETTINGS_KEY = "mcclone_settings_v1";
  const DAY_LENGTH = 600;          // seconds per full day/night cycle
  const AUTOSAVE_SEC = 45;

  const Game = {
    // ---- state ----
    state: "boot",                 // menu | playing | pause | inventory | crafting | death
    settings: { renderDistance: 8, music: true, sfx: 0.5 },
    world: null,
    player: null,
    entities: null,
    renderer: null,
    meshed: new Set(),             // chunk keys currently uploaded to GPU
    time: 0.32 * DAY_LENGTH,       // start in the morning
    cloudScroll: 0,
    lastFrame: 0,
    running: false,
    fps: 0,
    _fpsAccum: 0, _fpsCount: 0,
    _statTimer: 0,
    _autosaveTimer: 0,
    _unloadTimer: 0,
    _stepDist: 0,
    locked: false,
    expectUnlock: false,           // we released the pointer ourselves (menus/overlays)
    input: {
      forward: false, back: false, left: false, right: false,
      jump: false, sneak: false, sprint: false,
      mouse0: false,
    },

    // ================= boot =================
    boot() {
      this._loadSettings();
      this.player = new PlayerClass(new WorldMod.World(0), this); // placeholder until a world exists
      UI.init(this);

      // menu polish: reflect whether a save exists
      const save = this._loadSave();
      const playBtn = document.getElementById("btn-play");
      if (save) {
        playBtn.textContent = "Continue World";
        const si = document.getElementById("seed-input");
        if (si && save.seedStr) si.value = save.seedStr;
      }

      window.addEventListener("resize", () => this._onResize());
      this._bindInput();
      UI.showScreen("menu");
      this.state = "menu";
    },

    // ================= settings / save =================
    _loadSettings() {
      try {
        const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        if (s) Object.assign(this.settings, s);
      } catch (e) { /* defaults */ }
    },
    _saveSettings() {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) {}
    },
    setRenderDistance(n) {
      this.settings.renderDistance = U.clamp(n | 0, 3, 16);
      this._saveSettings();
    },
    setMusic(on) {
      this.settings.music = !!on;
      this._saveSettings();
      AudioSys.setMusicEnabled(!!on);
    },
    setSfx(v) {
      this.settings.sfx = U.clamp(Number(v) || 0, 0, 1);
      this._saveSettings();
      AudioSys.setSfxVolume(this.settings.sfx);
    },

    _loadSave() {
      try {
        const s = JSON.parse(localStorage.getItem(SAVE_KEY));
        return (s && s.v === 1) ? s : null;
      } catch (e) { return null; }
    },

    save() {
      if (!this.world || !this.player) return;
      const p = this.player;
      const data = {
        v: 1,
        seedStr: this.seedStr || "",
        world: this.world.serialize(),
        time: this.time,
        player: {
          pos: p.pos, vel: p.vel, yaw: p.yaw, pitch: p.pitch,
          health: p.health, food: p.food, spawn: p.spawn,
          inventory: p.inventory, selected: p.selected,
        },
      };
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) {}
    },

    saveAndQuit() {
      this.save();
      this._teardown();
      this.state = "menu";
      UI.showScreen("menu");
      document.getElementById("btn-play").textContent = "Continue World";
    },

    _teardown() {
      this.running = false;
      this.expectUnlock = true;
      if (document.pointerLockElement) document.exitPointerLock();
      if (this.renderer) {
        for (const key of Array.from(this.renderer.chunkMeshes.keys())) this.renderer.deleteChunk(key);
        this.meshed.clear();
      }
    },

    // ================= world creation / entry =================
    _createWorld(seedStr) {
      this.seedStr = seedStr;
      const seed = U.seedFromString(seedStr);
      this.world = new WorldMod.World(seed);
      this.entities = new Entities.EntityManager(this.world);
      this.player = new PlayerClass(this.world, this);
      this.player.findSpawn();
      this.time = 0.32 * DAY_LENGTH;
    },

    newWorld() {
      const si = document.getElementById("seed-input");
      let seedStr = (si && si.value.trim()) || "";
      if (!seedStr) seedStr = String(Math.floor(Math.random() * 1e9));
      AudioSys.init();
      this._createWorld(seedStr);
      this._enterGame(true);
      UI.toast("Welcome to your new world! Seed: " + seedStr);
    },

    startFromMenu() {
      AudioSys.init();
      const save = this._loadSave();
      if (save) {
        this._createWorld(save.seedStr || String(save.world.seed));
        this.world.load(save.world);
        const sp = save.player;
        const p = this.player;
        if (sp) {
          p.pos = sp.pos; p.vel = sp.vel || { x: 0, y: 0, z: 0 };
          p.yaw = sp.yaw || 0; p.pitch = sp.pitch || 0;
          p.health = sp.health; p.food = sp.food;
          p.spawn = sp.spawn;
          p.inventory = sp.inventory || new Array(36).fill(null);
          p.selected = sp.selected || 0;
        }
        this.time = save.time || this.time;
        this._enterGame(false);
        UI.toast("World loaded");
      } else {
        this.newWorld();
      }
    },

    _enterGame(isNew) {
      if (!this.renderer) {
        const canvas = document.getElementById("game");
        try {
          this.renderer = new RendererClass(canvas);
        } catch (e) {
          console.error(e);
          const el = document.getElementById("autotest-status");
          if (el) el.textContent = "Error: " + e.message;
          alert("Could not start the 3D engine: " + e.message + "\nTry a recent Chrome/Edge/Firefox with WebGL enabled.");
          this.state = "menu";
          UI.showScreen("menu");
          return;
        }
      }
      this._onResize();
      AudioSys.setMusicEnabled(this.settings.music);
      AudioSys.setSfxVolume(this.settings.sfx);
      UI.renderHotbar();
      UI.renderStats();
      UI.showScreen("playing");
      this.state = "playing";
      this._autosaveTimer = AUTOSAVE_SEC;
      this._unloadTimer = 0;
      this.running = true;
      this.lastFrame = performance.now();
      this._lockPointer();
      requestAnimationFrame((t) => this._frame(t));
    },

    _onResize() {
      if (!this.renderer) return;
      this.renderer.resize(window.innerWidth, window.innerHeight);
    },

    // ================= pause / resume / overlays =================
    pause() {
      if (this.state !== "playing") return;
      this.state = "pause";
      UI.showScreen("pause");
      this.save();
    },

    resume() {
      if (this.state !== "pause") return;
      this.state = "playing";
      UI.showScreen("playing");
      this._lockPointer();
    },

    openInventory() {
      if (this.state !== "playing") return;
      this.state = "inventory";
      UI.openInventory();
      this.expectUnlock = true;
      if (document.pointerLockElement) document.exitPointerLock();
    },

    openCrafting(size) {
      if (this.state !== "playing") return;
      this.state = "crafting";
      UI.openCrafting(size);
      this.expectUnlock = true;
      if (document.pointerLockElement) document.exitPointerLock();
    },

    closeOverlay() {
      if (this.state !== "inventory" && this.state !== "crafting") return;
      UI.returnCraftGrid();               // also returns cursor stack
      if (UI.cursor) {                    // belt & braces (returnCraftGrid clears it)
        if (!this.player.addItem(UI.cursor.id, UI.cursor.count)) {
          const p = this.player.pos;
          this.entities.spawnDrop(UI.cursor.id, UI.cursor.count, p.x, p.y + 1, p.z);
        }
        UI.cursor = null;
      }
      this.state = "playing";
      UI.showScreen("playing");
      UI.renderInventory();
      UI.renderHotbar();
      this._lockPointer();
    },

    // ================= death / respawn =================
    onPlayerDeath() {
      this.state = "death";
      UI.showScreen("death");
      this.expectUnlock = true;
      if (document.pointerLockElement) document.exitPointerLock();
      this.save();
    },

    respawnPlayer() {
      if (this.state !== "death") return;
      this.player.respawn();              // calls onRespawn()
    },

    onRespawn() {
      this.state = "playing";
      UI.showScreen("playing");
      UI.renderStats();
      UI.renderHotbar();
      this._lockPointer();
      UI.toast("Respawned");
    },

    flashHurt() { UI.flashHurt(); },

    // ================= pointer lock & input =================
    _lockPointer() {
      const canvas = document.getElementById("game");
      try {
        const r = canvas.requestPointerLock();
        if (r && r.catch) r.catch(() => {});
      } catch (e) { /* user will click to re-lock */ }
    },

    _bindInput() {
      const canvas = document.getElementById("game");
      const input = this.input;

      document.addEventListener("pointerlockchange", () => {
        this.locked = document.pointerLockElement === canvas;
        if (!this.locked && this.state === "playing" && !this.expectUnlock) this.pause();
        this.expectUnlock = false;
      });
      document.addEventListener("pointerlockerror", () => { this.locked = false; });

      // clicking the canvas: lock (or resume from pause)
      canvas.addEventListener("click", () => {
        if (this.state === "playing" && !this.locked) this._lockPointer();
        else if (this.state === "pause") this.resume();
      });

      document.addEventListener("mousemove", (e) => {
        if (!this.locked || this.state !== "playing") return;
        const sens = 0.0022;
        this.player.yaw += e.movementX * sens;
        this.player.pitch -= e.movementY * sens;
        const lim = Math.PI / 2 - 0.001;
        this.player.pitch = U.clamp(this.player.pitch, -lim, lim);
      });

      document.addEventListener("mousedown", (e) => {
        if (!this.locked || this.state !== "playing") return;
        if (e.button === 0) input.mouse0 = true;
        else if (e.button === 2) this.player.usePressed();
      });
      document.addEventListener("mouseup", (e) => {
        if (e.button === 0) input.mouse0 = false;
      });
      document.addEventListener("contextmenu", (e) => {
        if (this.locked) e.preventDefault();
      });

      document.addEventListener("wheel", (e) => {
        if (!this.locked || this.state !== "playing") return;
        const p = this.player;
        p.selected = ((p.selected + (e.deltaY > 0 ? 1 : -1)) % 9 + 9) % 9;
        UI.renderHotbar();
      }, { passive: true });

      const keyMap = {
        KeyW: "forward", KeyS: "back", KeyA: "left", KeyD: "right",
        Space: "jump", ShiftLeft: "sneak", ControlLeft: "sprint",
      };

      document.addEventListener("keydown", (e) => {
        const code = e.code;
        if (code === "Escape") {
          if (this.state === "inventory" || this.state === "crafting") this.closeOverlay();
          else if (this.state === "pause") this.resume();
          return;
        }
        if (this.state === "playing" && this.locked) {
          if (code === "KeyE") { this.openInventory(); e.preventDefault(); return; }
          if (code === "F3") { UI.debugVisible = !UI.debugVisible; e.preventDefault(); return; }
          if (code === "KeyQ") { this._dropHeld(); e.preventDefault(); return; }
          if (code.startsWith("Digit")) {
            const n = Number(code.slice(5));
            if (n >= 1 && n <= 9) { this.player.selected = n - 1; UI.renderHotbar(); }
            return;
          }
          if (keyMap[code]) { input[keyMap[code]] = true; e.preventDefault(); }
          return;
        }
        // allow E to close inventory even if not locked
        if (code === "KeyE" && (this.state === "inventory" || this.state === "crafting")) {
          this.closeOverlay();
        }
      });

      document.addEventListener("keyup", (e) => {
        const code = e.code;
        if (keyMap[code]) input[keyMap[code]] = false;
        if (code === "Space") input.jump = false;
      });

      window.addEventListener("blur", () => {
        for (const k of Object.keys(input)) input[k] = false;
      });

      window.addEventListener("beforeunload", () => {
        if (this.state !== "menu" && this.state !== "boot") this.save();
      });
    },

    _dropHeld() {
      const p = this.player;
      const s = p.heldItem();
      if (!s) return;
      const eye = p.eyePos(), dir = p.viewDir();
      this.entities.spawnDrop(s.id, 1, eye.x + dir.x * 0.5, eye.y - 0.3, eye.z + dir.z * 0.5);
      p.consumeSelected(1);
      UI.renderHotbar();
    },

    // ================= day / night =================
    _dayInfo() {
      const t = (this.time % DAY_LENGTH) / DAY_LENGTH;   // 0=dawn .. 0.5=dusk .. 0.75=midnight
      const ang = t * 2 * Math.PI;
      const s = Math.sin(ang);
      let sx = Math.cos(ang), sy = s, sz = 0.3;
      const inv = 1 / Math.hypot(sx, sy, sz);
      sx *= inv; sy *= inv; sz *= inv;
      const raw = U.clamp((s + 0.22) / 0.5, 0, 1);
      const day = 0.07 + 0.93 * U.smoothstep(raw);
      return { day, sunDir: [sx, sy, sz], t };
    },

    // ================= chunk streaming =================
    _streamChunks(budgetMs) {
      const world = this.world;
      const rd = this.settings.renderDistance;
      const pcx = Math.floor(this.player.pos.x / WorldMod.CHUNK);
      const pcz = Math.floor(this.player.pos.z / WorldMod.CHUNK);
      const t0 = performance.now();

      // --- 1) generate chunks, nearest first ---
      for (let r = 0; r <= rd && performance.now() - t0 < budgetMs; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue; // ring only
            const cx = pcx + dx, cz = pcz + dz;
            if (world.hasChunk(cx, cz)) continue;
            world.getChunk(cx, cz);
            world.dirty.add(cx + "," + cz); // newly generated chunks need meshing
            // neighbors already meshed may now show seams/AO differences -> remesh
            for (const [nx, nz] of [[cx + 1, cz], [cx - 1, cz], [cx, cz + 1], [cx, cz - 1]]) {
              const nk = nx + "," + nz;
              if (this.meshed.has(nk)) world.dirty.add(nk);
            }
            if (performance.now() - t0 >= budgetMs) break;
          }
        }
      }

      // --- 2) mesh dirty chunks (only when neighbors exist) ---
      const CH = WorldMod.CHUNK;
      for (const key of Array.from(world.dirty)) {
        if (performance.now() - t0 >= budgetMs) break;
        const [cx, cz] = key.split(",").map(Number);
        if (Math.abs(cx - pcx) > rd || Math.abs(cz - pcz) > rd) continue; // too far; ignore for now
        const ch = world.chunks.get(key);
        if (!ch) { world.dirty.delete(key); continue; }
        if (!world.hasChunk(cx + 1, cz) || !world.hasChunk(cx - 1, cz) ||
            !world.hasChunk(cx, cz + 1) || !world.hasChunk(cx, cz - 1)) continue; // wait for neighbors
        const meshData = Mesher.buildChunkMesh(world, ch);
        this.renderer.uploadChunk(key, meshData);
        this.meshed.add(key);
        world.dirty.delete(key);
      }
    },

    _unloadFarChunks() {
      const world = this.world;
      const rd = this.settings.renderDistance;
      const pcx = Math.floor(this.player.pos.x / WorldMod.CHUNK);
      const pcz = Math.floor(this.player.pos.z / WorldMod.CHUNK);
      world.unloadFar(pcx, pcz, rd);
      const lim = rd + 2;
      for (const key of Array.from(this.renderer.chunkMeshes.keys())) {
        const [cx, cz] = key.split(",").map(Number);
        if (Math.abs(cx - pcx) > lim || Math.abs(cz - pcz) > lim) {
          this.renderer.deleteChunk(key);
          this.meshed.delete(key);
        }
      }
    },

    // ================= main loop =================
    _frame(now) {
      if (!this.running) return;
      requestAnimationFrame((t) => this._frame(t));

      let dt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;
      if (dt > 0.1) dt = 0.1;
      if (dt <= 0) dt = 0.001;

      // fps
      this._fpsAccum += dt; this._fpsCount++;
      if (this._fpsAccum >= 0.5) {
        this.fps = Math.round(this._fpsCount / this._fpsAccum);
        this._fpsAccum = 0; this._fpsCount = 0;
      }

      const active = this.state === "playing" || this.state === "inventory" || this.state === "crafting";

      if (active) {
        this.time += dt;
        this.cloudScroll += dt * 0.6;
      }

      if (active && this.state === "playing") {
        this.player.update(dt, this.input);
        this._footsteps(dt);
        UI.setWaterOverlay(this._headInWater());
      }

      if (active) {
        this.entities.update(dt, {
          player: this.player,
          day: this._dayInfo().day,
          damagePlayer: (amount, x, z) => this.player.takeDamage(amount, x, z),
          pickup: (id, count) => {
            if (this.player.addItem(id, count)) {
              UI.toast("+" + Blocks.nameOf(id));
              UI.renderHotbar();
              return true;
            }
            return false;
          },
          playerInWaterSwim: this.player.inWater,
        });
      }

      if (active) {
        this._streamChunks(6);
        this._unloadTimer -= dt;
        if (this._unloadTimer <= 0) {
          this._unloadTimer = 2;
          this._unloadFarChunks();
        }
        this._autosaveTimer -= dt;
        if (this._autosaveTimer <= 0) {
          this._autosaveTimer = AUTOSAVE_SEC;
          this.save();
        }
      }

      this._render(dt);

      // HUD refresh (throttled)
      this._statTimer -= dt;
      if (this._statTimer <= 0) {
        this._statTimer = 0.25;
        if (this.state === "playing") UI.renderStats();
        if (UI.debugVisible) this._renderDebug();
      }
    },

    _headInWater() {
      const p = this.player;
      return this.world.peekBlock(p.pos.x, p.pos.y + PLAYER_CONST.EYE, p.pos.z) === 12;
    },

    _footsteps(dt) {
      const p = this.player;
      if (!p.onGround || p.inWater) return;
      const speed = Math.hypot(p.vel.x, p.vel.z);
      if (speed < 0.5) return;
      this._stepDist += speed * dt;
      if (this._stepDist >= 2.2) {
        this._stepDist = 0;
        const below = this.world.getBlock(p.pos.x, p.pos.y - 0.5, p.pos.z);
        AudioSys.step(Blocks.soundGroup(below));
      }
    },

    _renderDebug() {
      const p = this.player;
      const info = this._dayInfo();
      const isNight = info.day < 0.3;
      UI.renderDebug(
        "Minecraft clone (web) — F3 to hide\n" +
        "FPS: " + this.fps + "\n" +
        "XYZ: " + p.pos.x.toFixed(1) + " / " + p.pos.y.toFixed(1) + " / " + p.pos.z.toFixed(1) + "\n" +
        "Facing: " + U.facingFromYaw(p.yaw) + "\n" +
        "Biome: " + this.world.biomeAt(Math.floor(p.pos.x), Math.floor(p.pos.z)) + "\n" +
        "Time: " + (isNight ? "night" : "day") + " (" + (info.day * 100).toFixed(0) + "% light)\n" +
        "Chunks meshed: " + this.meshed.size + " / render distance " + this.settings.renderDistance + "\n" +
        "Mobs: " + this.entities.mobs.length + "  Drops: " + this.entities.drops.length + "  Particles: " + this.entities.particles.length + "\n" +
        "Seed: " + (this.seedStr || "?") + "  State: " + this.state
      );
    },

    // ================= rendering =================
    _render(dt) {
      const r = this.renderer;
      if (!r) return;
      const p = this.player;
      const gl = r.gl;
      const info = this._dayInfo();

      const eye = p.eyePos();
      const dir = p.viewDir();
      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
      const camFwd = [dir.x, dir.y, dir.z];
      const camRight = [Math.cos(p.yaw), 0, Math.sin(p.yaw)];
      // up = right x fwd
      const camUp = [
        camRight[1] * camFwd[2] - camRight[2] * camFwd[1],
        camRight[2] * camFwd[0] - camRight[0] * camFwd[2],
        camRight[0] * camFwd[1] - camRight[1] * camFwd[0],
      ];

      const rd = this.settings.renderDistance;
      const fogFar = Math.max(24, rd * 16 - 8);
      const underwater = this._headInWater();
      let fogColor, fogNear, fogFarUse;
      if (underwater) {
        fogColor = [0.05, 0.18, 0.42];
        fogNear = 1; fogFarUse = 20;
      } else {
        const d = info.day;
        // blend night -> day horizon color
        fogColor = [
          U.lerp(0.04, 0.70, d),
          U.lerp(0.06, 0.82, d),
          U.lerp(0.13, 0.97, d),
        ];
        fogNear = fogFar * 0.55;
        fogFarUse = fogFar;
      }

      const view = U.M.create();
      U.M.viewFPS(view, eye.x, eye.y, eye.z, p.yaw, p.pitch);
      const aspect = r.canvas.width / Math.max(1, r.canvas.height);
      const fov = 70 * Math.PI / 180;
      const proj = U.M.perspective(U.M.create(), fov, aspect, 0.08, 1400);

      r.beginFrame(view, proj, eye, {
        camRight, camUp, camFwd,
        sunDir: info.sunDir,
        fov, day: info.day,
        fogColor, fogNear, fogFar: fogFarUse,
      });

      // ---- chunks (frustum culled) ----
      const pv = U.M.multiply(U.M.create(), proj, view);
      const planes = U.extractFrustum(pv);
      const CH = WorldMod.CHUNK, H = WorldMod.HEIGHT;
      const identity = U.M.identity(U.M.create());
      const waterKeys = [];
      for (const key of this.meshed) {
        const gpu = r.getChunk(key);
        if (!gpu) continue;
        const [cx, cz] = key.split(",").map(Number);
        if (!U.aabbInFrustum(planes, cx * CH, 0, cz * CH, cx * CH + CH, H, cz * CH + CH)) continue;
        r.drawChunks(gpu, identity);
        if (gpu.water) waterKeys.push([key, gpu]);
      }
      for (const [, gpu] of waterKeys) r.drawWater(gpu, identity);

      // ---- clouds ----
      const cloudM = U.M.create();
      U.M.translate(cloudM, p.pos.x, 104, p.pos.z);
      r.drawClouds(cloudM, [this.cloudScroll, this.cloudScroll * 0.4], info.day);

      // ---- entities ----
      this.entities.render(r, { camRight, camUp, camFwd });

      // ---- block highlight + break cracks ----
      if (this.state === "playing" && p.target && !p.dead) {
        const lm = U.M.create();
        U.M.translate(lm, p.target.x, p.target.y, p.target.z);
        r.drawLines(lm, [0, 0, 0, 0.55]);

        if (p.mouse0Held && p.mineTarget && p.mineProgress > 0) {
          const def = Blocks.BLOCKS[p.target.id];
          const held = p.heldItem();
          const speed = Blocks.miningSpeed(held ? held.id : 0, p.target.id);
          const total = Math.max(0.05, def.hardness / speed);
          const stage = U.clamp(Math.floor((p.mineProgress / total) * 4), 0, 3);
          const crackTile = TEX.T.crack0 + stage;
          const cm = U.M.create();
          U.M.translate(cm, p.target.x - 0.002, p.target.y - 0.002, p.target.z - 0.002);
          const s = 1.004;
          cm[0] = s; cm[5] = s; cm[10] = s;
          const crackMesh = Mesher.singleBlockMesh(p.target.id, [crackTile, crackTile, crackTile, crackTile, crackTile, crackTile]);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          r.drawMesh(crackMesh, cm, { alphaTest: true });
          gl.disable(gl.BLEND);
        }
      }

      // ---- viewmodel (held item) ----
      if (this.state === "playing" && !p.dead) this._renderViewmodel(r, p);
    },

    _renderViewmodel(r, p) {
      const held = p.heldItem();
      if (!held) return;
      const sw = Math.sin(U.clamp(p.swing, 0, 1) * Math.PI); // 0 -> 1 -> 0
      const bob = Math.sin(this.time * 2.2) * 0.008;

      const vmProj = U.M.perspective(U.M.create(), 55 * Math.PI / 180,
        r.canvas.width / Math.max(1, r.canvas.height), 0.02, 10);
      r.beginViewmodel(vmProj);

      const baseX = 0.42, baseY = -0.38 + bob - 0.10 * sw, baseZ = -0.75;
      const tiltX = -0.55 * sw + 0.12;
      const tiltY = -0.5;

      if (Blocks.isBlock(held.id)) {
        // 3D block in hand
        const def = Blocks.BLOCKS[held.id];
        const tiles = def.tiles;
        const tileArr = [
          tiles.side !== undefined ? tiles.side : tiles.all,
          tiles.side !== undefined ? tiles.side : tiles.all,
          tiles.top !== undefined ? tiles.top : tiles.all,
          tiles.bottom !== undefined ? tiles.bottom : tiles.all,
          tiles.side !== undefined ? tiles.side : tiles.all,
          tiles.side !== undefined ? tiles.side : tiles.all,
        ];
        const mesh = Mesher.boxMesh(0.32, 0.32, 0.32, tileArr);
        const m = U.M.create();
        U.M.translate(m, baseX, baseY, baseZ);
        const Rx = U.M.create(); U.M.rotateX(Rx, tiltX);
        U.M.multiply(m, m, Rx);
        const Ry = U.M.create(); U.M.rotateY(Ry, tiltY);
        U.M.multiply(m, m, Ry);
        const C = U.M.create(); U.M.translate(C, -0.16, -0.16, -0.16);
        U.M.multiply(m, m, C);
        r.drawMesh(mesh, m, { alphaTest: true, noFog: true });
      } else {
        // flat item billboard (icons)
        const tile = Blocks.iconTile(held.id);
        const mesh = r.particleMesh(tile);
        const s = 0.34;
        const th = -0.35 + 0.5 * sw;
        const cs = Math.cos(th) * s, sn = Math.sin(th) * s;
        const mat = new Float32Array([
          cs, sn, 0, 0,
          -sn, cs, 0, 0,
          0, 0, s, 0,
          baseX, baseY, baseZ, 1,
        ]);
        r.drawMesh(mesh, mat, { alphaTest: true, noFog: true });
      }
    },
  };

  root.Game = Game;
})(typeof window !== "undefined" ? window : globalThis);