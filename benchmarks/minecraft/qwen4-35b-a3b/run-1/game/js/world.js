// Chunked infinite voxel world: terrain, biomes, caves, ores, trees, editing, saving.

import { Perlin, hash2, hash3, clamp, lerp, smoothstep, RNG } from './noise.js';
import { BLOCKS, AIR, GRASS, DIRT, STONE, WATER, BEDROCK } from './blocks.js';
import { getUV } from './textures.js';

export const CHUNK_SIZE = 16;      // X and Z
export const WORLD_HEIGHT = 128;   // Y
export const SEA_LEVEL = 40;
export const RENDER_RADIUS = 5;    // chunks

const CX = CHUNK_SIZE, CZ = CHUNK_SIZE;
const idx = (x, y, z) => (y * CZ + z) * CX + x;

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.chunks = new Map();   // "cx,cz" -> chunk
    this.edits = new Map();    // "x,y,z" -> blockId (persisted)
    this.perlinA = new Perlin(this.seed);
    this.perlinB = new Perlin(this.seed + 7919);
    this.perlinC = new Perlin(this.seed + 104729);
    this.perlinD = new Perlin(this.seed + 333);
    this.genQueue = [];        // chunks waiting for generation
    this.time = 0.3;           // day fraction [0,1), 0 = sunrise
    this.dirty = new Set();    // chunks needing re-mesh
    this.lastPxC = null; this.lastPzC = null;
  }

  key(cx, cz) { return cx + ',' + cz; }

  uv(key) { return getUV(key); }

  // ---------------------------------------------------------------- noise helpers
  heightAt(x, z) {
    const a = this.perlinA.fbm2(x * 0.011, z * 0.011, 4);      // rolling base
    const m = this.perlinB.fbm2(x * 0.006 + 100, z * 0.006 - 50, 4); // mountain mask
    let e = SEA_LEVEL + 5 + a * 22;
    if (m > 0.18) {
      const mm = (m - 0.18) / 0.82;
      e += mm * mm * 62 + a * 8;
    }
    return Math.floor(clamp(e, 2, WORLD_HEIGHT - 12));
  }

  temperatureAt(x, z) { return this.perlinC.fbm2(x * 0.004, z * 0.004 + 400, 3); }
  humidityAt(x, z) { return this.perlinD.fbm2(x * 0.0045 - 300, z * 0.0045, 3); }

  biomeAt(x, z) {
    const e = this.heightAt(x, z);
    const t = this.temperatureAt(x, z);
    const h = this.humidityAt(x, z);
    if (e < SEA_LEVEL - 1) return 'ocean';
    if (e <= SEA_LEVEL) return 'beach';
    if (t < -0.45 && e > SEA_LEVEL + 20) return 'snowy';
    if (t > 0.45 && h < 0.1) return 'desert';
    if (h > 0.12) return 'forest';
    return 'plains';
  }

  treeAt(x, z) {
    const b = this.biomeAt(x, z);
    if (b !== 'forest' && b !== 'snowy' && !(b === 'plains' && hash2(x, z, this.seed + 5) < 0.004)) return null;
    let density = 0.02;
    if (b === 'snowy') density = 0.012;
    if (hash2(x, z, this.seed) > density) return null;
    // avoid adjacent trunks
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (this.treeAtRaw(x + dx, z + dz)) return null;
    }
    return b === 'snowy' ? 'spruce' : 'oak';
  }
  treeAtRaw(x, z) {
    const b = this.biomeAt(x, z);
    if (b !== 'forest' && b !== 'snowy') return false;
    return hash2(x, z, this.seed) < 0.02;
  }

  cactusAt(x, z) {
    if (this.biomeAt(x, z) !== 'desert') return null;
    if (hash2(x, z, this.seed + 99) > 0.008) return null;
    return 2 + Math.floor(hash2(x, z, this.seed + 100) * 3);
  }

  // ---------------------------------------------------------------- chunk access
  getChunk(cx, cz) { return this.chunks.get(this.key(cx, cz)); }

  ensureChunk(cx, cz) {
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (c) return c;
    c = this.generateChunk(cx, cz);
    this.chunks.set(k, c);
    this.dirty.add(k); // needs initial mesh
    return c;
  }

  get(x, y, z) {
    if (y < 0 || y >= WORLD_HEIGHT) return AIR;
    const cx = Math.floor(x / CX), cz = Math.floor(z / CZ);
    const c = this.getChunk(cx, cz);
    if (!c) return AIR;
    return c.data[idx(((x % CX) + CX) % CX, y, ((z % CZ) + CZ) % CZ)];
  }

  set(x, y, z, id, recordEdit = true) {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    const cx = Math.floor(x / CX), cz = Math.floor(z / CZ);
    const c = this.getChunk(cx, cz);
    if (!c) return;
    const lx = ((x % CX) + CX) % CX, lz = ((z % CZ) + CZ) % CZ;
    c.data[idx(lx, y, lz)] = id;
    if (recordEdit) this.edits.set(x + ',' + y + ',' + z, id);
    // mark dirty incl. neighbours when on border
    this.markDirty(cx, cz);
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CX - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CZ - 1) this.markDirty(cx, cz + 1);
  }

  markDirty(cx, cz) {
    const k = this.key(cx, cz);
    if (this.chunks.has(k)) this.dirty.add(k);
  }

  // ---------------------------------------------------------------- generation
  generateChunk(cx, cz) {
    const data = new Uint8Array(CX * WORLD_HEIGHT * CZ);
    const ox = cx * CX, oz = cz * CZ;

    // --- terrain columns
    for (let lx = 0; lx < CX; lx++) {
      for (let lz = 0; lz < CZ; lz++) {
        const wx = ox + lx, wz = oz + lz;
        const e = this.heightAt(wx, wz);
        const b = this.biomeAt(wx, wz);
        const t = this.temperatureAt(wx, wz);

        for (let y = 0; y < WORLD_HEIGHT; y++) {
          if (y < 2) { data[idx(lx, y, lz)] = BEDROCK; continue; }
          if (y > e) { data[idx(lx, y, lz)] = y < SEA_LEVEL ? WATER : AIR; continue; }
          // solid column
          let block = STONE;
          const depth = e - y;
          if (depth === 0) {
            if (y <= SEA_LEVEL) block = (hash3(wx, y, wz, this.seed) < 0.2) ? 7 /*gravel*/ : 5 /*sand*/;
            else if (b === 'snowy') block = 1; // grass under snow handled below
            else block = GRASS;
          } else if (depth < 4) {
            block = (y <= SEA_LEVEL) ? 5 : DIRT;
          }
          data[idx(lx, y, lz)] = block;
        }
        // snow crust
        if (e > SEA_LEVEL && (b === 'snowy' || t < -0.6)) {
          data[idx(lx, e, lz)] = 26; // snow block replaces grass top
        }
        // freeze water surface in cold biomes
        if (t < -0.55 && data[idx(lx, SEA_LEVEL - 1, lz)] === WATER) {
          data[idx(lx, SEA_LEVEL - 1, lz)] = 27; // ice
        }
      }
    }

    // --- caves (only in the underground band)
    for (let lx = 0; lx < CX; lx++) {
      for (let lz = 0; lz < CZ; lz++) {
        const wx = ox + lx, wz = oz + lz;
        const e = this.heightAt(wx, wz);
        const maxY = Math.min(e - 2, 62);
        for (let y = 4; y <= maxY; y++) {
          const n = this.perlinD.fbm3(wx * 0.07, y * 0.11, wz * 0.07, 3);
          const n2 = Math.abs(this.perlinA.noise3(wx * 0.05, y * 0.09, wz * 0.05));
          if (n > 0.42 && y > 4) data[idx(lx, y, lz)] = AIR;
          else if (n2 < 0.045 && y > 4 && y < e - 1) data[idx(lx, y, lz)] = AIR; // worm-ish tunnels
        }
      }
    }

    // --- ores
    for (let lx = 0; lx < CX; lx++) {
      for (let lz = 0; lz < CZ; lz++) {
        const wx = ox + lx, wz = oz + lz;
        for (let y = 2; y < Math.min(this.heightAt(wx, wz), 80); y++) {
          if (data[idx(lx, y, lz)] !== STONE) continue;
          const r = hash3(wx, y, wz, this.seed + 444);
          if (r < 0.010 && y < 100) data[idx(lx, y, lz)] = 20; // coal
          else if (r < 0.016 && y < 64) data[idx(lx, y, lz)] = 21; // iron
          else if (r < 0.019 && y < 32) data[idx(lx, y, lz)] = 22; // gold
          else if (r < 0.020 && y < 16) data[idx(lx, y, lz)] = 23; // diamond
        }
      }
    }

    // --- rare deep deposits: glowstone specks in deep caves, obsidian near bedrock
    for (let lx = 0; lx < CX; lx++) {
      for (let lz = 0; lz < CZ; lz++) {
        const wx = ox + lx, wz = oz + lz;
        if (hash3(wx, 0, wz, this.seed + 31337) < 0.003) {
          const y = 8 + Math.floor(hash3(wx, 1, wz, this.seed + 42) * 16);
          if (data[idx(lx, y, lz)] === STONE) data[idx(lx, y, lz)] = 25; // glowstone
        }
        if (hash3(wx, 2, wz, this.seed + 777) < 0.001) {
          const y = 2 + Math.floor(hash3(wx, 3, wz, this.seed + 88) * 10);
          if (data[idx(lx, y, lz)] === STONE) data[idx(lx, y, lz)] = 24; // obsidian
        }
      }
    }

    // --- surface plants (tall grass / flowers)
    for (let lx = 0; lx < CX; lx++) {
      for (let lz = 0; lz < CZ; lz++) {
        const wx = ox + lx, wz = oz + lz;
        const e = this.heightAt(wx, wz);
        if (e < SEA_LEVEL + 1) continue;
        const y = e;
        if (data[idx(lx, y, lz)] !== GRASS) continue;
        if (y + 1 >= WORLD_HEIGHT) continue;
        const r = hash2(wx, wz, this.seed + 7);
        const b = this.biomeAt(wx, wz);
        if (b === 'desert') { if (r < 0.004) data[idx(lx, y + 1, lz)] = AIR; continue; }
        if (r < 0.09) data[idx(lx, y + 1, lz)] = 17; // tall grass
        else if (r < 0.105) data[idx(lx, y + 1, lz)] = 18; // rose
        else if (r < 0.12) data[idx(lx, y + 1, lz)] = 19; // dandelion
      }
    }

    // --- trees & cacti: stamp from a 3-block margin so trees cross chunk borders
    for (let sx = -3; sx < CX + 3; sx++) {
      for (let sz = -3; sz < CZ + 3; sz++) {
        const wx = ox + sx, wz = oz + sz;
        const tree = this.treeAt(wx, wz);
        if (tree) this.stampTree(data, wx, wz, tree, ox, oz);
        else {
          const cact = this.cactusAt(wx, wz);
          if (cact) this.stampCactus(data, wx, wz, cact, ox, oz);
        }
      }
    }

    // --- player edits (replay)
    for (const [k, id] of this.edits) {
      const [x, y, z] = k.split(',').map(Number);
      const cxx = Math.floor(x / CX), czz = Math.floor(z / CZ);
      if (cxx === cx && czz === cz) {
        data[idx(((x % CX) + CX) % CX, y, ((z % CZ) + CZ) % CZ)] = id;
      }
    }

    return { cx, cz, data, mesh: null, built: false };
  }

  stampTree(data, wx, wz, kind, ox, oz) {
    const put = (x, y, z, id, force = false) => {
      const lx = x - ox, lz = z - oz;
      if (lx < 0 || lx >= CX || lz < 0 || lz >= CZ || y < 0 || y >= WORLD_HEIGHT) return;
      const i = idx(lx, y, lz);
      if (force || data[i] === AIR) data[i] = id;
    };
    const base = this.heightAt(wx, wz);
    if (base <= SEA_LEVEL) return; // no trees underwater
    const rng = new RNG(wx * 7349 + wz * 9187 + this.seed);
    if (kind === 'oak') {
      const h = 4 + rng.int(3);
      for (let i = 0; i < h; i++) put(wx, base + i, wz, 10, true);
      const topY = base + h - 1;
      for (let dy = -2; dy <= 2; dy++) {
        const r = dy === 2 ? 1 : (Math.abs(dy) === 0 ? 2 : 2 - Math.abs(dy));
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng.next() < 0.4) continue;
          put(wx + dx, topY + dy, wz + dz, 11);
        }
      }
      put(wx, base + h, wz, 11, true);
    } else { // spruce: conical
      const h = 6 + rng.int(3);
      for (let i = 0; i < h; i++) put(wx, base + i, wz, 10, true);
      for (let dy = 1; dy <= h + 1; dy++) {
        const r = Math.max(0, Math.floor((h + 1 - dy) / 2) + (dy % 2 === 0 ? 0 : 0));
        const rad = Math.min(2, Math.floor((h - dy) / 2));
        for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) + Math.abs(dz) > rad + 1) continue;
          put(wx + dx, base + h - 1 + dy, wz + dz, 11);
        }
      }
      put(wx, base + h + 1, wz, 11, true);
    }
  }

  stampCactus(data, wx, wz, h, ox, oz) {
    const put = (x, y, z) => {
      const lx = x - ox, lz = z - oz;
      if (lx < 0 || lx >= CX || lz < 0 || lz >= CZ || y < 0 || y >= WORLD_HEIGHT) return;
      const i = idx(lx, y, lz);
      if (data[i] === AIR) data[i] = 16;
    };
    const base = this.heightAt(wx, wz);
    if (base <= SEA_LEVEL) return;
    for (let i = 0; i < h; i++) put(wx, base + i, wz);
  }

  // ---------------------------------------------------------------- streaming
  update(playerX, playerZ, budgetMs) {
    const pcx = Math.floor(playerX / CX), pcz = Math.floor(playerZ / CZ);
    if (pcx !== this.lastPxC || pcz !== this.lastPzC) {
      this.lastPxC = pcx; this.lastPzC = pcz;
      this.queueChunks(pcx, pcz);
    }
    const start = performance.now();
    let generated = 0;
    while (this.genQueue.length > 0 && performance.now() - start < budgetMs) {
      const { cx, cz } = this.genQueue.shift();
      if (!this.chunks.has(this.key(cx, cz))) {
        this.ensureChunk(cx, cz);
        generated++;
        // ensure 4 neighbours exist for meshing
        this.ensureChunk(cx + 1, cz); this.ensureChunk(cx - 1, cz);
        this.ensureChunk(cx, cz + 1); this.ensureChunk(cx, cz - 1);
      }
    }
    return generated;
  }

  queueChunks(pcx, pcz) {
    const R = RENDER_RADIUS + 1;
    const wanted = [];
    for (let dx = -R; dx <= R; dx++) {
      for (let dz = -R; dz <= R; dz++) {
        const d = Math.max(Math.abs(dx), Math.abs(dz));
        if (d > R) continue;
        wanted.push({ d, cx: pcx + dx, cz: pcz + dz });
      }
    }
    wanted.sort((a, b) => a.d - b.d);
    for (const w of wanted) {
      if (!this.chunks.has(this.key(w.cx, w.cz)) && !this.genQueue.some(q => q.cx === w.cx && q.cz === w.cz)) {
        this.genQueue.push(w);
      }
    }
  }

  // unload far chunks
  prune(playerX, playerZ) {
    const pcx = Math.floor(playerX / CX), pcz = Math.floor(playerZ / CZ);
    const R = RENDER_RADIUS + 2;
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.cx - pcx) > R || Math.abs(c.cz - pcz) > R) {
        this.chunks.delete(k);
      }
    }
  }

  // ---------------------------------------------------------------- saving
  serialize() {
    const arr = [];
    for (const [k, id] of this.edits) {
      const [x, y, z] = k.split(',').map(Number);
      arr.push(x, y, z, id);
    }
    return arr;
  }

  loadEdits(arr) {
    if (!Array.isArray(arr)) return;
    for (let i = 0; i + 3 < arr.length; i += 4) {
      this.edits.set(arr[i] + ',' + arr[i + 1] + ',' + arr[i + 2], arr[i + 3]);
    }
  }
}

export const SURFACE_BLOCKS = new Set([GRASS, DIRT, STONE, 26, 5]);

export function surfaceYAt(world, x, z) {
  for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
    const b = world.get(x, y, z);
    if (b !== AIR && BLOCKS[b].solid) return y + 1;
  }
  return SEA_LEVEL + 1;
}