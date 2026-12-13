/* MineJS main: three.js setup, game loop, sky, interaction, UI, saves. */
(function () {
  'use strict';

  const B = window.Blocks;
  const SAVE_KEY = 'minejs_save_v1';
  const RENDER_DIST = 6;     // chunks
  const DAY_LENGTH = 600;    // seconds per day/night cycle
  const PLAYER_HALF = 0.3;

  let scene, camera, renderer;
  let world, player;
  let solidMat, waterMat;
  let skyGroup, sunMesh, moonMesh, stars;
  let state = 'menu';        // menu | loading | paused | playing
  let dayT = 0.3;            // 0..1, 0.25 = sunrise, 0.5 = noon
  let dayElapsed = 0;
  let keys = {};
  let mouse0 = false, mouse2 = false;
  let hotbar = [1, 2, 3, 8, 6, 7, 9, 10, 18];
  let selected = 0;
  let breakTarget = null, breakProgress = 0, breakKey = '';
  let debugOn = false;
  let fps = 60;
  let lastTime = 0;
  let saveTimer = 0;
  let itemNameTimer = 0;
  let pendingSave = null;
  let loadProgressEl, loadBarEl;

  const $ = (id) => document.getElementById(id);

  // --- seed / save helpers --------------------------------------------------

  function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
  }

  function readSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveGame() {
    if (!world || !player || state === 'menu') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        seed: world.seed,
        edits: world.serialize(),
        player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, fly: player.fly },
        time: dayT,
        hotbar, selected,
      }));
    } catch (e) { /* storage full/blocked */ }
  }

  // --- three.js setup ---------------------------------------------------------

  function initThree() {
    renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    $('game').appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6b9cff);
    scene.fog = new THREE.Fog(0x6b9cff, 30, RENDER_DIST * 16 - 10);

    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 700);
    camera.rotation.order = 'YXZ';

    solidMat = new THREE.MeshBasicMaterial({
      map: Textures.texture, vertexColors: true,
      alphaTest: 0.5, side: THREE.DoubleSide,
    });
    waterMat = new THREE.MeshBasicMaterial({
      map: Textures.texture, vertexColors: true,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });

    // sky objects (follow the camera)
    skyGroup = new THREE.Group();
    scene.add(skyGroup);

    sunMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false, side: THREE.DoubleSide }));
    skyGroup.add(sunMesh);

    moonMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshBasicMaterial({ color: 0xdfe6ff, fog: false, side: THREE.DoubleSide }));
    skyGroup.add(moonMesh);

    const starPos = [];
    const rnd = Noise.mulberry32(42);
    for (let i = 0; i < 500; i++) {
      const t = rnd() * Math.PI * 2, p = Math.acos(rnd() * 2 - 1);
      const r = 400;
      starPos.push(r * Math.sin(p) * Math.cos(t), Math.abs(r * Math.cos(p)) - 40, r * Math.sin(p) * Math.sin(t));
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0,
    }));
    skyGroup.add(stars);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // block highlight outline
  let highlight;
  function initHighlight() {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002));
    highlight = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.6 }));
    highlight.visible = false;
    scene.add(highlight);
  }

  // --- world / player start ----------------------------------------------------

  function findSpawn() {
    for (let r = 0; r < 160; r += 4) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const x = Math.round(Math.cos(ang) * r), z = Math.round(Math.sin(ang) * r);
        const h = world.heightAt(x, z);
        if (h > World.SEA + 1 && h < World.H - 12 && world.biomeAt(x, z) !== 'desert') {
          return new THREE.Vector3(x + 0.5, h + 1, z + 0.5);
        }
      }
    }
    return new THREE.Vector3(0.5, world.heightAt(0, 0) + 1, 0.5);
  }

  function startGame(seed, save) {
    world = new World(scene, solidMat, waterMat, seed);
    player = new Player(world);
    player.onStep = (m) => AudioSys.step(m);
    player.onSplash = () => AudioSys.splash();

    if (save) {
      world.loadEdits(save.edits || []);
      const p = save.player;
      player.pos.set(p.x, p.y, p.z);
      player.yaw = p.yaw || 0;
      player.pitch = p.pitch || 0;
      player.fly = !!p.fly;
      dayT = typeof save.time === 'number' ? save.time : 0.3;
      if (Array.isArray(save.hotbar) && save.hotbar.length === 9) hotbar = save.hotbar;
      if (typeof save.selected === 'number') selected = save.selected;
      // make sure the chunk the player is in exists
      const pcx = Math.floor(player.pos.x / 16), pcz = Math.floor(player.pos.z / 16);
      if (!world.getChunk(pcx, pcz)) world.generateChunk(pcx, pcz);
    } else {
      player.pos.copy(findSpawn());
      player.yaw = Math.PI * 0.25;
    }

    buildHotbarUI();
    buildInventoryUI();
    state = 'loading';
    hideOverlay('menu');
    showOverlay('loading');
    loadBarEl.style.width = '0%';
  }

  function loadingStep() {
    // generate & mesh the chunks around the player (disc of radius 2)
    world.update(player.pos.x, player.pos.z, 2, 30);
    let meshed = 0, total = 0;
    const pcx = Math.floor(player.pos.x / 16), pcz = Math.floor(player.pos.z / 16);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dz * dz > 4) continue;
        total++;
        const ch = world.getChunk(pcx + dx, pcz + dz);
        if (ch && ch.meshed) meshed++;
      }
    }
    loadBarEl.style.width = Math.round(100 * meshed / total) + '%';
    if (meshed === total) {
      // settle the player on the ground
      player.pos.y = Math.max(player.pos.y, world.heightAt(Math.floor(player.pos.x), Math.floor(player.pos.z)) + 1);
      hideOverlay('loading');
      state = 'paused';
      showPause('Click to play');
    }
  }

  // --- UI ----------------------------------------------------------------------

  function buildHotbarUI() {
    const bar = $('hotbar');
    bar.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const img = document.createElement('img');
      img.alt = '';
      slot.appendChild(img);
      slot.addEventListener('click', () => { selectSlot(i); });
      bar.appendChild(slot);
    }
    refreshHotbar();
  }

  function refreshHotbar() {
    const slots = $('hotbar').children;
    for (let i = 0; i < 9; i++) {
      const id = hotbar[i];
      const img = slots[i].firstChild;
      img.src = Textures.tileIcon(B.BLOCKS[id].tiles.side, 4);
      img.title = B.BLOCKS[id].name;
      slots[i].classList.toggle('selected', i === selected);
    }
  }

  function selectSlot(i) {
    selected = ((i % 9) + 9) % 9;
    refreshHotbar();
    const nameEl = $('itemName');
    nameEl.textContent = B.BLOCKS[hotbar[selected]].name;
    nameEl.style.opacity = 1;
    itemNameTimer = 1.6;
    AudioSys.click();
  }

  function buildInventoryUI() {
    const grid = $('invGrid');
    grid.innerHTML = '';
    for (const id of B.PLACEABLE) {
      const cell = document.createElement('div');
      cell.className = 'invCell';
      cell.title = B.BLOCKS[id].name;
      const img = document.createElement('img');
      img.src = Textures.tileIcon(B.BLOCKS[id].tiles.side, 4);
      img.alt = B.BLOCKS[id].name;
      cell.appendChild(img);
      cell.addEventListener('click', () => {
        hotbar[selected] = id;
        refreshHotbar();
        closeInventory(true);
      });
      grid.appendChild(cell);
    }
  }

  function openInventory() {
    if (state !== 'playing') return;
    state = 'inventory';
    showOverlay('inventory');
    document.exitPointerLock();
  }

  function closeInventory(relock) {
    hideOverlay('inventory');
    state = 'playing';
    if (relock) requestLock();
    else showPause('Click to resume');
  }

  function showOverlay(id, text) {
    const el = $(id);
    el.classList.remove('hidden');
    el.style.display = 'flex';
    if (text) $(id + 'Text') && ($(id + 'Text').textContent = text);
  }
  function hideOverlay(id) {
    const el = $(id);
    el.style.display = 'none';
    el.classList.add('hidden');
  }

  function showPause(text) {
    $('pauseText').textContent = text;
    showOverlay('pause');
  }

  function requestLock() {
    const el = renderer.domElement;
    try {
      const p = el.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }

  // --- raycast (Amanatides & Woo DDA) ------------------------------------------

  const rayResult = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, id: 0 };

  function raycast(maxDist) {
    const origin = camera.position;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);

    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : -1, stepY = dir.y > 0 ? 1 : -1, stepZ = dir.z > 0 ? 1 : -1;
    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tMaxX = dir.x !== 0 ? ((dir.x > 0 ? (x + 1 - origin.x) : (origin.x - x)) * tDeltaX) : Infinity;
    let tMaxY = dir.y !== 0 ? ((dir.y > 0 ? (y + 1 - origin.y) : (origin.y - y)) * tDeltaY) : Infinity;
    let tMaxZ = dir.z !== 0 ? ((dir.z > 0 ? (z + 1 - origin.z) : (origin.z - z)) * tDeltaZ) : Infinity;

    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < 200; i++) {
      const id = world.getBlock(x, y, z);
      if (id !== 0 && id !== 5) {
        rayResult.x = x; rayResult.y = y; rayResult.z = z;
        rayResult.nx = nx; rayResult.ny = ny; rayResult.nz = nz;
        rayResult.id = id;
        return rayResult;
      }
      if (tMaxX < tMaxY) {
        if (tMaxX > maxDist) break;
        x += stepX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        if (tMaxY > maxDist) break;
        y += stepY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        if (tMaxZ > maxDist) break;
        z += stepZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
    }
    return null;
  }

  function boxIntersectsPlayer(x, y, z) {
    const p = player.pos;
    return x < p.x + PLAYER_HALF && x + 1 > p.x - PLAYER_HALF &&
           y < p.y + 1.8 && y + 1 > p.y &&
           z < p.z + PLAYER_HALF && z + 1 > p.z - PLAYER_HALF;
  }

  function materialOfBlock(id) {
    switch (id) {
      case 1: case 7: case 16: case 20: case 21: case 22: return 'grass';
      case 2: case 17: return 'gravel';
      case 3: case 10: case 11: case 12: case 13: case 14: case 15: case 18: return 'stone';
      case 4: return 'sand';
      case 6: case 8: return 'wood';
      default: return 'grass';
    }
  }

  // --- interaction ---------------------------------------------------------------

  function tryBreak(dt) {
    const target = raycast(5);
    if (!target) { breakTarget = null; breakProgress = 0; return; }
    breakTarget = target;

    const def = B.BLOCKS[target.id];
    if (def.hardness < 0) { setBreakRing(0); return; } // unbreakable

    const key = target.x + ',' + target.y + ',' + target.z;
    if (key !== breakKey) { breakKey = key; breakProgress = 0; }

    if (def.hardness === 0) {
      doBreak(target);
      return;
    }
    breakProgress += dt / def.hardness;
    setBreakRing(Math.min(1, breakProgress));
    if (breakProgress >= 1) doBreak(target);
  }

  function doBreak(target) {
    world.setBlock(target.x, target.y, target.z, 0);
    AudioSys.breakBlock(materialOfBlock(target.id));
    breakProgress = 0;
    breakKey = '';
    setBreakRing(0);
  }

  function setBreakRing(p) {
    const el = $('breakRing');
    if (p <= 0) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.background = 'conic-gradient(rgba(255,255,255,0.85) ' + (p * 360) + 'deg, rgba(255,255,255,0.12) 0deg)';
  }

  function tryPlace() {
    const target = raycast(5);
    if (!target) return;
    const x = target.x + target.nx, y = target.y + target.ny, z = target.z + target.nz;
    const existing = world.getBlock(x, y, z);
    if (existing !== 0 && existing !== 5) return;
    const id = hotbar[selected];
    if (B.BLOCKS[id].solid && boxIntersectsPlayer(x, y, z)) return;
    if (world.setBlock(x, y, z, id)) {
      AudioSys.place(materialOfBlock(id));
    }
  }

  function pickBlock() {
    const target = raycast(5);
    if (!target) return;
    if (B.PLACEABLE.includes(target.id)) {
      hotbar[selected] = target.id;
      refreshHotbar();
      selectSlot(selected);
    }
  }

  // --- sky ------------------------------------------------------------------------

  const skyDay = new THREE.Color(0.42, 0.62, 0.95);
  const skyNight = new THREE.Color(0.012, 0.018, 0.05);
  const skyDusk = new THREE.Color(0.85, 0.45, 0.25);
  const tintDay = new THREE.Color(1, 1, 1);
  const tintNight = new THREE.Color(0.16, 0.19, 0.34);
  const tmpColor = new THREE.Color();
  const underwaterFog = new THREE.Color(0.07, 0.16, 0.42);

  function updateSky(dt) {
    dayElapsed += dt;
    dayT = (dayT + dt / DAY_LENGTH) % 1;

    const theta = (dayT - 0.25) * Math.PI * 2;
    const sinA = Math.sin(theta);
    // daylight: smooth transition around sunrise/sunset
    let daylight = (sinA + 0.15) / 0.4;
    daylight = Math.max(0, Math.min(1, daylight));
    daylight = daylight * daylight * (3 - 2 * daylight); // smoothstep
    const night = 1 - daylight;

    // sky color
    tmpColor.copy(skyNight).lerp(skyDay, daylight);
    const duskFactor = Math.max(0, 1 - Math.abs(sinA) * 5) * (sinA > -0.25 ? 1 : 0);
    tmpColor.lerp(skyDusk, duskFactor * 0.55);

    const camBlock = world.getBlock(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
    const underWater = camBlock === 5;

    if (underWater) {
      scene.background.copy(underwaterFog);
      scene.fog.color.copy(underwaterFog);
      scene.fog.near = 0;
      scene.fog.far = 26;
      $('waterOverlay').style.display = 'block';
    } else {
      scene.background.copy(tmpColor);
      scene.fog.color.copy(tmpColor);
      scene.fog.near = 40;
      scene.fog.far = RENDER_DIST * 16 - 10;
      $('waterOverlay').style.display = 'none';
    }

    // world tint (day/night)
    tmpColor.copy(tintNight).lerp(tintDay, daylight);
    solidMat.color.copy(tmpColor);
    waterMat.color.copy(tmpColor);

    // sun & moon
    const sunDir = new THREE.Vector3(Math.cos(theta), sinA, 0.25).normalize();
    sunMesh.position.copy(sunDir).multiplyScalar(340);
    moonMesh.position.copy(sunDir).multiplyScalar(-340);
    sunMesh.quaternion.copy(camera.quaternion);
    moonMesh.quaternion.copy(camera.quaternion);
    sunMesh.visible = !underWater;
    moonMesh.visible = !underWater;
    stars.material.opacity = night * (underWater ? 0 : 0.9);

    skyGroup.position.copy(camera.position);
  }

  // --- debug -------------------------------------------------------------------------

  function updateDebug() {
    if (!debugOn) { $('debug').style.display = 'none'; return; }
    $('debug').style.display = 'block';
    const p = player.pos;
    const hours = ((dayT - 0.25) * 24 + 6 + 24) % 24;
    const hh = String(Math.floor(hours)).padStart(2, '0');
    const mm = String(Math.floor((hours % 1) * 60)).padStart(2, '0');
    let chunks = 0;
    for (const ch of world.chunks.values()) if (ch.meshed) chunks++;
    $('debug').innerHTML =
      'MineJS ' + renderer.info.render.triangles + ' tris<br>' +
      fps.toFixed(0) + ' fps<br>' +
      'XYZ: ' + p.x.toFixed(1) + ' / ' + p.y.toFixed(1) + ' / ' + p.z.toFixed(1) + '<br>' +
      'Chunk: ' + Math.floor(p.x / 16) + ' ' + Math.floor(p.z / 16) + ' (' + chunks + ' meshed)<br>' +
      'Biome: ' + world.biomeAt(Math.floor(p.x), Math.floor(p.z)) + '<br>' +
      'Time: ' + hh + ':' + mm + (player.fly ? '  [FLYING]' : '') + (player.inWater ? '  [WATER]' : '');
  }

  // --- input -------------------------------------------------------------------------

  function initInput() {
    const canvas = renderer.domElement;

    document.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (state === 'playing' || state === 'inventory') {
        if (e.code === 'Space') e.preventDefault();
        if (e.code === 'F3') { e.preventDefault(); debugOn = !debugOn; }
        if (e.code === 'KeyE') {
          e.preventDefault();
          if (state === 'playing') openInventory();
          else closeInventory(true);
        }
        if (state === 'playing') {
          if (e.code.startsWith('Digit')) {
            const n = parseInt(e.code.slice(5), 10);
            if (n >= 1 && n <= 9) selectSlot(n - 1);
          }
          if (e.code === 'KeyF') {
            player.fly = !player.fly;
            player.vel.y = 0;
          }
        }
      }
    });

    document.addEventListener('keyup', (e) => { keys[e.code] = false; });

    document.addEventListener('mousemove', (e) => {
      if (state !== 'playing' || document.pointerLockElement !== canvas) return;
      player.yaw -= e.movementX * 0.0022;
      player.pitch -= e.movementY * 0.0022;
      const lim = Math.PI / 2 - 0.01;
      player.pitch = Math.max(-lim, Math.min(lim, player.pitch));
    });

    canvas.addEventListener('mousedown', (e) => {
      if (state !== 'playing') return;
      if (e.button === 0) { mouse0 = true; }
      if (e.button === 1) { e.preventDefault(); pickBlock(); }
      if (e.button === 2) { mouse2 = true; tryPlace(); }
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) { mouse0 = false; breakProgress = 0; breakKey = ''; setBreakRing(0); }
      if (e.button === 2) mouse2 = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('wheel', (e) => {
      if (state !== 'playing') return;
      e.preventDefault();
      selectSlot(selected + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) {
        hideOverlay('pause');
        if (state === 'paused') state = 'playing';
        if (player) player.enabled = true;
      } else if (state === 'playing') {
        state = 'paused';
        if (player) player.enabled = false;
        showPause('Click to resume');
      }
    });

    $('pause').addEventListener('click', (e) => {
      if (e.target.id === 'resetWorld') return;
      requestLock();
    });

    $('resetWorld').addEventListener('click', () => {
      if (confirm('Delete the saved world and start fresh?')) {
        localStorage.removeItem(SAVE_KEY);
        location.reload();
      }
    });

    window.addEventListener('beforeunload', saveGame);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
  }

  // --- menu ------------------------------------------------------------------------

  function initMenu() {
    const params = new URLSearchParams(location.search);
    const save = readSave();
    const seedInput = $('seed');
    if (save) {
      seedInput.value = String(save.seed);
      $('btnContinue').style.display = 'inline-block';
      $('btnNew').style.display = 'inline-block';
      $('menuHint').textContent = 'A saved world was found.';
    } else {
      seedInput.value = params.get('seed') || String(Math.floor(Math.random() * 2147483647));
      $('menuHint').textContent = 'Enter a seed (or keep the random one), then play.';
    }

    $('btnPlay').addEventListener('click', () => {
      AudioSys.init(); AudioSys.resume();
      const s = seedInput.value.trim();
      const seed = /^-?\d+$/.test(s) ? (parseInt(s, 10) | 0) : hashString(s || 'minejs');
      localStorage.removeItem(SAVE_KEY);
      startGame(seed, null);
    });

    if (save) {
      $('btnContinue').addEventListener('click', () => {
        AudioSys.init(); AudioSys.resume();
        startGame(save.seed | 0, save);
      });
      $('btnNew').addEventListener('click', () => {
        AudioSys.init(); AudioSys.resume();
        localStorage.removeItem(SAVE_KEY);
        const s = seedInput.value.trim();
        const seed = /^-?\d+$/.test(s) ? (parseInt(s, 10) | 0) : hashString(s || 'minejs');
        startGame(seed, null);
      });
    }
  }

  // --- main loop ----------------------------------------------------------------------

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    fps = fps * 0.95 + (1 / Math.max(dt, 0.0001)) * 0.05;

    if (state === 'loading') {
      loadingStep();
      // keep rendering the world behind the (translucent) loading screen
      camera.position.set(player.pos.x, player.eyeY(), player.pos.z);
      camera.rotation.set(player.pitch, player.yaw, 0);
      updateSky(0);
      renderer.render(scene, camera);
      return;
    }

    if (state === 'playing' || state === 'paused' || state === 'inventory') {
      if (state === 'playing') {
        player.update(dt, keys);
        if (mouse0) tryBreak(dt);
      }

      camera.position.set(player.pos.x, player.eyeY(), player.pos.z);
      camera.rotation.set(player.pitch, player.yaw, 0);

      updateSky(dt);
      world.update(player.pos.x, player.pos.z, RENDER_DIST, 6);

      // highlight
      if (state === 'playing') {
        const target = raycast(5);
        if (target) {
          highlight.visible = true;
          highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
        } else {
          highlight.visible = false;
        }
      } else {
        highlight.visible = false;
      }

      // item name fade
      if (itemNameTimer > 0) {
        itemNameTimer -= dt;
        if (itemNameTimer <= 0) $('itemName').style.opacity = 0;
      }

      // autosave
      saveTimer += dt;
      if (saveTimer > 20) { saveTimer = 0; saveGame(); }

      updateDebug();
    }

    renderer.render(scene, camera);
  }

  // --- boot ---------------------------------------------------------------------------

  function boot() {
    try {
      initThree();
    } catch (e) {
      document.body.innerHTML = '<div style="color:#fff;font-family:monospace;padding:2em">WebGL is not available in this browser.</div>';
      return;
    }
    initHighlight();
    initInput();
    initMenu();
    loadProgressEl = $('loading');
    loadBarEl = $('loadBar');

    // debug handle (used by automated tests / console tinkering)
    window.MINEJS = {
      state: () => state,
      player: () => player,
      world: () => world,
      camera: () => camera,
      meshedCount: () => {
        let n = 0;
        if (world) for (const c of world.chunks.values()) if (c.meshed) n++;
        return n;
      },
      chunkCount: () => (world ? world.chunks.size : 0),
      editCount: () => {
        let n = 0;
        if (world) for (const em of world.editChunks.values()) n += em.size;
        return n;
      },
      setDay: (v) => { dayT = v; },
      probe: () => ({
        state, mouse0, breakProgress, breakKey,
        locked: document.pointerLockElement !== null,
        hasTarget: !!breakTarget,
        target: breakTarget ? [breakTarget.x, breakTarget.y, breakTarget.z, breakTarget.id] : null,
        rayNow: (() => { const t = raycast(5); return t ? [t.x, t.y, t.z, t.id] : null; })(),
        pitch: player ? player.pitch : null,
      }),
    };

    requestAnimationFrame(animate);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();