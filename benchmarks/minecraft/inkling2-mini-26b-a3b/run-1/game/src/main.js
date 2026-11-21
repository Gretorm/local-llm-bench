// VoxelCraft — main game module.
import * as THREE from '../vendor/three.module.js';
import { createWorld, CHUNK, HEIGHT, WATER_LEVEL } from './world.js';
import { ID, BLOCKS, HOTBAR_ORDER, HOTBAR_ICONS, isBreakable, isSolid } from './blocks.js';
import { buildAtlas, buildIcons } from './textures.js';
import { buildChunkMeshes } from './mesher.js';
import { createSky } from './sky.js';
import { initHud } from './hud.js';
import { createPlayer, updatePlayer } from './player.js';
import { digSound, placeSound, breakSound, hurtSound, jumpSound, stepSound, resumeAudio, toggleAudio } from './audio.js';
import { smoothstep, clamp } from './noise.js';

// ---------------- boot ----------------
const canvas = document.getElementById('game-canvas');

const SEED = (Date.now() ^ 0x9e3779b9) >>> 0;
const world = createWorld(SEED);

const { canvas: atlasCanvas, cells } = buildAtlas();
const atlasTex = new THREE.CanvasTexture(atlasCanvas);
atlasTex.magFilter = THREE.NearestFilter;
atlasTex.minFilter = THREE.NearestFilter;
atlasTex.generateMipmaps = false;
atlasTex.colorSpace = THREE.SRGBColorSpace;

const iconSrc = buildIcons(atlasCanvas, cells, HOTBAR_ORDER.map(id => HOTBAR_ICONS[id]));
const iconByBlock = {};
for (const id of HOTBAR_ORDER) iconByBlock[id] = iconSrc[HOTBAR_ICONS[id]];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9ecdf4, 60, 150);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 900);
camera.rotation.order = 'YXZ';

const opaqueMat = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5 });
const transparentMat = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false });

const sky = createSky();
scene.add(sky.group);

const sun = new THREE.DirectionalLight(0xfff2c8, 1.3);
const hemi = new THREE.HemisphereLight(0x87b5e8, 0x6d5a44, 0.6);
scene.add(sun);
scene.add(sun.target);
scene.add(hemi);

// cloud shadows: none. Blocks cast no shadows — flat-shaded style like Minecraft.

// ---------------- player ----------------
const player = createPlayer();

// spawn: gentle plains start
let spawn = { x: 0.5, y: 80, z: 0.5 };
for (let y = HEIGHT - 1; y > 0; y--) {
  if (isSolid(world.getBlock(0, y, 0))) { spawn = { x: 0.5, y: y + 0.5, z: 0.5 }; break; }
}
player.x = spawn.x; player.y = spawn.y + 0.5; player.z = spawn.z;
player.yaw = Math.PI;

// ---------------- HUD ----------------
const icons = {};
for (const id of HOTBAR_ORDER) icons[HOTBAR_ICONS[id]] = iconByBlock[id];
const hud = initHud(icons);

// ---------------- highlight ----------------
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55 })
);
highlight.visible = false;
scene.add(highlight);

// ---------------- chunk management ----------------
const CHUNK_RADIUS = 4;
const renderCache = new Map(); // key -> {opaqueMesh, transparentMesh}
let pendingRebuilds = new Set();

function chunkKeyOf(cx, cz) { return String(cx) + "|" + String(cz); }

function ensureChunkMeshes(cx, cz) {
  const key = chunkKeyOf(cx, cz);
  if (renderCache.has(key)) return;
  world.getChunk(cx, cz); // force generation (kept for re-meshing later)
  const chunk = world.chunks.get(key);
  const { opaque, transparent } = buildChunkMeshes(world, chunk, cells);
  const entry = { opaqueMesh: null, transparentMesh: null };
  if (opaque) {
    entry.opaqueMesh = new THREE.Mesh(opaque, opaqueMat);
    entry.opaqueMesh.position.set(cx * CHUNK, 0, cz * CHUNK);
    entry.opaqueMesh.frustumCulled = false; // chunk bounds change; skip culling cost
    scene.add(entry.opaqueMesh);
  }
  if (transparent) {
    entry.transparentMesh = new THREE.Mesh(transparent, transparentMat);
    entry.transparentMesh.position.set(cx * CHUNK, 0, cz * CHUNK);
    entry.transparentMesh.frustumCulled = false;
    entry.transparentMesh.renderOrder = 2;
    scene.add(entry.transparentMesh);
  }
  renderCache.set(key, entry);
}

function unloadChunkMeshes(cx, cz) {
  const key = chunkKeyOf(cx, cz);
  const entry = renderCache.get(key);
  if (!entry) return;
  if (entry.opaqueMesh) { scene.remove(entry.opaqueMesh); entry.opaqueMesh.geometry.dispose(); }
  if (entry.transparentMesh) { scene.remove(entry.transparentMesh); entry.transparentMesh.geometry.dispose(); }
  renderCache.delete(key);
}

function refreshChunksAround(changedCx, changedCz) {
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = changedCx + dx, cz = changedCz + dz;
      const key = chunkKeyOf(cx, cz);
      if (renderCache.has(key)) {
        unloadChunkMeshes(cx, cz);
        ensureChunkMeshes(cx, cz);
      }
    }
  }
}

function updateChunks() {
  const pCx = Math.floor(player.x / CHUNK);
  const pCz = Math.floor(player.z / CHUNK);
  // add needed
  for (let dz = -CHUNK_RADIUS; dz <= CHUNK_RADIUS; dz++) {
    for (let dx = -CHUNK_RADIUS; dx <= CHUNK_RADIUS; dx++) {
      ensureChunkMeshes(pCx + dx, pCz + dz);
    }
  }
  // unload far ones (with hysteresis)
  for (const key of [...renderCache.keys()]) {
    const parts = key.split("|");
    const cx = parseInt(parts[0], 10), cz = parseInt(parts[1], 10);
    const d = Math.max(Math.abs(cx - pCx), Math.abs(cz - pCz));
    if (d > CHUNK_RADIUS + 1) unloadChunkMeshes(cx, cz);
  }
}

function rebuildAfterEdit(x, z) {
  const cx = Math.floor(x / CHUNK);
  const cz = Math.floor(z / CHUNK);
  refreshChunksAround(cx, cz);
}

// ---------------- input ----------------
const keys = {};
let leftDown = false, rightDown = false;
let jumpQueued = false;
let lastPlaceTime = 0, lastBreakTime = 0;
let locked = false;
let deathState = false;

const fullscreenEl = document.documentElement;

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { jumpQueued = true; e.preventDefault(); }
  if (e.code === 'Tab') e.preventDefault();
  keys[e.code] = true;
  if (!deathState) {
    if (e.code === 'F') {
      if (document.fullscreenElement) document.exitFullscreen();
      else fullscreenEl.requestFullscreen();
    }
    if (e.code === 'KeyM') toggleAudio();
    if (e.code === 'KeyR') respawn();
    if (/^Digit[1-9]$/.test(e.code)) {
      const n = parseInt(e.code.slice(5), 10) - 1;
      if (n >= 0 && n < HOTBAR_ORDER.length) hud.setSelected(n);
    }
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; leftDown = false; rightDown = false; });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (!locked && !fallbackLook) return;
  if (e.button === 0) leftDown = true;
  if (e.button === 2) rightDown = true;
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) leftDown = false;
  if (e.button === 2) rightDown = false;
});
window.addEventListener('wheel', (e) => {
  if (!locked && !fallbackLook) return;
  const n = hud.selectedIndex();
  const dir = e.deltaY > 0 ? 1 : -1;
  const next = (n + dir + HOTBAR_ORDER.length) % HOTBAR_ORDER.length;
  hud.setSelected(next);
});

let fallbackLook = false;
function enterFallbackMode() {
  fallbackLook = true;
  hud.hideStart();
}
function tryLock() {
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => enterFallbackMode());
  } catch (err) {
    enterFallbackMode();
    return;
  }
  // if the lock neither resolves nor fires lock/unlock events, fall back
  setTimeout(() => {
    if (!locked && !fallbackLook && document.pointerLockElement !== canvas) enterFallbackMode();
  }, 600);
}

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) {
    fallbackLook = false;
    hud.hideStart();
  } else {
    if (deathState) hud.showDeath();
    else if (!fallbackLook) hud.showStart();
  }
});

document.getElementById('play-btn').addEventListener('click', () => {
  resumeAudio();
  tryLock();
});
document.getElementById('respawn-btn').addEventListener('click', () => respawn());

let hearts = 20;
let regenTimer = 0;

function respawn() {
  if (!deathState) return;
  hideDeath();
  player.x = spawn.x; player.y = spawn.y + 0.5; player.z = spawn.z;
  player.vx = player.vy = player.vz = 0;
  player.yaw = Math.PI; player.pitch = 0;
  hearts = 20;
  hud.setHearts(20);
  regenTimer = 0;
  deathState = false;
  document.body.classList.remove('low-hp');
  tryLock();
}

function hideDeath() { hud.hideDeath(); }
function kill() {
  if (deathState) return;
  deathState = true;
  document.exitPointerLock();
  hurtSound();
  hearts = 0;
  hud.setHearts(0);
  setTimeout(() => { hud.showDeath(); document.body.classList.remove('low-hp'); }, 350);
}

// ---------------- raycast target ----------------
const rayOrigin = new THREE.Vector3();
const rayDir = new THREE.Vector3();
let currentHit = null;
function updateRaycast() {
  const cam = camera;
  cam.updateMatrixWorld();
  rayOrigin.copy(cam.position);
  rayDir.set(0, 0, -1).applyQuaternion(cam.quaternion);
  currentHit = world.raycast(rayOrigin, rayDir, 5.5);
  if (currentHit && (currentHit.normal.x || currentHit.normal.y || currentHit.normal.z)) {
    const b = currentHit.block;
    highlight.visible = true;
    highlight.position.set(b.x + 0.5, b.y + 0.5, b.z + 0.5);
  } else {
    highlight.visible = false;
  }
}

function playerIntersectsBlock(bx, by, bz) {
  const hw = 0.3, h = 1.75;
  return (
    player.x + hw > bx && player.x - hw < bx + 1 &&
    player.z + hw > bz && player.z - hw < bz + 1 &&
    player.y + h > by && player.y < by + 1
  );
}

const lastBreakPos = { x: 0, y: 0, z: 0, t: 0 };

function doPlace() {
  if (!currentHit) return;
  const nb = currentHit.block;
  const n = currentHit.normal;
  if (!n.x && !n.y && !n.z) return;
  const tx = nb.x + n.x, ty = nb.y + n.y, tz = nb.z + n.z;
  const existing = world.getBlock(tx, ty, tz);
  if (existing !== ID.AIR && existing !== ID.FLOWER) return;
  if (ty >= HEIGHT) return;
  if (playerIntersectsBlock(tx, ty, tz)) return;
  const blockId = HOTBAR_ORDER[hud.selectedIndex()];
  if (blockId == null) return;
  world.setBlock(tx, ty, tz, blockId);
  placeSound();
  rebuildAfterEdit(tx, tz);
}

function doBreak() {
  if (!currentHit) return;
  const b = currentHit.block;
  if (!isBreakable(b.id)) return;
  // debounce (ignore re-break within 180ms of the last break)
  const now = performance.now();
  if (now - lastBreakTime < 180) return;
  lastBreakTime = now;
  world.setBlock(b.x, b.y, b.z, ID.AIR);
  breakSound();
  digSound();
  rebuildAfterEdit(b.x, b.z);
}

// ---------------- day/night ----------------
let dayTime = 0.10;
const DAY_LENGTH = 600; // 10 minutes full cycle

const dayZenith = new THREE.Color(0x3a85e6), nightZenith = new THREE.Color(0x04060e);
const dayHorizon = new THREE.Color(0x9ecdf4), nightHorizon = new THREE.Color(0x0d1018);
const warmHorizon = new THREE.Color(0xe8944a);
const sunDay = new THREE.Color(0xfff2c8), sunWarm = new THREE.Color(0xff8a3d);
const tmpA = new THREE.Color(), tmpB = new THREE.Color(), tmpC = new THREE.Color();

function updateSunAndFog(dt) {
  dayTime = (dayTime + dt / DAY_LENGTH) % 1;
  const ang = dayTime * Math.PI * 2;
  const elev = Math.sin(ang);
  const dayness = smoothstep(-0.15, 0.25, elev);
  const nightness = smoothstep(-0.06, -0.45, elev);
  const warm = smoothstep(0.35, 0.03, Math.abs(elev)) * dayness;

  const sunDir = new THREE.Vector3(Math.cos(ang), Math.max(Math.sin(ang), -0.32), 0.30).normalize();
  const moonDir = new THREE.Vector3(-Math.cos(ang), -Math.sin(ang), 0.30).normalize();

  // lights
  sun.position.set(player.x + sunDir.x * 120, player.y + sunDir.y * 120, player.z + sunDir.z * 120);
  sun.target.position.set(player.x, player.y, player.z);
  sun.intensity = 1.45 * smoothstep(-0.02, 0.32, elev);
  sun.color.copy(tmpA.copy(sunDay).lerp(sunWarm, warm));

  hemi.intensity = 0.30 + 0.46 * dayness;
  hemi.color.copy(tmpA.set(0x2a3560).lerp(tmpC.set(0x8fb4e6), dayness));
  hemi.groundColor.copy(tmpA.set(0x0a0c14).lerp(tmpC.set(0x6e5b45), dayness));

  // sky dome
  tmpA.copy(nightZenith).lerp(dayZenith, dayness);
  sky.uniforms.uZenith.value.copy(tmpA);
  tmpA.copy(nightHorizon).lerp(dayHorizon, dayness);
  if (warm > 0.01) tmpA.lerp(warmHorizon, warm * 0.85);
  sky.uniforms.uHorizon.value.copy(tmpA);
  sky.uniforms.uSunDir.value.copy(sunDir);
  sky.uniforms.uMoonDir.value.copy(moonDir);
  sky.uniforms.uNightness.value = nightness;
  sky.uniforms.uSunColor.value.copy(tmpA.copy(sunDay).lerp(sunWarm, warm).multiplyScalar(0.9 + 0.8 * dayness));
  sky.uniforms.uMoonColor.value.set(0xe4eaf8);

  // fog — match horizon color
  scene.fog.color.copy(sky.uniforms.uHorizon.value);

  sky.update(camera.position, dt, nightness, dayness, 1.2);
}

// ---------------- game state ----------------
let lastTime = performance.now();
let fps = 60, fpsTimer = 0, fpsFrames = 0;
let lastStepSound = 0;

function damageAndDie(amount) {
  if (deathState) return;
  hearts -= amount;
  hud.setHearts(hearts);
  hurtSound();
  hud.flashDamage();
  if (hearts <= 8) document.body.classList.add('low-hp'); else document.body.classList.remove('low-hp');
  if (hearts <= 0) { hearts = 0; hud.setHearts(0); kill(); }
}

// ---------------- loop ----------------
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // fps counter
  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) { fps = Math.round(fpsFrames / fpsTimer); fpsFrames = 0; fpsTimer = 0; hud.setFps(fps); }

  if ((!locked && !fallbackLook) || deathState) {
    // paused (not locked or dead): render sky + world, no updates
    jumpQueued = false;
    updateSunAndFog(0);
    renderer.render(scene, camera);
    return;
  }

  // inputs
  const input = {
    forward: (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0),
    strafe: (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0),
    jump: jumpQueued,
    sprint: keys['ShiftLeft'] || keys['ShiftRight'] || false,
  };
  jumpQueued = false;

  const events = updatePlayer(player, input, world, dt);
  if (events.jumped) jumpSound();

  // fall damage
  if (events.landed && events.fallDamage > 0) damageAndDie(events.fallDamage);

  // void death
  if (player.y < -16 && !deathState) kill();

  // movement sounds (step cadence while grounded & moving)
  const moving = Math.hypot(player.vx, player.vz) > 1.5;
  if (player.grounded && moving && now - lastStepSound > 330) {
    lastStepSound = now;
    stepSound();
  }

  // health regen
  regenTimer += dt;
  if (regenTimer >= 1.4) {
    regenTimer = 0;
    if (hearts < 20 && !deathState) {
      hearts = Math.min(20, hearts + 1);
      hud.setHearts(hearts);
      if (hearts > 8) document.body.classList.remove('low-hp');
    }
  }

  // camera
  camera.position.set(player.x, player.y + 1.62, player.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  // mouse look
  // (applied in mousemove listener directly)

  // raycast + placement/break
  updateRaycast();
  if (leftDown && now - lastPlaceTime > 160) { lastPlaceTime = now; doPlace(); }
  if (rightDown) { doBreak(); }

  // dead check teleport camera view axis? camera stays as is

  // update chunks
  updateChunks();

  // day/night
  updateSunAndFog(dt);

renderer.render(scene, camera);
}

// ---------------- mouse look ----------------
document.addEventListener('mousemove', (e) => {
  if ((!locked && !fallbackLook) || deathState) return;
  player.yaw -= e.movementX * 0.0026;
  player.pitch -= e.movementY * 0.0026;
  player.pitch = clamp(player.pitch, -1.45, 1.45);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Debug/testing hook (harmless; unused by gameplay)
window.__voxelcraft = { player, world, spawn, keys, get deathState() { return deathState; }, get heartsState() { return hearts; }, get fallback() { return fallbackLook; }, get sunTime() { return dayTime; }, set sunTime(v) { dayTime = v; } };

// start
renderer.setSize(window.innerWidth, window.innerHeight);
updateChunks();
hud.setHearts(20);
hud.hideDeath();
hud.setHint("Left click: place · Right click: break · 1-9: hotbar · Space: jump · Shift: sprint");
hud.showStart();
requestAnimationFrame(frame);
