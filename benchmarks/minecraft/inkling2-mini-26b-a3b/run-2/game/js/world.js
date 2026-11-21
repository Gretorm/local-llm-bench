// ------------------------------------------------------------------
// Deterministic world generation and voxel storage.
// World is a 768x48x768 heightmap-stored uniform grid of blocks.
// All blocks are generated once at boot (fast, ~28 MB typed array).
// Edits (player changes) are persisted sparsely in localStorage.
// ------------------------------------------------------------------
const World = (() => {
  const SIZE = 768;            // world width/depth in blocks (48 chunks of 16)
  const HEIGHT = WORLD.HEIGHT; // 48
  const WATER_LEVEL = 10;
  const SILENT = 0;            // void unused

  const seed = (Math.random() * 4294967296) | 0; // new world each load unless restored
  let finalSeed = seed;
  let data = new Uint8Array(SIZE * SIZE * HEIGHT);

  const idx = (x, y, z) => ((x * SIZE) + z) * HEIGHT + y;
  const key = (x, y, z) => x + ',' + y + ',' + z;

  // ----- deterministic noise --------------------------------------
  function hash2(x, y) {
    let h = finalSeed ^ (x * 0x27d4eb2d) ^ (y * 0x2c1a1d87);
    h = Math.imul(h ^ (h >>> 15), 0x2b1f8b0b);
    h = Math.imul(h ^ (h >>> 12), 0x297ff066);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }

  function smoothstep(t) { return t * t * (3 - 2 * t); }

  function valueNoise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = hash2(xi, yi);
    const b = hash2(xi + 1, yi);
    const c = hash2(xi, yi + 1);
    const d = hash2(xi + 1, yi + 1);
    const u = smoothstep(xf), v = smoothstep(yf);
    const top = a + (b - a) * u;
    const bottom = c + (d - c) * u;
    return top + (bottom - top) * v;
  }

  function fbm2(x, y, octaves) {
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * valueNoise2(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  // ----- terrain ----------------------------------------------------
  function terrainHeight(x, z) {
    const nx = x / SIZE, nz = z / SIZE;
    const base = fbm2(nx * 7, nz * 7, 4);
    const hills = fbm2(nx * 20 + 31.7, nz * 20 - 12.3, 3);
    const ridge = Math.pow(1 - Math.abs(2 * base - 1), 1.6);
    let h = base * 24 + ridge * 6 + hills * 3;
    // flatten center spawn area a little
    const dx = x - SIZE / 2, dz = z - SIZE / 2;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const spawnFlatten = Math.max(0, 1 - dist / 90);
    h = h * (1 - spawnFlatten * 0.55) + (WATER_LEVEL + 7) * spawnFlatten * 0.55;
    return Math.max(2, Math.min(34, Math.round(h)));
  }

  function moistureAt(x, z) {
    return fbm2(x / SIZE * 5 + 99.1, z / SIZE * 5 - 47.3, 3);
  }

  function generate() {
    data = new Uint8Array(SIZE * SIZE * HEIGHT);
    // bedrock floor
    for (let x = 0; x < SIZE; x++) {
      for (let z = 0; z < SIZE; z++) {
        data[idx(x, 0, z)] = 13; // bedrock
      }
    }
    // perimeter bedrock pillars keep the player inside the world
    for (let i = 0; i < SIZE; i++) {
      for (let y = 1; y < HEIGHT; y++) {
        data[idx(0, y, i)] = 13;
        data[idx(SIZE - 1, y, i)] = 13;
        data[idx(i, y, 0)] = 13;
        data[idx(i, y, SIZE - 1)] = 13;
      }
    }

    for (let x = 0; x < SIZE; x++) {
      for (let z = 0; z < SIZE; z++) {
        const h = terrainHeight(x, z);
        const moist = moistureAt(x, z);
        const isSandBiome = moist < 0.34;
        // fill column
        for (let y = 1; y <= h; y++) {
          let id;
          if (y === 1) {
            id = 3; // stone base
          } else if (y === 2 && !isSandBiome) {
            id = 7; // gravel directly above the stone base
          } else if (y === h) {
            // top layer
            if (isSandBiome) id = 6;                                      // sand
            else if (y < WATER_LEVEL + 1) id = 6;                          // wet sand near waterline
            else if (moist > 0.62 && y >= 12) id = 17;                     // mossy stone
            else id = 1;                                                  // grass
          } else if (y === h - 1) {
            if (isSandBiome) id = 6;                                      // sand under sand
            else if (moist > 0.62 && y >= 11) id = 17;                    // moss transition
            else id = 2;                                                  // dirt
          } else if (y === h - 2) {
            id = 2;                                                        // dirt
          } else {
            id = 3; // stone
          }
          data[idx(x, y, z)] = id;
        }
        // water fill
        for (let y = 1; y <= WATER_LEVEL; y++) {
          if (data[idx(x, y, z)] === 0) {
            data[idx(x, y, z)] = 12; // water
          }
        }
      }
    }

    // trees (deterministic rng per column)
    for (let x = 8; x < SIZE - 8; x += 4) {
      for (let z = 8; z < SIZE - 8; z += 4) {
        const r = hash2(x * 7 + 1, z * 13 + 5);
        if (r < 0.12) {
          const ox = (Math.floor(hash2(x + 3, z + 9) * 4));
          const oz = (Math.floor(hash2(x + 11, z + 3) * 4));
          const tx = Math.max(2, Math.min(SIZE - 3, x + ox));
          const tz = Math.max(2, Math.min(SIZE - 3, z + oz));
          const h = terrainHeight(tx, tz);
          const topBlock = getTopSolid(tx, tz);
          if (h > WATER_LEVEL + 2 && moistureAt(tx, tz) > 0.28 && topBlock > WATER_LEVEL) {
            plantTree(tx, tz, topBlock);
          }
        }
      }
    }
  }

  function getTopSolid(x, z) {
    for (let y = HEIGHT - 1; y >= 0; y--) {
      const id = data[idx(x, y, z)];
      if (id !== 0 && id !== 12) return y;
    }
    return -1;
  }

  function plantTree(tx, tz, baseY) {
    const trunkH = 4 + Math.floor(hash2(tx * 31, tz * 17) * 3); // 4-6
    for (let i = 0; i < trunkH; i++) {
      const y = baseY + 1 + i;
      if (y >= HEIGHT) break;
      data[idx(tx, y, tz)] = 8; // log
    }
    const tipY = baseY + trunkH;
    // leaves: 3 levels under the trunk tip
    for (let y = tipY - 2; y < tipY; y++) {
      if (y < 1) continue;
      const topLeafLayer = y === tipY - 1;
      const radius = topLeafLayer ? 1 : 2;
      for (let lx = -radius; lx <= radius; lx++) {
        for (let lz = -radius; lz <= radius; lz++) {
          if (lx === 0 && lz === 0) continue;               // trunk column
          if (Math.abs(lx) === radius && Math.abs(lz) === radius) continue; // corner cutouts
          const cx = tx + lx, cz = tz + lz;
          if (cx < 2 || cz < 2 || cx >= SIZE - 2 || cz >= SIZE - 2) continue;
          const existing = data[idx(cx, y, cz)];
          if (existing !== 0 && existing !== 9) continue;   // only fill air / overwrite leaves
          data[idx(cx, y, cz)] = 9; // leaves
        }
      }
    }
    // leaf ring on the tip slab (around the trunk tip)
    for (let lx = -1; lx <= 1; lx++) {
      for (let lz = -1; lz <= 1; lz++) {
        if (lx === 0 && lz === 0) continue;
        if (Math.abs(lx) === 1 && Math.abs(lz) === 1) continue;
        const cx = tx + lx, cz = tz + lz;
        if (cx < 2 || cz < 2 || cx >= SIZE - 2 || cz >= SIZE - 2) continue;
        const existing = data[idx(cx, tipY, cz)];
        if (existing !== 0 && existing !== 9) continue;
        data[idx(cx, tipY, cz)] = 9;
      }
    }
  }

  // ----- public API --------------------------------------------------
  function get(x, y, z) {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return 0;
    if (y < 0 || y >= HEIGHT) return 0;
    return data[idx(x, y, z)];
  }

  function set(x, y, z, id) {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return false;
    if (y < 0 || y >= HEIGHT) return false;
    const old = data[idx(x, y, z)];
    data[idx(x, y, z)] = id;
    return old !== id;
  }

  function bounds() { return { SIZE, HEIGHT }; }

  function makeSpawn() {
    // Start at world center and walk outward until we find a clear
    // column with no leaves/log blocking headroom.
    const cx = Math.floor(SIZE / 2), cz = Math.floor(SIZE / 2);
    for (let step = 0; step < 90; step++) {
        for (let dx = -step; dx <= step; dx++) {
            for (let dz = -step; dz <= step; dz++) {
                if (Math.max(Math.abs(dx), Math.abs(dz)) !== step) continue; // ring only
                const x = cx + dx, z = cz + dz;
                if (x < 2 || x >= SIZE - 2 || z < 2 || z >= SIZE - 2) continue;
                const top = getTopSolid(x, z);
                if (top < 0) continue;
                let clear = true;
                for (let y = top + 1; y < top + 7; y++) {
                    const id = data[idx(x, y, z)];
                    if (id !== 0 && id !== 12 && BLOCK_DEFS[id].solid) { clear = false; break; }
                }
                if (clear) return { x: x + 0.5, y: top + 2.2, z: z + 0.5 };
            }
        }
    }
    // Fallback: world center anyway
    const top = getTopSolid(cx, cz);
    return { x: cx + 0.5, y: top + 2.2, z: cz + 0.5 };
}

  // ----- persistence -------------------------------------------------
  const SAVE_KEY = 'clustercraft_save_v1';

  let edits = {};      // key -> id (only player-edited blocks)
  let playerState = null;
  let dayTime = 10; // 10:00

  function save() {
    try {
      const obj = {
        seed: finalSeed,
        edits,
        player: playerState,
        time: dayTime,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(obj));
    } catch (e) { /* ignore quota errors */ }
  }

  function load(forceNew) {
    edits = {};
    playerState = null;
    dayTime = 10;
    let saved = null;
    if (!forceNew) {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) saved = JSON.parse(raw);
      } catch (e) { saved = null; }
    }
    if (saved) {
      finalSeed = saved.seed != null ? saved.seed : finalSeed;
      edits = saved.edits || {};
      playerState = saved.player || null;
      dayTime = saved.time != null ? saved.time : 10;
    }
    generate();
    // apply edits
    for (const k in edits) {
      const [x, y, z] = k.split(',').map(Number);
      if (x >= 0 && y >= 0 && z >= 0 && x < SIZE && y < HEIGHT && z < SIZE) {
        data[idx(x, y, z)] = edits[k];
      }
    }
    return playerState;
  }

  function reset() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    edits = {};
    playerState = null;
    dayTime = 10;
    finalSeed = (Math.random() * 4294967296) | 0;
    generate();
  }

  // Pristine (generated, uncached) snapshot for the current seed.
  // Built once by generate() so edits can be reverted to it.
  let defaults = new Uint8Array(SIZE * SIZE * HEIGHT);

  // Snapshot the pristine world right after generation.
  const _generate = generate;
  generate = function () {
    _generate();
    defaults = data.slice();
  };

  function recordEdit(x, y, z, newId) {
    if (newId === defaults[idx(x, y, z)]) {
      delete edits[key(x, y, z)];
    } else {
      edits[key(x, y, z)] = newId;
    }
  }

  return {
    SIZE, HEIGHT, WATER_LEVEL, CHUNKS_X: 48, CHUNKS_Z: 48,
    get, set, bounds, makeSpawn, save, load, reset, recordEdit,
    getPlayer() { return playerState; },
    setPlayer(pos) { playerState = pos; },
    getTime() { return dayTime; },
    setTime(t) { dayTime = t; },
    isNewPlayer() { return playerState == null; },
  };
})();
