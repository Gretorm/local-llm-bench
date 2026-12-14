/* main.js — game bootstrap, loop, chunk streaming, interaction, sky, UI, persistence. */
"use strict";

// ---------------------------------------------------------------- constants
const SAVE_KEY = "voxelcraft_save_v1";
const RENDER_DIST = 5;          // chunks
const DAY_LENGTH = 480;         // seconds for a full day/night cycle
const REACH = 6;                // block interaction reach

// ---------------------------------------------------------------- globals
let renderer, scene, camera, handScene, handCamera;
let world = null, player = null;
let atlasCanvas = null, atlasTex = null, waterTex = null, cloudTex = null;
let matOpaque, matWater, matGlass, matCross;
let crackTextures = [];
let skyGroup, sunSprite, moonSprite, stars, clouds;
let dirLight, hemiLight;
let selectionBox, crackMesh;
let handMesh = null;

let state = "loading"; // loading | menu | playing | paused | inventory | dead
let timeOfDay = 0.3;   // 0=midnight, 0.25=sunrise, 0.5=noon
let dayCount = 1;
let spawnPoint = new THREE.Vector3(0.5, 40, 0.5);

const input = { fwd: false, back: false, left: false, right: false, jump: false, sneak: false, sprint: false };
let mouseDown0 = false, mouseDown2 = false;
let pointerLocked = false, pendingInventoryUnlock = false;

let hotbar = [B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.PLANKS, B.LOG, B.LEAVES, B.SAND, B.GLASS];
let selectedSlot = 0;

let mining = null;        // {x,y,z,id,progress}
let digSoundTimer = 0, digParticleTimer = 0;
let placeCooldown = 0;
let swingT = 0;           // hand swing animation
let hudVisible = true, debugVisible = false;
let saveDirty = false, lastSaveTime = 0;
let menuOrbitT = 0;
let fpsSmooth = 60, lastFrameTime = performance.now();
let lastUnloadCheck = 0;

// scratch vectors
const _eye = new THREE.Vector3(), _dir = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _skyNight = new THREE.Color(0x0a0e24), _skyDay = new THREE.Color(0x79a6ff);
const _skyTwilight = new THREE.Color(0xef8f4a), _skyUnder = new THREE.Color(0x17408f);
const _skyCur = new THREE.Color(), _c1 = new THREE.Color(), _c2 = new THREE.Color();

// ---------------------------------------------------------------- DOM / HUD
const $ = (id) => document.getElementById(id);

const HUD = {
  init() {
    this.el = {
      hud: $("hud"), crosshair: $("crosshair"), hearts: $("hearts"),
      hotbar: $("hotbar"), itemName: $("item-name"), debug: $("debug"),
      water: $("water-overlay"), damage: $("damage-overlay"), toast: $("toast"),
    };
    this.buildHotbar();
    this.updateHearts(20);
  },
  buildHotbar() {
    this.el.hotbar.innerHTML = "";
    this.slots = [];
    for (let i = 0; i < 9; i++) {
      const slot = document.createElement("div");
      slot.className = "slot" + (i === selectedSlot ? " selected" : "");
      slot.innerHTML = "<span class='num'>" + (i + 1) + "</span>";
      const icon = document.createElement("canvas");
      icon.width = 40; icon.height = 40;
      icon.className = "icon";
      slot.appendChild(icon);
      slot.addEventListener("click", () => { if (state === "playing" || state === "paused") this.selectSlot(i); });
      this.el.hotbar.appendChild(slot);
      this.slots.push(slot);
    }
    this.refreshHotbarIcons();
  },
  refreshHotbarIcons() {
    for (let i = 0; i < 9; i++) {
      const canvas = this.slots[i].querySelector("canvas");
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, 40, 40);
      const icon = Tex.blockIcon(atlasCanvas, hotbar[i], 40);
      ctx.drawImage(icon, 0, 0);
    }
  },
  selectSlot(i) {
    if (i === selectedSlot) return;
    selectedSlot = i;
    this.slots.forEach((s, k) => s.classList.toggle("selected", k === i));
    this.showItemName(BLOCKS[hotbar[i]].name.trim());
  },
  showItemName(name) {
    this.el.itemName.textContent = name;
    this.el.itemName.classList.remove("fade-out");
    void this.el.itemName.offsetWidth; // restart animation
    this.el.itemName.classList.add("fade-out");
  },
  updateHearts(hp) {
    let html = "";
    for (let i = 0; i < 10; i++) {
      const v = hp - i * 2;
      const cls = v >= 2 ? "full" : v >= 1 ? "half" : "empty";
      html += "<span class='heart " + cls + "'>&#10084;</span>";
    }
    this.el.hearts.innerHTML = html;
  },
  flashDamage() {
    const d = this.el.damage;
    d.classList.remove("show");
    void d.offsetWidth;
    d.classList.add("show");
  },
  toast(msg, ms) {
    const t = this.el.toast;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove("show"), ms || 1800);
  },
  setHudVisible(v) {
    this.el.hud.style.display = v ? "" : "none";
  },
  setDebugVisible(v) { this.el.debug.style.display = v ? "" : "none"; },
  setWaterOverlay(v) { this.el.water.style.display = v ? "block" : "none"; },
};

// ---------------------------------------------------------------- state machine
function setState(s) {
  state = s;
  $("loading").classList.toggle("hidden", s !== "loading");
  $("menu").classList.toggle("hidden", s !== "menu");
  $("pause").classList.toggle("hidden", s !== "paused");
  $("inventory").classList.toggle("hidden", s !== "inventory");
  $("death").classList.toggle("hidden", s !== "dead");
  HUD.setHudVisible(hudVisible && (s === "playing"));
  if (s !== "playing") {
    mouseDown0 = mouseDown2 = false;
    mining = null;
  }
}

function requestLock() {
  const p = renderer.domElement.requestPointerLock();
  if (p && p.catch) p.catch(() => { setState("paused"); HUD.toast("Click \"Resume\" again to play"); });
}

// ---------------------------------------------------------------- save / load
function saveGame() {
  if (!world || !player) return;
  try {
    const data = {
      v: 1, seed: world.seed, time: timeOfDay, day: dayCount,
      player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, hp: player.hp },
      hotbar, sel: selectedSlot,
      edits: world.serializeEdits(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    saveDirty = false;
  } catch (e) { /* storage unavailable — keep playing without saves */ }
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || d.v !== 1) return null;
    return d;
  } catch (e) { return null; }
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}

// ---------------------------------------------------------------- world setup
function parseSeed(s) {
  s = (s || "").trim();
  if (!s) return (Math.random() * 2147483647) | 0;
  if (/^-?\d+$/.test(s)) return parseInt(s, 10) | 0;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

function findSpawnFromNoise() {
  // spiral outward from origin looking for dry land
  for (let r = 0; r <= 128; r += 2) {
    for (let a = 0; a < 16; a++) {
      const x = Math.round(Math.cos(a / 16 * Math.PI * 2) * r);
      const z = Math.round(Math.sin(a / 16 * Math.PI * 2) * r);
      const h = world.heightAt(x, z);
      if (h > SEA_LEVEL + 1 && h < 38) return { x: x + 0.5, y: h + 1, z: z + 0.5 };
    }
  }
  return { x: 0.5, y: SEA_LEVEL + 6, z: 0.5 };
}

function fixSpawnAfterGen() {
  const sx = Math.floor(spawnPoint.x), sz = Math.floor(spawnPoint.z);
  for (let r = 0; r <= 14; r++) {
    for (let a = 0; a < 24; a++) {
      const x = sx + Math.round(Math.cos(a / 24 * Math.PI * 2) * r);
      const z = sz + Math.round(Math.sin(a / 24 * Math.PI * 2) * r);
      const h = world.highestBlock(x, z);
      if (h <= SEA_LEVEL) continue;
      const surf = world.getBlock(x, h, z);
      if (surf === B.LOG || surf === B.LEAVES) continue;
      if (world.getBlock(x, h + 1, z) !== B.AIR || world.getBlock(x, h + 2, z) !== B.AIR) continue;
      spawnPoint.set(x + 0.5, h + 1, z + 0.5);
      return;
    }
  }
}

function nextFrame() { return new Promise((r) => requestAnimationFrame(r)); }

async function startWorld(seed, saveData) {
  // dispose previous world meshes
  if (world) {
    for (const c of world.chunks.values()) disposeChunkMeshes(c);
  }
  world = new World(seed);
  if (!player) player = new Player();

  if (saveData) {
    world.loadEdits(saveData.edits || {});
    timeOfDay = saveData.time || 0.3;
    dayCount = saveData.day || 1;
    spawnPoint.set(saveData.player.x, saveData.player.y, saveData.player.z);
    player.pos.set(saveData.player.x, saveData.player.y, saveData.player.z);
    player.yaw = saveData.player.yaw || 0;
    player.pitch = saveData.player.pitch || 0;
    player.hp = saveData.player.hp || 20;
    if (Array.isArray(saveData.hotbar) && saveData.hotbar.length === 9) hotbar = saveData.hotbar;
    selectedSlot = saveData.sel || 0;
  } else {
    timeOfDay = 0.3; dayCount = 1;
    const sp = findSpawnFromNoise();
    spawnPoint.copy(sp);
    player.pos.copy(sp);
    player.yaw = Math.PI * 0.25; player.pitch = 0;
    player.hp = 20;
  }
  player.vel.set(0, 0, 0);
  player.flying = false;

  HUD.buildHotbar();
  HUD.slots.forEach((s, k) => s.classList.toggle("selected", k === selectedSlot));
  HUD.updateHearts(player.hp);

  setState("loading");
  $("load-fill").style.width = "0%";
  $("load-text").textContent = "Generating terrain…";

  // generate chunks around spawn
  const R = 3;
  const list = [];
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++)
      list.push([dx, dz]);
  list.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]));

  const pcx = Math.floor(spawnPoint.x / 16), pcz = Math.floor(spawnPoint.z / 16);
  for (let i = 0; i < list.length; i++) {
    const cx = pcx + list[i][0], cz = pcz + list[i][1];
    let c = world.getChunk(cx, cz);
    if (!c) { c = new Chunk(cx, cz); world.chunks.set(world.key(cx, cz), c); }
    if (!c.generated) world.generateChunk(c);
    if (i % 4 === 0) {
      $("load-fill").style.width = ((i / list.length) * 55) + "%";
      await nextFrame();
    }
  }

  fixSpawnAfterGen();
  player.pos.copy(spawnPoint);

  $("load-text").textContent = "Building meshes…";
  for (let i = 0; i < list.length; i++) {
    const cx = pcx + list[i][0], cz = pcz + list[i][1];
    const c = world.getChunk(cx, cz);
    if (c && c.dirty) rebuildChunkMesh(c);
    if (i % 4 === 0) {
      $("load-fill").style.width = (55 + (i / list.length) * 45) + "%";
      await nextFrame();
    }
  }

  $("load-fill").style.width = "100%";
  await nextFrame();
  saveDirty = true;
  setState("menu");
  menuOrbitT = 0;
}

// ---------------------------------------------------------------- chunk meshes
function disposeChunkMeshes(chunk) {
  for (const key of ["opaqueMesh", "waterMesh", "glassMesh", "crossMesh"]) {
    const m = chunk[key];
    if (m) {
      scene.remove(m);
      m.geometry.dispose();
      chunk[key] = null;
    }
  }
}

function rebuildChunkMesh(chunk) {
  const built = Mesher.buildChunkMeshes(world, chunk);
  disposeChunkMeshes(chunk);
  const ox = chunk.cx * CHUNK, oz = chunk.cz * CHUNK;

  const gO = Mesher.makeGeometry(built.opq);
  if (gO) {
    const m = new THREE.Mesh(gO, matOpaque);
    m.position.set(ox, 0, oz);
    scene.add(m);
    chunk.opaqueMesh = m;
  }
  const gW = Mesher.makeGeometry(built.wat);
  if (gW) {
    const m = new THREE.Mesh(gW, matWater);
    m.position.set(ox, 0, oz);
    m.renderOrder = 2;
    scene.add(m);
    chunk.waterMesh = m;
  }
  const gG = Mesher.makeGeometry(built.gls);
  if (gG) {
    const m = new THREE.Mesh(gG, matGlass);
    m.position.set(ox, 0, oz);
    m.renderOrder = 3;
    scene.add(m);
    chunk.glassMesh = m;
  }
  const gC = Mesher.makeGeometry(built.crs);
  if (gC) {
    const m = new THREE.Mesh(gC, matCross);
    m.position.set(ox, 0, oz);
    scene.add(m);
    chunk.crossMesh = m;
  }
  chunk.dirty = false;
  chunk.meshed = true;
}

function neighborsGenerated(cx, cz) {
  const n1 = world.getChunk(cx + 1, cz), n2 = world.getChunk(cx - 1, cz);
  const n3 = world.getChunk(cx, cz + 1), n4 = world.getChunk(cx, cz - 1);
  return (n1 && n1.generated) && (n2 && n2.generated) && (n3 && n3.generated) && (n4 && n4.generated);
}

function updateStreaming(budgetMs) {
  if (!world || !player) return;
  const t0 = performance.now();
  const pcx = Math.floor(player.pos.x / CHUNK), pcz = Math.floor(player.pos.z / CHUNK);
  const R = RENDER_DIST + 1;
  const need = [];
  for (let dz = -R; dz <= R; dz++) {
    for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > R * R + 1) continue;
      need.push([d2, pcx + dx, pcz + dz]);
    }
  }
  need.sort((a, b) => a[0] - b[0]);

  // 1) generate (bounded count)
  let genCount = 0;
  for (const item of need) {
    if (genCount >= 3 || performance.now() - t0 > budgetMs * 0.6) break;
    const cx = item[1], cz = item[2];
    let c = world.getChunk(cx, cz);
    if (!c) { c = new Chunk(cx, cz); world.chunks.set(world.key(cx, cz), c); }
    if (!c.generated) { world.generateChunk(c); genCount++; }
  }

  // 2) mesh dirty chunks (bounded time)
  for (const item of need) {
    const d2 = item[0];
    if (d2 > RENDER_DIST * RENDER_DIST + 1) continue;
    if (performance.now() - t0 > budgetMs) break;
    const c = world.getChunk(item[1], item[2]);
    if (!c || !c.generated || !c.dirty) continue;
    if (!neighborsGenerated(item[1], item[2])) continue;
    rebuildChunkMesh(c);
  }

  // 3) unload far chunks
  const t = performance.now();
  if (t - lastUnloadCheck > 2000) {
    lastUnloadCheck = t;
    for (const [k, c] of world.chunks) {
      if (Math.abs(c.cx - pcx) > R + 2 || Math.abs(c.cz - pcz) > R + 2) {
        disposeChunkMeshes(c);
        world.chunks.delete(k);
      }
    }
  }
}

function rebuildAroundEdit(x, z) {
  const cx = x >> 4, cz = z >> 4;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = world.getChunk(cx + dx, cz + dz);
      if (c && c.generated && c.dirty) rebuildChunkMesh(c);
    }
  }
}

// ---------------------------------------------------------------- raycast (voxel DDA)
function raycastVoxels(origin, dir, maxDist) {
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
  const stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
  const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;
  const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
  const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
  const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
  let tMaxX = dir.x > 0 ? (x + 1 - origin.x) * tDeltaX : dir.x < 0 ? (origin.x - x) * tDeltaX : Infinity;
  let tMaxY = dir.y > 0 ? (y + 1 - origin.y) * tDeltaY : dir.y < 0 ? (origin.y - y) * tDeltaY : Infinity;
  let tMaxZ = dir.z > 0 ? (z + 1 - origin.z) * tDeltaZ : dir.z < 0 ? (origin.z - z) * tDeltaZ : Infinity;
  let nx = 0, ny = 0, nz = 0;
  let t = 0;

  for (let i = 0; i < 256 && t <= maxDist; i++) {
    const id = world.getBlock(x, y, z);
    if (id !== B.AIR && id !== B.WATER) {
      return { x, y, z, id, nx, ny, nz };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
    }
  }
  return null;
}

// ---------------------------------------------------------------- interaction
function currentTarget() {
  camera.getWorldDirection(_dir);
  player.eyePos(_eye);
  return raycastVoxels(_eye, _dir, REACH);
}

function breakBlock(hit) {
  world.setBlock(hit.x, hit.y, hit.z, B.AIR);
  Snd.breakBlock(BLOCKS[hit.id].sound);
  Particles.spawn(hit.x, hit.y, hit.z, BLOCKS[hit.id].particle, 18);
  rebuildAroundEdit(hit.x, hit.z);
  saveDirty = true;
  swingT = 1;
}

function tryPlace() {
  const hit = currentTarget();
  if (!hit) return;
  const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
  if (py < 0 || py >= WORLD_H) return;
  const existing = world.getBlock(px, py, pz);
  if (!replaceable(existing)) return;
  const id = hotbar[selectedSlot];
  const b = BLOCKS[id];
  if (b.solid && player.intersectsBlock(px, py, pz)) return;
  if (isCross(id)) {
    const below = world.getBlock(px, py - 1, pz);
    if (!isSolid(below)) return; // plants need ground
    if (existing === B.WATER) return;
  }
  world.setBlock(px, py, pz, id);
  Snd.place(b.sound);
  rebuildAroundEdit(px, pz);
  saveDirty = true;
  swingT = 1;
}

function pickBlock() {
  const hit = currentTarget();
  if (!hit) return;
  if (BLOCKS[hit.id].placeable) {
    hotbar[selectedSlot] = hit.id;
    HUD.refreshHotbarIcons();
    HUD.showItemName(BLOCKS[hit.id].name.trim());
    Snd.click();
  }
}

function updateInteraction(dt, now) {
  const hit = currentTarget();

  // selection box
  if (hit && state === "playing") {
    selectionBox.visible = true;
    selectionBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else {
    selectionBox.visible = false;
  }

  // mining
  if (state === "playing" && mouseDown0 && hit) {
    if (!mining || mining.x !== hit.x || mining.y !== hit.y || mining.z !== hit.z || mining.id !== hit.id) {
      mining = { x: hit.x, y: hit.y, z: hit.z, id: hit.id, progress: 0 };
      digSoundTimer = 0; digParticleTimer = 0;
    }
    const hard = BLOCKS[mining.id].hardness;
    if (isFinite(hard) && hard > 0) {
      mining.progress += dt / hard;
      digSoundTimer -= dt;
      digParticleTimer -= dt;
      if (digSoundTimer <= 0) {
        Snd.dig(BLOCKS[mining.id].sound);
        digSoundTimer = 0.24;
        swingT = 1;
      }
      if (digParticleTimer <= 0) {
        Particles.spawn(mining.x, mining.y, mining.z, BLOCKS[mining.id].particle, 2);
        digParticleTimer = 0.18;
      }
      // crack overlay
      const stage = Math.min(9, Math.floor(mining.progress * 10));
      crackMesh.visible = true;
      crackMesh.position.set(mining.x + 0.5, mining.y + 0.5, mining.z + 0.5);
      if (crackMesh.material.map !== crackTextures[stage]) {
        crackMesh.material.map = crackTextures[stage];
        crackMesh.material.needsUpdate = true;
      }
      if (mining.progress >= 1) {
        breakBlock(mining);
        mining = null;
        crackMesh.visible = false;
      }
    } else {
      crackMesh.visible = false;
    }
  } else {
    mining = null;
    crackMesh.visible = false;
  }

  // placing (with repeat cooldown while held)
  placeCooldown -= dt;
  if (state === "playing" && mouseDown2 && placeCooldown <= 0) {
    tryPlace();
    placeCooldown = 0.22;
  }

  // hand swing animation decay
  if (swingT > 0) swingT = Math.max(0, swingT - dt * 4);
}

// ---------------------------------------------------------------- held item (view model)
function buildHeldGeometry(id) {
  if (isCross(id)) {
    const g = new THREE.PlaneGeometry(0.7, 0.7);
    setFaceUVs(g, [blockTile(id, 4)], null);
    return g;
  }
  const g = new THREE.BoxGeometry(0.6, 0.6, 0.6);
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z — same as our face indices
  const tiles = [];
  for (let f = 0; f < 6; f++) tiles.push(blockTile(id, f));
  setFaceUVs(g, tiles, g);
  return g;
}

function setFaceUVs(geo, tiles, colorGeo) {
  const uv = geo.attributes.uv;
  const INSET = 0.08 / Tex.ATLAS_PX;
  // BoxGeometry/PlaneGeometry uv vertex order per face: (0,1),(1,1),(0,0),(1,0)
  const pattern = [[0, 1], [1, 1], [0, 0], [1, 0]];
  for (let f = 0; f < tiles.length; f++) {
    const tile = tiles[f];
    const tx = (tile % 16) / 16, ty = Math.floor(tile / 16) / 16;
    for (let v = 0; v < 4; v++) {
      const u = pattern[v][0], w = pattern[v][1];
      uv.setXY(f * 4 + v,
        tx + u * (1 / 16 - INSET * 2) + INSET,
        ty + (1 - w) * (1 / 16 - INSET * 2) + INSET);
    }
  }
  uv.needsUpdate = true;
  if (colorGeo) {
    // bake simple face shading
    const shades = [0.8, 0.8, 1.0, 0.55, 0.7, 0.7];
    const col = new Float32Array(24 * 3);
    for (let f = 0; f < 6; f++) {
      for (let v = 0; v < 4; v++) {
        const i = (f * 4 + v) * 3;
        col[i] = col[i + 1] = col[i + 2] = shades[f];
      }
    }
    colorGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
}

let heldBlockId = -1;
function updateHeldItem() {
  const id = hotbar[selectedSlot];
  if (id !== heldBlockId) {
    heldBlockId = id;
    if (handMesh) {
      handScene.remove(handMesh);
      handMesh.geometry.dispose();
      handMesh.material.dispose();
    }
    const geo = buildHeldGeometry(id);
    const mat = isCross(id)
      ? new THREE.MeshBasicMaterial({ map: atlasTex, transparent: false, alphaTest: 0.4, side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true });
    handMesh = new THREE.Mesh(geo, mat);
    handScene.add(handMesh);
  }
  // position & animation
  const swing = Math.sin(swingT * Math.PI);
  const bob = player ? Math.sin(player.bobPhase * 2) * 0.012 * player.bobAmt : 0;
  handMesh.position.set(0.52, -0.48 + bob - swing * 0.12, -0.85);
  handMesh.rotation.set(0.15 + swing * 0.9, -0.45 + swing * 0.3, 0.1);
  if (isCross(id)) handMesh.rotation.set(0, 0.3, 0.2 - swing * 0.6);
}

// ---------------------------------------------------------------- sky & day/night
function initSky() {
  skyGroup = new THREE.Group();
  scene.add(skyGroup);

  // stars
  const starCount = 650;
  const pos = new Float32Array(starCount * 3);
  const rng = Noise.mulberry32(777);
  for (let i = 0; i < starCount; i++) {
    const u = rng() * 2 - 1, ph = rng() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    pos[i * 3] = r * Math.cos(ph) * 320;
    pos[i * 3 + 1] = u * 320;
    pos[i * 3 + 2] = r * Math.sin(ph) * 320;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const sm = new THREE.PointsMaterial({
    color: 0xdfe6ff, size: 1.7, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false, depthWrite: false,
  });
  stars = new THREE.Points(sg, sm);
  skyGroup.add(stars);

  // sun & moon
  const sunMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(Tex.buildSunTexture()), transparent: true, fog: false, depthWrite: false });
  sunSprite = new THREE.Sprite(sunMat);
  sunSprite.scale.set(60, 60, 1);
  skyGroup.add(sunSprite);

  const moonMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(Tex.buildMoonTexture()), transparent: true, fog: false, depthWrite: false });
  moonSprite = new THREE.Sprite(moonMat);
  moonSprite.scale.set(36, 36, 1);
  skyGroup.add(moonSprite);

  // clouds
  cloudTex = new THREE.CanvasTexture(Tex.buildCloudTexture());
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.repeat.set(3, 3);
  const cm = new THREE.MeshBasicMaterial({
    map: cloudTex, transparent: true, opacity: 0.55,
    depthWrite: false, fog: false, side: THREE.DoubleSide,
  });
  clouds = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), cm);
  clouds.rotation.x = -Math.PI / 2;
  clouds.renderOrder = 1;
  scene.add(clouds);
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const sunDir = new THREE.Vector3();
function updateSky(now, dt) {
  const a = (timeOfDay * 2 - 0.5) * Math.PI;
  sunDir.set(Math.cos(a), Math.sin(a), 0.25).normalize();
  const e = sunDir.y;
  const dayF = smoothstep(-0.12, 0.22, e);

  // sky color
  _skyCur.copy(_skyNight).lerp(_skyDay, dayF);
  const tw = Math.max(0, 1 - Math.abs(e) / 0.25);
  _skyCur.lerp(_skyTwilight, tw * 0.5);
  if (player && player.headInWater && state === "playing") _skyCur.copy(_skyUnder);

  renderer.setClearColor(_skyCur);
  if (scene.fog) {
    if (player && player.headInWater && state === "playing") {
      scene.fog.color.copy(_skyUnder);
      scene.fog.near = 0.1; scene.fog.far = 22;
    } else {
      scene.fog.color.copy(_skyCur);
      scene.fog.near = 26; scene.fog.far = RENDER_DIST * 16 + 6;
    }
  }

  // lights
  if (e >= -0.06) {
    dirLight.color.setHex(0xffeecb);
    dirLight.intensity = 0.12 + dayF * 0.85;
    dirLight.position.copy(sunDir).multiplyScalar(120);
  } else {
    dirLight.color.setHex(0x93a7dd);
    dirLight.intensity = 0.17;
    dirLight.position.copy(sunDir).multiplyScalar(-120);
  }
  hemiLight.intensity = 0.28 + dayF * 0.5;
  hemiLight.color.copy(_skyCur);

  // sky objects follow camera
  skyGroup.position.copy(camera.position);
  sunSprite.position.copy(sunDir).multiplyScalar(380);
  moonSprite.position.copy(sunDir).multiplyScalar(-380);
  sunSprite.visible = e > -0.2;
  moonSprite.visible = e < 0.2;
  stars.material.opacity = Math.max(0, Math.min(1, (0.02 - e) / 0.22));
  stars.rotation.y = timeOfDay * Math.PI * 2;

  // clouds drift & follow camera
  clouds.position.set(camera.position.x, 96, camera.position.z);
  cloudTex.offset.x = (now * 0.0035) % 1;
  const cloudShade = 0.55 + dayF * 0.45;
  clouds.material.color.setRGB(cloudShade, cloudShade, Math.min(1, cloudShade + tw * 0.1));

  // animate water
  waterTex.offset.x = (now * 0.018) % 1;
  waterTex.offset.y = (now * 0.011) % 1;
}

// ---------------------------------------------------------------- UI: inventory
function buildInventory() {
  const grid = $("inv-grid");
  grid.innerHTML = "";
  for (const b of BLOCKS) {
    if (!b || !b.placeable) continue;
    const cell = document.createElement("div");
    cell.className = "inv-cell";
    cell.title = b.name.trim();
    const canvas = document.createElement("canvas");
    canvas.width = 48; canvas.height = 48;
    const icon = Tex.blockIcon(atlasCanvas, b.id, 48);
    canvas.getContext("2d").drawImage(icon, 0, 0);
    cell.appendChild(canvas);
    const label = document.createElement("span");
    label.textContent = b.name.trim();
    cell.appendChild(label);
    cell.addEventListener("click", () => {
      hotbar[selectedSlot] = b.id;
      HUD.refreshHotbarIcons();
      HUD.showItemName(b.name.trim());
      Snd.click();
      closeInventory();
    });
    grid.appendChild(cell);
  }
}

function openInventory() {
  if (state !== "playing") return;
  pendingInventoryUnlock = true;
  document.exitPointerLock();
  setState("inventory");
  Snd.click();
}

function closeInventory() {
  if (state !== "inventory") return;
  setState("playing");
  requestLock();
  Snd.click();
}

// ---------------------------------------------------------------- game events
function onPlayerDeath() {
  if (state !== "playing") return;
  setState("dead");
  document.exitPointerLock();
}

function respawn() {
  player.hp = 20;
  player.pos.copy(spawnPoint);
  player.vel.set(0, 0, 0);
  player.fallAccum = 0;
  player.flying = false;
  HUD.updateHearts(20);
  setState("playing");
  requestLock();
}

// ---------------------------------------------------------------- input
function initInput() {
  const canvas = renderer.domElement;

  document.addEventListener("keydown", (ev) => {
    // don't hijack typing in the seed field
    if (ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA")) {
      if (ev.key === "Enter" && state === "menu") {
        if ($("seed-input").value.trim() !== "") startNewFromInput();
        else onPlayClick();
      }
      return;
    }
    switch (ev.code) {
      case "KeyW": {
        const t = performance.now();
        if (t - (input._lastW || 0) < 280) input.sprint = true; // double-tap = sprint
        input._lastW = t;
        input.fwd = true;
        break;
      }
      case "KeyS": input.back = true; break;
      case "KeyA": input.left = true; break;
      case "KeyD": input.right = true; break;
      case "Space": input.jump = true; ev.preventDefault(); break;
      case "ShiftLeft": case "ShiftRight": input.sneak = true; break;
      case "Digit1": case "Digit2": case "Digit3": case "Digit4": case "Digit5":
      case "Digit6": case "Digit7": case "Digit8": case "Digit9": {
        const n = parseInt(ev.code.slice(5), 10) - 1;
        if (state === "playing") HUD.selectSlot(n);
        break;
      }
    }
    switch (ev.key.toLowerCase()) {
      case "e":
        if (state === "playing") openInventory();
        else if (state === "inventory") closeInventory();
        break;
      case "f":
        if (state === "playing") {
          player.flying = !player.flying;
          player.vel.y = 0;
          player.fallAccum = 0;
          HUD.toast("Flight: " + (player.flying ? "enabled" : "disabled"), 1200);
        }
        break;
      case "m": {
        const muted = Snd.toggleMute();
        HUD.toast(muted ? "Sound off" : "Sound on", 1200);
        break;
      }
      case "f1":
        ev.preventDefault();
        hudVisible = !hudVisible;
        HUD.setHudVisible(hudVisible && state === "playing");
        break;
      case "f3":
        ev.preventDefault();
        debugVisible = !debugVisible;
        HUD.setDebugVisible(debugVisible);
        break;
      case "escape":
        if (state === "inventory") closeInventory();
        break;
    }
    if (ev.code === "Space" && state === "playing") ev.preventDefault();
  });

  document.addEventListener("keyup", (ev) => {
    switch (ev.code) {
      case "KeyW": input.fwd = false; input.sprint = false; break;
      case "KeyS": input.back = false; break;
      case "KeyA": input.left = false; break;
      case "KeyD": input.right = false; break;
      case "Space": input.jump = false; break;
      case "ShiftLeft": case "ShiftRight": input.sneak = false; break;
    }
  });

  window.addEventListener("blur", () => {
    input.fwd = input.back = input.left = input.right = false;
    input.jump = input.sneak = input.sprint = false;
    mouseDown0 = mouseDown2 = false;
  });

  document.addEventListener("pointerlockchange", () => {
    pointerLocked = document.pointerLockElement === canvas;
    if (!pointerLocked) {
      if (pendingInventoryUnlock) { pendingInventoryUnlock = false; return; }
      if (state === "playing") setState("paused");
    }
  });

  document.addEventListener("mousemove", (ev) => {
    if (!pointerLocked || state !== "playing") return;
    const sens = 0.0022;
    player.yaw -= ev.movementX * sens;
    player.pitch -= ev.movementY * sens;
    const lim = Math.PI / 2 - 0.01;
    player.pitch = Math.max(-lim, Math.min(lim, player.pitch));
  });

  canvas.addEventListener("mousedown", (ev) => {
    if (state !== "playing") return;
    ev.preventDefault();
    if (!pointerLocked) { requestLock(); return; }
    if (ev.button === 0) mouseDown0 = true;
    if (ev.button === 2) { mouseDown2 = true; placeCooldown = 0; }
    if (ev.button === 1) pickBlock();
  });
  document.addEventListener("mouseup", (ev) => {
    if (ev.button === 0) mouseDown0 = false;
    if (ev.button === 2) mouseDown2 = false;
  });
  document.addEventListener("contextmenu", (ev) => ev.preventDefault());

  document.addEventListener("wheel", (ev) => {
    if (state !== "playing" || !pointerLocked) return;
    const dir = ev.deltaY > 0 ? 1 : -1;
    HUD.selectSlot((selectedSlot + dir + 9) % 9);
  }, { passive: true });

  // menu buttons
  $("btn-play").addEventListener("click", () => onPlayClick());
  $("btn-new").addEventListener("click", () => { clearSave(); startNewFromInput(); });
  $("btn-resume").addEventListener("click", () => { setState("playing"); requestLock(); });
  $("btn-reset").addEventListener("click", () => {
    if (confirm("Delete the saved world and start over?")) {
      clearSave();
      location.reload();
    }
  });
  $("btn-respawn").addEventListener("click", respawn);
  $("btn-inv-close").addEventListener("click", closeInventory);

  window.addEventListener("pagehide", saveGame);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveGame(); });
}

function onPlayClick() {
  Snd.init(); Snd.resume(); Snd.click();
  // no save + typed seed -> generate a fresh world with that seed
  if (!loadSave() && $("seed-input").value.trim() !== "") {
    startNewFromInput();
    return;
  }
  setState("playing");
  requestLock();
}

function startNewFromInput() {
  Snd.init(); Snd.resume(); Snd.click();
  const seed = parseSeed($("seed-input").value);
  startWorld(seed, null);
}

// ---------------------------------------------------------------- debug HUD
function facingName() {
  const deg = ((player.yaw * 180 / Math.PI) % 360 + 360) % 360;
  // yaw=0 looks toward -Z (north)
  const names = ["north (-Z)", "west (-X)", "south (+Z)", "east (+X)"];
  return names[Math.round(deg / 90) % 4];
}

function updateDebug() {
  if (!debugVisible) return;
  const hours = Math.floor(timeOfDay * 24);
  const mins = Math.floor((timeOfDay * 24 % 1) * 60);
  const clock = String(hours).padStart(2, "0") + ":" + String(mins).padStart(2, "0");
  const info = renderer.info.render;
  HUD.el.debug.innerHTML =
    "Voxelcraft — seed " + world.seed + "<br>" +
    "XYZ: " + player.pos.x.toFixed(1) + " / " + player.pos.y.toFixed(1) + " / " + player.pos.z.toFixed(1) + "<br>" +
    "Chunk: " + Math.floor(player.pos.x / 16) + ", " + Math.floor(player.pos.z / 16) + " — facing " + facingName() + "<br>" +
    "FPS: " + fpsSmooth.toFixed(0) + " | draw calls: " + info.calls + " | tris: " + (info.triangles / 1000).toFixed(0) + "k<br>" +
    "Time: " + clock + " (day " + dayCount + ")" + (player.flying ? " | flying" : "") +
    (Snd.isMuted() ? " | muted" : "");
}

// ---------------------------------------------------------------- main loop
let lastTime = performance.now() / 1000;
let autosaveTimer = 0;

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now() / 1000;
  let dt = now - lastTime;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;
  if (dt <= 0) return;

  fpsSmooth += (1 / dt - fpsSmooth) * 0.05;

  if (world) {
    if (state === "playing") {
      timeOfDay += dt / DAY_LENGTH;
      if (timeOfDay >= 1) { timeOfDay -= 1; dayCount++; }

      player.update(dt, input, world, now);
      updateInteraction(dt, now);
      HUD.setWaterOverlay(player.headInWater);

      // footstep sounds
      if (player.onGround && player.horizSpeed > 1.2) {
        frame._stepTimer = (frame._stepTimer || 0) - dt * player.horizSpeed;
        if (frame._stepTimer <= 0) {
          const below = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.5), Math.floor(player.pos.z));
          Snd.step(BLOCKS[below] ? BLOCKS[below].sound : "dirt");
          frame._stepTimer = 2.2;
        }
      }

      // camera
      player.eyePos(_eye);
      camera.position.copy(_eye);
      camera.rotation.order = "YXZ";
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
      camera.rotation.z = Math.sin(player.bobPhase) * 0.004 * player.bobAmt;

      // sprint FOV
      const targetFov = (input.sprint && player.horizSpeed > 4.6 && !player.flying) ? 84 : 75;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
        camera.updateProjectionMatrix();
      }
    } else if (state === "menu") {
      menuOrbitT += dt * 0.07;
      const r = 17;
      camera.position.set(
        spawnPoint.x + Math.cos(menuOrbitT) * r,
        spawnPoint.y + 9,
        spawnPoint.z + Math.sin(menuOrbitT) * r);
      camera.lookAt(spawnPoint.x, spawnPoint.y + 1.5, spawnPoint.z);
      if (Math.abs(camera.fov - 75) > 0.05) { camera.fov = 75; camera.updateProjectionMatrix(); }
    }

    updateStreaming(state === "playing" ? 7 : 4);
    Particles.update(dt, world);
    updateSky(now, dt);
    updateHeldItem();
    updateDebug();

    // autosave
    autosaveTimer += dt;
    if (autosaveTimer > 15) {
      autosaveTimer = 0;
      if (saveDirty) saveGame();
    }
  }

  renderer.clear();
  renderer.render(scene, camera);
  // held-item pass (clear depth so the hand never clips into walls)
  renderer.clearDepth();
  renderer.render(handScene, handCamera);
}

// ---------------------------------------------------------------- boot
function boot() {
  // renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    document.body.innerHTML = "<div style='color:#fff;font-family:monospace;padding:2em'>WebGL is not available in this browser.</div>";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.autoClear = false; // we clear manually (main pass + held-item pass)
  document.getElementById("game").appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x79a6ff, 26, RENDER_DIST * 16 + 6);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 900);
  camera.rotation.order = "YXZ";

  handScene = new THREE.Scene();
  handCamera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 10);

  // lights
  dirLight = new THREE.DirectionalLight(0xffeecb, 0.9);
  scene.add(dirLight);
  hemiLight = new THREE.HemisphereLight(0x79a6ff, 0x4a5a3a, 0.6);
  scene.add(hemiLight);

  // textures & materials
  atlasCanvas = Tex.buildAtlas((Math.random() * 100000) | 0);
  atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.magFilter = THREE.NearestFilter;
  atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.generateMipmaps = false;
  // atlas tiles are laid out top-down (tile 0 in the top row) and the mesher's
  // UV math assumes v=0 is the top of the canvas — disable the default flip.
  atlasTex.flipY = false;

  waterTex = new THREE.CanvasTexture(Tex.buildWaterTexture());
  waterTex.magFilter = THREE.NearestFilter;
  waterTex.minFilter = THREE.NearestFilter;
  waterTex.generateMipmaps = false;
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;

  matOpaque = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.4 });
  matWater = new THREE.MeshLambertMaterial({
    map: waterTex, vertexColors: true, transparent: true, opacity: 0.72,
    side: THREE.DoubleSide, depthWrite: false,
  });
  matGlass = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, transparent: true, depthWrite: false });
  matCross = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });

  crackTextures = Tex.buildCrackTextures();

  // selection box & crack overlay
  const selGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002));
  selectionBox = new THREE.LineSegments(selGeo, new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.65 }));
  selectionBox.visible = false;
  scene.add(selectionBox);

  crackMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.004, 1.004, 1.004),
    new THREE.MeshBasicMaterial({ map: crackTextures[0], transparent: true, depthWrite: false })
  );
  crackMesh.visible = false;
  scene.add(crackMesh);

  initSky();
  Particles.init(scene);
  HUD.init();
  initInput();
  buildInventory();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    handCamera.aspect = camera.aspect;
    handCamera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // decide menu content based on save presence
  const save = loadSave();
  if (save) {
    $("btn-play").textContent = "Continue saved world";
    $("btn-new").style.display = "";
    $("save-note").textContent = "A saved world (seed " + save.seed + ") was found.";
    $("seed-input").value = "";
  } else {
    $("btn-new").style.display = "none";
    $("save-note").textContent = "";
  }

  // start with a random world behind the menu (replaced if the save is continued)
  setState("loading");
  const seed = save ? save.seed : (Math.random() * 2147483647) | 0;
  startWorld(seed, save).then(() => {
    // world ready — menu is now visible
  });

  frame();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}