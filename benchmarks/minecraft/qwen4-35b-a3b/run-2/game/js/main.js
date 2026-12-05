/* ============================================================
 * main.js — game bootstrap, render loop, sky & day/night,
 * chunk streaming, input, block interaction, particles, saves.
 * ============================================================ */
'use strict';

/* ---------------- save system (localStorage) ---------------- */
const SaveSystem = {
  KEY: 'webcraft-save',
  hasSave() {
    try { return !!localStorage.getItem(this.KEY); } catch (e) { return false; }
  },
  write(data) {
    try { localStorage.setItem(this.KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  },
  read() {
    try { return JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { return null; }
  },
};

/* ---------------- break particles ---------------- */
class Particles {
  constructor(scene, max) {
    this.max = max || 700;
    this.alive = 0;
    this.pos = new Float32Array(this.max * 3);
    this.col = new Float32Array(this.max * 3);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setDrawRange(0, 0);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.13, vertexColors: true, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  spawn(x, y, z, blockId, count) {
    const def = BLOCKS[blockId];
    if (!def) return;
    const tile = def.tiles.side !== undefined ? def.tiles.side : def.tiles.top;
    const avg = Textures.avgColors[tile] || [1, 1, 1];
    count = count || 22;
    for (let i = 0; i < count; i++) {
      if (this.alive >= this.max) break;
      const p = this.alive * 3;
      this.pos[p] = x + (Math.random() - 0.5) * 0.8;
      this.pos[p + 1] = y + (Math.random() - 0.5) * 0.8;
      this.pos[p + 2] = z + (Math.random() - 0.5) * 0.8;
      this.vel[p] = (Math.random() - 0.5) * 3.2;
      this.vel[p + 1] = Math.random() * 4.2 + 1.2;
      this.vel[p + 2] = (Math.random() - 0.5) * 3.2;
      const v = 0.8 + Math.random() * 0.4;
      this.col[p] = avg[0] * v; this.col[p + 1] = avg[1] * v; this.col[p + 2] = avg[2] * v;
      this.life[this.alive] = 0.5 + Math.random() * 0.5;
      this.alive++;
    }
  }

  update(dt) {
    let i = 0;
    while (i < this.alive) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // swap with last alive particle
        const last = (this.alive - 1) * 3, cur = i * 3;
        this.pos[cur] = this.pos[last]; this.pos[cur + 1] = this.pos[last + 1]; this.pos[cur + 2] = this.pos[last + 2];
        this.col[cur] = this.col[last]; this.col[cur + 1] = this.col[last + 1]; this.col[cur + 2] = this.col[last + 2];
        this.vel[cur] = this.vel[last]; this.vel[cur + 1] = this.vel[last + 1]; this.vel[cur + 2] = this.vel[last + 2];
        this.life[i] = this.life[this.alive - 1];
        this.alive--;
        continue;
      }
      const p = i * 3;
      this.vel[p + 1] -= 16 * dt;
      this.pos[p] += this.vel[p] * dt;
      this.pos[p + 1] += this.vel[p + 1] * dt;
      this.pos[p + 2] += this.vel[p + 2] * dt;
      i++;
    }
    this.geo.setDrawRange(0, this.alive);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

/* ---------------- crack overlay textures ---------------- */
function makeCrackTextures() {
  const texs = [];
  for (let stage = 0; stage < 4; stage++) {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    const rng = makeRng(1234 + stage * 77);
    const lines = 2 + stage * 3;
    for (let l = 0; l < lines; l++) {
      let x = (rng() * 16) | 0, y = (rng() * 16) | 0;
      const len = 3 + stage * 2 + ((rng() * 4) | 0);
      for (let s = 0; s < len; s++) {
        if (x < 0 || x > 15 || y < 0 || y > 15) break;
        ctx.fillRect(x, y, 1, 1);
        x += ((rng() * 3) | 0) - 1;
        y += ((rng() * 3) | 0) - 1;
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    texs.push(t);
  }
  return texs;
}

function makeRadialTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeMoonTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8e8f0';
  ctx.beginPath(); ctx.arc(32, 32, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,160,180,0.6)';
  const rng = makeRng(99);
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2, r = rng() * 18;
    ctx.beginPath();
    ctx.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 2 + rng() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function makeCloudTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = new Noise(4242);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      // tileable-ish fbm
      let v = n.fbm2(x * 0.03, y * 0.03, 4);
      v = Math.max(0, v * 1.6);
      const a = Math.min(1, Math.max(0, (v - 0.12) * 2.4));
      const o = (y * size + x) * 4;
      img.data[o] = 255; img.data[o + 1] = 255; img.data[o + 2] = 255;
      img.data[o + 3] = (a * 235) | 0;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
}

/* ============================================================
 * Game
 * ============================================================ */
const DAY_LENGTH = 600; // seconds per full day

const Game = {
  state: 'boot', // boot | title | loading | playing | paused | inventory | dead
  keys: {},
  mouse: { left: false, right: false },
  world: null,
  player: null,
  worldTime: DAY_LENGTH * 0.07, // morning
  fps: 0,
  fpsFrames: 0,
  fpsTime: 0,
  bobPhase: 0,
  autosaveTimer: 0,
  mining: null,
  digSoundTimer: 0,
  target: null,
  lastSpaceTap: 0,
  frameCount: 0,

  /* ---------------- boot ---------------- */
  init() {
    Textures.build();

    this.canvas = $('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(Options.data.fov, window.innerWidth / window.innerHeight, 0.1, 1200);
    this.scene.fog = new THREE.Fog(0xc6e0ff, 30, 90);

    // texture + materials
    const atlas = new THREE.CanvasTexture(Textures.canvas);
    atlas.magFilter = THREE.NearestFilter;
    atlas.minFilter = THREE.NearestFilter;
    atlas.colorSpace = THREE.SRGBColorSpace;
    buildChunkMaterials(atlas);
    this.atlas = atlas;

    // lights
    this.sunLight = new THREE.DirectionalLight(0xffffff, 0.5);
    this.sunLight.position.set(60, 120, 40);
    this.scene.add(this.sunLight);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(this.ambient);

    this.buildSky();
    this.buildHelpers();

    this.particles = new Particles(this.scene, 700);

    UI.init();
    this.bindInput();
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('pagehide', () => { if (this.state === 'playing' || this.state === 'paused') this.saveWorld(); });

    UI.showTitle();
    this.state = 'title';

    this.lastTime = performance.now();
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },

  buildSky() {
    // gradient dome
    const skyGeo = new THREE.SphereGeometry(500, 24, 12);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x78a7ff) },
        bottomColor: { value: new THREE.Color(0xcfe6ff) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, -1.0, 1.0);
          float t = pow(max(h, 0.0), 0.55);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }`,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // sun & moon
    const sunMat = new THREE.MeshBasicMaterial({
      map: makeRadialTexture('rgba(255,244,214,1)', 'rgba(255,200,90,0)'),
      transparent: true, depthWrite: false, fog: false,
    });
    this.sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), sunMat);
    this.sunMesh.renderOrder = -9;
    this.scene.add(this.sunMesh);

    const moonMat = new THREE.MeshBasicMaterial({
      map: makeMoonTexture(), transparent: true, depthWrite: false, fog: false,
    });
    this.moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), moonMat);
    this.moonMesh.renderOrder = -9;
    this.scene.add(this.moonMesh);

    // stars
    const starCount = 700;
    const starPos = new Float32Array(starCount * 3);
    const rng = makeRng(777);
    for (let i = 0; i < starCount; i++) {
      // random point on sphere
      const u = rng() * 2 - 1;
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      starPos[i * 3] = Math.cos(a) * r * 470;
      starPos[i * 3 + 1] = u * 470;
      starPos[i * 3 + 2] = Math.sin(a) * r * 470;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 1.8, sizeAttenuation: false,
      transparent: true, opacity: 0, depthWrite: false, fog: false,
    }));
    this.starField.renderOrder = -9;
    this.scene.add(this.starField);

    // clouds
    const cloudMat = new THREE.MeshBasicMaterial({
      map: makeCloudTexture(), transparent: true, opacity: 0.55,
      depthWrite: false, side: THREE.DoubleSide,
    });
    this.cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), cloudMat);
    this.cloudMesh.rotation.x = -Math.PI / 2;
    this.cloudMesh.position.y = 122;
    this.cloudMesh.renderOrder = -8;
    this.scene.add(this.cloudMesh);
    this.cloudMesh.visible = Options.data.clouds;
  },

  buildHelpers() {
    // block highlight wireframe
    const box = new THREE.BoxGeometry(1.002, 1.002, 1.002);
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55 })
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    // crack overlay
    this.crackTexs = makeCrackTextures();
    this.crackMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.004, 1.004, 1.004),
      new THREE.MeshBasicMaterial({
        map: this.crackTexs[0], transparent: true, depthWrite: false,
      })
    );
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);
  },

  /* ---------------- world lifecycle ---------------- */

  startNewWorld() {
    let seed;
    const raw = $('seed-input').value.trim();
    if (raw && /^-?\d+$/.test(raw)) seed = parseInt(raw, 10);
    else if (raw) { // hash a text seed
      seed = 0;
      for (let i = 0; i < raw.length; i++) seed = (Math.imul(seed, 31) + raw.charCodeAt(i)) | 0;
    } else seed = (Math.random() * 0x7fffffff) | 0;
    this.loadWorld(seed, null);
  },

  continueWorld() {
    const save = SaveSystem.read();
    if (!save) { this.startNewWorld(); return; }
    this.loadWorld(save.seed, save);
  },

  loadWorld(seed, save) {
    this.state = 'loading';
    UI.showScreen('loading-screen');
    UI.setLoading(0, 'Building terrain…');

    this.world = new World(seed);
    if (save && save.changes) this.world.changes = new Map(save.changes);

    const spawn = this.world.findSpawn();
    this.player = new Player(this.world);
    this.player.spawn = { x: spawn.x, y: spawn.y, z: spawn.z };
    if (save && save.player) {
      this.player.pos.x = save.player.x;
      this.player.pos.y = save.player.y;
      this.player.pos.z = save.player.z;
      this.player.yaw = save.player.yaw || 0;
      this.player.pitch = save.player.pitch || 0;
      this.player.health = save.player.health !== undefined ? save.player.health : 20;
      this.player.flying = !!save.player.flying;
    } else {
      this.player.respawn();
    }
    this.player.callbacks = {
      onStep: (id) => AudioSys.step(id),
      onHurt: () => { AudioSys.hurt(); UI.damageFlash(); },
      onDie: () => this.onDeath(),
      onSplash: () => AudioSys.splash(),
      onJump: () => {},
    };
    this.worldTime = save && save.time !== undefined ? save.time : DAY_LENGTH * 0.07;

    // camera starts at the player
    this.loadingTarget = { x: spawn.x, z: spawn.z };
    this.lastTime = performance.now();
  },

  /* stream chunks around a focus point; returns progress 0..1 */
  streamChunks(budgetMs, focus) {
    const start = performance.now();
    const R = Options.data.renderDistance;
    const pcx = Math.floor(focus.x / CHUNK_X);
    const pcz = Math.floor(focus.z / CHUNK_Z);
    const world = this.world;

    // 1) generate chunks within R+1
    for (let dz = -(R + 1); dz <= R + 1; dz++) {
      for (let dx = -(R + 1); dx <= R + 1; dx++) {
        const cx = pcx + dx, cz = pcz + dz;
        const c = world.chunks.get(chunkKey(cx, cz));
        if (!c || !c.generated) {
          if (performance.now() - start > budgetMs) return null;
          world.getChunk(cx, cz);
        }
      }
    }

    // 2) mesh dirty chunks within R (nearest first)
    const dirty = [];
    for (const c of world.chunks.values()) {
      if (!c.dirty || !c.generated) continue;
      const dx = c.cx - pcx, dz = c.cz - pcz;
      if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
      if (!world.areNeighborsGenerated(c.cx, c.cz)) continue;
      dirty.push([dx * dx + dz * dz, c]);
    }
    dirty.sort((a, b) => a[0] - b[0]);
    for (const [, c] of dirty) {
      if (performance.now() - start > budgetMs) break;
      this.remeshChunk(c);
    }

    // 3) unload far chunks occasionally
    if (this.frameCount % 90 === 0) {
      for (const c of [...world.chunks.values()]) {
        const dx = c.cx - pcx, dz = c.cz - pcz;
        if (Math.abs(dx) > R + 2 || Math.abs(dz) > R + 2) {
          if (c.meshGroup) {
            this.scene.remove(c.meshGroup);
            disposeChunkMesh(c.meshGroup);
            c.meshGroup = null;
          }
          world.chunks.delete(chunkKey(c.cx, c.cz));
        }
      }
    }
    return null;
  },

  /* loading progress: fraction of chunks within R that are meshed */
  loadingProgress(focus) {
    const R = Options.data.renderDistance;
    const pcx = Math.floor(focus.x / CHUNK_X);
    const pcz = Math.floor(focus.z / CHUNK_Z);
    let total = 0, done = 0;
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        total++;
        const c = this.world.chunks.get(chunkKey(pcx + dx, pcz + dz));
        if (c && c.generated && c.meshGroup) done++;
      }
    return total ? done / total : 1;
  },

  remeshChunk(c) {
    if (c.meshGroup) {
      this.scene.remove(c.meshGroup);
      disposeChunkMesh(c.meshGroup);
      c.meshGroup = null;
    }
    const group = this.world.buildChunkMesh(c);
    c.dirty = false;
    if (group) {
      this.scene.add(group);
      c.meshGroup = group;
    }
  },

  startPlaying() {
    this.state = 'playing';
    UI.hideScreens();
    AudioSys.startWind();
    UI.toast('Click the world to capture the mouse — E for inventory, Esc for menu');
  },

  onDeath() {
    this.state = 'dead';
    document.exitPointerLock && document.exitPointerLock();
    $('death-screen').classList.remove('hidden');
  },

  respawn() {
    this.player.respawn();
    $('death-screen').classList.add('hidden');
    this.state = 'playing';
    this.canvas.requestPointerLock();
  },

  /* ---------------- pause / inventory ---------------- */

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      $('pause-screen').classList.remove('hidden');
      document.exitPointerLock && document.exitPointerLock();
    } else if (this.state === 'paused') {
      $('pause-screen').classList.add('hidden');
      this.state = 'playing';
      this.canvas.requestPointerLock();
    }
  },

  toggleInventory() {
    if (this.state === 'playing') {
      this.state = 'inventory';
      $('inventory-screen').classList.remove('hidden');
      document.exitPointerLock && document.exitPointerLock();
    } else if (this.state === 'inventory') {
      $('inventory-screen').classList.add('hidden');
      this.state = 'playing';
      this.canvas.requestPointerLock();
    }
  },

  /* ---------------- saving ---------------- */

  saveWorld() {
    if (!this.world || !this.player) return false;
    const changes = [];
    for (const [k, v] of this.world.changes) changes.push([k, v]);
    const data = {
      seed: this.world.seed,
      time: this.worldTime,
      player: {
        x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z,
        yaw: this.player.yaw, pitch: this.player.pitch,
        health: this.player.health, flying: this.player.flying,
      },
      changes,
    };
    return SaveSystem.write(data);
  },

  saveAndQuit() {
    this.saveWorld();
    location.reload();
  },

  /* ---------------- input ---------------- */

  bindInput() {
    const canvas = this.canvas;

    document.addEventListener('keydown', (e) => this.onKeyDown(e));
    document.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    document.addEventListener('mouseup', (e) => this.onMouseUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (!locked && this.state === 'playing') this.togglePause();
    });
  },

  isLocked() { return document.pointerLockElement === this.canvas; },

  onKeyDown(e) {
    // typing in the seed field shouldn't trigger game keys
    if (e.target && e.target.tagName === 'INPUT') return;

    this.keys[e.code] = true;

    if (e.code === 'F3') {
      e.preventDefault();
      UI.setDebug(!UI.debugVisible);
      return;
    }
    if (e.code === 'KeyM') {
      Options.data.sound = !Options.data.sound;
      AudioSys.setMuted(!Options.data.sound);
      $('opt-sound').checked = Options.data.sound;
      Options.save();
      UI.toast(Options.data.sound ? 'Sound on' : 'Sound muted');
      return;
    }
    if (e.code >= 'Digit1' && e.code <= 'Digit9') {
      UI.selectedSlot = +e.code.slice(5) - 1;
      UI.renderHotbar();
      return;
    }
    if (e.code === 'KeyE') {
      if (this.state === 'playing' || this.state === 'inventory') this.toggleInventory();
      return;
    }
    if (e.code === 'Escape') {
      if (this.state === 'paused') this.togglePause();
      else if (this.state === 'inventory') this.toggleInventory();
      else if (this.state === 'playing') this.togglePause(); // also fires when pointer lock was just released
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      const now = performance.now();
      if (now - this.lastSpaceTap < 280 && this.state === 'playing') {
        this.player.flying = !this.player.flying;
        if (this.player.flying) this.player.vel.y = 0;
      }
      this.lastSpaceTap = now;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.sneak = true;
  },

  onKeyUp(e) {
    this.keys[e.code] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.sneak = false;
  },

  onMouseDown(e) {
    if (this.state === 'title' || this.state === 'loading' || this.state === 'dead') return;
    if (!this.isLocked()) {
      if (this.state === 'playing' || this.state === 'paused' || this.state === 'inventory') {
        this.canvas.requestPointerLock();
      }
      return;
    }
    e.preventDefault();
    if (e.button === 0) {
      this.mouse.left = true;
      this.mining = null;
      this.digSoundTimer = 0;
    } else if (e.button === 2) {
      this.mouse.right = true;
      this.placeBlock();
    } else if (e.button === 1) {
      e.preventDefault();
      this.pickBlock();
    }
  },

  onMouseUp(e) {
    if (e.button === 0) { this.mouse.left = false; this.mining = null; this.crackMesh.visible = false; }
    if (e.button === 2) this.mouse.right = false;
  },

  onMouseMove(e) {
    if (!this.isLocked() || this.state !== 'playing') return;
    const sens = Options.data.sensitivity / 100 * 0.0022;
    this.player.yaw -= e.movementX * sens;
    this.player.pitch -= e.movementY * sens;
    const lim = Math.PI / 2 - 0.01;
    this.player.pitch = Math.max(-lim, Math.min(lim, this.player.pitch));
  },

  onWheel(e) {
    if (this.state !== 'playing' || !this.isLocked()) return;
    e.preventDefault();
    const dir = e.deltaY > 0 ? 1 : -1;
    UI.selectedSlot = (UI.selectedSlot + dir + 9) % 9;
    UI.renderHotbar();
  },

  gatherInput() {
    const k = this.keys;
    return {
      forward: !!(k.KeyW || k.ArrowUp),
      backward: !!(k.KeyS || k.ArrowDown),
      left: !!(k.KeyA || k.ArrowLeft),
      right: !!(k.KeyD || k.ArrowRight),
      jump: !!k.Space,
      sneak: !!k.sneak || !!k.ShiftLeft || !!k.ShiftRight,
      sprint: !!k.ControlLeft || !!k.ControlRight,
    };
  },

  /* ---------------- block interaction ---------------- */

  updateTarget() {
    const p = this.player;
    const dir = p.lookDir();
    const origin = {
      x: p.pos.x,
      y: p.pos.y + p.eyeHeight(),
      z: p.pos.z,
    };
    this.target = raycastVoxels(this.world, origin, dir, PLAYER.REACH);
    if (this.target) {
      this.highlight.visible = true;
      this.highlight.position.set(this.target.x + 0.5, this.target.y + 0.5, this.target.z + 0.5);
    } else {
      this.highlight.visible = false;
    }
  },

  updateMining(dt) {
    if (!this.mouse.left || this.state !== 'playing' || !this.target) {
      if (!this.mouse.left) this.crackMesh.visible = false;
      return;
    }
    const t = this.target;
    const id = this.world.getBlock(t.x, t.y, t.z);
    const def = BLOCKS[id];
    if (!def || def.hardness < 0) { this.crackMesh.visible = false; return; }

    if (!this.mining || this.mining.x !== t.x || this.mining.y !== t.y || this.mining.z !== t.z) {
      this.mining = { x: t.x, y: t.y, z: t.z, progress: 0 };
    }
    this.mining.progress += dt / def.hardness;

    // dig sounds + crack overlay
    this.digSoundTimer -= dt;
    if (this.digSoundTimer <= 0) {
      this.digSoundTimer = 0.24;
      AudioSys.dig(id);
    }
    const stage = Math.min(3, Math.floor(this.mining.progress * 4));
    this.crackMesh.material.map = this.crackTexs[stage];
    this.crackMesh.material.needsUpdate = true;
    this.crackMesh.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5);
    this.crackMesh.visible = true;

    if (this.mining.progress >= 1) {
      this.breakBlock(t.x, t.y, t.z);
      this.mining = null;
      this.crackMesh.visible = false;
    }
  },

  breakBlock(x, y, z) {
    const id = this.world.getBlock(x, y, z);
    const def = BLOCKS[id];
    if (!def || def.hardness < 0) return;
    this.world.setBlock(x, y, z, BLOCK.AIR);
    this.particles.spawn(x + 0.5, y + 0.5, z + 0.5, id);
    AudioSys.breakBlock(id);
    // plants above lose their support
    const above = this.world.getBlock(x, y + 1, z);
    if (above === BLOCK.TALL_GRASS || above === BLOCK.POPPY || above === BLOCK.DANDELION) {
      this.world.setBlock(x, y + 1, z, BLOCK.AIR);
    }
  },

  placeBlock() {
    if (!this.target || this.state !== 'playing') return;
    const t = this.target;
    const px = t.x + t.nx, py = t.y + t.ny, pz = t.z + t.nz;
    if (py < 0 || py >= WORLD_HEIGHT) return;
    const cell = this.world.getBlock(px, py, pz);
    if (cell !== BLOCK.AIR && cell !== BLOCK.WATER) return;

    const blockId = UI.hotbar[UI.selectedSlot];
    if (!blockId) return;
    const def = BLOCKS[blockId];

    // don't place a solid block inside the player
    if (def.solid) {
      const p = this.player.pos;
      const overlapX = px + 1 > p.x - PLAYER.HALF_W && px < p.x + PLAYER.HALF_W;
      const overlapZ = pz + 1 > p.z - PLAYER.HALF_W && pz < p.z + PLAYER.HALF_W;
      const overlapY = py + 1 > p.y && py < p.y + PLAYER.HEIGHT;
      if (overlapX && overlapY && overlapZ) return;
    }

    this.world.setBlock(px, py, pz, blockId);
    AudioSys.place(blockId);
  },

  pickBlock() {
    if (!this.target) return;
    const id = this.world.getBlock(this.target.x, this.target.y, this.target.z);
    if (id === BLOCK.AIR || id === BLOCK.WATER) return;
    if (INVENTORY_BLOCKS.indexOf(id) === -1) return;
    UI.hotbar[UI.selectedSlot] = id;
    UI.renderHotbar();
    AudioSys.click();
  },

  /* ---------------- per-frame ---------------- */

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.frameCount++;

    // fps counter
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0; this.fpsTime = 0;
    }

    if (this.state === 'loading' && this.world && this.player) {
      const focus = this.loadingTarget;
      this.streamChunks(36, focus);
      const prog = this.loadingProgress(focus);
      UI.setLoading(prog, prog < 1 ? 'Generating world… ' + Math.round(prog * 100) + '%' : 'Done!');
      if (prog >= 1) this.startPlaying();
    } else if (this.state === 'playing' || this.state === 'paused' || this.state === 'inventory' || this.state === 'dead') {
      if (this.state === 'playing') {
        this.player.update(dt, this.gatherInput());
        this.worldTime += dt;
        this.autosaveTimer += dt;
        if (this.autosaveTimer > 30) { this.autosaveTimer = 0; this.saveWorld(); }
      }
      this.updateCamera(dt);
      this.streamChunks(this.state === 'playing' ? 9 : 4, this.player.pos);
      this.updateTarget();
      this.updateMining(dt);
      this.particles.update(dt);
      this.updateSky();
      this.updateHUD(dt);
    }

    this.renderer.render(this.scene, this.camera);
  },

  updateCamera(dt) {
    const p = this.player;
    const cam = this.camera;

    // view bobbing while walking on the ground
    let bobY = 0, bobX = 0;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (p.onGround && speed > 0.5 && !p.flying) {
      this.bobPhase += dt * speed * 1.35;
      bobY = Math.sin(this.bobPhase * 2) * 0.035;
      bobX = Math.cos(this.bobPhase) * 0.02;
    } else {
      this.bobPhase = 0;
    }

    cam.position.set(p.pos.x + bobX, p.pos.y + p.eyeHeight() + bobY, p.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = p.yaw;
    cam.rotation.x = p.pitch;
    cam.rotation.z = 0;

    // sprint / fly FOV kick
    const targetFov = Options.data.fov + (p.sprinting ? 7 : 0);
    if (Math.abs(cam.fov - targetFov) > 0.1) {
      cam.fov += (targetFov - cam.fov) * Math.min(1, 10 * dt);
      cam.updateProjectionMatrix();
    }

    // keep sky dome / stars / clouds centered on the camera
    this.skyDome.position.copy(cam.position);
    this.starField.position.copy(cam.position);
    this.cloudMesh.position.x = cam.position.x;
    this.cloudMesh.position.z = cam.position.z;
    if (this.cloudMesh.visible) {
      this.cloudMesh.material.map.offset.x += dt * 0.0009;
    }
  },

  updateSky() {
    const t = ((this.worldTime / DAY_LENGTH) % 1 + 1) % 1;
    const a = t * Math.PI * 2;
    // t=0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight
    const sunY = Math.sin(a);
    const sunDir = { x: Math.cos(a), y: sunY, z: 0.22 };
    // normalize
    const il = 1 / Math.hypot(sunDir.x, sunDir.y, sunDir.z);
    sunDir.x *= il; sunDir.y *= il; sunDir.z *= il;

    const dayF = Math.max(0, Math.min(1, (sunY + 0.12) / 0.34));
    const duskF = Math.max(0, 1 - Math.abs(sunY) / 0.3);

    const cam = this.camera;

    // sky colors
    const top = new THREE.Color(0x030616).lerp(new THREE.Color(0x78a7ff), dayF);
    const bottom = new THREE.Color(0x0d1526).lerp(new THREE.Color(0xcfe6ff), dayF);
    if (duskF > 0) {
      top.lerp(new THREE.Color(0x4a3070), duskF * 0.55);
      bottom.lerp(new THREE.Color(0xff8f4a), duskF * 0.7);
    }
    this.skyDome.material.uniforms.topColor.value.copy(top);
    this.skyDome.material.uniforms.bottomColor.value.copy(bottom);

    // fog follows the horizon color
    const fogColor = bottom.clone().lerp(top, 0.25);
    const R = Options.data.renderDistance;
    let fogFar = Math.max(48, R * 16 - 6);
    let fogNear = fogFar * 0.55;
    if (this.player && this.player.headUnderwater) {
      fogColor.set(0x1a4a7a);
      fogFar = 22; fogNear = 2;
    }
    this.scene.fog.color.copy(fogColor);
    this.scene.fog.far = fogFar;
    this.scene.fog.near = fogNear;
    this.renderer.setClearColor(fogColor);

    // sun & moon placement
    const d = 430;
    this.sunMesh.position.set(
      cam.position.x + sunDir.x * d,
      cam.position.y + sunDir.y * d,
      cam.position.z + sunDir.z * d
    );
    this.sunMesh.lookAt(cam.position);
    this.moonMesh.position.set(
      cam.position.x - sunDir.x * d,
      cam.position.y - sunDir.y * d,
      cam.position.z - sunDir.z * d
    );
    this.moonMesh.lookAt(cam.position);

    // lights
    this.sunLight.position.set(
      cam.position.x + sunDir.x * 120,
      cam.position.y + Math.max(0.1, sunDir.y) * 120,
      cam.position.z + sunDir.z * 120
    );
    this.sunLight.target.position.copy(cam.position);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.intensity = 0.08 + dayF * 0.55;
    this.sunLight.color.setHSL(0.1, 0.6, 0.5 + 0.5 * (1 - Math.min(1, Math.abs(sunY) * 3)));

    this.ambient.intensity = 0.22 + dayF * 0.55;
    this.ambient.color.setHex(0x8899cc).lerp(new THREE.Color(0xffffff), dayF);

    // stars & underwater tint
    this.starField.material.opacity = Math.max(0, 1 - dayF * 1.6);
    UI.waterTint(this.player ? this.player.headUnderwater : false);
  },

  updateHUD(dt) {
    const p = this.player;
    UI.updateHearts(p.health);
    UI.updateAir(p.air, p.headUnderwater);

    if (UI.debugVisible) {
      const t = ((this.worldTime / DAY_LENGTH) % 1 + 1) % 1;
      const hours = Math.floor((6 + t * 24) % 24);
      const minutes = Math.floor(((6 + t * 24) % 1) * 60);
      const facingIdx = ((Math.round(p.yaw / (Math.PI / 2)) % 4) + 4) % 4;
      const facings = ['North (-Z)', 'West (-X)', 'South (+Z)', 'East (+X)'];
      const h = this.world.heightAt(Math.floor(p.pos.x), Math.floor(p.pos.z));
      const biome = this.world.biomeAt(Math.floor(p.pos.x), Math.floor(p.pos.z), h);
      const info = this.renderer.info.render;
      UI.setDebugText(
        `WebCraft  ${this.fps} fps<br>` +
        `XYZ: ${p.pos.x.toFixed(1)} / ${p.pos.y.toFixed(1)} / ${p.pos.z.toFixed(1)}<br>` +
        `Chunk: ${Math.floor(p.pos.x / 16)}, ${Math.floor(p.pos.z / 16)}  (seed ${this.world.seed})<br>` +
        `Facing: ${facings[facingIdx]}<br>` +
        `Biome: ${biome}<br>` +
        `Time: ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}` +
        `${p.flying ? '  [FLYING]' : ''}${p.inWater ? '  [IN WATER]' : ''}<br>` +
        `Chunks: ${this.world.chunks.size}  Tris: ${info.triangles}  Calls: ${info.calls}`
      );
    }
  },

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  },

  applyOptions() {
    this.camera.fov = Options.data.fov;
    this.camera.updateProjectionMatrix();
    this.cloudMesh.visible = Options.data.clouds;
  },
};

window.addEventListener('DOMContentLoaded', () => {
  Options.load();
  Game.init();
});