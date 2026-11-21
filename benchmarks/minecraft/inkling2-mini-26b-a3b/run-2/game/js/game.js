// ------------------------------------------------------------------
// Game: state machine (title → playing → paused), main loop,
// interaction (break/place), HUD, persistence.
// ------------------------------------------------------------------
const Game = (function () {
  const DAY_DURATION = 240;      // seconds per full day cycle
  const BREAK_SECONDS = 0.32;    // hold time to break a block
  const RAY_MAX = 48;            // max interact distance (blocks)
  const SAVE_EVERY = 10;         // seconds between autosaves
  const FIRE_PLACE_AFTER = 0.32; // hold-to-place cadence (s)

  let state = 'title';           // 'title' | 'playing' | 'paused'
  let timeOfDay = 10;            // hours 0-24
  let lastAutosave = 0;
  let lastTick = 0;
  let fps = 0, fpsAccum = 0, fpsFrames = 0, fpsClock = 0;

  let holdStart = null;          // seconds held for breaking
  let placeHeldTime = 0;         // seconds held for placing
  let wasLocked = false;
  let suppressPause = false;
  let targeted = null;

  const $ = (id) => document.getElementById(id);

  const BLOCK_COLORS = {
    1: '#6ec24b', 2: '#8a6238', 3: '#8f8f8f', 4: '#7d7d7d', 5: '#9b4a30',
    6: '#e6d7a0', 7: '#8d8272', 8: '#6e4b28', 9: '#3b7230', 10: '#c39a5b',
    11: '#dff3ff', 13: '#585858', 14: '#e8e8e8', 15: '#cfeeff', 16: '#d6c084', 17: '#7b8f5a',
  };

  function canvasEl() { return Renderer.getRenderer().domElement; }
  function isTouchDevice() { return ('ontouchstart' in window) || navigator.maxTouchPoints > 0; }

  function lockPointer() {
    if (isTouchDevice()) return;
    const c = canvasEl();
    try {
      const p = c.requestPointerLock && c.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) {}
  }

  function init() {
    Renderer.init($('game-container'));
    Particles.init(Renderer.getScene());
    Inventory.renderHotbar();
    Inventory.renderGrid();

    World.load();
    const saved = World.getPlayer();
    if (saved && typeof saved.x === 'number') {
      Player.setSpawn(saved.x, saved.y, saved.z, saved.yaw || 0);
    } else {
      const spawn = World.makeSpawn();
      Player.setSpawn(spawn.x, spawn.y, spawn.z, 0);
    }
    timeOfDay = World.getTime() != null ? World.getTime() : 10;

    Input.init(canvasEl());
    Input.initTouch($('touch-controls'), canvasEl());
    Input.initVirtualButtons($('touch-controls'));

    bindUI();
    bindKeys();
    bindPointerLock();

    document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
    window.addEventListener('beforeunload', saveNow);

    requestAnimationFrame(loop);
  }

  function bindUI() {
    $('play-btn').addEventListener('click', startGame);
    $('new-world-btn').addEventListener('click', (e) => { e.stopPropagation(); newWorld(); });
    $('resume-btn').addEventListener('click', startGame);
    $('pause-new-world').addEventListener('click', newWorld);
    $('pause-quit').addEventListener('click', quitToTitle);
    const flyBtn = $('toggle-fly');
    if (flyBtn) flyBtn.addEventListener('click', toggleFly);

    $('inventory-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'inventory-overlay' || e.target.id === 'inventory-panel') toggleInventory();
    });

    window.addEventListener('hotbar', (e) => Inventory.selectSlot(e.detail));
    window.addEventListener('toggle-fly', () => toggleFly());

    const touchPause = $('touch-pause');
    if (touchPause) touchPause.addEventListener('click', () => {
      if (state === 'playing') pauseGame(); else startGame();
    });
  }

  function bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (state !== 'playing') {
        if (e.code === 'Escape' && state === 'paused') startGame();
        return;
      }
      if (e.code === 'KeyE' || e.code === 'KeyI') {
        toggleInventory(); e.preventDefault();
      } else if (e.code === 'KeyP') {
        pauseGame();
      } else if (e.code === 'KeyF') {
        toggleFly();
      } else if (e.code === 'Escape') {
        if (Inventory.isFullOpen()) toggleInventory();
        // when pointer locked, ESC is consumed by the browser
      }
      if (state === 'paused') { /* browser handles ESC lock-exit; pointerlockchange syncs */ }
    });
  }

  function bindPointerLock() {
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvasEl();
      Input.setLocked(locked);
      if (suppressPause) { wasLocked = locked; return; }
      if (state === 'playing' && !locked && wasLocked) {
        pauseGame();
      }
      wasLocked = locked;
    });
  }

  // ---- state transitions ----
  function startGame() {
    hideAllOverlays();
    state = 'playing';
    AudioSys.ensure();
    AudioSys.playToggle();
    lockPointer();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    $('pause-overlay').classList.add('open');
    if (document.pointerLockElement) document.exitPointerLock();
    // reset interact timers so no stale crack stays visible
    holdStart = null; placeHeldTime = 0;
    clearCrack();
  }

  function quitToTitle() {
    saveNow();
    state = 'title';
    hideAllOverlays();
    $('title-screen').classList.add('open');
    if (document.pointerLockElement) document.exitPointerLock();
    holdStart = null; placeHeldTime = 0;
    clearCrack();
  }

  function toggleInventory() {
    if (Inventory.isFullOpen()) {
      Inventory.setFullOpen(false);
      holdStart = null; placeHeldTime = 0;
      clearCrack();
      lockPointer();
    } else {
      Inventory.setFullOpen(true);
      if (document.pointerLockElement) {
        suppressPause = true;
        document.exitPointerLock();
        setTimeout(() => { suppressPause = false; }, 300);
      }
      holdStart = null; placeHeldTime = 0;
      clearCrack();
      AudioSys.playClick();
    }
  }

  function newWorld() {
    World.reset();
    const spawn = World.makeSpawn();
    Player.setSpawn(spawn.x, spawn.y, spawn.z, 0);
    Player.state.flying = false;
    timeOfDay = 10;
    Renderer.disposeAll();
    Renderer.ensure(Player.state.pos);
    Inventory.setFullOpen(false);
    hideAllOverlays();
    state = 'playing';
    AudioSys.ensure();
    AudioSys.playToggle();
    lockPointer();
    saveNow();
  }

  function toggleFly() {
    Player.state.flying = !Player.state.flying;
    AudioSys.ensure();
    AudioSys.playToggle();
    showToast(Player.state.flying ? '✈ Flying enabled' : 'Earth bound');
  }

  function hideAllOverlays() {
    $('title-screen').classList.remove('open');
    $('pause-overlay').classList.remove('open');
    $('inventory-overlay').classList.remove('open');
    $('toast').classList.remove('show');
  }

  function clearCrack() {
    const crack = $('crack');
    if (crack) { crack.classList.remove('active'); crack.style.background = 'none'; }
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 1600);
  }

  function saveNow() {
    const p = Player.state.pos;
    World.setPlayer({ x: p.x, y: p.y, z: p.z, yaw: Input.getYaw() });
    World.setTime(timeOfDay);
    World.save();
  }

  // ---- interactions ----
  function raycastFromCamera() {
    const eye = Player.getEye();
    const yaw = Input.getYaw(), pitch = Input.getPitch();
    const cp = Math.cos(pitch);
    const dir = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    return Raycast.trace(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, RAY_MAX);
  }

  function breakBlock(target) {
    const id = World.get(target.x, target.y, target.z);
    if (id === 0 || id === 12) return false;
    if (id === 13) { // bedrock unbreakable
      AudioSys.playHurt();
      showToast('Bedrock is unbreakable!');
      shakeCrack();
      return false;
    }
    AudioSys.playBreak();
    Particles.spawn(new THREE.Vector3(target.x + 0.5, target.y + 0.5, target.z + 0.5), BLOCK_COLORS[id] || '#888888', 14, 4.2);
    const changed = World.set(target.x, target.y, target.z, 0);
    if (changed) World.recordEdit(target.x, target.y, target.z, 0);
    Renderer.rebuildChunkAt(target.x, target.y, target.z, true);
    return true;
  }

  function placeBlock(target) {
    const nx = target.x + target.nx;
    const ny = target.y + target.ny;
    const nz = target.z + target.nz;
    if (ny < 0 || ny >= World.HEIGHT) return false;
    const id = Inventory.getSelectedBlock();
    if (id == null || id === 0 || id === 12) return false;
    if (World.get(nx, ny, nz) !== 0) return false;
    // don't overlap the player
    const p = Player.state.pos;
    const playerBox = { minX: p.x - 0.3, maxX: p.x + 0.3, minY: p.y, maxY: p.y + 1.8, minZ: p.z - 0.3, maxZ: p.z + 0.3 };
    const blockBox = { minX: nx, maxX: nx + 1, minY: ny, maxY: ny + 1, minZ: nz, maxZ: nz + 1 };
    const overlaps = blockBox.minX < playerBox.maxX && blockBox.maxX > playerBox.minX &&
                     blockBox.minY < playerBox.maxY && blockBox.maxY > playerBox.minY &&
                     blockBox.minZ < playerBox.maxZ && blockBox.maxZ > playerBox.minZ;
    if (overlaps) return false;

    AudioSys.playPlace();
    Particles.spawn(new THREE.Vector3(nx + 0.5, ny + 0.5, nz + 0.5), BLOCK_COLORS[id] || '#888888', 10, 3.2);
    const changed = World.set(nx, ny, nz, id);
    if (changed) World.recordEdit(nx, ny, nz, id);
    Renderer.rebuildChunkAt(nx, ny, nz, true);
    return true;
  }

  function shakeCrack() {
    const crack = $('crack');
    if (!crack) return;
    crack.classList.add('shake');
    setTimeout(() => crack.classList.remove('shake'), 260);
  }

  function applyCrack(progress) {
    const crack = $('crack');
    if (!crack) return;
    if (progress <= 0) { clearCrack(); return; }
    crack.classList.add('active');
    crack.style.background = `conic-gradient(rgba(255,255,255,0.95) ${progress * 360}deg, rgba(255,255,255,0.12) 0deg)`;
  }

  // ---- main loop ----
  function loop(now) {
    requestAnimationFrame(loop);
    if (!lastTick) lastTick = now;
    let dt = (now - lastTick) / 1000;
    lastTick = now;
    if (dt > 0.05) dt = 0.05;          // clamp
    if (dt <= 0) return;

    fpsAccum += dt; fpsFrames++;
    fpsClock += dt;
    if (fpsClock >= 0.5) { fps = Math.round(fpsFrames / fpsAccum); fpsAccum = 0; fpsFrames = 0; fpsClock = 0; }

    // touch look deltas (works in title/playing/paused)
    const ld = Input.getLookDelta();
    if (ld.dx || ld.dy) {
      const lim = Math.PI / 2 - 0.01;
      Input.setYaw(Input.getYaw() - ld.dx * 0.0042);
      Input.setPitch(Math.max(-lim, Math.min(lim, Input.getPitch() - ld.dy * 0.0042)));
    }

    if (state === 'playing' && !Inventory.isFullOpen()) {
      // wheel → hotbar selection
      const wheel = Input.consumeWheel();
      if (wheel !== 0) {
        const slots = 9;
        const dir = wheel > 0 ? 1 : -1;
        const n = Math.max(1, Math.floor(Math.abs(wheel) / 40));
        for (let i = 0; i < n; i++) {
          const cur = Inventory.getSelectedSlot();
          Inventory.selectSlot((cur + dir + slots) % slots);
        }
      }

      // time of day
      timeOfDay = (timeOfDay + dt * (24 / DAY_DURATION)) % 24;
      World.setTime(timeOfDay);

      // physics
      Player.update(dt, Input.getKeys());

      // aim
      targeted = raycastFromCamera();
      const mouse = Input.getMouse();
      const leftHeld = mouse.left || Input.isTouchBreak();
      const rightHeld = mouse.right || Input.isTouchPlace();

      // break (hold)
      if (leftHeld && targeted) {
        if (holdStart == null) holdStart = 0;
        holdStart += dt;
        const progress = Math.min(1, holdStart / BREAK_SECONDS);
        applyCrack(progress);
        if (progress >= 1) {
          breakBlock(targeted);
          holdStart = null;
          clearCrack();
        }
      } else {
        if (holdStart != null) clearCrack();
        holdStart = null;
      }

      // place (hold with cadence)
      if (rightHeld && targeted) {
        placeHeldTime += dt;
        if (placeHeldTime >= FIRE_PLACE_AFTER) {
          placeBlock(targeted);
          placeHeldTime = 0;
        }
      } else {
        placeHeldTime = 0.25; // fire quickly on a quick tap
      }
      // consume touch place edges so it fires once per tap
      if (Input.isTouchPlace()) Input.setTouchPlace(false);

      // autosave
      lastAutosave += dt;
      if (lastAutosave >= SAVE_EVERY) { saveNow(); lastAutosave = 0; }

      updateHUD();
    } else {
      // not playing or inventory open: world stays frozen
      updateHUD();
    }

    // camera
    const cam = Renderer.getCamera();
    cam.rotation.order = 'YXZ';
    cam.rotation.y = Input.getYaw();
    cam.rotation.x = Input.getPitch();
    const foot = Player.state.pos;
    cam.position.set(foot.x, foot.y + 1.62, foot.z);

    Renderer.ensure(cam.position);
    Renderer.render(cam.position, timeOfDay, dt);
    Particles.update(dt);
  }

  function updateHUD() {
    const el = $('clock');
    if (el) el.textContent = formatTime(timeOfDay);
    const el2 = $('coords');
    if (el2) {
      const p = Player.state.pos;
      el2.textContent = `x ${Math.floor(p.x)}  y ${Math.floor(p.y)}  z ${Math.floor(p.z)}`;
    }
    const el3 = $('fps');
    if (el3) el3.textContent = `${fps} fps`;
  }

  function formatTime(h) {
    const hh = Math.floor(h) % 24;
    const mm = Math.floor((h % 1) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  return { init, pauseGame, startGame, newWorld, quitToTitle, toggleFly, toggleInventory, showToast, getState: () => state };
})();

if (typeof window !== 'undefined') {
  window.addEventListener('load', () => Game.init());
}
