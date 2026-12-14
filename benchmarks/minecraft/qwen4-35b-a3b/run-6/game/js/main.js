"use strict";
/*
 * main.js — Game bootstrap, render loop, day/night cycle, input, block
 * interaction, HUD/menus, particles and world persistence.
 */

const SAVE_KEY = "voxelcraft_world_v1";
const DAY_LENGTH_SEC = 600; // one full day in seconds

const Game = {
  state: "title", // title | loading | playing | paused | inventory
  world: null,
  player: null,
  renderer: null,
  scene: null,
  camera: null,
  dayTime: 0.30,
  renderDist: 6,
  hotbar: [B.GRASS, B.DIRT, B.STONE, B.COBBLESTONE, B.PLANKS, B.LOG, B.GLASS, B.SAND, B.BRICK],
  selected: 0,
  keys: {},
  input: { fwd: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false },
  mouse: { left: false, right: false },
  target: null,          // current raycast hit
  breakProgress: 0,
  breakTargetKey: "",
  digSoundTimer: 0,
  placeCooldown: 0,
  lastFrame: 0,
  fps: 0,
  fpsAccum: 0,
  fpsFrames: 0,
  showDebug: false,
  errors: [],
  saveTimer: 0,
  lastSpaceTap: 0,
};

// ---------------------------------------------------------------------------
// bootstrap
// ---------------------------------------------------------------------------
function boot() {
  window.addEventListener("error", (e) => {
    Game.errors.push(String(e.message || e.error));
  });

  TextureAtlas.init();
  resolveBlockTiles();

  const canvas = document.getElementById("game");
  try {
    Game.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  } catch (err) {
    document.body.innerHTML = "<div style='color:#fff;font-family:sans-serif;padding:2em'>WebGL is not available in this browser.</div>";
    return;
  }
  Game.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  Game.renderer.setSize(window.innerWidth, window.innerHeight);

  Game.scene = new THREE.Scene();
  Game.scene.background = new THREE.Color(0x78a7ff);
  Game.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1500);

  Sky.init(Game.scene, Game.camera);
  Particles.init(Game.scene);

  buildHotbarUI();
  buildInventoryUI();
  bindUI();
  bindInput();

  if (loadSaveMeta()) {
    document.getElementById("btn-continue").classList.remove("hidden");
  }

  window.addEventListener("resize", () => {
    Game.camera.aspect = window.innerWidth / window.innerHeight;
    Game.camera.updateProjectionMatrix();
    Game.renderer.setSize(window.innerWidth, window.innerHeight);
  });

  Game.lastFrame = performance.now();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// world lifecycle
// ---------------------------------------------------------------------------
function startWorld(seedInput, saveData) {
  setState("loading");
  const loadingEl = document.getElementById("loading");
  loadingEl.classList.remove("hidden");

  setTimeout(() => {
    try {
      let seed, world;
      if (saveData) {
        seed = saveData.seed;
        world = new World(seed);
        world.editsData = deserializeEdits(saveData.edits);
      } else {
        seed = parseSeed(seedInput);
        world = new World(seed);
      }
      world.meshDist = Game.renderDist;
      world.setScene(Game.scene);
      Game.world = world;
      Game.dayTime = saveData ? saveData.dayTime : 0.30;

      // spawn
      let spawn;
      if (saveData && saveData.player) {
        spawn = { x: saveData.player.x, y: saveData.player.y, z: saveData.player.z };
      } else {
        spawn = world.findSpawn();
      }
      const player = new Player(world);
      player.spawn = { x: spawn.x, y: world.heightAt(Math.floor(spawn.x), Math.floor(spawn.z)) + 1, z: spawn.z };
      if (saveData && saveData.player) player.load(saveData.player);
      else player.pos = { x: spawn.x, y: spawn.y + 2, z: spawn.z };
      Game.player = player;

      if (saveData) {
        if (saveData.hotbar) Game.hotbar = saveData.hotbar;
        Game.selected = saveData.selected || 0;
      } else {
        Game.hotbar = [B.GRASS, B.DIRT, B.STONE, B.COBBLESTONE, B.PLANKS, B.LOG, B.GLASS, B.SAND, B.BRICK];
        Game.selected = 0;
      }
      buildHotbarUI();

      // synchronous preload so the player never falls through the world
      world.preload(spawn.x, spawn.z, 2);
      // if the spawn point is inside a solid block (e.g. a tree), lift to open air
      const sx = Math.floor(player.pos.x), sz = Math.floor(player.pos.z);
      const solidAt = (x, y, z) => {
        const id = world.getBlock(x, y, z);
        return id > 0 && BLOCKS[id].solid;
      };
      let sy = clamp(Math.floor(player.pos.y), 1, WORLD_HEIGHT - 3);
      let guard = 0;
      while (sy < WORLD_HEIGHT - 3 && (solidAt(sx, sy, sz) || solidAt(sx, sy + 1, sz)) && guard++ < WORLD_HEIGHT) sy++;
      player.pos.y = sy + 0.01;

      Sky.reset();
      setState("playing");
      saveGame(); // ensure a save exists
      toast(saveData ? "World loaded" : "World generated — seed " + seed);
    } catch (err) {
      Game.errors.push(String(err && err.stack || err));
      setState("title");
      alert("Failed to start world: " + err);
    } finally {
      loadingEl.classList.add("hidden");
    }
  }, 60);
}

function parseSeed(str) {
  str = (str || "").trim();
  if (!str) return (Math.random() * 0xffffffff) >>> 0;
  if (/^-?\d+$/.test(str)) return (parseInt(str, 10) >>> 0) || 1;
  return hashString(str);
}

function setState(s) {
  Game.state = s;
  document.getElementById("menu-title").classList.toggle("hidden", s !== "title");
  document.getElementById("menu-pause").classList.toggle("hidden", s !== "paused");
  document.getElementById("menu-inv").classList.toggle("hidden", s !== "inventory");
  document.getElementById("hud").classList.toggle("hidden", !(s === "playing" || s === "inventory" || s === "paused"));
}

// ---------------------------------------------------------------------------
// save / load
// ---------------------------------------------------------------------------
function serializeEdits(editsData) {
  const out = [];
  for (const [key, m] of editsData) {
    if (m.size === 0) continue;
    out.push([key, Array.from(m.entries())]);
  }
  return out;
}

function deserializeEdits(arr) {
  const out = new Map();
  if (!Array.isArray(arr)) return out;
  for (const [key, entries] of arr) {
    out.set(key, new Map(entries));
  }
  return out;
}

function saveGame() {
  if (!Game.world || !Game.player || Game.state === "title") return;
  try {
    const data = {
      v: 1,
      seed: Game.world.seed,
      dayTime: Game.dayTime,
      player: Game.player.save(),
      hotbar: Game.hotbar,
      selected: Game.selected,
      renderDist: Game.renderDist,
      muted: Sfx.muted,
      edits: serializeEdits(Game.world.editsData),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) {
    // storage full or unavailable — ignore
  }
}

function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || typeof data.seed !== "number") return null;
    return data;
  } catch (e) {
    return null;
  }
}

function loadSaveMeta() {
  return loadSaveData() !== null;
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
function buildHotbarUI() {
  const bar = document.getElementById("hotbar");
  bar.innerHTML = "";
  for (let i = 0; i < 9; i++) {
    const slot = document.createElement("div");
    slot.className = "slot" + (i === Game.selected ? " selected" : "");
    const id = Game.hotbar[i];
    const icon = (id !== undefined && BLOCKS[id]) ? TextureAtlas.blockIcon(BLOCKS[id]) : null;
    if (icon) {
      const img = document.createElement("img");
      img.src = icon;
      img.alt = BLOCKS[id].label;
      img.draggable = false;
      slot.appendChild(img);
    }
    slot.addEventListener("click", () => selectSlot(i));
    bar.appendChild(slot);
  }
  updateHeldName();
}

function selectSlot(i) {
  Game.selected = ((i % 9) + 9) % 9;
  buildHotbarUI();
  if (window.Sfx) Sfx.click();
}

let heldNameTimer = null;
function updateHeldName() {
  const el = document.getElementById("held-name");
  const id = Game.hotbar[Game.selected];
  el.textContent = id !== undefined && BLOCKS[id] ? BLOCKS[id].label : "";
  el.classList.add("show");
  clearTimeout(heldNameTimer);
  heldNameTimer = setTimeout(() => el.classList.remove("show"), 1800);
}

function buildInventoryUI() {
  const grid = document.getElementById("inv-grid");
  grid.innerHTML = "";
  for (const id of INVENTORY_BLOCKS) {
    const item = document.createElement("div");
    item.className = "inv-item";
    item.title = BLOCKS[id].label;
    const img = document.createElement("img");
    img.src = TextureAtlas.blockIcon(BLOCKS[id]);
    img.draggable = false;
    item.appendChild(img);
    item.addEventListener("click", () => {
      Game.hotbar[Game.selected] = id;
      buildHotbarUI();
      closeInventory();
      if (window.Sfx) Sfx.click();
    });
    grid.appendChild(item);
  }
}

function bindUI() {
  document.getElementById("btn-play").addEventListener("click", () => {
    Sfx.init(); Sfx.resume();
    startWorld(document.getElementById("seed-input").value, null);
  });
  document.getElementById("btn-continue").addEventListener("click", () => {
    Sfx.init(); Sfx.resume();
    const data = loadSaveData();
    if (data) {
      Game.renderDist = data.renderDist || 6;
      document.getElementById("render-dist").value = String(Game.renderDist);
      Sfx.setMuted(!!data.muted);
      document.getElementById("snd-toggle").checked = !data.muted;
      startWorld(null, data);
    }
  });
  document.getElementById("btn-resume").addEventListener("click", () => {
    setState("playing");
    requestLock();
  });
  document.getElementById("btn-quit").addEventListener("click", () => {
    saveGame();
    setState("title");
    document.getElementById("btn-continue").classList.remove("hidden");
  });
  document.getElementById("btn-inv-close").addEventListener("click", closeInventory);
  document.getElementById("render-dist").addEventListener("change", (e) => {
    Game.renderDist = parseInt(e.target.value, 10);
    if (Game.world) {
      Game.world.meshDist = Game.renderDist;
      applyFog();
    }
    saveGame();
  });
  document.getElementById("snd-toggle").addEventListener("change", (e) => {
    Sfx.setMuted(!e.target.checked);
    saveGame();
  });
  document.getElementById("game").addEventListener("click", () => {
    Sfx.init(); Sfx.resume();
    if (Game.state === "playing") requestLock();
  });
  window.addEventListener("beforeunload", () => saveGame());
}

function openInventory() {
  if (Game.state !== "playing") return;
  setState("inventory");
  document.exitPointerLock();
}

function closeInventory() {
  if (Game.state !== "inventory") return;
  setState("playing");
  requestLock();
}

function requestLock() {
  const canvas = document.getElementById("game");
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* ignored */ }
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

// ---------------------------------------------------------------------------
// input
// ---------------------------------------------------------------------------
function bindInput() {
  const canvas = document.getElementById("game");

  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    if (!locked && Game.state === "playing") {
      setState("paused");
      saveGame();
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (Game.state !== "playing") return;
    if (document.pointerLockElement !== canvas) return;
    const sens = 0.0022;
    Game.player.yaw -= e.movementX * sens;
    Game.player.pitch -= e.movementY * sens;
    const lim = Math.PI / 2 - 0.01;
    Game.player.pitch = clamp(Game.player.pitch, -lim, lim);
  });

  document.addEventListener("mousedown", (e) => {
    if (Game.state !== "playing") return;
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) Game.mouse.left = true;
    if (e.button === 2) {
      Game.mouse.right = true;
      Game.placeCooldown = 0;
    }
    if (e.button === 1) {
      e.preventDefault();
      pickBlock();
    }
  });

  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) { Game.mouse.left = false; Game.breakProgress = 0; }
    if (e.button === 2) Game.mouse.right = false;
  });

  document.addEventListener("contextmenu", (e) => e.preventDefault());

  document.addEventListener("wheel", (e) => {
    if (Game.state !== "playing") return;
    selectSlot(Game.selected + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });

  document.addEventListener("keydown", (e) => {
    const code = e.code;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) {
      if (code === "Enter" && Game.state === "title") document.getElementById("btn-play").click();
      return;
    }
    Sfx.init(); Sfx.resume();

    switch (code) {
      case "KeyW": Game.input.fwd = true; break;
      case "KeyS": Game.input.back = true; break;
      case "KeyA": Game.input.left = true; break;
      case "KeyD": Game.input.right = true; break;
      case "Space": Game.input.jump = true; e.preventDefault(); break;
      case "ShiftLeft": case "ShiftRight": Game.input.sneak = true; break;
      case "ControlLeft": case "ControlRight": Game.input.sprint = true; break;
      case "Digit1": case "Digit2": case "Digit3": case "Digit4": case "Digit5":
      case "Digit6": case "Digit7": case "Digit8": case "Digit9":
        selectSlot(parseInt(code.slice(5), 10) - 1);
        break;
      case "KeyE":
        if (Game.state === "playing") openInventory();
        else if (Game.state === "inventory") closeInventory();
        break;
      case "KeyF":
        if (Game.state === "playing" && Game.player) {
          Game.player.flying = !Game.player.flying;
          Game.player.vel.y = 0;
          toast(Game.player.flying ? "Flying enabled" : "Flying disabled");
          if (window.Sfx) Sfx.toggle();
        }
        break;
      case "KeyM":
        Sfx.setMuted(!Sfx.muted);
        document.getElementById("snd-toggle").checked = !Sfx.muted;
        toast(Sfx.muted ? "Sound off" : "Sound on");
        break;
      case "F3": case "Slash":
        if (code === "F3") { Game.showDebug = !Game.showDebug; e.preventDefault(); }
        break;
      case "Escape":
        if (Game.state === "inventory") closeInventory();
        break;
    }
  });

  document.addEventListener("keyup", (e) => {
    switch (e.code) {
      case "KeyW": Game.input.fwd = false; break;
      case "KeyS": Game.input.back = false; break;
      case "KeyA": Game.input.left = false; break;
      case "KeyD": Game.input.right = false; break;
      case "Space": Game.input.jump = false; break;
      case "ShiftLeft": case "ShiftRight": Game.input.sneak = false; break;
      case "ControlLeft": case "ControlRight": Game.input.sprint = false; break;
    }
  });
}

// ---------------------------------------------------------------------------
// block interaction
// ---------------------------------------------------------------------------
function pickBlock() {
  const t = Game.target;
  if (!t) return;
  const def = BLOCKS[t.id];
  if (def && def.placeable) {
    Game.hotbar[Game.selected] = t.id;
    buildHotbarUI();
  }
}

function updateInteraction(dt) {
  const p = Game.player;
  const eye = p.eyePos();
  const dir = p.lookDir();
  Game.target = Game.world.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 5.5);

  // highlight box
  if (Game.target) {
    positionHighlight();
    highlightMesh.visible = true;
  } else if (highlightMesh) {
    highlightMesh.visible = false;
  }

  // --- breaking (hold left mouse) ---
  const bar = document.getElementById("breakbar");
  if (Game.mouse.left && Game.target) {
    const def = BLOCKS[Game.target.id];
    const key = Game.target.x + "," + Game.target.y + "," + Game.target.z;
    if (key !== Game.breakTargetKey) {
      Game.breakTargetKey = key;
      Game.breakProgress = 0;
      Game.digSoundTimer = 0;
    }
    if (isFinite(def.breakTime)) {
      Game.breakProgress += dt / def.breakTime;
      Game.digSoundTimer -= dt;
      if (Game.digSoundTimer <= 0) {
        Game.digSoundTimer = 0.22;
        Sfx.dig(def.sound);
      }
      bar.style.display = "block";
      document.getElementById("breakfill").style.width = Math.min(100, Game.breakProgress * 100) + "%";
      if (Game.breakProgress >= 1) {
        breakBlockAt(Game.target.x, Game.target.y, Game.target.z);
        Game.breakProgress = 0;
        Game.breakTargetKey = "";
        bar.style.display = "none";
      }
    } else {
      bar.style.display = "none";
    }
  } else {
    Game.breakProgress = 0;
    Game.breakTargetKey = "";
    bar.style.display = "none";
  }

  // --- placing (click / hold right mouse) ---
  Game.placeCooldown -= dt;
  if (Game.mouse.right && Game.placeCooldown <= 0) {
    Game.placeCooldown = 0.22;
    placeBlock();
  }
}

let highlightMesh = null;
function positionHighlight() {
  if (!highlightMesh) {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002));
    highlightMesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.6 }));
    Game.scene.add(highlightMesh);
  }
  const t = Game.target;
  highlightMesh.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5);
}

function breakBlockAt(x, y, z) {
  const id = Game.world.getBlock(x, y, z);
  if (id <= 0 || !isFinite(BLOCKS[id].breakTime)) return;
  Game.world.setBlock(x, y, z, B.AIR);
  Sfx.breakBlock(BLOCKS[id].sound);
  spawnBreakParticles(x, y, z, id);

  // pop off plants standing on the removed block
  const above = Game.world.getBlock(x, y + 1, z);
  if (above > 0 && BLOCKS[above].cross) {
    Game.world.setBlock(x, y + 1, z, B.AIR);
  }
}

function placeBlock() {
  const t = Game.target;
  if (!t) return;
  const id = Game.hotbar[Game.selected];
  if (id === undefined || !BLOCKS[id] || !BLOCKS[id].placeable) return;

  let px = t.x + t.nx, py = t.y + t.ny, pz = t.z + t.nz;
  // replacing a plant in place
  if (BLOCKS[t.id].cross) { px = t.x; py = t.y; pz = t.z; }

  const cur = Game.world.getBlock(px, py, pz);
  if (cur === -1) return;
  const replaceable = cur === 0 || cur === B.WATER || (cur > 0 && BLOCKS[cur].cross);
  if (!replaceable) return;
  if (py < 1 || py >= WORLD_HEIGHT) return;
  if (BLOCKS[id].solid && Game.player.intersectsPlayer(px, py, pz)) return;

  if (Game.world.setBlock(px, py, pz, id)) {
    Sfx.place(BLOCKS[id].sound);
  }
}

// ---------------------------------------------------------------------------
// particles
// ---------------------------------------------------------------------------
const Particles = {
  scene: null,
  pool: [],
  active: [],
  geo: null,

  init(scene) {
    this.scene = scene;
    this.geo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
  },

  materialFor(color) {
    if (!this._mats) this._mats = new Map();
    const hex = color;
    let m = this._mats.get(hex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: hex });
      this._mats.set(hex, m);
    }
    return m;
  },

  spawn(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      let mesh = this.pool.pop();
      if (!mesh) {
        mesh = new THREE.Mesh(this.geo, this.materialFor(color));
      } else {
        mesh.material = this.materialFor(color);
      }
      mesh.position.set(
        x + 0.15 + Math.random() * 0.7,
        y + 0.15 + Math.random() * 0.7,
        z + 0.15 + Math.random() * 0.7
      );
      mesh.scale.setScalar(0.7 + Math.random() * 0.8);
      mesh.userData.vx = (Math.random() - 0.5) * 3.2;
      mesh.userData.vy = 2 + Math.random() * 3.4;
      mesh.userData.vz = (Math.random() - 0.5) * 3.2;
      mesh.userData.life = 0.55 + Math.random() * 0.3;
      mesh.userData.maxLife = mesh.userData.life;
      this.scene.add(mesh);
      this.active.push(mesh);
    }
    while (this.active.length > 90) {
      const old = this.active.shift();
      this.scene.remove(old);
      this.pool.push(old);
    }
  },

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const m = this.active[i];
      m.userData.life -= dt;
      if (m.userData.life <= 0) {
        this.scene.remove(m);
        this.active.splice(i, 1);
        this.pool.push(m);
        continue;
      }
      m.userData.vy -= 18 * dt;
      m.position.x += m.userData.vx * dt;
      m.position.y += m.userData.vy * dt;
      m.position.z += m.userData.vz * dt;
      const s = Math.max(0.05, m.userData.life / m.userData.maxLife);
      m.scale.setScalar(s);
    }
  },
};

function spawnBreakParticles(x, y, z, id) {
  const def = BLOCKS[id];
  const tileIdx = def.tileIdx.side;
  const [r, g, b] = TextureAtlas.tileAverage(tileIdx);
  const hex = (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
  Particles.spawn(x, y, z, hex, 12);
}

// ---------------------------------------------------------------------------
// sky: sun, moon, stars, clouds, day/night colors
// ---------------------------------------------------------------------------
const Sky = {
  scene: null, camera: null,
  sun: null, moon: null, stars: null, clouds: null, cloudMat: null,
  dayColor: new THREE.Color(0.47, 0.65, 0.99),
  nightColor: new THREE.Color(0.015, 0.02, 0.05),
  sunsetColor: new THREE.Color(0.95, 0.55, 0.30),
  tmpColor: new THREE.Color(),

  init(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    // sun sprite
    const sunTex = this._radialTexture(["rgba(255,255,235,1)", "rgba(255,240,180,0.9)", "rgba(255,200,90,0.25)", "rgba(255,180,60,0)"]);
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
    this.sun.scale.set(60, 60, 1);
    scene.add(this.sun);

    // moon sprite
    const moonTex = this._moonTexture();
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true }));
    this.moon.scale.set(38, 38, 1);
    scene.add(this.moon);

    // stars
    const starCount = 700;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      const r = 420;
      pos[i * 3] = r * Math.sin(p) * Math.cos(t);
      pos[i * 3 + 1] = r * Math.cos(p);
      pos[i * 3 + 2] = r * Math.sin(p) * Math.sin(t);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false,
    }));
    scene.add(this.stars);

    // clouds
    const cloudTex = this._cloudTexture();
    cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
    cloudTex.repeat.set(3, 3);
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), this.cloudMat);
    this.clouds.rotation.x = -Math.PI / 2;
    scene.add(this.clouds);
  },

  reset() {
    // nothing stateful for now
  },

  _radialTexture(stops) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(0.4, stops[1]);
    grad.addColorStop(0.75, stops[2]);
    grad.addColorStop(1, stops[3]);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  },

  _moonTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, "rgba(235,238,245,1)");
    grad.addColorStop(0.7, "rgba(210,216,230,0.95)");
    grad.addColorStop(0.92, "rgba(190,198,220,0.35)");
    grad.addColorStop(1, "rgba(180,190,220,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    // craters
    g.fillStyle = "rgba(160,168,190,0.5)";
    const rng = mulberry32(42);
    for (let i = 0; i < 7; i++) {
      const x = 18 + rng() * 28, y = 18 + rng() * 28, r = 1.5 + rng() * 3;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    return new THREE.CanvasTexture(c);
  },

  _cloudTexture() {
    const S = 256;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d");
    const img = g.createImageData(S, S);
    // tileable value noise: lattice wrapped at each octave period
    const pnoise = (x, y, period, seed) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const fx = x - xi, fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const w = (a) => ((a % period) + period) % period;
      const h = (a, b) => hash2i(w(a), w(b), seed);
      const v00 = h(xi, yi), v10 = h(xi + 1, yi), v01 = h(xi, yi + 1), v11 = h(xi + 1, yi + 1);
      return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
    };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let v = 0, amp = 1, norm = 0;
        for (let o = 0; o < 4; o++) {
          const per = 4 << o; // lattice cells across the texture: 4, 8, 16, 32
          v += amp * pnoise((x / S) * per, (y / S) * per, per, 900 + o * 17);
          norm += amp; amp *= 0.5;
        }
        v /= norm;
        const a = smoothstep(0.52, 0.68, v);
        const idx = (y * S + x) * 4;
        img.data[idx] = 255; img.data[idx + 1] = 255; img.data[idx + 2] = 255;
        img.data[idx + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  },

  update(dt, dayTime, player) {
    const a = dayTime * Math.PI * 2;      // 0 = dawn, PI/2 = noon, PI = dusk, 3PI/2 = midnight
    const sunAlt = Math.sin(a);
    const dayB = smoothstep(-0.10, 0.22, sunAlt);
    const horizonB = clamp(1 - Math.abs(sunAlt) / 0.28, 0, 1);

    // sky color
    const sky = this.tmpColor.copy(this.nightColor).lerp(this.dayColor, dayB);
    if (horizonB > 0 && sunAlt > -0.18) {
      sky.lerp(this.sunsetColor, horizonB * 0.5);
    }

    const headInWater = player && player.headInWater;
    if (headInWater) {
      sky.setRGB(0.08, 0.22, 0.45);
    }

    this.scene.background = sky;
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(0x78a7ff, 10, 100);
    this.scene.fog.color.copy(sky);
    if (headInWater) {
      this.scene.fog.near = 0.1;
      this.scene.fog.far = 26;
    } else {
      const far = Game.world ? Game.world.meshDist * CHUNK_SIZE : 96;
      this.scene.fog.near = far * 0.55;
      this.scene.fog.far = Math.max(40, far - 8);
    }

    // world brightness (multiplies all block materials)
    const br = 0.26 + 0.74 * dayB;
    const tintR = lerp(0.34, 1.0, dayB);
    const tintG = lerp(0.38, 1.0, dayB);
    const tintB = lerp(0.55, 1.0, dayB);
    if (Game.world && Game.world.matSolid) {
      Game.world.matSolid.color.setRGB(br * tintR, br * tintG, br * tintB);
      Game.world.matCross.color.setRGB(br * tintR, br * tintG, br * tintB);
      Game.world.matWater.color.setRGB(br * tintR * 0.95, br * tintG * 0.98, br * tintB);
    }
    this.cloudMat.color.setRGB(lerp(0.30, 1.0, dayB), lerp(0.32, 1.0, dayB), lerp(0.42, 1.0, dayB));

    // sun & moon follow the camera
    const cam = this.camera.position;
    const sd = { x: Math.cos(a), y: Math.sin(a), z: 0.18 };
    const sl = Math.hypot(sd.x, sd.y, sd.z);
    this.sun.position.set(cam.x + (sd.x / sl) * 380, cam.y + (sd.y / sl) * 380, cam.z + (sd.z / sl) * 380);
    this.moon.position.set(cam.x - (sd.x / sl) * 380, cam.y - (sd.y / sl) * 380, cam.z - (sd.z / sl) * 380);
    this.sun.visible = sd.y > -0.3;
    this.moon.visible = -sd.y > -0.3;

    // stars
    this.stars.position.copy(cam);
    this.stars.material.opacity = (1 - smoothstep(-0.16, 0.04, sunAlt)) * 0.9;
    this.stars.visible = this.stars.material.opacity > 0.01;

    // clouds drift with the wind and follow the camera
    this.clouds.position.set(cam.x, 112, cam.z);
    const t = performance.now() * 0.0000045;
    this.cloudMat.map.offset.set(t + cam.x * 0.00004, -t * 0.6 + cam.z * 0.00004);
    this.clouds.visible = true; // kept visible at night too (dimmed by color)
  },
};

function applyFog() {
  if (!Game.world) return;
  const far = Game.world.meshDist * CHUNK_SIZE;
  if (Game.scene.fog) {
    Game.scene.fog.near = far * 0.55;
    Game.scene.fog.far = Math.max(40, far - 8);
  }
}

// ---------------------------------------------------------------------------
// HUD / debug
// ---------------------------------------------------------------------------
function updateHUD() {
  const dbg = document.getElementById("debug");
  dbg.classList.toggle("hidden", !Game.showDebug || Game.state !== "playing");
  if (Game.showDebug && Game.state === "playing" && Game.world && Game.player) {
    const p = Game.player;
    const hours = Math.floor((6 + Game.dayTime * 24) % 24);
    const mins = Math.floor(((6 + Game.dayTime * 24) % 1) * 60);
    const facing = ["north (-Z)", "east (+X)", "south (+Z)", "west (-X)"][
      Math.round(((p.yaw % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 2)) % 4
    ];
    const info = Game.renderer.info.render;
    dbg.textContent =
      "VoxelCraft — seed " + Game.world.seed + "\n" +
      Game.fps.toFixed(0) + " fps | " + info.calls + " draws | " + info.triangles + " tris\n" +
      "XYZ " + p.pos.x.toFixed(1) + " / " + p.pos.y.toFixed(1) + " / " + p.pos.z.toFixed(1) + "\n" +
      "chunk " + Math.floor(p.pos.x / 16) + " " + Math.floor(p.pos.z / 16) +
      " | loaded " + Game.world.chunks.size + "\n" +
      "facing " + facing + (p.flying ? " | FLYING" : "") + (p.inWater ? " | IN WATER" : "") + "\n" +
      "time " + String(hours).padStart(2, "0") + ":" + String(mins).padStart(2, "0") +
      (Game.target ? " | target " + BLOCKS[Game.target.id].name : "");
  }

  // underwater overlay
  const wo = document.getElementById("water-overlay");
  wo.classList.toggle("hidden", !(Game.player && Game.player.headInWater && Game.state === "playing"));
}

// ---------------------------------------------------------------------------
// main loop
// ---------------------------------------------------------------------------
function loop(now) {
  requestAnimationFrame(loop);
  let dt = (now - Game.lastFrame) / 1000;
  Game.lastFrame = now;
  if (dt > 0.05) dt = 0.05;
  if (dt <= 0) return;

  // fps counter
  Game.fpsAccum += dt;
  Game.fpsFrames++;
  if (Game.fpsAccum >= 0.5) {
    Game.fps = Game.fpsFrames / Game.fpsAccum;
    Game.fpsAccum = 0;
    Game.fpsFrames = 0;
  }

  const playing = Game.state === "playing";

  if (playing && Game.world && Game.player) {
    Game.dayTime = (Game.dayTime + dt / DAY_LENGTH_SEC) % 1;

    Game.player.update(dt, Game.input);
    Game.world.update(Game.player.pos.x, Game.player.pos.z, 2, 2);
    updateInteraction(dt);
    Particles.update(dt);

    // autosave
    Game.saveTimer += dt;
    if (Game.saveTimer > 20) {
      Game.saveTimer = 0;
      saveGame();
    }
  } else if (Game.world && Game.player) {
    Particles.update(dt * 0.2);
  }

  // camera
  if (Game.player) {
    const p = Game.player;
    const eye = p.eyePos();
    Game.camera.position.set(eye.x, eye.y, eye.z);
    const dir = p.lookDir();
    Game.camera.lookAt(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z);
    // sprint FOV kick
    const targetFov = (p.sprinting || (p.flying && Game.input.sprint)) ? 84 : 75;
    if (Math.abs(Game.camera.fov - targetFov) > 0.1) {
      Game.camera.fov += (targetFov - Game.camera.fov) * Math.min(1, dt * 8);
      Game.camera.updateProjectionMatrix();
    }
  }

  if (Game.world) Sky.update(dt, Game.dayTime, Game.player);
  updateHUD();
  Game.renderer.render(Game.scene, Game.camera);
}

// test hooks (used by the automated smoke test, harmless in normal play)
window.__game = Game;
window.addEventListener("DOMContentLoaded", boot);