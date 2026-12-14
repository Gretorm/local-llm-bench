"use strict";
/*
 * world.js — Chunked voxel world: procedural generation, face-culled meshes
 * with ambient occlusion, block editing, persistence of edits and voxel
 * raycasting.
 */

const CHUNK_SIZE = 16;
const WORLD_HEIGHT = 96;
const SEA_LEVEL = 30;
const CHUNK_AREA = CHUNK_SIZE * CHUNK_SIZE;

function chunkKey(cx, cz) { return cx + "," + cz; }
function blockIndex(x, y, z) { return x + z * CHUNK_SIZE + y * CHUNK_AREA; }

// ---------------------------------------------------------------------------
// Chunk
// ---------------------------------------------------------------------------
class Chunk {
  constructor(world, cx, cz) {
    this.world = world;
    this.cx = cx;
    this.cz = cz;
    this.blocks = new Uint8Array(CHUNK_AREA * WORLD_HEIGHT);
    this.generated = false;
    this.dirty = true;
    this.group = null; // THREE.Group holding this chunk's meshes
  }

  get(x, y, z) {
    if (y < 0 || y >= WORLD_HEIGHT) return 0;
    return this.blocks[blockIndex(x, y, z)];
  }

  set(x, y, z, id) {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    const i = blockIndex(x, y, z);
    this.blocks[i] = id;
    this.world.recordEdit(this.cx, this.cz, i, id);
  }
}

// ---------------------------------------------------------------------------
// Face tables for meshing
// ---------------------------------------------------------------------------
// corners are given CCW when seen from outside the block.
const FACES = [
  { // +x
    dir: [1, 0, 0], shade: 0.76,
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  { // -x
    dir: [-1, 0, 0], shade: 0.76,
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  { // +y (top)
    dir: [0, 1, 0], shade: 1.0,
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uvs: [[0, 1], [1, 1], [1, 0], [0, 0]],
  },
  { // -y (bottom)
    dir: [0, -1, 0], shade: 0.52,
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  { // +z
    dir: [0, 0, 1], shade: 0.86,
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  { // -z
    dir: [0, 0, -1], shade: 0.86,
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
];

// Precompute, for every face and corner, the three AO neighbour offsets
// (side1, side2, corner) relative to the neighbour cell (block + normal).
(function computeAONeighbors() {
  for (const face of FACES) {
    const n = face.dir;
    const axes = [];
    for (let a = 0; a < 3; a++) if (n[a] === 0) axes.push(a);
    face.ao = face.corners.map((corner) => {
      const signs = axes.map((a) => (corner[a] === 1 ? 1 : -1));
      const off = (which) => {
        const o = [0, 0, 0];
        o[axes[which === 0 ? 0 : 1]] = signs[which === 0 ? 0 : 1];
        if (which === 2) { o[axes[0]] = signs[0]; o[axes[1]] = signs[1]; }
        return o;
      };
      return [off(0), off(1), off(2)];
    });
  }
})();

const AO_LEVELS = [0.45, 0.64, 0.82, 1.0];

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.chunks = new Map();          // key -> Chunk
    this.dirtySet = new Set();        // keys of chunks needing a remesh
    this.editsData = new Map();       // key -> Map(index, blockId)
    this.meshDist = 6;
    this.genDist = 7;

    const s = this.seed;
    this.nContinent = new SimplexNoise(s ^ 0x1a2b3c4d);
    this.nHills = new SimplexNoise(s ^ 0x5e6f7a8b);
    this.nMount = new SimplexNoise(s ^ 0x9c0d1e2f);
    this.nTemp = new SimplexNoise(s ^ 0x3d4e5f60);
    this.nHum = new SimplexNoise(s ^ 0x708192a3);
    this.nCave = new SimplexNoise(s ^ 0xb4c5d6e7);
    this.nOre = new SimplexNoise(s ^ 0xf8091a2b);
  }

  // ---- terrain shape ------------------------------------------------------
  heightAt(wx, wz) {
    const cont = fbm2(this.nContinent, wx * 0.0045, wz * 0.0045, 4);
    const hills = fbm2(this.nHills, wx * 0.018, wz * 0.018, 4);
    const m = fbm2(this.nMount, wx * 0.007 + 100.5, wz * 0.007 + 100.5, 3);
    const mmask = smoothstep(0.08, 0.45, m);
    let h = 30 + cont * 16 + hills * 6 + mmask * Math.max(0, m) * 58;
    return clamp(Math.round(h), 4, WORLD_HEIGHT - 12);
  }

  biomeAt(wx, wz, h) {
    if (h > 76) return "snowcap";
    if (h > 64) return "rock";
    const temp = fbm2(this.nTemp, wx * 0.0021 + 300.5, wz * 0.0021 + 300.5, 3);
    const hum = fbm2(this.nHum, wx * 0.0021 - 700.5, wz * 0.0021 - 700.5, 3);
    if (temp > 0.30 && hum < 0.05) return "desert";
    if (temp < -0.32) return "cold";
    return "plains";
  }

  // ---- chunk lifecycle ------------------------------------------------------
  getChunk(cx, cz) { return this.chunks.get(chunkKey(cx, cz)); }

  ensureChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (chunk && chunk.generated) return chunk;
    if (!chunk) {
      chunk = new Chunk(this, cx, cz);
      this.chunks.set(key, chunk);
    }
    if (!chunk.generated) this.generateChunk(chunk);
    return chunk;
  }

  generateChunk(chunk) {
    const { cx, cz } = chunk;
    const blocks = chunk.blocks;
    const ox = cx * CHUNK_SIZE, oz = cz * CHUNK_SIZE;
    const seed = this.seed;

    // Precompute height/biome/surface for the chunk + 3-block margin (trees)
    const M = 3, W = CHUNK_SIZE + M * 2; // 22
    const colH = new Int16Array(W * W);
    const colBio = new Array(W * W);
    const colSurf = new Uint8Array(W * W);
    for (let dz = -M; dz < CHUNK_SIZE + M; dz++) {
      for (let dx = -M; dx < CHUNK_SIZE + M; dx++) {
        const wx = ox + dx, wz = oz + dz;
        const h = this.heightAt(wx, wz);
        const bio = this.biomeAt(wx, wz, h);
        let surf;
        if (bio === "desert") surf = B.SAND;
        else if (bio === "cold") surf = B.SNOW_GRASS;
        else if (bio === "rock") surf = B.STONE;
        else if (bio === "snowcap") surf = B.SNOW_BLOCK;
        else if (h <= SEA_LEVEL + 1) surf = B.SAND;           // beach
        else if (h < SEA_LEVEL - 7) surf = B.GRAVEL;          // deep seabed
        else surf = B.GRASS;
        const ci = (dz + M) * W + (dx + M);
        colH[ci] = h; colBio[ci] = bio; colSurf[ci] = surf;
      }
    }

    const setLocal = (lx, y, lz, id) => {
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return;
      if (y < 0 || y >= WORLD_HEIGHT) return;
      blocks[blockIndex(lx, y, lz)] = id;
    };
    const setLocalIfAir = (lx, y, lz, id) => {
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return;
      if (y < 0 || y >= WORLD_HEIGHT) return;
      const i = blockIndex(lx, y, lz);
      const cur = blocks[i];
      if (cur === 0 || BLOCKS[cur].cross) blocks[i] = id;
    };

    // --- base columns ---
    for (let dz = 0; dz < CHUNK_SIZE; dz++) {
      for (let dx = 0; dx < CHUNK_SIZE; dx++) {
        const wx = ox + dx, wz = oz + dz;
        const ci = (dz + M) * W + (dx + M);
        const h = colH[ci], bio = colBio[ci], surf = colSurf[ci];
        const sandDepth = (bio === "desert") ? 4 : (surf === B.SAND ? 3 : 0);
        for (let y = 0; y < h; y++) {
          let id;
          if (y === 0) id = B.BEDROCK;
          else if (y <= 2 && hash3i(wx, y, wz, seed) < (3 - y) * 0.28) id = B.BEDROCK;
          else if (y === h - 1) id = surf;
          else if (y >= h - 3) {
            id = (sandDepth > 0 && y >= h - 1 - sandDepth) ? B.SAND : (surf === B.GRASS || surf === B.SNOW_GRASS ? B.DIRT : surf === B.SAND ? B.SAND : B.STONE);
          } else {
            id = B.STONE;
            // ore veins
            if (y > 3 && y < 74) {
              const o1 = this.nOre.noise3D(wx * 0.23 + 7.7, y * 0.23 + 2.3, wz * 0.23 + 7.7);
              if (o1 > 0.63) id = B.COAL_ORE;
              else if (y < 44) {
                const o2 = this.nOre.noise3D(wx * 0.23 + 91.3, y * 0.23 + 31.1, wz * 0.23 + 91.3);
                if (o2 > 0.66) id = B.IRON_ORE;
              }
            }
          }
          blocks[blockIndex(dx, y, dz)] = id;
        }

        // --- caves (carve air pockets) ---
        for (let y = 2; y < h - 3; y++) {
          const i = blockIndex(dx, y, dz);
          const cur = blocks[i];
          if (cur === 0 || cur === B.BEDROCK) continue;
          const t1 = this.nCave.noise3D(wx * 0.05, y * 0.08, wz * 0.05);
          let carve = t1 > 0.58;
          if (!carve && y < 26) {
            const t2 = this.nCave.noise3D(wx * 0.021 + 55.5, y * 0.036 + 55.5, wz * 0.021 + 55.5);
            if (t2 > 0.64) carve = true;
          }
          if (carve) blocks[i] = 0;
        }
      }
    }

    // --- water fill (also floods caves below sea level) ---
    for (let dz = 0; dz < CHUNK_SIZE; dz++) {
      for (let dx = 0; dx < CHUNK_SIZE; dx++) {
        for (let y = 1; y <= SEA_LEVEL; y++) {
          const i = blockIndex(dx, y, dz);
          if (blocks[i] === 0) blocks[i] = B.WATER;
        }
      }
    }

    // --- trees, cacti and plants (deterministic per column, margin aware) ---
    for (let dz = -M; dz < CHUNK_SIZE + M; dz++) {
      for (let dx = -M; dx < CHUNK_SIZE + M; dx++) {
        const wx = ox + dx, wz = oz + dz;
        const ci = (dz + M) * W + (dx + M);
        const h = colH[ci], bio = colBio[ci], surf = colSurf[ci];
        const r = hash2i(wx, wz, seed ^ 0xa5a5f00d);

        if (bio === "plains" && surf === B.GRASS && h > SEA_LEVEL && r < 0.02) {
          this.buildTree(setLocalIfAir, setLocal, dx, h, dz, wx, wz, seed);
        } else if (bio === "cold" && surf === B.SNOW_GRASS && h > SEA_LEVEL && r < 0.013) {
          this.buildTree(setLocalIfAir, setLocal, dx, h, dz, wx, wz, seed);
        } else if (bio === "desert" && surf === B.SAND && h > SEA_LEVEL && r < 0.006) {
          const ch = 1 + Math.floor(hash2i(wx, wz, seed ^ 0xcac7) * 3);
          for (let i = 0; i < ch; i++) setLocal(dx, h + i, dz, B.CACTUS);
        } else if ((bio === "plains" || bio === "cold") && surf === B.GRASS && h > SEA_LEVEL) {
          const r2 = hash2i(wx, wz, seed ^ 0x9e4d2c);
          if (r2 < 0.10) setLocalIfAir(dx, h, dz, B.TALL_GRASS);
          else if (r2 < 0.125) setLocalIfAir(dx, h, dz, B.FLOWER_RED);
          else if (r2 < 0.15) setLocalIfAir(dx, h, dz, B.FLOWER_YELLOW);
        }
      }
    }

    // --- apply saved edits ---
    const saved = this.editsData.get(chunkKey(cx, cz));
    if (saved) {
      for (const [idx, id] of saved) blocks[idx] = id;
    }

    chunk.generated = true;
    this.dirtySet.add(chunkKey(cx, cz));
    this.markDirty(cx + 1, cz); this.markDirty(cx - 1, cz);
    this.markDirty(cx, cz + 1); this.markDirty(cx, cz - 1);
  }

  buildTree(setIfAir, set, lx, h, lz, wx, wz, seed) {
    const th = 4 + Math.floor(hash2i(wx, wz, seed ^ 0x7e33) * 3);
    // trunk
    for (let i = 0; i < th; i++) set(lx, h + i, lz, B.LOG);
    // leaves
    const topY = h + th - 1;
    for (let ly = h + th - 3; ly <= h + th; ly++) {
      for (let ox = -2; ox <= 2; ox++) {
        for (let oz = -2; oz <= 2; oz++) {
          if (ly > topY) {
            // plus shape above the trunk top
            if (Math.abs(ox) + Math.abs(oz) > 1) continue;
          } else {
            const r = (ly <= topY - 1) ? 2 : 1;
            const d2 = ox * ox + oz * oz;
            if (d2 > r * r + 1) continue;
            if (r === 2 && Math.abs(ox) === 2 && Math.abs(oz) === 2) {
              if (hash3i(wx + ox, ly, wz + oz, seed ^ 0x1eaf) < 0.6) continue; // ragged corners
            }
          }
          setIfAir(lx + ox, ly, lz + oz, B.LEAVES);
        }
      }
    }
  }

  markDirty(cx, cz) {
    const c = this.getChunk(cx, cz);
    if (c && c.generated) { c.dirty = true; this.dirtySet.add(chunkKey(cx, cz)); }
  }

  recordEdit(cx, cz, index, id) {
    const key = chunkKey(cx, cz);
    let m = this.editsData.get(key);
    if (!m) { m = new Map(); this.editsData.set(key, m); }
    m.set(index, id);
  }

  // ---- block access ---------------------------------------------------------
  // Returns -1 when the chunk is not (yet) generated.
  getBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_HEIGHT) return 0;
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk || !chunk.generated) return -1;
    return chunk.blocks[blockIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)];
  }

  setBlock(x, y, z, id) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 1 || y >= WORLD_HEIGHT) return false;
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk || !chunk.generated) return false;
    const lx = x - cx * CHUNK_SIZE, lz = z - cz * CHUNK_SIZE;
    chunk.blocks[blockIndex(lx, y, lz)] = id;
    this.recordEdit(cx, cz, blockIndex(lx, y, lz), id);
    this.markDirty(cx, cz);
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);
    return true;
  }

  // ---- streaming update -----------------------------------------------------
  // Generates and meshes chunks around the player within frame budgets.
  update(px, pz, genBudget, meshBudget) {
    const pcx = Math.floor(px / CHUNK_SIZE), pcz = Math.floor(pz / CHUNK_SIZE);
    const R = this.meshDist;
    let genLeft = genBudget || 1, meshLeft = meshBudget || 2;

    // gather needed chunks sorted by distance
    const needed = [];
    for (let dz = -R - 1; dz <= R + 1; dz++) {
      for (let dx = -R - 1; dx <= R + 1; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > (R + 1) * (R + 1)) continue;
        needed.push({ cx: pcx + dx, cz: pcz + dz, d2 });
      }
    }
    needed.sort((a, b) => a.d2 - b.d2);

    for (const n of needed) {
      const key = chunkKey(n.cx, n.cz);
      let chunk = this.chunks.get(key);
      if (!chunk || !chunk.generated) {
        if (genLeft <= 0) continue;
        const dist = Math.sqrt(n.d2);
        if (dist > this.genDist) continue;
        this.ensureChunk(n.cx, n.cz);
        genLeft--;
        chunk = this.chunks.get(key);
      }
      if (!chunk || !chunk.generated) continue;

      if (dist2(n, pcx, pcz) <= R * R && chunk.dirty && meshLeft > 0) {
        this.rebuildChunkMesh(chunk);
        chunk.dirty = false;
        meshLeft--;
      }
    }

    // unload far chunks
    const UNLOAD = R + 4;
    for (const [key, chunk] of this.chunks) {
      const dx = chunk.cx - pcx, dz = chunk.cz - pcz;
      if (dx * dx + dz * dz > UNLOAD * UNLOAD) {
        this.disposeChunkMeshes(chunk);
        this.chunks.delete(key);
        this.dirtySet.delete(key);
      }
    }
  }

  // ---- meshing ----------------------------------------------------------------
  buildMaterials() {
    if (this.matSolid) return;
    const map = TextureAtlas.texture;
    this.matSolid = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4 });
    this.matCross = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });
    this.matWater = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  }

  rebuildChunkMesh(chunk) {
    this.buildMaterials();
    this.disposeChunkMeshes(chunk);

    const world = this;
    const ox = chunk.cx * CHUNK_SIZE, oz = chunk.cz * CHUNK_SIZE;
    const blocks = chunk.blocks;

    // geometry buffers: solid, water, cross
    const S = { pos: [], uv: [], col: [], idx: [] };
    const Wt = { pos: [], uv: [], col: [], idx: [] };
    const X = { pos: [], uv: [], col: [], idx: [] };

    const getW = (x, y, z) => {
      // in-chunk fast path
      if (x >= 0 && x < CHUNK_SIZE && z >= 0 && z < CHUNK_SIZE && y >= 0 && y < WORLD_HEIGHT) {
        return blocks[blockIndex(x, y, z)];
      }
      return world.getBlock(ox + x, y, oz + z);
    };

    const isOpaqueAt = (x, y, z) => {
      const id = getW(x, y, z);
      return id > 0 && BLOCKS[id].opaque;
    };

    for (let y = 0; y < WORLD_HEIGHT; y++) {
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
          const id = blocks[blockIndex(x, y, z)];
          if (id === 0) continue;
          const def = BLOCKS[id];

          if (def.cross) {
            this.emitCross(X, ox, oz, x, y, z, def);
            continue;
          }

          const isWater = def.liquid;
          const target = isWater ? Wt : S;
          const aboveIsWater = getW(x, y + 1, z) === B.WATER;
          const lowerTop = isWater && !aboveIsWater;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = x + face.dir[0], ny = y + face.dir[1], nz = z + face.dir[2];
            const nb = getW(nx, ny, nz);
            // face visibility
            let visible;
            if (nb === -1) visible = false;             // unloaded chunk: hide (remesh later)
            else if (nb === 0) visible = true;
            else {
              const ndef = BLOCKS[nb];
              if (ndef.opaque) visible = false;
              else if (nb === id) visible = false;      // cull same transparent type
              else visible = true;
            }
            if (!visible) continue;

            const tileIdx = f === 2 ? def.tileIdx.top : (f === 3 ? def.tileIdx.bottom : def.tileIdx.side);
            const base = target.pos.length / 3;
            const aoVals = [];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              let py = y + corner[1];
              if (lowerTop && corner[1] === 1) py = y + 0.875;
              target.pos.push(ox + x + corner[0], py, oz + z + corner[2]);

              const uv = TextureAtlas.uvForTile(tileIdx, face.uvs[c][0], face.uvs[c][1]);
              target.uv.push(uv[0], uv[1]);

              // ambient occlusion
              let ao = 3;
              if (!isWater) {
                const nbr = [nx, ny, nz];
                const offs = face.ao[c];
                const s1 = isOpaqueAt(nbr[0] + offs[0][0], nbr[1] + offs[0][1], nbr[2] + offs[0][2]) ? 1 : 0;
                const s2 = isOpaqueAt(nbr[0] + offs[1][0], nbr[1] + offs[1][1], nbr[2] + offs[1][2]) ? 1 : 0;
                const cr = isOpaqueAt(nbr[0] + offs[2][0], nbr[1] + offs[2][1], nbr[2] + offs[2][2]) ? 1 : 0;
                const lvl = (s1 && s2) ? 0 : 3 - (s1 + s2 + cr);
                ao = lvl;
              }
              aoVals.push(ao);
              const b = face.shade * AO_LEVELS[ao] * (isWater ? 1.0 : 1.0);
              target.col.push(b, b, b);
            }

            // triangulate, flipping the quad when AO is asymmetric
            if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
              target.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
            } else {
              target.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
          }
        }
      }
    }

    const group = new THREE.Group();
    group.matrixAutoUpdate = false;

    const makeMesh = (buf, mat, order) => {
      if (buf.idx.length === 0) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(buf.pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(buf.uv, 2));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(buf.col, 3));
      geo.setIndex(buf.idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = order;
      mesh.frustumCulled = true;
      return mesh;
    };

    const mSolid = makeMesh(S, this.matSolid, 0);
    const mCross = makeMesh(X, this.matCross, 1);
    const mWater = makeMesh(Wt, this.matWater, 2);
    if (mSolid) group.add(mSolid);
    if (mCross) group.add(mCross);
    if (mWater) group.add(mWater);

    chunk.group = group;
    if (group.children.length > 0) this.scene.add(group);
  }

  disposeChunkMeshes(chunk) {
    if (!chunk.group) return;
    chunk.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    if (chunk.group.parent) this.scene.remove(chunk.group);
    chunk.group = null;
  }

  // Two crossed quads filling the cell, for plants (tall grass, flowers).
  // Rendered with the double-sided matCross material; no AO, simple top/bottom shading.
  emitCross(buf, ox, oz, x, y, z, def) {
    const tile = def.tileIdx.side;
    const SHADE_B = 0.70, SHADE_T = 0.95;
    // The two diagonals of the cell's top face, extruded downward.
    const quads = [
      [[0, 0], [1, 1]],
      [[1, 0], [0, 1]],
    ];
    for (const [a, b] of quads) {
      const base = buf.pos.length / 3;
      // bottom a, bottom b, top b, top a — with (u,v) atlas coords
      const pts = [
        [a[0], 0, a[1], 0, 0, SHADE_B],
        [b[0], 0, b[1], 1, 0, SHADE_B],
        [b[0], 1, b[1], 1, 1, SHADE_T],
        [a[0], 1, a[1], 0, 1, SHADE_T],
      ];
      for (const [px, py, pz, u, v, s] of pts) {
        buf.pos.push(ox + x + px, y + py, oz + z + pz);
        const uv = TextureAtlas.uvForTile(tile, u, v);
        buf.uv.push(uv[0], uv[1]);
        buf.col.push(s, s, s);
      }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  setScene(scene) { this.scene = scene; }

  // ---- raycast -----------------------------------------------------------------
  // Voxel traversal (Amanatides & Woo). Returns {x,y,z, nx,ny,nz} of the first
  // targetable block (solid or plant), or null.
  raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = Math.abs(1 / (dx || 1e-9)), tDeltaY = Math.abs(1 / (dy || 1e-9)), tDeltaZ = Math.abs(1 / (dz || 1e-9));
    let tMaxX = tDeltaX * (dx > 0 ? (x + 1 - ox) : (ox - x));
    let tMaxY = tDeltaY * (dy > 0 ? (y + 1 - oy) : (oy - y));
    let tMaxZ = tDeltaZ * (dz > 0 ? (z + 1 - oz) : (oz - z));
    let nx = 0, ny = 0, nz = 0;
    let t = 0;

    for (let i = 0; i < 256; i++) {
      const id = this.getBlock(x, y, z);
      if (id > 0) {
        const def = BLOCKS[id];
        if (def.solid || def.cross) {
          return { x, y, z, nx, ny, nz, id };
        }
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          if (tMaxX > maxDist) return null;
          x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
        } else {
          if (tMaxZ > maxDist) return null;
          z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          if (tMaxY > maxDist) return null;
          y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
        } else {
          if (tMaxZ > maxDist) return null;
          z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
        }
      }
    }
    return null;
  }

  // ---- spawn -------------------------------------------------------------------
  findSpawn() {
    for (let r = 0; r < 96; r += 2) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const x = Math.round(Math.cos(ang) * r), z = Math.round(Math.sin(ang) * r);
        const h = this.heightAt(x, z);
        const bio = this.biomeAt(x, z, h);
        if (h > SEA_LEVEL + 1 && h < 60 && (bio === "plains" || bio === "desert" || bio === "cold")) {
          return { x: x + 0.5, y: h + 0.01, z: z + 0.5 };
        }
      }
    }
    return { x: 0.5, y: this.heightAt(0, 0) + 0.01, z: 0.5 };
  }

  // Preload chunks around a position (synchronous, used at start)
  preload(px, pz, radius) {
    const pcx = Math.floor(px / CHUNK_SIZE), pcz = Math.floor(pz / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.ensureChunk(pcx + dx, pcz + dz);
      }
    }
    // mesh everything preloaded
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const c = this.getChunk(pcx + dx, pcz + dz);
        if (c && c.generated && c.dirty) {
          this.rebuildChunkMesh(c);
          c.dirty = false;
        }
      }
    }
  }
}

function dist2(n, pcx, pcz) {
  const dx = n.cx - pcx, dz = n.cz - pcz;
  return dx * dx + dz * dz;
}