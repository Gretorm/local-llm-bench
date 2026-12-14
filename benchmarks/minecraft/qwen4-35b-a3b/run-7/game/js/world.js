/* world.js — chunked voxel world: storage, procedural terrain, trees, caves, edits. */
"use strict";

const CHUNK = 16;
const WORLD_H = 64;
const SEA_LEVEL = 20;

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.data = new Uint8Array(CHUNK * CHUNK * WORLD_H);
    this.generated = false;
    this.meshed = false;
    this.dirty = true;
    this.opaqueMesh = null;
    this.waterMesh = null;
    this.crossMesh = null;
  }
  idx(x, y, z) { return (y * CHUNK + z) * CHUNK + x; }
  get(x, y, z) {
    if (y < 0 || y >= WORLD_H) return B.AIR;
    return this.data[this.idx(x, y, z)];
  }
  set(x, y, z, id) {
    if (y < 0 || y >= WORLD_H) return;
    this.data[this.idx(x, y, z)] = id;
  }
}

class World {
  constructor(seed) {
    this.seed = seed | 0;
    this.chunks = new Map();          // "cx,cz" -> Chunk
    this.edits = new Map();           // "cx,cz" -> Map(localIndex -> id)
    this.pTerrain = new Noise.Perlin(seed);
    this.pHills = new Noise.Perlin(seed + 101);
    this.pMount = new Noise.Perlin(seed + 202);
    this.pCave = new Noise.Perlin(seed + 303);
    this.pForest = new Noise.Perlin(seed + 404);
    this.pDetail = new Noise.Perlin(seed + 505);
  }

  key(cx, cz) { return cx + "," + cz; }

  getChunk(cx, cz) { return this.chunks.get(this.key(cx, cz)); }

  getBlock(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= WORLD_H) return B.AIR;
    const cx = x >> 4, cz = z >> 4;
    const c = this.chunks.get(this.key(cx, cz));
    if (!c || !c.generated) return B.AIR;
    return c.data[c.idx(x & 15, y, z & 15)];
  }

  setBlock(x, y, z, id, recordEdit) {
    if (y < 0 || y >= WORLD_H) return false;
    const cx = x >> 4, cz = z >> 4;
    const c = this.chunks.get(this.key(cx, cz));
    if (!c || !c.generated) return false;
    c.data[c.idx(x & 15, y, z & 15)] = id;
    if (recordEdit !== false) {
      const k = this.key(cx, cz);
      let em = this.edits.get(k);
      if (!em) { em = new Map(); this.edits.set(k, em); }
      em.set(c.idx(x & 15, y, z & 15), id);
    }
    c.dirty = true;
    // mark neighbor chunks dirty when editing a border block
    const lx = x & 15, lz = z & 15;
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === 15) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === 15) this.markDirty(cx, cz + 1);
    return true;
  }

  markDirty(cx, cz) {
    const c = this.chunks.get(this.key(cx, cz));
    if (c && c.meshed) c.dirty = true;
  }

  // ---------------- terrain generation ----------------

  heightAt(x, z) {
    const n1 = Noise.fbm2(this.pTerrain, x * 0.0042, z * 0.0042, 4);
    const n2 = Noise.fbm2(this.pHills, x * 0.017, z * 0.017, 4);
    const detail = Noise.fbm2(this.pDetail, x * 0.055, z * 0.055, 2);
    let h = SEA_LEVEL + 1.5 + n1 * 11 + n2 * 4.5 + detail * 1.6;
    // mountains: ridged noise masked by a low-frequency carrier
    const mask = Noise.fbm2(this.pMount, x * 0.0031 + 40, z * 0.0031 - 40, 2);
    if (mask > 0.05) {
      const r = 1 - Math.abs(Noise.fbm2(this.pMount, x * 0.009 + 90, z * 0.009 + 90, 3));
      const m = Math.pow(Math.max(0, r), 2.6);
      h += m * 30 * Math.min(1, (mask - 0.05) * 6);
    }
    return Math.max(3, Math.min(WORLD_H - 6, Math.round(h)));
  }

  isCave(x, y, z) {
    if (y < 2 || y > WORLD_H - 8) return false;
    const n = Noise.fbm3(this.pCave, x * 0.052, y * 0.075, z * 0.052, 3);
    return n > 0.58;
  }

  generateChunk(chunk) {
    const { cx, cz } = chunk;
    const ox = cx * CHUNK, oz = cz * CHUNK;
    const data = chunk.data;

    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const wx = ox + x, wz = oz + z;
        const h = this.heightAt(wx, wz);
        const beach = h <= SEA_LEVEL + 1;
        const snowy = h >= 40;
        const stony = h < SEA_LEVEL - 6;

        for (let y = 0; y <= h; y++) {
          let id;
          if (y === 0) id = B.BEDROCK;
          else if (y === h) {
            if (stony) id = Noise.hash2(wx, wz, this.seed + 9) < 0.5 ? B.GRAVEL : B.SAND;
            else if (beach) id = B.SAND;
            else if (snowy) id = B.SNOW;
            else id = B.GRASS;
          } else if (y >= h - 3) {
            id = (stony || beach) ? B.SAND : (snowy ? B.STONE : B.DIRT);
          } else {
            id = B.STONE;
          }
          if (id !== B.BEDROCK && this.isCave(wx, y, wz)) continue; // carved by caves
          data[chunk.idx(x, y, z)] = id;
        }
        // water fill
        for (let y = h + 1; y <= SEA_LEVEL; y++) {
          data[chunk.idx(x, y, z)] = B.WATER;
        }
      }
    }

    // Trees & plants: iterate a margin so structures crossing borders appear whole
    this.decorate(chunk, ox - 3, oz - 3, ox + CHUNK + 3, oz + CHUNK + 3);

    // apply saved edits
    const em = this.edits.get(this.key(cx, cz));
    if (em) for (const [idx, id] of em) data[idx] = id;

    chunk.generated = true;
    chunk.dirty = true;
  }

  // surface helper that reads freshly generated terrain (within chunk or neighbors)
  surfaceIdAt(wx, wz) {
    const h = this.heightAt(wx, wz);
    if (h <= SEA_LEVEL + 1) return B.SAND;
    if (h >= 40) return B.SNOW;
    return B.GRASS;
  }

  decorate(chunk, x0, z0, x1, z1) {
    // Trees on a 6x6 cell grid, at most one per cell, density driven by forest noise
    const CELL = 6;
    const c0x = Math.floor(x0 / CELL), c1x = Math.floor(x1 / CELL);
    const c0z = Math.floor(z0 / CELL), c1z = Math.floor(z1 / CELL);
    for (let ccx = c0x; ccx <= c1x; ccx++) {
      for (let ccz = c0z; ccz <= c1z; ccz++) {
        const r = Noise.hash2(ccx, ccz, this.seed + 777);
        if (r > 0.62) continue;
        const tx = ccx * CELL + ((Noise.hash2(ccx, ccz, this.seed + 778) * CELL) | 0);
        const tz = ccz * CELL + ((Noise.hash2(ccx, ccz, this.seed + 779) * CELL) | 0);
        // forest density
        const forest = Noise.fbm2(this.pForest, tx * 0.008, tz * 0.008, 3);
        if (forest < -0.15 && Noise.hash2(tx, tz, this.seed + 780) > 0.12) continue;
        const h = this.heightAt(tx, tz);
        if (h <= SEA_LEVEL + 1 || h >= 39) continue;
        if (this.isCave(tx, h, tz)) continue;
        this.placeTree(chunk, tx, h + 1, tz);
      }
    }
    // flowers & tall grass
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const lx = x - chunk.cx * CHUNK, lz = z - chunk.cz * CHUNK;
        if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) continue;
        const h = this.heightAt(x, z);
        if (h <= SEA_LEVEL || h >= 40) continue;
        const r = Noise.hash2(x, z, this.seed + 313);
        if (r > 0.055) continue;
        const y = h + 1;
        if (chunk.get(lx, y, lz) !== B.AIR) continue;
        if (this.isCave(x, y, z)) continue;
        const f = Noise.hash2(x, z, this.seed + 314);
        let id = B.TALLGRASS;
        if (f > 0.86) id = B.POPPY;
        else if (f > 0.72) id = B.DANDELION;
        chunk.set(lx, y, lz, id);
      }
    }
  }

  placeTree(chunk, wx, wy, wz) {
    const th = 4 + ((Noise.hash2(wx, wz, this.seed + 555) * 3) | 0); // trunk 4..6
    const topY = wy + th;
    // leaves blob
    for (let dy = -2; dy <= 1; dy++) {
      const y = topY + dy;
      let rad = dy <= -1 ? 2 : 1;
      if (dy === 1) rad = 1;
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (dx === 0 && dz === 0 && dy <= 0) continue; // trunk
          const corner = Math.abs(dx) === rad && Math.abs(dz) === rad;
          if (corner && (dy >= 0 || Noise.hash2(wx + dx, wz + dz, this.seed + dy) < 0.5)) continue;
          this.writeIfInside(chunk, wx + dx, y, wz + dz, B.LEAVES, true);
        }
      }
    }
    // trunk
    for (let y = wy; y <= topY; y++) {
      this.writeIfInside(chunk, wx, y, wz, B.LOG, false);
    }
  }

  writeIfInside(chunk, wx, y, wz, id, onlyAir) {
    const lx = wx - chunk.cx * CHUNK, lz = wz - chunk.cz * CHUNK;
    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) return;
    if (y < 0 || y >= WORLD_H) return;
    if (onlyAir && chunk.get(lx, y, lz) !== B.AIR) return;
    chunk.set(lx, y, lz, id);
  }

  // highest non-air block at column (for spawn)
  highestBlock(x, z) {
    for (let y = WORLD_H - 1; y >= 0; y--) {
      const id = this.getBlock(x, y, z);
      if (id !== B.AIR && !isLiquid(id) && !isCross(id)) return y;
    }
    return 0;
  }

  // Serialize edits for saving: { "cx,cz": [[idx,id],...] }
  serializeEdits() {
    const out = {};
    for (const [k, m] of this.edits) {
      if (m.size === 0) continue;
      const arr = [];
      for (const [idx, id] of m) arr.push(idx, id);
      out[k] = arr;
    }
    return out;
  }

  loadEdits(obj) {
    this.edits.clear();
    for (const k in obj) {
      const m = new Map();
      const arr = obj[k];
      for (let i = 0; i < arr.length; i += 2) m.set(arr[i], arr[i + 1]);
      this.edits.set(k, m);
    }
  }
}