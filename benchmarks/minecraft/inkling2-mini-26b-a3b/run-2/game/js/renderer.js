// ------------------------------------------------------------------
// Three.js scene, renderer, camera, chunk streaming, fog, lights.
// Texture atlas is procedural; all meshes use two materials.
// ------------------------------------------------------------------
const Renderer = (() => {
  const CHUNK = WORLD.CHUNK_SIZE;
  const RADIUS = 6;           // chunk radius to keep around the player

  let scene = null, camera = null, renderer = null;
  let opaqueMat = null, transparentMat = null;
  const chunks = new Map(); // key -> { opaqueMesh, transparentMesh, cx, cz }

  const skyState = { sky: null, FOG: null };

  function init(container) {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(72, container.clientWidth / container.clientHeight, 0.1, 900);

    // --- materials ---
    const atlas = TextureFactory.atlasTexture;
    opaqueMat = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 });
    transparentMat = new THREE.MeshLambertMaterial({ map: atlas, transparent: true, alphaTest: 0, depthWrite: false });

    // --- sky ---
    skyState.sky = Sky.build(scene);
    const fog = new THREE.Fog(0x9ccbd5, 60, 160);
    scene.fog = fog;
    Sky.setFog(fog);
    skyState.FOG = fog;

    // vignette via CSS in HTML
    resize();
    window.addEventListener('resize', resize);

    return renderer;
  }

  function resize() {
    if (!camera) return;
    const w = renderer.domElement.parentElement.clientWidth;
    const h = renderer.domElement.parentElement.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  // ---- chunk management ----
  function key(cx, cz) { return cx + ',' + cz; }

  function chunkCenterPos(cx, cz) {
    return { x: cx * CHUNK + CHUNK / 2, z: cz * CHUNK + CHUNK / 2 };
  }

  function meshChunk(cx, cz) {
    const geoms = Mesher.buildGeometry(cx, cz);
    const rec = { cx, cz, opaqueMesh: null, transparentMesh: null };
    if (geoms.opaque && geoms.opaque.attributes.position.count > 0) {
      const m = new THREE.Mesh(geoms.opaque, opaqueMat);
      scene.add(m);
      rec.opaqueMesh = m;
    }
    if (geoms.transparent && geoms.transparent.attributes.position.count > 0) {
      const m = new THREE.Mesh(geoms.transparent, transparentMat);
      scene.add(m);
      rec.transparentMesh = m;
    }
    chunks.set(key(cx, cz), rec);
    return rec;
  }

  function disposeRec(rec) {
    if (rec.opaqueMesh) { scene.remove(rec.opaqueMesh); rec.opaqueMesh.geometry.dispose(); }
    if (rec.transparentMesh) { scene.remove(rec.transparentMesh); rec.transparentMesh.geometry.dispose(); }
    chunks.delete(key(rec.cx, rec.cz));
  }

  function ensure(camPos) {
    const radius = RADIUS;
    const pCX = Math.floor(camPos.x / CHUNK), pCZ = Math.floor(camPos.z / CHUNK);
    const seen = new Set();
    const missing = [];
    for (let cx = pCX - radius; cx <= pCX + radius; cx++) {
      for (let cz = pCZ - radius; cz <= pCZ + radius; cz++) {
        if (cx < 0 || cz < 0 || cx >= World.CHUNKS_X || cz >= World.CHUNKS_Z) continue;
        const ddx = cx - pCX, ddz = cz - pCZ;
        if (ddx * ddx + ddz * ddz > radius * radius) continue; // circular culling
        const k = key(cx, cz);
        seen.add(k);
        const rec = chunks.get(k);
        if (!rec) {
          // deep queue: mesh synchronously but cheap count per frame to avoid hitches
          missing.push({ cx, cz });
        }
      }
    }
    for (const { cx, cz } of missing) meshChunk(cx, cz);
    // remove far chunks
    const toRemove = [];
    for (const rec of chunks.values()) {
      const k = key(rec.cx, rec.cz);
      if (!seen.has(k)) toRemove.push(rec);
    }
    for (const rec of toRemove) disposeRec(rec);
    return;
  }

  function rebuildChunkAt(x, y, z, neighborsOnly) {
    const pCX = Math.floor(x / CHUNK), pCZ = Math.floor(z / CHUNK);
    const neighbors = neighborsOnly === false
      ? [{ cx: pCX, cz: pCZ }]
      : [{ cx: pCX, cz: pCZ }, { cx: pCX - 1, cz: pCZ }, { cx: pCX + 1, cz: pCZ },
         { cx: pCX, cz: pCZ - 1 }, { cx: pCX, cz: pCZ + 1 },
         { cx: pCX - 1, cz: pCZ - 1 }, { cx: pCX + 1, cz: pCZ + 1 },
         { cx: pCX - 1, cz: pCZ + 1 }, { cx: pCX + 1, cz: pCZ - 1 }];
    for (const { cx, cz } of neighbors) {
      if (cx < 0 || cz < 0 || cx >= World.CHUNKS_X || cz >= World.CHUNKS_Z) continue;
      const k = key(cx, cz);
      const rec = chunks.get(k);
      if (rec) {
        disposeRec(rec);
        meshChunk(cx, cz);
      }
    }
  }

  function disposeAll() {
    for (const rec of [...chunks.values()]) disposeRec(rec);
  }

  function render(camPos, timeOfDay, dt) {
    const hour = timeOfDay;
    Sky.update(hour, dt, camPos);
    renderer.render(scene, camera);
  }

  function resetCamera(x, y, z) {
    camera.position.set(x, y, z);
  }

  function getCamera() { return camera; }
  function getRenderer() { return renderer; }
  function getScene() { return scene; }

  return { init, resize, ensure, rebuildChunkAt, render, disposeAll, resetCamera, getCamera, getRenderer, getScene };
})();
