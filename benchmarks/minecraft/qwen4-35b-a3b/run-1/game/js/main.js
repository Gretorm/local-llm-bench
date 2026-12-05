// Main entry point: wires world, renderer, player, mobs, UI, saving and the game loop.

import { World, RENDER_RADIUS, CHUNK_SIZE, SEA_LEVEL, WORLD_HEIGHT, surfaceYAt } from './world.js';
import { meshChunk } from './mesher.js';
import { Renderer } from './renderer.js';
import { Player } from './player.js';
import { MobManager } from './mobs.js';
import { UI } from './ui.js';
import { BLOCKS, WATER, AIR } from './blocks.js';
import { audio } from './audio.js';
import { clamp } from './noise.js';

const SAVE_KEY = 'voxelcraft.save.v1';
const DAY_LENGTH = 600; // seconds per full day-night cycle

const canvas = document.getElementById('game');
let world, renderer, player, mobs, ui;
let started = false;
let loading = { active: false, generated: 0, total: 0 };
let lastTime = performance.now();
let autosaveTimer = 0;
let fps = 0, fpsAcc = 0, fpsCount = 0;

// ---------------------------------------------------------------- save / load
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

function saveGame() {
  if (!started || !world || !player) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      seed: world.seed,
      edits: world.serialize(),
      player: {
        pos: player.pos, yaw: player.yaw, pitch: player.pitch,
        health: player.health, hotbar: player.hotbar, slot: player.hotbarSlot,
        spawn: player.spawn,
      },
      time: world.time,
    }));
  } catch { /* storage full / unavailable */ }
}

function clearSave() { localStorage.removeItem(SAVE_KEY); }

// ---------------------------------------------------------------- world setup
function createWorld(seed, save) {
  world = new World(seed);
  if (save && save.edits) world.loadEdits(save.edits);
  if (save && typeof save.time === 'number') world.time = save.time;
  return world;
}

function findSpawn() {
  // spiral out from origin looking for a dry grassy spot
  for (let r = 0; r < 64; r += 2) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const x = Math.round(Math.cos(ang) * r), z = Math.round(Math.sin(ang) * r);
      const y = surfaceYAt(world, x, z);
      if (y > SEA_LEVEL + 1 && y < 90) {
        const b = world.get(x, y - 1, z);
        if (b === 1 || b === 26 || b === 2) return [x + 0.5, y, z + 0.5];
      }
    }
  }
  return [0.5, SEA_LEVEL + 3, 0.5];
}

// ---------------------------------------------------------------- loading phase
function beginLoading(save) {
  loading = { active: true, generated: 0, total: 0 };
  let spawn;
  if (!player.spawn || !save || !save.player || !save.player.pos) {
    spawn = findSpawn();
    player.pos = [spawn[0], spawn[1], spawn[2]];
    player.spawn = spawn;
  } else {
    spawn = player.spawn;
  }
  document.getElementById('loading').classList.remove('hidden');
  document.getElementById('loading-text').textContent = 'Generating world…';
  // queue chunks in a small radius synchronously-ish via rAF batches
  const pcx = Math.floor(spawn[0] / CHUNK_SIZE), pcz = Math.floor(spawn[2] / CHUNK_SIZE);
  const targets = [];
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
    targets.push([pcx + dx, pcz + dz]);
  }
  world.queueChunks(pcx, pcz);
  loading.total = Math.max(1, targets.length);

  const step = () => {
    if (!loading.active) return;
    const t0 = performance.now();
    let n = 0;
    while (world.genQueue.length > 0 && performance.now() - t0 < 30 && n < 2) {
      const { cx, cz } = world.genQueue.shift();
      const key = cx + ',' + cz;
      if (!world.chunks.has(key)) {
        world.ensureChunk(cx, cz);
        world.ensureChunk(cx + 1, cz); world.ensureChunk(cx - 1, cz);
        world.ensureChunk(cx, cz + 1); world.ensureChunk(cx, cz - 1);
        n++; loading.generated++;
      }
    }
    // mesh everything ready
    meshDirtyChunks(100);
    const pct = Math.min(100, Math.round((loading.generated / loading.total) * 100));
    document.getElementById('loading-bar').style.width = pct + '%';
    if (loading.generated >= loading.total || world.genQueue.length === 0) {
      if (loading.generated >= loading.total * 0.9) {
        loading.active = false;
        document.getElementById('loading').classList.add('hidden');
        started = true;
        lastTime = performance.now();
        requestAnimationFrame(loop);
        return;
      }
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function meshDirtyChunks(budgetMs) {
  if (world.dirty.size === 0) return;
  const t0 = performance.now();
  for (const key of [...world.dirty]) {
    if (performance.now() - t0 > budgetMs) break;
    const [cx, cz] = key.split(',').map(Number);
    const chunk = world.getChunk(cx, cz);
    if (!chunk) { world.dirty.delete(key); continue; }
    // need 4 neighbours for clean borders; stay dirty until they exist
    if (!world.getChunk(cx + 1, cz) || !world.getChunk(cx - 1, cz) ||
        !world.getChunk(cx, cz + 1) || !world.getChunk(cx, cz - 1)) continue;
    world.dirty.delete(key);
    const mesh = meshChunk(chunk, world);
    renderer.uploadChunk(key, mesh);
    chunk.mesh = mesh;
  }
}

// ---------------------------------------------------------------- input
const input = {
  forward: false, backward: false, left: false, right: false,
  jump: false, sneak: false, sprint: false, mine: false, place: false,
};

function setupInput() {
  const keymap = {
    KeyW: 'forward', ArrowUp: 'forward',
    KeyS: 'backward', ArrowDown: 'backward',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'jump',
    ShiftLeft: 'sneak', ShiftRight: 'sneak',
    ControlLeft: 'sprint', ControlRight: 'sprint',
  };

  document.addEventListener('keydown', (e) => {
    if (!started) return;
    if (e.code === 'F3') { e.preventDefault(); ui.toggleDebug(); return; }
    if (e.code === 'KeyE' && !player.dead) { ui.toggleInventory(); return; }
    if (/^Digit[1-9]$/.test(e.code)) {
      player.selectSlot(parseInt(e.code.slice(5)) - 1);
      ui.renderHotbar();
      return;
    }
    const m = keymap[e.code];
    if (m) { input[m] = true; e.preventDefault(); }
  });

  document.addEventListener('keyup', (e) => {
    const m = keymap[e.code];
    if (m) input[m] = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!started || player.dead) return;
    if (!document.pointerLockElement) { requestLock(); return; }
    if (e.button === 0) input.mine = true;
    if (e.button === 2) input.place = true;
    if (e.button === 1) { // pick block
      const hit = player.raycast(5);
      if (hit) {
        player.hotbar[player.hotbarSlot] = hit.block;
        ui.renderHotbar();
      }
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mine = false;
    if (e.button === 2) input.place = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousemove', (e) => {
    if (!document.pointerLockElement) return;
    player.look(e.movementX, e.movementY);
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!document.pointerLockElement) return;
    player.scroll(e.deltaY > 0 ? 1 : -1);
    ui.renderHotbar();
  }, { passive: false });

  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && started && !player.dead && ui.el.inventory.classList.contains('hidden')) {
      // lost lock -> pause menu
      ui.showMenu();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveGame();
  });
  window.addEventListener('beforeunload', saveGame);
}

function requestLock() {
  canvas.requestPointerLock();
}

// ---------------------------------------------------------------- sky / lighting
function computeSky(time) {
  const ang = time * Math.PI * 2;
  const sunY = Math.sin(ang);
  const dayF = clamp((sunY + 0.08) / 0.3, 0, 1);
  const day = 0.25 + 0.75 * dayF;
  const night = [0.015, 0.025, 0.07];
  const dayCol = [0.47, 0.66, 0.95];
  const dusk = [0.95, 0.55, 0.32];
  let col = night.map((n, i) => n + (dayCol[i] - n) * dayF);
  const duskAmt = clamp(1 - Math.abs(sunY) / 0.22, 0, 1) * (sunY > -0.3 ? 1 : 0.35);
  col = col.map((c, i) => c + (dusk[i] - c) * duskAmt * 0.55);
  return { day, col, sunY };
}

// ---------------------------------------------------------------- loop
function loop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  fpsAcc += dt; fpsCount++;
  if (fpsAcc >= 0.5) { fps = Math.round(fpsCount / fpsAcc); fpsAcc = 0; fpsCount = 0; }

  const paused = !document.pointerLockElement && !player.dead;

  if (!paused) {
    // world streaming
    world.update(player.pos[0], player.pos[2], 6);
    world.prune(player.pos[0], player.pos[2]);
    meshDirtyChunks(6);

    // time
    world.time = (world.time + dt / DAY_LENGTH) % 1;

    // player
    if (!player.dead) player.update(dt, input);

    // mobs
    const sky = computeSky(world.time);
    mobs.update(dt, player.pos[0], player.pos[2], sky.day);

    // autosave
    autosaveTimer += dt;
    if (autosaveTimer > 30) { autosaveTimer = 0; saveGame(); }
  }

  // ---- render
  const sky = computeSky(world.time);
  const eye = [player.pos[0], player.pos[1] + 1.62 + Math.sin(player.bobPhase * 2) * 0.04, player.pos[2]];
  const dir = player.dir();
  const underwater = world.get(Math.floor(eye[0]), Math.floor(eye[1]), Math.floor(eye[2])) === WATER;

  let fogColor, fogNear, fogFar;
  if (underwater) {
    fogColor = [0.06, 0.2, 0.42]; fogNear = 2; fogFar = 28;
  } else {
    fogColor = sky.col; fogNear = 45; fogFar = RENDER_RADIUS * CHUNK_SIZE * 0.95;
  }

  const hit = player.raycast(5);
  const selection = hit ? {
    x: hit.x, y: hit.y, z: hit.z,
    progress: (player.mining && player.mining.x === hit.x && player.mining.y === hit.y && player.mining.z === hit.z)
      ? player.mining.progress : 0,
  } : null;

  renderer.draw({
    camera: { eye, dir },
    world,
    day: sky.day,
    glow: 0.15 + (1 - sky.day) * 1.1,
    fogColor, fogNear, fogFar,
    underwater,
    time: world.time,
    cloudY: 112,
    mobs: mobs.renderMobs(),
    selection,
    heldBlock: BLOCKS[player.hotbar[player.hotbarSlot]] ? { id: player.hotbar[player.hotbarSlot] } : null,
    swing: player.swing,
    bob: Math.sin(player.bobPhase * 2),
  });

  // ---- UI updates
  ui.updateVitals(sky.day, player.headInWater, underwater);
  if (player._lastHealth !== undefined && player.health < player._lastHealth) ui.hurtFlash();
  player._lastHealth = player.health;

  if (ui.debugOn) {
    ui.updateDebug([
      `FPS: ${fps}`,
      `XYZ: ${player.pos[0].toFixed(1)} ${player.pos[1].toFixed(1)} ${player.pos[2].toFixed(1)}`,
      `Chunk: ${Math.floor(player.pos[0] / 16)}, ${Math.floor(player.pos[2] / 16)}`,
      `Biome: ${world.biomeAt(Math.floor(player.pos[0]), Math.floor(player.pos[2]))}`,
      `Time: ${(world.time * 24).toFixed(1)}h  Day: ${(sky.day * 100).toFixed(0)}%`,
      `Chunks: ${world.chunks.size}  Mobs: ${mobs.mobs.length}`,
      `Health: ${player.health.toFixed(0)}  Air: ${player.air.toFixed(0)}`,
    ].join('\n'));
  }

  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- boot
function boot() {
  try {
    renderer = new Renderer(canvas);
  } catch (e) {
    document.getElementById('menu').innerHTML =
      '<h1>WebGL2 required</h1><p>' + e.message + '</p>';
    return;
  }
  const save = loadSave();
  const seedInput = document.getElementById('seed-input');
  if (save) {
    seedInput.value = save.seed;
    document.getElementById('menu-sub').textContent = 'A saved world was found. Press Play to continue.';
    document.getElementById('new-world-btn').textContent = 'Start a new world (erases save)';
  }

  const beginGame = (useSave) => {
    audio.init();
    audio.setVolume(parseFloat(document.getElementById('volume').value));
    let w;
    if (useSave && save) {
      w = createWorld(save.seed, save);
      player = new Player(w);
      player.pos = save.player.pos;
      player.yaw = save.player.yaw;
      player.pitch = save.player.pitch;
      player.health = save.player.health;
      player.hotbar = save.player.hotbar;
      player.hotbarSlot = save.player.slot || 0;
      if (save.player.spawn) player.spawn = save.player.spawn;
    } else {
      const seed = (parseInt(seedInput.value) || (Math.random() * 2147483647 | 0)) >>> 0;
      clearSave();
      w = createWorld(seed, null);
      player = new Player(w);
    }
    mobs = new MobManager(w);
    ui = new UI(player);
    ui.onRequestLock = requestLock;
    ui.hideMenu();
    ui.renderHotbar();
    setupInput();
    beginLoading(save);
  };

  document.getElementById('play-btn').addEventListener('click', () => {
    if (started) { ui.hideMenu(); requestLock(); return; }
    beginGame(true);
  });
  document.getElementById('new-world-btn').addEventListener('click', () => {
    clearSave();
    location.reload();
  });
  document.getElementById('respawn-btn').addEventListener('click', () => {
    player.respawn();
    ui.hideDeath();
    requestLock();
  });
  document.getElementById('volume').addEventListener('input', (e) => audio.setVolume(parseFloat(e.target.value)));

  // show death screen when player dies
  const checkDeath = () => {
    if (player && player.dead && ui.el.death.classList.contains('hidden')) {
      ui.showDeath();
    }
  };
  setInterval(checkDeath, 500);

  requestAnimationFrame(function idle(t) {
    // render an idle scene behind the menu? keep canvas cleared
    requestAnimationFrame(idle);
  });
}

boot();