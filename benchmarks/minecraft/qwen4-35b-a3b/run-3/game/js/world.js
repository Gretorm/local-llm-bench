/* ============ world.js : chunked voxel world — generation, meshing, physics ============ */
"use strict";

const CHUNK = 16, WORLD_H = 128, SEA = 34;

function idx(lx, y, lz) { return lx + lz * CHUNK + y * CHUNK * CHUNK; }
function chunkKey(cx, cz) { return cx + "," + cz; }

/* ---------------- chunk ---------------- */
class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.blocks = new Uint16Array(CHUNK * CHUNK * WORLD_H);
    this.heights = new Uint8Array(CHUNK * CHUNK); // terrain surface height per column
    this.mesh = null;        // opaque THREE.Mesh
    this.waterMesh = null;
    this.dirty = true;
    this.torches = [];       // {x,y,z} world coords
    this.generated = false;
  }
}

/* ---------------- world ---------------- */
const World = {
  seedStr: "", seed: 0,
  chunks: new Map(),
  edits: new Map(),        // chunkKey -> Map(localIdx -> id)
  blockEntities: new Map(),// "x,y,z" -> furnace state
  renderDistance: 6,
  nBase: null, nHill: null, nMount: null, nRidge: null, nTemp: null, nHumid: null,
  nCave1: null, nCave2: null, nOreC: null, nOreI: null, nOreG: null, nOreD: null, nGravel: null,
  onChunkMeshed: null,     // callback(chunk) for scene management
  onChunkRemoved: null,

  init(seedStr) {
    this.seedStr = seedStr;
    this.seed = U.hashString(String(seedStr));
    const s = this.seed;
    this.nBase = makeNoise2D(s + 11);
    this.nHill = makeNoise2D(s + 22);
    this.nMount = makeNoise2D(s + 33);
    this.nRidge = makeNoise2D(s + 44);
    this.nTemp = makeNoise2D(s + 55);
    this.nHumid = makeNoise2D(s + 66);
    this.nCave1 = makeNoise3D(s + 77);
    this.nCave2 = makeNoise3D(s + 88);
    this.nOreC = makeNoise3D(s + 99);
    this.nOreI = makeNoise3D(s + 111);
    this.nOreG = makeNoise3D(s + 222);
    this.nOreD = makeNoise3D(s + 333);
    this.nGravel = makeNoise2D(s + 444);
    this.chunks.clear(); this.edits.clear(); this.blockEntities.clear();
  },

  loadSave(data) {
    if (data && data.edits) {
      for (const k in data.edits) {
        const m = new Map();
        for (const ik in data.edits[k]) m.set(parseInt(ik), data.edits[k][ik]);
        this.edits.set(k, m);
      }
    }
    if (data && data.blockEntities) {
      for (const k in data.blockEntities) this.blockEntities.set(k, data.blockEntities[k]);
    }
  },
  saveData() {
    const edits = {};
    for (const [k, m] of this.edits) {
      if (m.size === 0) continue;
      const o = {};
      for (const [ik, id] of m) o[ik] = id;
      edits[k] = o;
    }
    const bes = {};
    for (const [k, v] of this.blockEntities) {
      // keep only what's needed
      bes[k] = { input: v.input, fuel: v.fuel, output: v.output, burn: v.burn, burnMax: v.burnMax, cook: v.cook };
    }
    return { edits, blockEntities: bes };
  },

  /* ---------------- terrain shape ---------------- */
  columnInfo(x, z) {
    const base = fbm2(this.nBase, x * 0.0035, z * 0.0035, 4);
    const hills = fbm2(this.nHill, x * 0.014, z * 0.014, 4);
    const mm = fbm2(this.nMount, x * 0.002, z * 0.002, 3);
    const mountMask = U.smoothstep(0.58, 0.78, mm);
    const rn = fbm2(this.nRidge, x * 0.008, z * 0.008, 3);
    const ridge = 1 - Math.abs(rn * 2 - 1);
    let h = Math.round(26 + base * 30 + hills * 10 + mountMask * ridge * 40);
    h = U.clamp(h, 4, WORLD_H - 12);
    const temp = fbm2(this.nTemp, x * 0.0015 + 500, z * 0.0015 + 500, 3);
    const humid = fbm2(this.nHumid, x * 0.0015 - 300, z * 0.0015 - 300, 3);
    let biome; // 0 plains 1 forest 2 desert 3 mountains 4 snowy 5 ocean 6 beach
    if (h < SEA - 1) biome = 5;
    else if (h <= SEA + 1) biome = 6;
    else if (mountMask > 0.45) biome = 3;
    else if (temp < 0.3) biome = 4;
    else if (temp > 0.62 && humid < 0.42) biome = 2;
    else if (humid > 0.55) biome = 1;
    else biome = 0;
    return { h, biome, temp, humid };
  },

  treeInfo(x, z) {
    // deterministic per-world-position tree; returns null or {h, px, pz}
    const r = U.hash2(x, z, this.seed + 777);
    const info = this.columnInfo(x, z);
    if (info.biome === 1) { if (r > 0.5) return null; }
    else if (info.biome === 0) { if (r > 0.045) return null; }
    else return null;
    if (info.h <= SEA) return null;
    const ox = Math.floor(U.hash2(x, z, this.seed + 778) * 5);
    const oz = Math.floor(U.hash2(x, z, this.seed + 779) * 5);
    const trunk = 4 + Math.floor(U.hash2(x, z, this.seed + 780) * 3);
    return { px: x + ox, pz: z + oz, trunk, surface: info.h - 1 };
  },

  cactusInfo(x, z) {
    const r = U.hash2(x, z, this.seed + 999);
    const info = this.columnInfo(x, z);
    if (info.biome !== 2 || info.h <= SEA + 1) return null;
    if (r > 0.25) return null;
    return { px: x, pz: z, h: 2 + Math.floor(U.hash2(x, z, this.seed + 1000) * 2), surface: info.h - 1 };
  },

  /* ---------------- generation ---------------- */
  generateChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (chunk && chunk.generated) return chunk;
    if (!chunk) { chunk = new Chunk(cx, cz); this.chunks.set(key, chunk); }
    const bl = chunk.blocks;
    const x0 = cx * CHUNK, z0 = cz * CHUNK;

    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = x0 + lx, wz = z0 + lz;
        const info = this.columnInfo(wx, wz);
        const h = info.h;
        const gravelly = fbm2(this.nGravel, wx * 0.012, wz * 0.012, 2) > 0.73;

        // surface / subsurface material
        let surfaceBlock = B.GRASS, subBlock = B.DIRT, subDepth = 3 + Math.floor(U.hash2(wx, wz, this.seed + 5) * 2);
        switch (info.biome) {
          case 5: surfaceBlock = gravelly ? B.GRAVEL : (U.hash2(wx, wz, this.seed + 6) < 0.7 ? B.SAND : B.GRAVEL); subBlock = B.SAND; subDepth = 3; break;
          case 6: surfaceBlock = B.SAND; subBlock = B.SAND; subDepth = 4; break;
          case 2: surfaceBlock = B.SAND; subBlock = B.SAND; subDepth = 4; break;
          case 3:
            if (h - 1 > 88) { surfaceBlock = B.SNOW; subBlock = B.STONE; }
            else { surfaceBlock = B.STONE; subBlock = B.STONE; }
            subDepth = 2; break;
          case 4: surfaceBlock = B.SNOWY_GRASS; subBlock = B.DIRT; break;
          case 1: surfaceBlock = B.GRASS; break;
          default: surfaceBlock = B.GRASS;
        }
        if (gravelly && info.biome !== 5 && info.biome !== 6 && info.biome !== 2) { surfaceBlock = B.GRAVEL; subBlock = B.GRAVEL; }

        for (let y = 0; y < h; y++) {
          let id;
          if (y === 0) id = B.BEDROCK;
          else if (y < 4 && U.hash3(wx, y, wz, this.seed) < (4 - y) * 0.25) id = B.BEDROCK;
          else if (y === h - 1) id = surfaceBlock;
          else if (y >= h - 1 - subDepth) id = subBlock;
          else id = B.STONE;

          // caves (worm caverns) — only below surface, above bedrock
          if (id === B.STONE || id === B.DIRT) {
            if (y > 3 && y < h - 3) {
              const c1 = fbm3(this.nCave1, wx * 0.017, y * 0.03, wz * 0.017, 2);
              const c2 = fbm3(this.nCave2, wx * 0.017 + 100, y * 0.03, wz * 0.017 + 100, 2);
              if (Math.abs(c1 - 0.5) < 0.055 && Math.abs(c2 - 0.5) < 0.055) id = B.AIR;
            }
          }
          // ores (only in stone)
          if (id === B.STONE) {
            if (y < 96 && fbm3(this.nOreC, wx * 0.09, y * 0.09, wz * 0.09, 2) > 0.755) id = B.COAL_ORE;
            else if (y < 60 && fbm3(this.nOreI, wx * 0.1 + 40, y * 0.1, wz * 0.1, 2) > 0.775) id = B.IRON_ORE;
            else if (y < 30 && fbm3(this.nOreG, wx * 0.11 + 80, y * 0.11, wz * 0.11, 2) > 0.8) id = B.GOLD_ORE;
            else if (y < 16 && fbm3(this.nOreD, wx * 0.12 + 120, y * 0.12, wz * 0.12, 2) > 0.82) id = B.DIAMOND_ORE;
          }
          bl[idx(lx, y, lz)] = id;
        }
        // water
        if (h < SEA) {
          for (let y = h; y <= SEA; y++) bl[idx(lx, y, lz)] = B.WATER;
        }
        // surface plants (only if grass surface and air above)
        if (info.biome === 0 || info.biome === 1) {
          const r = U.hash2(wx, wz, this.seed + 31);
          if (bl[idx(lx, h - 1, lz)] === B.GRASS && h + 1 < WORLD_H) {
            if (r < 0.12) bl[idx(lx, h, lz)] = B.TALL_GRASS;
            else if (r < 0.135) bl[idx(lx, h, lz)] = B.DANDELION;
            else if (r < 0.15) bl[idx(lx, h, lz)] = B.POPPY;
          }
        }
      }
    }

    // trees & cacti: scan candidate cells overlapping this chunk (+margin for overhangs)
    const cell = 5;
    const tcx0 = Math.floor((x0 - 3) / cell), tcx1 = Math.floor((x0 + CHUNK + 3) / cell);
    const tcz0 = Math.floor((z0 - 3) / cell), tcz1 = Math.floor((z0 + CHUNK + 3) / cell);
    for (let tcx = tcx0; tcx <= tcx1; tcx++) {
      for (let tcz = tcz0; tcz <= tcz1; tcz++) {
        const t = this.treeInfo(tcx * cell, tcz * cell);
        if (t) this.stampTree(chunk, t);
        const c = this.cactusInfo(tcx * cell, tcz * cell);
        if (c) this.stampCactus(chunk, c);
      }
    }

    // apply saved edits
    const ed = this.edits.get(key);
    if (ed) for (const [li, id] of ed) bl[li] = id;

    // heights (topmost non-air, non-water)
    for (let lz = 0; lz < CHUNK; lz++) for (let lx = 0; lx < CHUNK; lx++) {
      let hy = 0;
      for (let y = WORLD_H - 1; y >= 0; y--) {
        const id = bl[idx(lx, y, lz)];
        if (id !== B.AIR && id !== B.WATER) { hy = y; break; }
      }
      chunk.heights[lz * CHUNK + lx] = hy;
    }
    // torch list
    chunk.torches = [];
    for (let y = 0; y < WORLD_H; y++) for (let lz = 0; lz < CHUNK; lz++) for (let lx = 0; lx < CHUNK; lx++) {
      if (bl[idx(lx, y, lz)] === B.TORCH) chunk.torches.push({ x: x0 + lx, y, z: z0 + lz });
    }

    chunk.generated = true;
    chunk.dirty = true;
    return chunk;
  },

  stampTree(chunk, t) {
    const x0 = chunk.cx * CHUNK, z0 = chunk.cz * CHUNK;
    const put = (wx, wy, wz, id, overwriteLeaves) => {
      const lx = wx - x0, lz = wz - z0;
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || wy < 0 || wy >= WORLD_H) return;
      const cur = chunk.blocks[idx(lx, wy, lz)];
      if (cur === B.AIR || cur === B.TALL_GRASS || cur === B.DANDELION || cur === B.POPPY || (overwriteLeaves && cur === B.LEAVES)) {
        chunk.blocks[idx(lx, wy, lz)] = id;
      }
    };
    const top = t.surface + t.trunk;
    // trunk
    for (let y = t.surface + 1; y <= top; y++) put(t.px, y, t.pz, B.LOG, false);
    // leaves
    const ls = top - 2;
    for (let ly = 0; ly < 4; ly++) {
      const y = ls + ly;
      const r = ly >= 2 ? (ly === 3 ? 0 : 1) : 2;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) {
          if (U.hash3(t.px + dx, y, t.pz + dz, this.seed) < 0.5) continue; // ragged corners
        }
        if (r === 0 && (dx !== 0 || dz !== 0)) continue;
        if (ly === 3 && Math.abs(dx) + Math.abs(dz) > 1) continue;
        if (dx === 0 && dz === 0 && y <= top) continue; // trunk
        put(t.px + dx, y, t.pz + dz, B.LEAVES, true);
      }
    }
  },

  stampCactus(chunk, c) {
    const x0 = chunk.cx * CHUNK, z0 = chunk.cz * CHUNK;
    for (let y = c.surface + 1; y <= c.surface + c.h; y++) {
      const lx = c.px - x0, lz = c.pz - z0;
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y >= WORLD_H) continue;
      if (chunk.blocks[idx(lx, y, lz)] === B.AIR) chunk.blocks[idx(lx, y, lz)] = B.CACTUS;
    }
  },

  /* ---------------- block access ---------------- */
  getBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_H) return B.AIR;
    const cx = x >> 4, cz = z >> 4;
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk || !chunk.generated) return B.STONE; // treat unloaded as solid (invisible world border)
    return chunk.blocks[idx(x - cx * 16, y, z - cz * 16)];
  },
  getBlockLoaded(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_H) return B.AIR;
    const cx = x >> 4, cz = z >> 4;
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk || !chunk.generated) return -1;
    return chunk.blocks[idx(x - cx * 16, y, z - cz * 16)];
  },
  setBlock(x, y, z, id, recordEdit = true) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_H) return;
    const cx = x >> 4, cz = z >> 4;
    const key = chunkKey(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk || !chunk.generated) return;
    const lx = x - cx * 16, lz = z - cz * 16;
    const li = idx(lx, y, lz);
    chunk.blocks[li] = id;
    if (recordEdit) {
      let ed = this.edits.get(key);
      if (!ed) { ed = new Map(); this.edits.set(key, ed); }
      ed.set(li, id);
    }
    if (id !== B.TORCH) {
      // remove from torch list
      const ti = chunk.torches.findIndex(t => t.x === x && t.y === y && t.z === z);
      if (ti >= 0) chunk.torches.splice(ti, 1);
    } else {
      chunk.torches.push({ x, y, z });
    }
    if (id !== B.FURNACE && id !== B.FURNACE_LIT) this.blockEntities.delete(x + "," + y + "," + z);
    chunk.dirty = true;
    // neighbors if on border
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === 15) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === 15) this.markDirty(cx, cz + 1);
  },
  markDirty(cx, cz) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c && c.generated) c.dirty = true;
  },
  heightAt(x, z) {
    const cx = x >> 4, cz = z >> 4;
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk || !chunk.generated) return SEA;
    return chunk.heights[(z - cz * 16) * CHUNK + (x - cx * 16)];
  },

  /* ---------------- streaming ---------------- */
  update(px, pz, budgetMs, progressCb) {
    const t0 = performance.now();
    const R = this.renderDistance;
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    let needed = 0, ready = 0;

    // generation pass (near first)
    const toGen = [];
    for (let dz = -R - 1; dz <= R + 1; dz++) for (let dx = -R - 1; dx <= R + 1; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > (R + 1.5) * (R + 1.5)) continue;
      const cx = pcx + dx, cz = pcz + dz;
      const chunk = this.chunks.get(chunkKey(cx, cz));
      if (!chunk || !chunk.generated) toGen.push({ cx, cz, d2 });
    }
    toGen.sort((a, b) => a.d2 - b.d2);
    for (const g of toGen) {
      needed++;
      if (performance.now() - t0 < budgetMs * 0.7) this.generateChunk(g.cx, g.cz);
    }
    // meshing pass
    let meshed = 0;
    for (const g of toGen) {
      const chunk = this.chunks.get(chunkKey(g.cx, g.cz));
      if (chunk && chunk.generated && !chunk.dirty) ready++;
    }
    for (const chunk of this.chunks.values()) {
      if (!chunk.generated || !chunk.dirty) continue;
      const dx = chunk.cx - pcx, dz = chunk.cz - pcz;
      if (dx * dx + dz * dz > (R + 2) * (R + 2)) continue;
      if (performance.now() - t0 > budgetMs) break;
      this.buildMesh(chunk);
      meshed++;
    }
    // unload far chunks
    for (const [key, chunk] of this.chunks) {
      const dx = chunk.cx - pcx, dz = chunk.cz - pcz;
      if (dx * dx + dz * dz > (R + 3) * (R + 3)) {
        if (this.onChunkRemoved) this.onChunkRemoved(chunk);
        this.chunks.delete(key);
      }
    }
    if (progressCb) {
      let total = 0, done = 0;
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        total++;
        const c = this.chunks.get(chunkKey(pcx + dx, pcz + dz));
        if (c && c.generated && !c.dirty) done++;
      }
      progressCb(done / total);
    }
    return { needed: toGen.length, meshed };
  },

  allReady(px, pz) {
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const c = this.chunks.get(chunkKey(pcx + dx, pcz + dz));
      if (!c || !c.generated || c.dirty) return false;
    }
    return true;
  },

  /* ---------------- meshing ---------------- */
  // face corner tables (CCW from outside). uv order: BL, BR, TR, TL for side faces
  FACES: [
    { // +X
      dir: [1, 0, 0],
      corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
      aoAxes: [1, 2]
    },
    { // -X
      dir: [-1, 0, 0],
      corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
      aoAxes: [1, 2]
    },
    { // +Y
      dir: [0, 1, 0],
      corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
      aoAxes: [0, 2]
    },
    { // -Y
      dir: [0, -1, 0],
      corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
      aoAxes: [0, 2]
    },
    { // +Z
      dir: [0, 0, 1],
      corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
      aoAxes: [0, 1]
    },
    { // -Z
      dir: [0, 0, -1],
      corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
      aoAxes: [0, 1]
    }
  ],
  AO_LEVELS: [0.55, 0.72, 0.86, 1.0],

  lightAt(x, y, z) {
    const surf = this.heightAt(x, z);
    if (y >= surf) return 1;
    return Math.max(0.16, 1 - (surf - y) * 0.085);
  },

  shouldDrawFace(selfId, nbId) {
    if (nbId === B.AIR) return true;
    const nd = Blocks.defs[nbId];
    if (!nd || nd.opaque) return false;
    if (nbId === selfId) return selfId === B.LEAVES;
    return true;
  },

  buildMesh(chunk) {
    const x0 = chunk.cx * CHUNK, z0 = chunk.cz * CHUNK;
    const bl = chunk.blocks;
    const op = { pos: [], uv: [], col: [], idx: [] };   // opaque (alphaTest)
    const wa = { pos: [], uv: [], col: [], idx: [] };   // water

    const lightCache = new Map();
    const lightAt = (x, y, z) => {
      const k = (x + 2048) * 4096 + (z + 2048) * 64 + y;
      let v = lightCache.get(k);
      if (v === undefined) { v = this.lightAt(x, y, z); lightCache.set(k, v); }
      return v;
    };

    const pushFace = (buf, verts, u, tile, light, ao) => {
      const base = buf.pos.length / 3;
      const uvC = [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]];
      for (let i = 0; i < 4; i++) {
        buf.pos.push(verts[i][0], verts[i][1], verts[i][2]);
        buf.uv.push(uvC[i][0], uvC[i][1]);
        const b = (ao ? this.AO_LEVELS[ao[i]] : 1) * light;
        buf.col.push(b, b, b);
      }
      // default triangulation 0,1,2 / 0,2,3 ; flip if AO diagonal v0-v2 is darker than v1-v3
      if (ao && (ao[0] + ao[2]) > (ao[1] + ao[3])) {
        buf.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base + 0);
      } else {
        buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      void tile;
    };

    for (let y = 0; y < WORLD_H; y++) {
      for (let lz = 0; lz < CHUNK; lz++) {
        for (let lx = 0; lx < CHUNK; lx++) {
          const id = bl[idx(lx, y, lz)];
          if (id === B.AIR) continue;
          const d = Blocks.defs[id];
          const wx = x0 + lx, wz = z0 + lz;
          const light = lightAt(wx, y, wz);

          if (d.render === "cross") {
            const u = Tex.uv(d.tiles.side);
            const q = (ax, az, bx, bz) => {
              // vertical quad from (ax,az) to (bx,bz), double-sided.
              // Each winding gets its own copy of the vertices: if both windings
              // shared vertices, computeVertexNormals() would average +N and -N
              // to zero and the quads would render black under Lambert lighting.
              const v = [[wx + ax, y, wz + az], [wx + bx, y, wz + bz], [wx + bx, y + 1, wz + bz], [wx + ax, y + 1, wz + az]];
              const uvC = [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]];
              const base = op.pos.length / 3;
              for (let i = 0; i < 4; i++) {
                op.pos.push(v[i][0], v[i][1], v[i][2]);
                op.uv.push(uvC[i][0], uvC[i][1]);
                op.col.push(light, light, light);
              }
              op.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
              const base2 = op.pos.length / 3;
              for (let i = 0; i < 4; i++) {
                op.pos.push(v[i][0], v[i][1], v[i][2]);
                op.uv.push(uvC[i][0], uvC[i][1]);
                op.col.push(light, light, light);
              }
              op.idx.push(base2 + 2, base2 + 1, base2 + 0, base2 + 3, base2 + 2, base2 + 0); // back side
            };
            q(0.15, 0.15, 0.85, 0.85);
            q(0.85, 0.15, 0.15, 0.85);
            continue;
          }
          if (d.render === "box") {
            const [bw, bh, bd] = d.box;
            const u = Tex.uv(d.tiles.side);
            const ox = wx + 0.5 - bw / 2, oz = wz + 0.5 - bd / 2;
            const x1 = ox + bw, z1 = oz + bd, y1 = y + bh;
            const quads = [
              [[ox, y, z1], [x1, y, z1], [x1, y1, z1], [ox, y1, z1]],
              [[x1, y, oz], [ox, y, oz], [ox, y1, oz], [x1, y1, oz]],
              [[x1, y, z1], [x1, y, oz], [x1, y1, oz], [x1, y1, z1]],
              [[ox, y, oz], [ox, y, z1], [ox, y1, z1], [ox, y1, oz]],
              [[ox, y1, z1], [x1, y1, z1], [x1, y1, oz], [ox, y1, oz]],
              [[ox, y, oz], [x1, y, oz], [x1, y, z1], [ox, y, z1]]
            ];
            for (const verts of quads) {
              const base = op.pos.length / 3;
              const uvC = [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]];
              for (let i = 0; i < 4; i++) {
                op.pos.push(verts[i][0], verts[i][1], verts[i][2]);
                op.uv.push(uvC[i][0], uvC[i][1]);
                op.col.push(1, 1, 1);
              }
              op.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
            continue;
          }
          if (d.render === "water") {
            const u = Tex.uv("water");
            const above = y + 1 < WORLD_H ? bl[idx(lx, y + 1, lz)] : B.AIR;
            const topY = y + (above === B.WATER ? 1 : 0.875);
            if (above !== B.WATER) {
              // top face
              const v = [[wx, topY, wz + 1], [wx + 1, topY, wz + 1], [wx + 1, topY, wz], [wx, topY, wz]];
              const base = wa.pos.length / 3;
              const uvC = [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]];
              for (let i = 0; i < 4; i++) { wa.pos.push(v[i][0], v[i][1], v[i][2]); wa.uv.push(uvC[i][0], uvC[i][1]); wa.col.push(1, 1, 1); }
              wa.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
            // sides where neighbor is air (visible shoreline)
            const sides = [
              { n: [1, 0, 0], v: [[wx + 1, y, wz + 1], [wx + 1, y, wz], [wx + 1, topY, wz], [wx + 1, topY, wz + 1]] },
              { n: [-1, 0, 0], v: [[wx, y, wz], [wx, y, wz + 1], [wx, topY, wz + 1], [wx, topY, wz]] },
              { n: [0, 0, 1], v: [[wx, y, wz + 1], [wx + 1, y, wz + 1], [wx + 1, topY, wz + 1], [wx, topY, wz + 1]] },
              { n: [0, 0, -1], v: [[wx + 1, y, wz], [wx, y, wz], [wx, topY, wz], [wx + 1, topY, wz]] }
            ];
            for (const s of sides) {
              const nb = this.getBlockLoaded(wx + s.n[0], y, wz + s.n[2]);
              const nbId = nb === -1 ? B.AIR : nb;
              if (nbId === B.WATER || (Blocks.defs[nbId] && Blocks.defs[nbId].opaque)) continue;
              const base = wa.pos.length / 3;
              const uvC = [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]];
              for (let i = 0; i < 4; i++) { wa.pos.push(s.v[i][0], s.v[i][1], s.v[i][2]); wa.uv.push(uvC[i][0], uvC[i][1]); wa.col.push(1, 1, 1); }
              wa.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
            continue;
          }

          // cube faces
          for (let f = 0; f < 6; f++) {
            const face = this.FACES[f];
            const nx = wx + face.dir[0], ny = y + face.dir[1], nz = wz + face.dir[2];
            let nbId;
            if (ny < 0 || ny >= WORLD_H) nbId = B.AIR;
            else {
              const nb = this.getBlockLoaded(nx, ny, nz);
              nbId = nb === -1 ? (this.chunks.get(chunkKey(nx >> 4, nz >> 4)) ? B.AIR : id) : nb;
            }
            if (!this.shouldDrawFace(id, nbId)) continue;

            let tileName;
            if (face.dir[1] === 1) tileName = d.tiles.top;
            else if (face.dir[1] === -1) tileName = d.tiles.bottom || d.tiles.top;
            else if (face.dir[2] === 1 && d.tiles.front) tileName = d.tiles.front;
            else tileName = d.tiles.side;
            const u = Tex.uv(tileName);
            const verts = face.corners.map(c => [wx + c[0], y + c[1], wz + c[2]]);

            // AO
            const ao = [0, 0, 0, 0];
            const [a1, a2] = face.aoAxes;
            for (let ci = 0; ci < 4; ci++) {
              const c = face.corners[ci];
              const s1 = c[a1] === 1 ? 1 : -1, s2 = c[a2] === 1 ? 1 : -1;
              const bx = wx + face.dir[0], by = y + face.dir[1], bz = wz + face.dir[2];
              const o1 = [0, 0, 0]; o1[a1] = s1;
              const o2 = [0, 0, 0]; o2[a2] = s2;
              const oc = [0, 0, 0]; oc[a1] = s1; oc[a2] = s2;
              const solid = (ox, oy, oz) => {
                const bId = this.getBlockLoaded(bx + ox, by + oy, bz + oz);
                if (bId === -1) return false;
                return Blocks.isOpaque(bId);
              };
              const p1 = solid(o1[0], o1[1], o1[2]);
              const p2 = solid(o2[0], o2[1], o2[2]);
              const pc = solid(oc[0] + o1[0], oc[1] + o1[1], oc[2] + o1[2]);
              ao[ci] = (p1 && p2) ? 0 : 3 - ((p1 ? 1 : 0) + (p2 ? 1 : 0) + (pc ? 1 : 0));
            }
            pushFace(op, verts, u, tileName, light, ao);
          }
        }
      }
    }

    // upload
    if (chunk.mesh) { chunk.mesh.geometry.dispose(); chunk.mesh = null; }
    if (chunk.waterMesh) { chunk.waterMesh.geometry.dispose(); chunk.waterMesh = null; }
    if (op.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(op.pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(op.uv, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(op.col, 3));
      g.setIndex(op.idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, Game.materials.opaque);
      m.frustumCulled = true;
      chunk.mesh = m;
      if (this.onChunkMeshed) this.onChunkMeshed(chunk, "opaque");
    }
    if (wa.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(wa.pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(wa.uv, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(wa.col, 3));
      g.setIndex(wa.idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, Game.materials.water);
      chunk.waterMesh = m;
      if (this.onChunkMeshed) this.onChunkMeshed(chunk, "water");
    }
    chunk.dirty = false;
  },

  /* ---------------- raycast (Amanatides & Woo) ---------------- */
  raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = Math.abs(1 / dx), tDeltaY = Math.abs(1 / dy), tDeltaZ = Math.abs(1 / dz);
    let tMaxX = dx !== 0 ? ((dx > 0 ? x + 1 - ox : ox - x) * tDeltaX) : Infinity;
    let tMaxY = dy !== 0 ? ((dy > 0 ? y + 1 - oy : oy - y) * tDeltaY) : Infinity;
    let tMaxZ = dz !== 0 ? ((dz > 0 ? z + 1 - oz : oz - z) * tDeltaZ) : Infinity;
    let face = null;
    let t = 0;
    for (let i = 0; i < 256; i++) {
      const id = this.getBlock(x, y, z);
      if (id !== B.AIR && id !== B.WATER) {
        return { x, y, z, id, face, px: ox + dx * t, py: oy + dy * t, pz: oz + dz * t, dist: t };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; face = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; face = [0, -stepY, 0];
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; face = [0, 0, -stepZ];
      }
      if (t > maxDist) break;
      if (y < 0 || y >= WORLD_H) break;
    }
    return null;
  },

  /* ---------------- AABB physics ---------------- */
  collide(pos, vel, dt, halfW, height, isPlayer) {
    // returns {onGround, hitX, hitZ, hitY}
    const res = { onGround: false, hitWall: false, hitCeiling: false };
    const eps = 0.001;
    // X axis
    pos.x += vel.x * dt;
    if (this._resolve(pos, vel, halfW, height, 0, res)) res.hitWall = true;
    // Z axis
    pos.z += vel.z * dt;
    if (this._resolve(pos, vel, halfW, height, 2, res)) res.hitWall = true;
    // Y axis
    const vyBefore = vel.y; // _resolve zeroes vel.y, so capture it first
    pos.y += vel.y * dt;
    const hitY = this._resolve(pos, vel, halfW, height, 1, res);
    if (hitY) {
      if (vyBefore < 0) res.onGround = true;
      else res.hitCeiling = true;
    }
    void eps; void isPlayer;
    return res;
  },

  _resolve(pos, vel, halfW, height, axis, res) {
    const minX = Math.floor(pos.x - halfW), maxX = Math.floor(pos.x + halfW);
    const minY = Math.floor(pos.y), maxY = Math.floor(pos.y + height);
    const minZ = Math.floor(pos.z - halfW), maxZ = Math.floor(pos.z + halfW);
    let hit = false;
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const id = this.getBlock(x, y, z);
          if (!Blocks.isSolid(id)) continue;
          hit = true;
          if (axis === 0) {
            if (vel.x > 0) pos.x = x - halfW - 0.001;
            else if (vel.x < 0) pos.x = x + 1 + halfW + 0.001;
            else continue;
            vel.x = 0;
          } else if (axis === 2) {
            if (vel.z > 0) pos.z = z - halfW - 0.001;
            else if (vel.z < 0) pos.z = z + 1 + halfW + 0.001;
            else continue;
            vel.z = 0;
          } else {
            if (vel.y > 0) { pos.y = y - height - 0.001; vel.y = 0; }
            else if (vel.y < 0) { pos.y = y + 1 + 0.001; vel.y = 0; }
            else continue;
          }
          return true; // one resolution per axis step is enough for our speeds
        }
      }
    }
    return hit;
  },

  /* is the player's AABB touching a cactus? */
  touchingCactus(pos, halfW, height) {
    const minX = Math.floor(pos.x - halfW), maxX = Math.floor(pos.x + halfW);
    const minY = Math.floor(pos.y), maxY = Math.floor(pos.y + height);
    const minZ = Math.floor(pos.z - halfW), maxZ = Math.floor(pos.z + halfW);
    for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
      if (this.getBlock(x, y, z) === B.CACTUS) return true;
    }
    return false;
  },

  /* box vs world (for placing blocks) */
  boxIntersectsPlayer(minX, minY, minZ, maxX, maxY, maxZ, ppos, phalfW, pheight) {
    return !(maxX <= ppos.x - phalfW || minX >= ppos.x + phalfW ||
             maxY <= ppos.y || minY >= ppos.y + pheight ||
             maxZ <= ppos.z - phalfW || minZ >= ppos.z + phalfW);
  },

  findSpawn() {
    // spiral out from origin until we find dry land
    for (let r = 0; r < 400; r += 4) {
      for (let a = 0; a < 12; a++) {
        const x = Math.round(Math.cos(a / 12 * Math.PI * 2) * r);
        const z = Math.round(Math.sin(a / 12 * Math.PI * 2) * r);
        const info = this.columnInfo(x, z);
        if (info.h > SEA + 1 && info.biome !== 5) {
          return { x: x + 0.5, y: info.h + 0.5, z: z + 0.5 };
        }
      }
    }
    return { x: 0.5, y: SEA + 2, z: 0.5 };
  }
};