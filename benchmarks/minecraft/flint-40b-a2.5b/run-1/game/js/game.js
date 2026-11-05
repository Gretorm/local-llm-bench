// MineClone - core game: renderer, input, player physics, raycasting, game loop.

(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const crosshairEl = document.getElementById("crosshair");
  const hotbarEl = document.getElementById("hotbar");
  const overlayEl = document.getElementById("overlay");
  const overlayHintEl = document.getElementById("overlay-hint");

  // ---------- Renderer / scene / camera ----------
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.useLegacyLights = true;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x87b5e0, 16, 60);
  scene.background = new THREE.Color(0x87b5e0);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);

  const hemi = new THREE.HemisphereLight(0x87b5e0, 0x7a5230, 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  scene.add(sun);
  const moon = new THREE.DirectionalLight(0x9db8ff, 0.0);
  scene.add(moon);

  // ---------- World ----------
  const seedParam = new URLSearchParams(window.location.hash.slice(1));
  const seed = seedParam.get("seed") ? parseInt(seedParam.get("seed")) : Math.floor(Math.random() * 2147483647);
  const world = new World(seed);
  world.scene = scene;

  const playerStartY = terrainHeight(0, 0, seed) + 2;
  const player = {
    pos: new THREE.Vector3(0, playerStartY, 0),
    vel: new THREE.Vector3(0, 0, 0),
    onGround: true,
    yaw: Math.PI,
    pitch: 0,
    flying: false,
    flySpeed: 9,
    walkSpeed: 4.3,
    sprintSpeed: 6.4,
    height: 1.8,
    eyeHeight: 1.62,
    hw: 0.3,
    keys: {}
  };

  // ---------- Player physics ----------
  const GRAVITY = 30;
  const JUMP_VELOCITY = 8.8;

  function yawForward() { return new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); }
  function yawRight() { return new THREE.Vector3(-Math.cos(player.yaw), 0, Math.sin(player.yaw)); }

  function overlaps(pos) {
    const minX = pos.x - player.hw, maxX = pos.x + player.hw;
    const minY = pos.y, maxY = pos.y + player.height;
    const minZ = pos.z - player.hw, maxZ = pos.z + player.hw;
    const x0 = Math.floor(minX), x1 = Math.floor(maxX - 1e-4);
    const y0 = Math.floor(minY), y1 = Math.floor(maxY - 1e-4);
    const z0 = Math.floor(minZ), z1 = Math.floor(maxZ - 1e-4);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          if (world.getBlock(x, y, z) !== BLOCK.AIR) return true;
        }
      }
    }
    return false;
  }

  function stepPhysics(dt) {
    const vel = player.vel;
    const pos = player.pos;
    const flying = player.flying;

    if (flying) {
      if (player.keys["Space"]) vel.y = player.flySpeed;
      else if (player.keys["ShiftLeft"] || player.keys["ShiftRight"]) vel.y = -player.flySpeed;
      else vel.y = 0;
    } else {
      vel.y -= GRAVITY * dt;
    }

    const speed = flying ? player.flySpeed : player.walkSpeed;
    const moveSpeed = (player.keys["ControlLeft"] || player.keys["ControlRight"]) ? player.sprintSpeed : speed;

    const fwd = yawForward();
    const right = yawRight();
    const fwdX = (player.keys["KeyW"] ? 1 : 0) - (player.keys["KeyS"] ? 1 : 0);
    const fwdZ = (player.keys["KeyW"] ? 1 : 0) - (player.keys["KeyS"] ? 1 : 0);
    const rightX = (player.keys["KeyD"] ? 1 : 0) - (player.keys["KeyA"] ? 1 : 0);
    const rightZ = (player.keys["KeyD"] ? 1 : 0) - (player.keys["KeyA"] ? 1 : 0);
    const wx = fwdX * fwd.x + rightX * right.x;
    const wz = fwdX * fwd.z + rightX * right.z;
    const len = Math.sqrt(wx * wx + wz * wz);
    const wishX = len > 0.0001 ? (wx / len) * moveSpeed : 0;
    const wishZ = len > 0.0001 ? (wz / len) * moveSpeed : 0;

    const prevOnGround = player.onGround;
    if (wishX !== 0) {
      const prev = pos.x;
      pos.x += wishX * dt;
      if (overlaps(pos)) { pos.x = prev; vel.x = 0; }
    }
    if (wishZ !== 0) {
      const prev = pos.z;
      pos.z += wishZ * dt;
      if (overlaps(pos)) { pos.z = prev; vel.z = 0; }
    }
    const prevY = pos.y;
    pos.y += vel.y * dt;
    if (pos.y < 0) { pos.y = 0; vel.y = 0; player.onGround = true; }
    else if (overlaps(pos)) { pos.y = prevY; vel.y = 0; player.onGround = true; }

    if (!flying && player.keys["Space"] && player.onGround && vel.y === 0) {
      vel.y = JUMP_VELOCITY;
      player.onGround = false;
      playSound("jump");
    }
    if (player.onGround && !prevOnGround) { playSound("land"); }
  }

  // ---------- Input ----------
  const hotbar = HOTBAR.slice();
  let selectedSlot = 0;
  let muted = false;
  let flyingTogglePending = false;
  let lastSpaceTap = 0;

  function setKey(code, value) { player.keys[code] = value; }

  window.addEventListener("keydown", function (e) {
    if (e.code === "Space") {
      const now = performance.now();
      if (now - lastSpaceTap < 300) { player.flying = !player.flying; lastSpaceTap = 0; }
      else { lastSpaceTap = now; }
      e.preventDefault();
    }
    if (e.code === "KeyM") { muted = !muted; }
    if (e.code.indexOf("Digit") === 4) {
      const idx = parseInt(e.code.charAt(5), 10) - 1;
      if (idx >= 0 && idx < hotbar.length) { selectedSlot = idx; updateHotbarUI(); }
    }
    if (e.code === "KeyF") { player.flying = !player.flying; }
    setKey(e.code, true);
  });
  window.addEventListener("keyup", function (e) { setKey(e.code, false); });

  window.addEventListener("mousemove", function (e) {
    if (document.pointerLockElement === canvas) {
      player.yaw -= e.movementX * 0.0026;
      player.pitch -= e.movementY * 0.0026;
      player.pitch = Math.max(-1.55, Math.min(1.55, player.pitch));
    }
  });

  canvas.addEventListener("mousedown", function (e) {
    if (document.pointerLockElement !== canvas) return;
    e.preventDefault();
    const hit = raycastVoxel();
    if (e.button === 0 && hit) {
      world.setBlock(hit.x, hit.y, hit.z, BLOCK.AIR);
      playSound("break");
    } else if (e.button === 2 && hit) {
      const tx = hit.x + hit.normal.x;
      const ty = hit.y + hit.normal.y;
      const tz = hit.z + hit.normal.z;
      world.setBlock(tx, ty, tz, hotbar[selectedSlot]);
      playSound("place");
    }
  });

  window.addEventListener("wheel", function (e) {
    if (e.deltaY > 0) { selectedSlot = (selectedSlot + 1) % hotbar.length; }
    else { selectedSlot = (selectedSlot - 1 + hotbar.length) % hotbar.length; }
    updateHotbarUI();
  });

  document.addEventListener("pointerlockchange", function () {
    const locked = document.pointerLockElement === canvas;
    crosshairEl.style.display = locked ? "block" : "none";
    overlayEl.style.display = locked ? "none" : "flex";
  });

  overlayEl.addEventListener("click", function () { try { canvas.requestPointerLock(); } catch (err) {} });

  // ---------- Hotbar UI ----------
  const slotCanvases = [];
  for (let i = 0; i < hotbar.length; i++) {
    const slot = document.querySelector('.slot[data-index="' + i + '"]');
    const cv = document.createElement("canvas");
    cv.width = 32; cv.height = 32;
    slot.appendChild(cv);
    slotCanvases.push(cv);
  }

  function updateHotbarUI() {
    for (let i = 0; i < slotCanvases.length; i++) {
      const slotEl = document.querySelector('.slot[data-index="' + i + '"]');
      slotEl.classList.toggle("selected", i === selectedSlot);
      const cv = slotCanvases[i];
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#222";
      ctx.fillRect(0, 0, 32, 32);
      const tex = getHotbarTexture(hotbar[i]);
      ctx.drawImage(tex.image, 4, 4, 24, 24);
    }
  }
  updateHotbarUI();

  // ---------- Sounds ----------
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    if (audioCtx.state === "suspended") { audioCtx.resume(); }
    return audioCtx;
  }
  function playSound(name) {
    if (muted) return;
    let ctx;
    try { ctx = ensureAudio(); } catch (e) { return; }
    if (name === "break") {
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 400;
      const g = ctx.createGain(); g.gain.value = 0.35;
      src.connect(f); f.connect(g); g.connect(ctx.destination); src.start();
    } else if (name === "place") {
      const o = ctx.createOscillator(); o.type = "square";
      o.frequency.setValueAtTime(220, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.07);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.09);
    } else if (name === "jump") {
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(280, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + 0.16);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.22);
    } else if (name === "land") {
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(160, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.14);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.3, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.18);
    }
  }

  // ---------- Voxel raycast ----------
  function raycastVoxel() {
    const origin = camera.position.clone();
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.normalize();
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = dir.x > 0.0001 ? 1 : (dir.x < -0.0001 ? -1 : 0);
    const stepY = dir.y > 0.0001 ? 1 : (dir.y < -0.0001 ? -1 : 0);
    const stepZ = dir.z > 0.0001 ? 1 : (dir.z < -0.0001 ? -1 : 0);
    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tMaxX = stepX > 0 ? (x + 1 - origin.x) / dir.x : (stepX < 0 ? (x - origin.x) / dir.x : Infinity);
    let tMaxY = stepY > 0 ? (y + 1 - origin.y) / dir.y : (stepY < 0 ? (y - origin.y) / dir.y : Infinity);
    let tMaxZ = stepZ > 0 ? (z + 1 - origin.z) / dir.z : (stepZ < 0 ? (z - origin.z) / dir.z : Infinity);
    let nx = 0, ny = 0, nz = 0;
    let hit = null;
    for (let i = 0; i < 200; i++) {
      const b = world.getBlock(x, y, z);
      if (b !== BLOCK.AIR) { hit = { x: x, y: y, z: z, b: b, normal: { x: nx, y: ny, z: nz } }; break; }
      let tmin = Infinity, axis = -1;
      if (tMaxX < tmin) { tmin = tMaxX; axis = 0; }
      if (tMaxY < tmin) { tmin = tMaxY; axis = 1; }
      if (tMaxZ < tmin) { tmin = tMaxZ; axis = 2; }
      if (axis === -1) break;
      if (axis === 0) { x += stepX; tMaxX += tDeltaX; nx = stepX; ny = 0; nz = 0; }
      else if (axis === 1) { y += stepY; tMaxY += tDeltaY; nx = 0; ny = stepY; nz = 0; }
      else { z += stepZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = stepZ; }
    }
    return hit;
  }

  // ---------- Lighting / sky ----------
  let sunAngle = 0;

  function updateSky(time) {
    sunAngle = (time / 180.0) * Math.PI * 2;
    const elev = Math.sin(sunAngle);
    const t = (elev + 0.2) / 0.8;
    const dayF = Math.max(0, Math.min(1, t * t * (3 - 2 * t)));
    const daySky = new THREE.Color(0x87b5e0);
    const nightSky = new THREE.Color(0x0b1026);
    const skyColor = daySky.clone().lerp(nightSky, 1 - dayF);
    scene.background = skyColor;
    scene.fog.color = skyColor;
    hemi.color = skyColor;
    hemi.intensity = 0.55 + 0.25 * dayF;
    sun.intensity = Math.max(0.05, Math.cos(elev));
    sun.color = new THREE.Color(0xfff2d8).lerp(new THREE.Color(0xffc98a), 1 - dayF);
    sun.position.set(Math.cos(sunAngle) * 120, Math.sin(sunAngle) * 120, 0);
    sun.target.position.set(0, 0, 0);
    moon.intensity = dayF < 0.15 ? 0.35 : 0;
    moon.position.set(-Math.cos(sunAngle) * 120, -Math.sin(sunAngle) * 120, 0);
    moon.target.position.set(0, 0, 0);
  }

  // ---------- Resize ----------
  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------- Game loop ----------
  const clock = new THREE.Clock();
  let gameTime = 0;

  function syncChunks() {
    const px = player.pos.x, pz = player.pos.z;
    const pcx = Math.floor(px / CHUNK_SIZE), pcz = Math.floor(pz / CHUNK_SIZE);
    for (const key of Array.from(world.dirty)) {
      const comma = key.indexOf(",");
      const cx = parseInt(key.substring(0, comma), 10);
      const cz = parseInt(key.substring(comma + 1), 10);
      if (Math.abs(cx - pcx) <= RENDER_DISTANCE + 1 && Math.abs(cz - pcz) <= RENDER_DISTANCE + 1) {
        const meshes = world.rebuildChunk(cx, cz);
        for (let i = 0; i < meshes.length; i++) { scene.add(meshes[i]); }
      }
    }
    world.dirty.clear();
    const keys = Array.from(world.chunkMeshes.keys());
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const comma = key.indexOf(",");
      const cx = parseInt(key.substring(0, comma), 10);
      const cz = parseInt(key.substring(comma + 1), 10);
      if (Math.abs(cx - pcx) > RENDER_DISTANCE + 2 || Math.abs(cz - pcz) > RENDER_DISTANCE + 2) {
        const meshes = world.chunkMeshes.get(key);
        if (meshes) {
          for (let j = 0; j < meshes.length; j++) { scene.remove(meshes[j]); meshes[j].geometry.dispose(); }
          world.chunkMeshes.delete(key);
        }
      }
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    gameTime += dt;
    updateSky(gameTime);
    stepPhysics(dt);
    syncChunks();
    camera.position.set(player.pos.x, player.pos.y + player.eyeHeight, player.pos.z);
    camera.rotation.order = "YXZ";
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    renderer.render(scene, camera);
  }
  animate();

  const spawnMeshes = world.rebuildChunk(0, 0);
  for (let i = 0; i < spawnMeshes.length; i++) { scene.add(spawnMeshes[i]); }

  try { canvas.requestPointerLock(); } catch (err) {}

  // debug/testing handle
  window.__game = { renderer: renderer, scene: scene, camera: camera, world: world, player: player };

})();
