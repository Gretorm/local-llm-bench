/* ============ main.js : game loop, rendering, sky, input, integration ============ */
"use strict";

const Game = {
  state: "title", // title | loading | game | pause | dead
  renderer: null, scene: null, camera: null,
  viewScene: null, viewCamera: null,
  materials: {},
  input: { keys: {}, mouseDX: 0, mouseDY: 0, mouseLeft: false, mouseRight: false, pointerLocked: false },
  player: Player,

  timeOfDay: 0.03, // 0..1 (0 = sunrise)
  dayLength: 600,  // seconds per full day
  totalTime: 0,
  sunElev: 0,

  sun: null, moon: null, stars: null, clouds: null,
  ambient: null, sunLight: null, moonLight: null,
  torchLights: [],
  highlight: null, crackMesh: null, crackMats: [],
  heldGroup: null, heldId: -1,
  mining: null,
  lastTarget: null,

  spawnTick: 0, torchTick: 0, furnaceTick: 0, saveTick: 0, debugTick: 0, fps: 0, frames: 0, fpsT: 0,

  SPLASHES: [
    "Made of pixels and noise!", "Now with caves!", "100% procedural!", "Dig deeper!",
    "Punch trees!", "Also try swimming!", "Don't dig straight down!", "Zombies await the night!",
    "Diamonds below y=16!", "Runs in your browser!", "No install required!", "Hand-crafted textures!",
    "Synthesized sounds!", "Infinite-ish!", "Watch out for cacti!", "Now with hunger!"
  ],

  /* ================= boot ================= */
  init() {
    Tex.build();
    Tex.buildHudIcons();
    Blocks.init();
    Ents.init();
    World.init("preload");

    const canvas = document.getElementById("game");
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.autoClear = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 700);
    this.scene.fog = new THREE.Fog(0x78a7ff, 40, 100);

    // view model scene
    this.viewScene = new THREE.Scene();
    this.viewCamera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 10);
    const va = new THREE.AmbientLight(0xffffff, 0.85); this.viewScene.add(va);
    const vd = new THREE.DirectionalLight(0xffffff, 0.55); vd.position.set(1, 2, 1.5); this.viewScene.add(vd);
    this.heldGroup = new THREE.Group();
    this.viewScene.add(this.heldGroup);

    // materials
    const atlasTex = new THREE.CanvasTexture(Tex.canvas);
    atlasTex.magFilter = THREE.NearestFilter;
    atlasTex.minFilter = THREE.NearestFilter;
    atlasTex.generateMipmaps = false;
    atlasTex.encoding = THREE.sRGBEncoding;
    this.materials.atlas = atlasTex;
    this.materials.opaque = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.5 });
    this.materials.water = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    this.materials.viewmodel = new THREE.MeshLambertMaterial({ map: atlasTex });

    // lights
    this.ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(this.ambient);
    this.sunLight = new THREE.DirectionalLight(0xfff2d0, 0.9);
    this.scene.add(this.sunLight); this.scene.add(this.sunLight.target);
    this.moonLight = new THREE.DirectionalLight(0x8aa2ff, 0.0);
    this.scene.add(this.moonLight); this.scene.add(this.moonLight.target);
    for (let i = 0; i < 8; i++) {
      const l = new THREE.PointLight(0xffa040, 0, 14, 1.6);
      this.scene.add(l);
      this.torchLights.push(l);
    }

    // sun / moon / stars / clouds
    const sunTex = new THREE.CanvasTexture(Tex.sunTexture());
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false }));
    this.sun.scale.set(70, 70, 1);
    this.scene.add(this.sun);
    const moonTex = new THREE.CanvasTexture(Tex.moonTexture());
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false }));
    this.moon.scale.set(40, 40, 1);
    this.scene.add(this.moon);

    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    const srng = U.rng(777);
    for (let i = 0; i < 600; i++) {
      const t = srng() * Math.PI * 2, p = Math.acos(srng() * 0.9);
      starPos.push(Math.sin(p) * Math.cos(t) * 450, Math.cos(p) * 450, Math.sin(p) * Math.sin(t) * 450);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.scene.add(this.stars);

    const cloudTex = new THREE.CanvasTexture(Tex.cloudTexture());
    cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
    cloudTex.repeat.set(5, 5);
    this.clouds = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400),
      new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
    );
    this.clouds.rotation.x = -Math.PI / 2;
    this.clouds.position.y = 112;
    this.scene.add(this.clouds);

    // block highlight & crack overlay
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
      new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.6 })
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);
    this.crackMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.004, 1.004, 1.004),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);
    for (let s = 0; s < 10; s++) {
      const c = document.createElement("canvas"); c.width = c.height = 16;
      const ctx = c.getContext("2d");
      ctx.drawImage(Tex.canvas, Tex.tiles["crack" + s] % 16 * 16, Math.floor(Tex.tiles["crack" + s] / 16) * 16, 16, 16, 0, 0, 16, 16);
      const t = new THREE.CanvasTexture(c);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      this.crackMats.push(t);
    }

    // world callbacks
    World.onChunkMeshed = (chunk, kind) => {
      const m = kind === "opaque" ? chunk.mesh : chunk.waterMesh;
      if (m) this.scene.add(m);
    };
    World.onChunkRemoved = (chunk) => {
      if (chunk.mesh) { this.scene.remove(chunk.mesh); chunk.mesh.geometry.dispose(); }
      if (chunk.waterMesh) { this.scene.remove(chunk.waterMesh); chunk.waterMesh.geometry.dispose(); }
    };

    UI.init();
    this.initTitleScreen();
    this.initInput();
    window.addEventListener("resize", () => this.onResize());
    window.addEventListener("beforeunload", () => { if (this.state === "game" || this.state === "pause") this.save(); });

    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.1) dt = 0.1;
      this.frames++; this.fpsT += dt;
      if (this.fpsT >= 0.5) { this.fps = Math.round(this.frames / this.fpsT); this.frames = 0; this.fpsT = 0; }
      this.tick(dt);
      this.render();
    };
    requestAnimationFrame(loop);
  },

  /* ================= title screen ================= */
  initTitleScreen() {
    const $ = id => document.getElementById(id);
    document.querySelector(".title-bg").style.backgroundImage = "url(" + Tex.dirtBackgroundDataURL() + ")";
    $("splash").textContent = this.SPLASHES[Math.floor(Math.random() * this.SPLASHES.length)];

    const hasSave = !!localStorage.getItem("vc_save");
    $("btn-continue").classList.toggle("hidden", !hasSave);

    $("btn-continue").onclick = () => { AudioSys.init(); AudioSys.play("click"); this.continueWorld(); };
    $("btn-new").onclick = () => { AudioSys.init(); AudioSys.play("click"); $("new-world-panel").classList.remove("hidden"); $("controls-panel").classList.add("hidden"); $("settings-panel").classList.add("hidden"); };
    $("btn-cancel-new").onclick = () => $("new-world-panel").classList.add("hidden");
    $("btn-random-seed").onclick = () => { $("seed-input").value = String(Math.floor(Math.random() * 2147483647)); };
    $("btn-controls-title").onclick = () => { $("controls-panel").classList.toggle("hidden"); $("settings-panel").classList.add("hidden"); $("new-world-panel").classList.add("hidden"); };
    $("btn-controls-back").onclick = () => $("controls-panel").classList.add("hidden");
    $("btn-settings-title").onclick = () => { $("settings-panel").classList.toggle("hidden"); this.syncSettingsUI(); };
    $("btn-settings-back").onclick = () => { $("settings-panel").classList.add("hidden"); UI.saveSettings(); };

    let mode = "survival";
    $("mode-survival").onclick = () => { mode = "survival"; $("mode-survival").classList.add("selected"); $("mode-creative").classList.remove("selected"); };
    $("mode-creative").onclick = () => { mode = "creative"; $("mode-creative").classList.add("selected"); $("mode-survival").classList.remove("selected"); };
    $("btn-create").onclick = () => {
      let seed = $("seed-input").value.trim();
      if (!seed) seed = String(Math.floor(Math.random() * 2147483647));
      AudioSys.play("click");
      localStorage.removeItem("vc_save");
      this.newWorld(seed, mode);
    };

    // pause menu
    $("btn-resume").onclick = () => this.resume();
    $("btn-pause-settings").onclick = () => { $("pause-settings").classList.toggle("hidden"); this.syncSettingsUI(); };
    $("btn-pause-settings-back").onclick = () => $("pause-settings").classList.add("hidden");
    $("btn-save-quit").onclick = () => { this.save(); this.toTitle(); };

    // death
    $("btn-respawn").onclick = () => {
      Player.respawn();
      document.getElementById("screen-death").classList.add("hidden");
      this.state = "game";
      this.requestPointerLock();
    };
    $("btn-death-title").onclick = () => { this.save(); this.toTitle(); };

    // settings sync
    const bind = (a, b, key, fn) => {
      const ea = $(a), eb = $(b);
      const handler = () => {
        const v = ea.type === "checkbox" ? ea.checked : parseInt(ea.value);
        UI.settings[key] = v;
        if (eb) { if (eb.type === "checkbox") eb.checked = v; else eb.value = v; }
        UI.saveSettings();
        if (fn) fn(v);
      };
      ea.onchange = handler;
      if (eb && eb !== ea) eb.onchange = handler;
    };
    bind("opt-render", "opt-render2", "render", v => { World.renderDistance = v; });
    bind("opt-music", "opt-music2", "music", v => { AudioSys.musicOn = v; });
    bind("opt-sfx", "opt-sfx2", "sfx", v => { AudioSys.sfxOn = v; });
    bind("opt-bob", "opt-bob2", "bob");
    this.syncSettingsUI();
  },

  syncSettingsUI() {
    const $ = id => document.getElementById(id);
    $("opt-render").value = UI.settings.render; $("opt-render2").value = UI.settings.render;
    $("opt-music").checked = UI.settings.music; $("opt-music2").checked = UI.settings.music;
    $("opt-sfx").checked = UI.settings.sfx; $("opt-sfx2").checked = UI.settings.sfx;
    $("opt-bob").checked = UI.settings.bob; $("opt-bob2").checked = UI.settings.bob;
  },

  showScreen(id) {
    for (const s of ["screen-title", "screen-loading", "screen-pause", "screen-death", "screen-container"]) {
      document.getElementById(s).classList.add("hidden");
    }
    if (id) document.getElementById(id).classList.remove("hidden");
    document.getElementById("hud").classList.toggle("hidden", !(id === null));
  },

  /* ================= world lifecycle ================= */
  newWorld(seedStr, mode) {
    World.init(seedStr);
    Player.init(mode);
    const sp = World.findSpawn();
    Player.placeAtSpawn(sp);
    this.timeOfDay = 0.03;
    this.totalTime = 0;
    this.state = "loading";
    this.showScreen("screen-loading");
    document.getElementById("loading-bar").style.width = "0%";
    Ents.clear();
  },

  continueWorld() {
    let data;
    try { data = JSON.parse(localStorage.getItem("vc_save")); } catch (e) { data = null; }
    if (!data) { this.newWorld(String(Math.floor(Math.random() * 2147483647)), "survival"); return; }
    World.init(data.seedStr);
    World.loadSave(data.world);
    Player.init(data.mode);
    const p = data.player;
    Player.pos.set(p.x, p.y, p.z);
    Player.yaw = p.yaw; Player.pitch = p.pitch;
    Player.health = p.health; Player.hunger = p.hunger; Player.air = p.air;
    Player.selected = p.selected;
    Player.inventory = p.inventory.map(s => s ? { ...s } : null);
    while (Player.inventory.length < 36) Player.inventory.push(null);
    Player.spawnPoint.set(p.spawnX, p.spawnY, p.spawnZ);
    if (Player.health <= 0) {
      /* a save made while dead resumes at the spawn point, as in Minecraft */
      Player.respawn();
    }
    this.timeOfDay = data.time || 0.03;
    this.totalTime = data.totalTime || 0;
    this.state = "loading";
    this.showScreen("screen-loading");
    Ents.clear();
  },

  save() {
    if (this.state !== "game" && this.state !== "pause" && this.state !== "dead") return;
    const data = {
      seedStr: World.seedStr,
      mode: Player.mode,
      time: this.timeOfDay,
      totalTime: this.totalTime,
      player: {
        x: Player.pos.x, y: Player.pos.y, z: Player.pos.z,
        yaw: Player.yaw, pitch: Player.pitch,
        health: Player.health, hunger: Player.hunger, air: Player.air,
        selected: Player.selected,
        inventory: Player.inventory,
        spawnX: Player.spawnPoint.x, spawnY: Player.spawnPoint.y, spawnZ: Player.spawnPoint.z
      },
      world: World.saveData()
    };
    try { localStorage.setItem("vc_save", JSON.stringify(data)); } catch (e) { }
  },

  toTitle() {
    this.state = "title";
    UI.closeContainer();
    Ents.clear();
    this.mining = null;
    this.showScreen("screen-title");
    document.getElementById("btn-continue").classList.remove("hidden");
    document.getElementById("new-world-panel").classList.add("hidden");
    document.getElementById("pause-settings").classList.add("hidden");
    document.exitPointerLock && document.exitPointerLock();
  },

  pause() {
    if (this.state !== "game") return;
    this.state = "pause";
    this.save();
    this.showScreen("screen-pause");
    document.exitPointerLock && document.exitPointerLock();
  },

  resume() {
    if (this.state !== "pause") return;
    this.state = "game";
    this.showScreen(null);
    this.requestPointerLock();
  },

  /* mob attacks come through here (with knockback source) */
  damagePlayer(n, reason, fromPos) {
    if (fromPos) {
      const dx = Player.pos.x - fromPos.x, dz = Player.pos.z - fromPos.z;
      const l = Math.sqrt(dx * dx + dz * dz) || 1;
      Player.vel.x += dx / l * 6;
      Player.vel.z += dz / l * 6;
      Player.vel.y = Math.max(Player.vel.y, 5);
    }
    Player.damage(n, reason);
    AudioSys.play("hurt");
  },

  onPlayerDeath(reason) {
    this.state = "dead";
    document.getElementById("death-reason").textContent = "You " + reason + ".";
    document.getElementById("screen-death").classList.remove("hidden");
    document.exitPointerLock && document.exitPointerLock();
    this.save();
  },

  requestPointerLock() {
    const c = document.getElementById("game");
    if (c.requestPointerLock) c.requestPointerLock();
  },

  /* ================= input ================= */
  initInput() {
    const canvas = document.getElementById("game");
    const input = this.input;

    document.addEventListener("keydown", e => {
      if (e.repeat) { input.keys[e.code] = true; return; }
      input.keys[e.code] = true;
      if (e.code === "F3" || e.code === "F5" || e.code === "Space" || e.code === "Tab") e.preventDefault();
      if (this.state !== "game") return;

      switch (e.code) {
        case "Escape":
          if (UI.containerType) UI.closeContainer();
          break;
        case "KeyE":
          if (UI.containerType) UI.closeContainer();
          else if (!Player.dead) {
            if (Player.mode === "creative") UI.openContainer("creative");
            else UI.openContainer("inventory");
          }
          break;
        case "F3":
          document.getElementById("debug").classList.toggle("hidden");
          break;
        case "F5":
          Player.thirdPerson = (Player.thirdPerson + 1) % 3;
          break;
        case "KeyQ":
          if (!UI.containerType) Player.dropHeld(e.ctrlKey);
          break;
        case "KeyM":
          AudioSys.setMuted(!AudioSys.muted);
          UI.toast(AudioSys.muted ? "Sound off" : "Sound on");
          break;
        case "Space": {
          const now = performance.now();
          if (Player.mode === "creative" && now - Player.lastSpaceT < 300) {
            Player.flying = !Player.flying;
            Player.vel.y = 0;
            UI.toast(Player.flying ? "Flying enabled" : "Flying disabled");
          }
          Player.lastSpaceT = now;
          break;
        }
      }
      const digit = e.code.match(/^Digit([1-9])$/);
      if (digit && !UI.containerType) {
        Player.selected = parseInt(digit[1]) - 1;
        UI.markDirty();
      }
    });
    document.addEventListener("keyup", e => { input.keys[e.code] = false; });
    window.addEventListener("blur", () => { input.keys = {}; input.mouseLeft = input.mouseRight = false; });

    canvas.addEventListener("mousedown", e => {
      AudioSys.init(); AudioSys.resume();
      if (this.state !== "game" || Player.dead) return;
      if (!input.pointerLocked) { this.requestPointerLock(); return; }
      if (UI.containerType) return;
      if (e.button === 0) {
        input.mouseLeft = true;
        // attack first; mining continues in update loop
        Player.tryAttack();
        if (Player.mode === "creative") {
          // instant break
          const eye = Player.eyePos(), dir = Player.lookDir();
          const t = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 5);
          if (t) { this.breakBlock(t); Player.startSwing(); }
        }
      } else if (e.button === 2) {
        input.mouseRight = true;
        this.onRightClick();
      } else if (e.button === 1) {
        const eye = Player.eyePos(), dir = Player.lookDir();
        const t = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 5);
        if (t) Player.pickBlock(t.id);
      }
    });
    document.addEventListener("mouseup", e => {
      if (e.button === 0) input.mouseLeft = false;
      if (e.button === 2) input.mouseRight = false;
    });
    document.addEventListener("mousemove", e => {
      if (input.pointerLocked && this.state === "game" && !UI.containerType) {
        input.mouseDX += e.movementX;
        input.mouseDY += e.movementY;
      }
    });
    document.addEventListener("wheel", e => {
      if (this.state === "game" && !UI.containerType && input.pointerLocked) {
        Player.selected = (Player.selected + (e.deltaY > 0 ? 1 : 8)) % 9;
        UI.markDirty();
      }
    });
    canvas.addEventListener("contextmenu", e => e.preventDefault());

    document.addEventListener("pointerlockchange", () => {
      input.pointerLocked = document.pointerLockElement === canvas;
      if (!input.pointerLocked && this.state === "game" && !UI.containerType && !Player.dead) {
        this.pause();
      }
    });
  },

  onRightClick() {
    // eating
    const held = Player.getHeld();
    if (held && Blocks.isItem(held.id) && Blocks.items[held.id] && Blocks.items[held.id].food) {
      if (Player.hunger < 20 || Player.health < 20) {
        Player.eating = true; Player.eatT = 0;
        return;
      }
    }
    const eye = Player.eyePos(), dir = Player.lookDir();
    const t = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 4.5);
    if (!t) return;
    const d = Blocks.defs[t.id];
    if (d.use === "crafting") { UI.openContainer("crafting"); return; }
    if (d.use === "furnace") {
      const key = t.x + "," + t.y + "," + t.z;
      let be = World.blockEntities.get(key);
      if (!be) { be = { input: null, fuel: null, output: null, burn: 0, burnMax: 0, cook: 0 }; World.blockEntities.set(key, be); }
      UI.openContainer("furnace", be);
      return;
    }
    this.placeBlock(t);
  },

  placeBlock(t) {
    const held = Player.getHeld();
    if (!held || !Blocks.isBlock(held.id)) return;
    const d = Blocks.defs[held.id];
    const px = t.x + t.face[0], py = t.y + t.face[1], pz = t.z + t.face[2];
    if (py < 0 || py >= WORLD_H) return;
    const cur = World.getBlock(px, py, pz);
    const curDef = Blocks.defs[cur];
    if (!(cur === B.AIR || cur === B.WATER || (curDef && curDef.render === "cross"))) return;
    if (d.solid && World.boxIntersectsPlayer(px, py, pz, px + 1, py + 1, pz + 1, Player.pos, Player.hw, Player.height)) return;
    World.setBlock(px, py, pz, held.id);
    if (held.id === B.FURNACE) {
      World.blockEntities.set(px + "," + py + "," + pz, { input: null, fuel: null, output: null, burn: 0, burnMax: 0, cook: 0 });
    }
    AudioSys.play("place", { mat: d.sound });
    Player.consumeHeld(1);
    Player.startSwing();
    UI.markDirty();
  },

  breakBlock(t) {
    const d = Blocks.defs[t.id];
    if (!d || d.hardness < 0) return;
    const held = Player.getHeld();
    if (Player.mode === "survival" && Blocks.canHarvest(t.id, held ? held.id : 0)) {
      for (const drop of Blocks.dropsFor(t.id, Math.random())) {
        if (drop.id) Ents.spawnPickup(drop.id, drop.count, t.x + 0.5, t.y + 0.4, t.z + 0.5);
      }
    }
    if (t.id === B.FURNACE || t.id === B.FURNACE_LIT) {
      const key = t.x + "," + t.y + "," + t.z;
      const be = World.blockEntities.get(key);
      if (be) {
        for (const s of [be.input, be.fuel, be.output]) {
          if (s) Ents.spawnPickup(s.id, s.count, t.x + 0.5, t.y + 0.5, t.z + 0.5);
        }
        World.blockEntities.delete(key);
      }
    }
    World.setBlock(t.x, t.y, t.z, B.AIR);
    AudioSys.play("break", { mat: d.sound });
    const tileName = d.tiles ? d.tiles.side : "stone";
    Ents.burst(t.x + 0.5, t.y + 0.5, t.z + 0.5, Tex.avgColors[tileName] || 0x888888, 16);
    if (held && Blocks.items[held.id] && Blocks.items[held.id].tool && d.tool === Blocks.items[held.id].tool.type) {
      Player.damageHeld(1);
    }
    UI.markDirty();
  },

  /* ================= mining (called from Player.update) ================= */
  updateMining(dt, input) {
    const active = this.state === "game" && !UI.containerType && !Player.dead && input.pointerLocked;
    if (!active || !input.mouseLeft || Player.mode === "creative") {
      this.mining = null;
      this.crackMesh.visible = false;
      return;
    }
    const eye = Player.eyePos(), dir = Player.lookDir();
    const t = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 4.5);
    if (!t) { this.mining = null; this.crackMesh.visible = false; return; }
    if (!this.mining || this.mining.x !== t.x || this.mining.y !== t.y || this.mining.z !== t.z) {
      this.mining = { x: t.x, y: t.y, z: t.z, progress: 0, soundT: 0 };
    }
    const m = this.mining;
    const time = Blocks.breakTime(t.id, Player.getHeld() ? Player.getHeld().id : 0);
    if (!isFinite(time)) { this.crackMesh.visible = false; return; }
    m.progress += dt / time;
    m.soundT -= dt;
    if (m.soundT <= 0) {
      m.soundT = 0.24;
      AudioSys.play("dig", { mat: Blocks.defs[t.id].sound, vol: 0.7 });
      const d = Blocks.defs[t.id];
      if (d.tiles) Ents.burst(t.x + 0.5, t.y + 0.5, t.z + 0.5, Tex.avgColors[d.tiles.side] || 0x888888, 2, 0.25);
    }
    Player.swingT = (Player.swingT + dt * 3.2) % 1;
    // crack overlay
    const stage = U.clamp(Math.floor(m.progress * 10), 0, 9);
    this.crackMesh.material.map = this.crackMats[stage];
    this.crackMesh.material.needsUpdate = true;
    this.crackMesh.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5);
    this.crackMesh.visible = true;
    if (m.progress >= 1) {
      this.breakBlock(t);
      this.mining = null;
      this.crackMesh.visible = false;
    }
  },

  /* ================= per-frame tick ================= */
  tick(dt) {
    if (this.state === "loading") {
      World.update(Player.pos.x, Player.pos.z, 14, p => {
        document.getElementById("loading-bar").style.width = (p * 100) + "%";
      });
      if (World.allReady(Player.pos.x, Player.pos.z)) {
        this.state = "game";
        this.showScreen(null);
        UI.toast(Player.mode === "creative" ? "Creative mode — double-tap Space to fly" : "Punch a tree to get started! Click to lock mouse.");
      }
      return;
    }
    if (this.state !== "game" && this.state !== "pause" && this.state !== "dead") return;

    const simulate = this.state === "game" && !Player.dead && !UI.containerType;

    if (simulate) {
      this.totalTime += dt;
      this.timeOfDay = (this.totalTime / this.dayLength) % 1;
      Player.update(dt, this.input);
      World.update(Player.pos.x, Player.pos.z, 6);
      Ents.update(dt, Player.pos);

      // mob spawning
      this.spawnTick -= dt;
      if (this.spawnTick <= 0) { this.spawnTick = 2; this.spawnPass(); }

      // torch lights
      this.torchTick -= dt;
      if (this.torchTick <= 0) { this.torchTick = 0.3; this.updateTorchLights(); }

      // autosave
      this.saveTick -= dt;
      if (this.saveTick <= 0) { this.saveTick = 30; this.save(); }

      // highlight
      const eye = Player.eyePos(), dir = Player.lookDir();
      const t = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 4.5);
      this.lastTarget = t;
      if (t) {
        this.highlight.visible = true;
        this.highlight.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5);
      } else this.highlight.visible = false;
    }

    // furnace ticking continues even while a container screen is open
    if (this.state === "game") {
      this.furnaceTick -= dt;
      if (this.furnaceTick <= 0) { this.furnaceTick = 0.25; this.tickFurnaces(0.25); }
    }

    this.updateSky(dt);
    this.updateViewModel(dt);

    // HUD
    if (UI.dirty) {
      UI.dirty = false;
      UI.refreshHUD();
      if (UI.containerType) UI.renderContainer();
    }
    this.debugTick -= dt;
    if (this.debugTick <= 0) {
      this.debugTick = 0.2;
      this.updateDebug();
      UI.updateFurnaceProgress();
    }
  },

  /* ================= furnaces ================= */
  tickFurnaces(dt) {
    const px = Player.pos.x, pz = Player.pos.z;
    for (const [key, be] of World.blockEntities) {
      const parts = key.split(",");
      const x = parseInt(parts[0]), z = parseInt(parts[2]);
      if (Math.abs(x - px) > 48 || Math.abs(z - pz) > 48) continue;
      const inId = be.input ? be.input.id : 0;
      const recipe = Smelting.recipes[inId];
      const canOut = recipe && (!be.output || (be.output.id === recipe.id && be.output.count < 64));
      if (be.burn <= 0 && canOut && be.fuel) {
        const ft = Smelting.fuelTime(be.fuel.id);
        if (ft > 0) {
          be.burnMax = be.burn = ft;
          be.fuel.count--;
          if (be.fuel.count <= 0) be.fuel = null;
          this.setFurnaceLit(x, parseInt(parts[1]), z, true);
        }
      }
      if (be.burn > 0) {
        be.burn -= dt;
        if (be.burn <= 0) {
          be.burn = 0;
          this.setFurnaceLit(x, parseInt(parts[1]), z, false);
        }
        if (canOut) {
          be.cook += dt;
          if (be.cook >= Smelting.SMELT_TIME) {
            be.cook = 0;
            be.input.count--;
            if (be.input.count <= 0) be.input = null;
            if (be.output) be.output.count++;
            else be.output = { id: recipe.id, count: 1 };
          }
        } else be.cook = 0;
      }
    }
  },
  setFurnaceLit(x, y, z, lit) {
    const cur = World.getBlock(x, y, z);
    if (cur !== B.FURNACE && cur !== B.FURNACE_LIT) return;
    const want = lit ? B.FURNACE_LIT : B.FURNACE;
    if (cur !== want) World.setBlock(x, y, z, want);
  },

  /* ================= mob spawning ================= */
  spawnPass() {
    const px = Player.pos.x, pz = Player.pos.z;
    // passive animals on grass
    if (Ents.countType("cow") + Ents.countType("pig") < 10) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 40;
        const x = Math.floor(px + Math.cos(a) * r), z = Math.floor(pz + Math.sin(a) * r);
        const h = World.heightAt(x, z);
        if (World.getBlock(x, h, z) === B.GRASS && World.getBlock(x, h + 1, z) === B.AIR) {
          Ents.spawn(Math.random() < 0.5 ? "cow" : "pig", x + 0.5, h + 1, z + 0.5);
          break;
        }
      }
    }
    // zombies at night
    if (!this.isNight()) return;
    if (Ents.countType("zombie") < 8) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 24;
        const x = Math.floor(px + Math.cos(a) * r), z = Math.floor(pz + Math.sin(a) * r);
        const dist = Math.sqrt((x - px) ** 2 + (z - pz) ** 2);
        if (dist < 16) continue;
        const h = World.heightAt(x, z);
        const above = World.getBlock(x, h + 1, z);
        if (Blocks.isSolid(World.getBlock(x, h, z)) && above === B.AIR && h > SEA) {
          // sky exposed?
          let exposed = true;
          for (let y = h + 1; y < WORLD_H; y++) if (Blocks.isSolid(World.getBlock(x, y, z))) { exposed = false; break; }
          if (exposed) { Ents.spawn("zombie", x + 0.5, h + 1, z + 0.5); break; }
        }
      }
    }
  },

  isNight() { return this.sunElev < -0.05; },

  updateTorchLights() {
    const px = Player.pos.x, py = Player.pos.y, pz = Player.pos.z;
    const near = [];
    for (const chunk of World.chunks.values()) {
      if (!chunk.torches.length) continue;
      for (const t of chunk.torches) {
        const d2 = (t.x - px) ** 2 + (t.y - py) ** 2 + (t.z - pz) ** 2;
        if (d2 < 30 * 30) near.push({ t, d2 });
      }
    }
    near.sort((a, b) => a.d2 - b.d2);
    const flicker = 0.9 + 0.18 * Math.sin(performance.now() * 0.02) + 0.06 * Math.sin(performance.now() * 0.047);
    for (let i = 0; i < this.torchLights.length; i++) {
      const l = this.torchLights[i];
      if (i < near.length) {
        l.position.set(near[i].t.x + 0.5, near[i].t.y + 0.65, near[i].t.z + 0.5);
        l.intensity = 1.15 * flicker;
      } else l.intensity = 0;
    }
  },

  /* ================= sky & day/night ================= */
  updateSky(dt) {
    const t = this.timeOfDay;
    const ang = t * Math.PI * 2;
    const elev = Math.sin(ang);
    this.sunElev = elev;
    const dirX = Math.cos(ang) * 0.9, dirZ = 0.35;
    const dayF = U.smoothstep(-0.12, 0.22, elev);

    // colors
    const night = new THREE.Color(0x070b22), day = new THREE.Color(0x78a7ff), sunset = new THREE.Color(0xff9a50);
    const sky = night.clone().lerp(day, dayF);
    const w = Math.max(0, 1 - Math.abs(elev) * 5.5);
    sky.lerp(sunset, w * 0.55);

    const px = this.state === "title" ? 0 : Player.pos.x;
    const py = this.state === "title" ? 60 : Player.pos.y;
    const pz = this.state === "title" ? 0 : Player.pos.z;

    const underwater = this.state !== "title" && Player.headInWater;
    if (underwater) {
      this.scene.fog.color.set(0x1a3f7a);
      this.scene.fog.near = 0.1; this.scene.fog.far = 22;
      this.scene.background = new THREE.Color(0x1a3f7a);
    } else {
      this.scene.fog.color.copy(sky);
      const far = (World.renderDistance + 0.5) * CHUNK;
      this.scene.fog.near = far * 0.55; this.scene.fog.far = far;
      this.scene.background = sky;
    }

    // lights
    this.ambient.intensity = 0.24 + 0.5 * dayF;
    this.ambient.color.setRGB(
      U.lerp(0.55, 1, dayF), U.lerp(0.6, 1, dayF), U.lerp(0.85, 1, dayF)
    );
    this.sunLight.intensity = 0.95 * Math.max(0, dayF);
    this.sunLight.position.set(px + dirX * 100, py + elev * 100, pz + dirZ * 100);
    this.sunLight.target.position.set(px, py, pz);
    this.moonLight.intensity = 0.16 * Math.max(0, -elev) * (1 - dayF);
    this.moonLight.position.set(px - dirX * 100, py - elev * 100, pz - dirZ * 100);
    this.moonLight.target.position.set(px, py, pz);

    // celestial sprites
    this.sun.position.set(px + dirX * 400, py + elev * 400, pz + dirZ * 400);
    this.moon.position.set(px - dirX * 400, py - elev * 400, pz - dirZ * 400);
    this.stars.position.set(px, py, pz);
    this.stars.material.opacity = Math.max(0, 1 - dayF * 1.6);
    this.clouds.position.x = px; this.clouds.position.z = pz;
    this.clouds.material.map.offset.x += dt * 0.0035;
    this.clouds.visible = !underwater;
  },

  /* ================= view model (held item) ================= */
  updateViewModel(dt) {
    const held = Player.getHeld();
    const id = held ? held.id : 0;
    if (id !== this.heldId) {
      this.heldId = id;
      this.heldGroup.clear();
      if (id) {
        if (Blocks.isBlock(id)) {
          const d = Blocks.defs[id];
          const g = new THREE.BoxGeometry(0.32, 0.32, 0.32);
          // assign per-face UVs from atlas
          const uvAttr = g.attributes.uv;
          const faces = [d.tiles.side, d.tiles.side, d.tiles.top, d.tiles.bottom || d.tiles.top, d.tiles.front || d.tiles.side, d.tiles.side];
          for (let f = 0; f < 6; f++) {
            const u = Tex.uv(faces[f]);
            // box face vertex order: +x,-x,+y,-y,+z,-z ; each face 4 uv pairs
            const base = f * 8;
            uvAttr.array[base] = u.u1; uvAttr.array[base + 1] = u.v1;
            uvAttr.array[base + 2] = u.u0; uvAttr.array[base + 3] = u.v1;
            uvAttr.array[base + 4] = u.u1; uvAttr.array[base + 5] = u.v0;
            uvAttr.array[base + 6] = u.u0; uvAttr.array[base + 7] = u.v0;
          }
          uvAttr.needsUpdate = true;
          const m = new THREE.Mesh(g, this.materials.viewmodel);
          m.rotation.set(0.15, -0.75, 0.1);
          this.heldGroup.add(m);
        } else {
          const tex = new THREE.TextureLoader().load(Tex.icon(id));
          tex.magFilter = tex.minFilter = THREE.NearestFilter;
          tex.encoding = THREE.sRGBEncoding;
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(0.4, 0.4),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide })
          );
          m.rotation.set(0, -0.5, -0.25);
          this.heldGroup.add(m);
        }
      }
    }
    // position & swing
    const s = Math.sin(Math.min(1, Player.swingT) * Math.PI);
    const eating = Player.eating ? Math.sin(performance.now() * 0.02) * 0.05 : 0;
    this.heldGroup.position.set(0.52 - s * 0.12, -0.48 - s * 0.3 + eating, -0.85 + s * 0.12);
    this.heldGroup.rotation.x = -s * 1.1;
    this.heldGroup.rotation.z = s * 0.3;
    this.heldGroup.visible = this.state === "game" && Player.thirdPerson === 0 && !Player.dead;
  },

  /* ================= debug ================= */
  updateDebug() {
    const el = document.getElementById("debug");
    if (el.classList.contains("hidden")) return;
    const p = Player.pos;
    const info = World.columnInfo(Math.floor(p.x), Math.floor(p.z));
    const biomes = ["Plains", "Forest", "Desert", "Mountains", "Snowy", "Ocean", "Beach"];
    const a = ((Player.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const facing = ["North", "West", "South", "East"][Math.round(a / (Math.PI / 2)) % 4];
    const hours = Math.floor(((this.timeOfDay * 24) + 6) % 24);
    const mins = Math.floor((((this.timeOfDay * 24) + 6) % 1) * 60);
    const day = Math.floor(this.totalTime / this.dayLength) + 1;
    let txt = "";
    txt += "VoxelCraft " + this.fps + " fps\n";
    txt += "XYZ: " + p.x.toFixed(1) + " / " + p.y.toFixed(1) + " / " + p.z.toFixed(1) + "\n";
    txt += "Chunk: " + Math.floor(p.x / 16) + " " + Math.floor(p.z / 16) + "  Facing: " + facing + "\n";
    txt += "Biome: " + biomes[info.biome] + "  Light: " + World.lightAt(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)).toFixed(2) + "\n";
    txt += "Day " + day + "  " + String(hours).padStart(2, "0") + ":" + String(mins).padStart(2, "0") + (this.isNight() ? " (night)" : "") + "\n";
    txt += "Entities: " + Ents.list.length + "  Chunks: " + World.chunks.size + "\n";
    txt += "Seed: " + World.seedStr + "  Mode: " + Player.mode;
    if (this.lastTarget) txt += "\nTarget: " + Blocks.nameOf(this.lastTarget.id) + " @" + this.lastTarget.x + "," + this.lastTarget.y + "," + this.lastTarget.z;
    el.textContent = txt;
  },

  /* ================= render ================= */
  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.viewCamera.aspect = w / h; this.viewCamera.updateProjectionMatrix();
  },

  render() {
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.state === "game" && !Player.dead && Player.thirdPerson === 0) {
      this.renderer.clearDepth();
      this.renderer.render(this.viewScene, this.viewCamera);
    }
  }
};

window.addEventListener("load", () => Game.init());