/* world.js — chunked voxel world: generation, storage, edits. Pure data, no DOM. */
(function (root) {
  "use strict";

  const CHUNK = 16;
  const HEIGHT = 128;
  const SEA_LEVEL = 40;

  function idx(x, y, z) { return (y << 8) | (z << 4) | x; }
  function chunkKey(cx, cz) { return cx + "," + cz; }

  class World {
    constructor(seed) {
      this.seed = seed >>> 0;
      this.chunks = new Map();     // "cx,cz" -> chunk
      this.edits = new Map();      // "cx,cz" -> Map(idx -> id)
      this.dirty = new Set();      // chunk keys needing remesh
      this.heightCache = new Map();
      this.onBlockChanged = null;  // callback(x,y,z,oldId,newId)
    }

    // ---------- noise / terrain ----------
    heightAt(x, z) {
      const key = x + "," + z;
      let h = this.heightCache.get(key);
      if (h !== undefined) return h;
      const s = this.seed;
      const continental = U.fbm2(x * 0.0016, z * 0.0016, s, 4);
      const hills = U.fbm2(x * 0.008, z * 0.008, s + 7, 3);
      const maskRaw = U.fbm2(x * 0.004, z * 0.004, s + 13, 3);
      const mask = U.clamp((maskRaw - 0.52) / 0.3, 0, 1);
      let hh = 28 + continental * 30 + (hills - 0.5) * 14 + mask * mask * 46;
      hh = Math.round(U.clamp(hh, 6, HEIGHT - 20));
      if (this.heightCache.size > 300000) this.heightCache.clear();
      this.heightCache.set(key, hh);
      return hh;
    }

    climateAt(x, z) {
      const s = this.seed;
      return {
        temp: U.fbm2(x * 0.0009, z * 0.0009, s + 31, 3),
        hum: U.fbm2(x * 0.0011, z * 0.0011, s + 37, 3),
      };
    }

    biomeAt(x, z) {
      const h = this.heightAt(x, z);
      const c = this.climateAt(x, z);
      if (h < SEA_LEVEL - 1) return "Ocean";
      if (h <= SEA_LEVEL + 1) return "Beach";
      if (h > 66) return "Mountains";
      if (c.temp > 0.62 && c.hum < 0.45) return "Desert";
      if (c.hum > 0.6) return "Forest";
      return "Plains";
    }

    // ---------- chunk generation ----------
    getChunk(cx, cz) {
      const key = chunkKey(cx, cz);
      let ch = this.chunks.get(key);
      if (!ch) {
        ch = { cx, cz, blocks: new Uint8Array(CHUNK * HEIGHT * CHUNK), generated: false };
        this.chunks.set(key, ch);
        this.generate(ch);
      }
      return ch;
    }

    hasChunk(cx, cz) { return this.chunks.has(chunkKey(cx, cz)); }

    setRaw(ch, x, y, z, id) {
      if (x < 0 || x >= CHUNK || z < 0 || z >= CHUNK || y < 0 || y >= HEIGHT) return;
      ch.blocks[idx(x, y, z)] = id;
    }

    generate(ch) {
      const cx = ch.cx, cz = ch.cz;
      const wx0 = cx * CHUNK, wz0 = cz * CHUNK;
      const s = this.seed;
      const B = Blocks;

      // --- columns ---
      for (let z = 0; z < CHUNK; z++) {
        for (let x = 0; x < CHUNK; x++) {
          const wx = wx0 + x, wz = wz0 + z;
          const h = this.heightAt(wx, wz);       // top solid y
          const biome = this.biomeAt(wx, wz);
          const c = this.climateAt(wx, wz);

          // bedrock
          this.setRaw(ch, x, 0, z, B.BLOCKS[11].id);
          if (U.hashF(wx, 1, wz, s) < 0.6) this.setRaw(ch, x, 1, z, 11);
          if (U.hashF(wx, 2, wz, s) < 0.3) this.setRaw(ch, x, 2, z, 11);

          // surface / subsurface
          let surface = 2; // dirt
          let subDepth = 3;
          if (biome === "Ocean") { surface = U.hashF(wx, 5, wz, s) < 0.3 ? 6 : 5; subDepth = 4; }
          else if (biome === "Beach") { surface = 5; subDepth = 4; }
          else if (biome === "Desert") { surface = 5; subDepth = 4; }
          else if (biome === "Mountains") {
            if (h > 74) { surface = 16; }        // snow cap
            else if (h > 66) { surface = 3; }    // rock
            else { surface = 1; }
          } else { surface = 1; }

          for (let y = 1; y <= h; y++) {
            let id;
            if (y === h) id = surface;
            else if (y > h - subDepth) id = (surface === 1 || surface === 16) ? 2 : 5;
            else id = 3; // stone
            this.setRaw(ch, x, y, z, id);
          }

          // water / ice above terrain
          if (h < SEA_LEVEL) {
            for (let y = h + 1; y <= SEA_LEVEL; y++) this.setRaw(ch, x, y, z, 12);
            if (c.temp < 0.22) this.setRaw(ch, x, SEA_LEVEL, z, 17); // frozen surface
          }
        }
      }

      // --- caves ---
      for (let z = 0; z < CHUNK; z++) {
        for (let x = 0; x < CHUNK; x++) {
          const wx = wx0 + x, wz = wz0 + z;
          const h = this.heightAt(wx, wz);
          for (let y = 3; y <= h; y++) {
            const n = U.noise3(wx * 0.06, y * 0.09, wz * 0.06, s + 51);
            const n2 = U.noise3(wx * 0.023, y * 0.03, wz * 0.023, s + 52);
            if (n > 0.68 || (n2 > 0.62 && y < h - 6)) {
              this.setRaw(ch, x, y, z, 0);
            }
          }
        }
      }

      // --- ore veins (cluster cells of 8) ---
      const oreDefs = [
        { id: 13, seedOff: 61, p: 0.055, yMin: 6, yMax: 72 },
        { id: 14, seedOff: 62, p: 0.04, yMin: 3, yMax: 56 },
        { id: 15, seedOff: 63, p: 0.022, yMin: 2, yMax: 16 },
      ];
      const CS = 8;
      const cx0 = Math.floor((wx0 - CS) / CS), cx1 = Math.floor((wx0 + CHUNK - 1 + CS) / CS);
      const cz0 = Math.floor((wz0 - CS) / CS), cz1 = Math.floor((wz0 + CHUNK - 1 + CS) / CS);
      for (const ore of oreDefs) {
        for (let cy = 0; cy <= Math.floor(HEIGHT / CS); cy++) {
          const yBase = cy * CS;
          if (yBase > ore.yMax) continue;
          for (let czi = cz0; czi <= cz1; czi++) {
            for (let cxi = cx0; cxi <= cx1; cxi++) {
              if (U.hashF(cxi, cy, czi, s + ore.seedOff) >= ore.p) continue;
              // blob center within cell
              const ox = 1 + Math.floor(U.hashF(cxi, cy, czi, s + ore.seedOff + 1) * (CS - 2));
              const oy = yBase + 1 + Math.floor(U.hashF(cxi, cy, czi, s + ore.seedOff + 2) * (CS - 2));
              const oz = 1 + Math.floor(U.hashF(cxi, cy, czi, s + ore.seedOff + 3) * (CS - 2));
              if (oy < ore.yMin || oy > ore.yMax) continue;
              const r = 1 + U.hashF(cxi, cy, czi, s + ore.seedOff + 4) * 2;
              const ri = Math.ceil(r);
              for (let dy = -ri; dy <= ri; dy++) {
                for (let dz = -ri; dz <= ri; dz++) {
                  for (let dx = -ri; dx <= ri; dx++) {
                    if (dx * dx + dy * dy + dz * dz > r * r) continue;
                    const bx = cxi * CS + ox + dx - 1, by = oy + dy, bz = czi * CS + oz + dz - 1;
                    const lx = bx - wx0, lz = bz - wz0;
                    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || by < 1 || by >= HEIGHT) continue;
                    if (by > ore.yMax || by < ore.yMin) continue;
                    const cur = ch.blocks[idx(lx, by, lz)];
                    if (cur === 3) ch.blocks[idx(lx, by, lz)] = ore.id;
                  }
                }
              }
            }
          }
        }
      }

      // --- trees (cell-based candidates, 6x6 cells) ---
      const TS = 6;
      const tx0 = Math.floor((wx0 - 8) / TS), tx1 = Math.floor((wx0 + CHUNK - 1 + 8) / TS);
      const tz0 = Math.floor((wz0 - 8) / TS), tz1 = Math.floor((wz0 + CHUNK - 1 + 8) / TS);
      for (let tzi = tz0; tzi <= tz1; tzi++) {
        for (let txi = tx0; txi <= tx1; txi++) {
          const wx = txi * TS, wz = tzi * TS;
          const biome = this.biomeAt(wx + 2, wz + 2);
          let p = 0;
          if (biome === "Forest") p = 0.4;
          else if (biome === "Plains") p = 0.05;
          if (p <= 0 || U.hashF(txi, 0, tzi, s + 77) >= p) continue;
          const tx = wx + 1 + Math.floor(U.hashF(txi, 1, tzi, s + 78) * (TS - 2));
          const tz = wz + 1 + Math.floor(U.hashF(txi, 2, tzi, s + 79) * (TS - 2));
          this.stampTree(ch, wx0, wz0, tx, tz, s);
        }
      }

      // --- surface decoration ---
      for (let z = 0; z < CHUNK; z++) {
        for (let x = 0; x < CHUNK; x++) {
          const wx = wx0 + x, wz = wz0 + z;
          const h = this.heightAt(wx, wz);
          if (h + 1 >= HEIGHT) continue;
          const surface = ch.blocks[idx(x, h, z)];
          const above = ch.blocks[idx(x, h + 1, z)];
          if (above !== 0) continue;
          const biome = this.biomeAt(wx, wz);
          const r = U.hashF(wx, 7, wz, s + 99);
          if (biome === "Desert") {
            if (surface === 5 && r < 0.006) {
              const hgt = 1 + Math.floor(U.hashF(wx, 8, wz, s + 100) * 2);
              for (let i = 1; i <= hgt; i++) this.setRaw(ch, x, h + i, z, 18);
            }
          } else if (surface === 1) {
            if (r < 0.1) this.setRaw(ch, x, h + 1, z, 19);
            else if (r < 0.13) this.setRaw(ch, x, h + 1, z, 20);
          }
        }
      }

      // --- apply player edits ---
      const ed = this.edits.get(chunkKey(cx, cz));
      if (ed) {
        for (const [i, id] of ed) ch.blocks[i] = id;
      }

      ch.generated = true;
    }

    stampTree(ch, wx0, wz0, tx, tz, s) {
      const gy = this.heightAt(tx, tz);
      if (gy < SEA_LEVEL || gy > 70) return; // no trees on beach/ocean/rock
      const biome = this.biomeAt(tx, tz);
      if (biome !== "Forest" && biome !== "Plains") return;
      const trunkH = 4 + Math.floor(U.hashF(tx, 9, tz, s + 80) * 3);
      const top = gy + trunkH;
      if (top + 1 >= HEIGHT) return;

      // leaves
      for (let dy = -2; dy <= 1; dy++) {
        const y = top + dy;
        const r = dy <= -1 ? 2 : (dy === 0 ? 1 : 1);
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) === r && Math.abs(dz) === r) {
              // trim corners
              if (dy >= 0) continue;
              if (U.hashF(tx + dx, y, tz + dz, s + 81) < 0.4) continue;
            }
            if (dx === 0 && dz === 0 && dy <= -2) continue; // trunk space
            const bx = tx + dx, bz = tz + dz;
            const lx = bx - wx0, lz = bz - wz0;
            if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= HEIGHT) continue;
            const cur = ch.blocks[idx(lx, y, lz)];
            if (cur === 0 || cur === 8) ch.blocks[idx(lx, y, lz)] = 8;
          }
        }
      }
      // trunk
      for (let y = gy + 1; y <= top; y++) {
        const lx = tx - wx0, lz = tz - wz0;
        if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y >= HEIGHT) continue;
        ch.blocks[idx(lx, y, lz)] = 7;
      }
    }

    // ---------- block access ----------
    getBlock(x, y, z) {
      x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
      if (y < 0) return 11;
      if (y >= HEIGHT) return 0;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const ch = this.getChunk(cx, cz);
      return ch.blocks[idx(x - cx * CHUNK, y, z - cz * CHUNK)];
    }

    // raw get without generating (returns 0 if chunk missing)
    peekBlock(x, y, z) {
      if (y < 0 || y >= HEIGHT) return 0;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const ch = this.chunks.get(chunkKey(cx, cz));
      if (!ch) return 0;
      return ch.blocks[idx(x - cx * CHUNK, y, z - cz * CHUNK)];
    }

    isSolid(x, y, z) {
      const id = this.getBlock(x, y, z);
      return id !== 0 && Blocks.BLOCKS[id].solid;
    }

    isLiquid(x, y, z) {
      const id = this.peekBlock(x, y, z);
      return id === 12;
    }

    setBlock(x, y, z, id, record) {
      x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
      if (y < 0 || y >= HEIGHT) return false;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const ch = this.getChunk(cx, cz);
      const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
      const i = idx(lx, y, lz);
      const old = ch.blocks[i];
      if (old === id) return false;
      ch.blocks[i] = id;
      const key = chunkKey(cx, cz);
      if (record !== false) {
        let ed = this.edits.get(key);
        if (!ed) { ed = new Map(); this.edits.set(key, ed); }
        ed.set(i, id);
      }
      this.dirty.add(key);
      if (this.onBlockChanged) this.onBlockChanged(x, y, z, old, id);
      // gravity: settle floating sand/gravel above
      this.settleColumn(x, y + 1, z);
      // if we removed a gravity-supporting block below a stack, also settle below? not needed
      return true;
    }

    settleColumn(x, yStart, z) {
      // collect contiguous gravity blocks starting at yStart
      const stack = [];
      let y = yStart;
      while (y < HEIGHT) {
        const id = this.peekBlock(x, y, z);
        if (id === 5 || id === 6) { stack.push(id); y++; } else break;
      }
      if (!stack.length) return;
      const below = this.peekBlock(x, yStart - 1, z);
      const belowOk = below === 0 || Blocks.BLOCKS[below].replaceable;
      if (!belowOk) return;
      // shift stack down by one
      for (let i = stack.length - 1; i >= 0; i--) {
        this.setBlockRawNoGravity(x, yStart - 1 + i, z, stack[i]);
      }
      this.setBlockRawNoGravity(x, yStart + stack.length - 1, z, 0);
    }

    setBlockRawNoGravity(x, y, z, id) {
      const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
      const ch = this.getChunk(cx, cz);
      const i = idx(x - cx * 16, y, z - cz * 16);
      ch.blocks[i] = id;
      const key = chunkKey(cx, cz);
      let ed = this.edits.get(key);
      if (!ed) { ed = new Map(); this.edits.set(key, ed); }
      ed.set(i, id);
      this.dirty.add(key);
      if (this.onBlockChanged) this.onBlockChanged(x, y, z, 0, id);
    }

    // topmost non-air block y at column (for spawn/mobs); -1 if none
    surfaceY(x, z) {
      for (let y = HEIGHT - 1; y >= 0; y--) {
        const id = this.getBlock(x, y, z);
        if (id !== 0 && id !== 12) return y;
      }
      return -1;
    }

    // ---------- load / unload ----------
    unloadFar(ccx, ccz, radius) {
      const lim = radius + 2;
      for (const key of this.chunks.keys()) {
        const [cx, cz] = key.split(",").map(Number);
        if (Math.abs(cx - ccx) > lim || Math.abs(cz - ccz) > lim) {
          this.chunks.delete(key);
          this.dirty.delete(key);
        }
      }
    }

    serialize() {
      const edits = {};
      for (const [key, ed] of this.edits) {
        if (ed.size) edits[key] = Array.from(ed.entries());
      }
      return { v: 1, seed: this.seed, edits };
    }

    load(state) {
      if (!state || !state.edits) return;
      this.edits = new Map();
      for (const key of Object.keys(state.edits)) {
        this.edits.set(key, new Map(state.edits[key]));
      }
    }
  }

  const W = { World, CHUNK, HEIGHT, SEA_LEVEL, idx, chunkKey };
  root.WorldMod = W;
  if (typeof module !== "undefined" && module.exports) module.exports = W;
})(typeof window !== "undefined" ? window : globalThis);