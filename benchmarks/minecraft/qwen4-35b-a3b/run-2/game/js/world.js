/* ============================================================
 * world.js — chunked voxel world: storage, terrain generation
 * and mesh building (face culling + ambient occlusion).
 *
 * World is infinite horizontally; chunks are 16 x WORLD_HEIGHT x 16.
 * Terrain is a deterministic function of the seed, and player
 * edits are stored as a diff ("changes") so saves stay small.
 * ============================================================ */
'use strict';

const CHUNK_X = 16;
const CHUNK_Z = 16;
const WORLD_HEIGHT = 96;
const SEA_LEVEL = 34;
const CHUNK_AREA = CHUNK_X * CHUNK_Z;

function blockIndex(x, y, z) { return (y * CHUNK_Z + z) * CHUNK_X + x; }
function chunkKey(cx, cz) { return cx + ',' + cz; }

/* ---------- face tables (shared with the mesher) ---------- */
/* corners are ordered so that indices (0,1,2, 2,1,3) are CCW seen
 * from outside; uv.y = 1 is the top of the tile. */
const FACES = [
  { // -X
    dir: [-1, 0, 0], shade: 0.72,
    corners: [
      { pos: [0, 1, 0], uv: [0, 1] },
      { pos: [0, 0, 0], uv: [0, 0] },
      { pos: [0, 1, 1], uv: [1, 1] },
      { pos: [0, 0, 1], uv: [1, 0] },
    ],
  },
  { // +X
    dir: [1, 0, 0], shade: 0.72,
    corners: [
      { pos: [1, 1, 1], uv: [0, 1] },
      { pos: [1, 0, 1], uv: [0, 0] },
      { pos: [1, 1, 0], uv: [1, 1] },
      { pos: [1, 0, 0], uv: [1, 0] },
    ],
  },
  { // -Y
    dir: [0, -1, 0], shade: 0.55,
    corners: [
      { pos: [1, 0, 1], uv: [1, 0] },
      { pos: [0, 0, 1], uv: [0, 0] },
      { pos: [1, 0, 0], uv: [1, 1] },
      { pos: [0, 0, 0], uv: [0, 1] },
    ],
  },
  { // +Y
    dir: [0, 1, 0], shade: 1.0,
    corners: [
      { pos: [0, 1, 1], uv: [1, 1] },
      { pos: [1, 1, 1], uv: [0, 1] },
      { pos: [0, 1, 0], uv: [1, 0] },
      { pos: [1, 1, 0], uv: [0, 0] },
    ],
  },
  { // -Z
    dir: [0, 0, -1], shade: 0.84,
    corners: [
      { pos: [1, 0, 0], uv: [0, 0] },
      { pos: [0, 0, 0], uv: [1, 0] },
      { pos: [1, 1, 0], uv: [0, 1] },
      { pos: [0, 1, 0], uv: [1, 1] },
    ],
  },
  { // +Z
    dir: [0, 0, 1], shade: 0.84,
    corners: [
      { pos: [0, 0, 1], uv: [0, 0] },
      { pos: [1, 0, 1], uv: [1, 0] },
      { pos: [0, 1, 1], uv: [0, 1] },
      { pos: [1, 1, 1], uv: [1, 1] },
    ],
  },
];

/* AO brightness per occlusion level (0 = fully lit) */
const AO_LEVELS = [1.0, 0.8, 0.66, 0.52];

/* ============================================================
 * Chunk
 * ============================================================ */
class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.blocks = new Uint8Array(CHUNK_AREA * WORLD_HEIGHT);
    this.generated = false;
    this.dirty = true;          // needs (re)mesh
    this.meshGroup = null;      // THREE.Group with the 4 pass meshes
    this.heightMap = new Int16Array(CHUNK_AREA); // top non-air y+1, for spawn/search
  }

  get(x, y, z) {
    if (y < 0 || y >= WORLD_HEIGHT) return BLOCK.AIR;
    return this.blocks[blockIndex(x, y, z)];
  }

  set(x, y, z, id) {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    this.blocks[blockIndex(x, y, z)] = id;
  }
}

/* ============================================================
 * World
 * ============================================================ */
class World {
  constructor(seed) {
    this.seed = seed | 0;
    this.noise = new Noise(this.seed);
    this.chunks = new Map();     // chunkKey -> Chunk
    this.changes = new Map();    // "x,y,z" -> blockId (player edits)
    this.pendingMesh = [];       // chunks to (re)mesh, sorted by dist
    this.genQueue = [];          // chunks to generate
    this.spawnPoint = { x: 0.5, y: 80, z: 0.5 };
  }

  /* ---------- access ---------- */

  getChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    let c = this.chunks.get(key);
    if (!c) {
      c = new Chunk(cx, cz);
      this.chunks.set(key, c);
      this.generateChunk(c);
    }
    return c;
  }

  getBlock(x, y, z) {
    if (y < 0) return BLOCK.BEDROCK; // invisible floor
    if (y >= WORLD_HEIGHT) return BLOCK.AIR;
    const cx = Math.floor(x / CHUNK_X), cz = Math.floor(z / CHUNK_Z);
    return this.getChunk(cx, cz).get(x - cx * CHUNK_X, y, z - cz * CHUNK_Z);
  }

  setBlock(x, y, z, id) {
    if (y < 0 || y >= WORLD_HEIGHT) return false;
    const cx = Math.floor(x / CHUNK_X), cz = Math.floor(z / CHUNK_Z);
    const lx = x - cx * CHUNK_X, lz = z - cz * CHUNK_Z;
    const chunk = this.getChunk(cx, cz);
    chunk.set(lx, y, lz, id);
    chunk.dirty = true;
    this.changes.set(x + ',' + y + ',' + z, id);
    // border edits must remesh neighbours
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_X - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_Z - 1) this.markDirty(cx, cz + 1);
    return true;
  }

  markDirty(cx, cz) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c && c.generated) c.dirty = true;
  }

  isSolidAt(x, y, z) { return isSolid(this.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))); }

  /* ---------- terrain generation ---------- */

  /* continental height field */
  heightAt(x, z) {
    const n = this.noise;
    const continental = n.fbm2(x * 0.0042, z * 0.0042, 4);
    const hills = n.fbm2(x * 0.016 + 500, z * 0.016 + 500, 4);
    let mountainMask = (n.simplex2(x * 0.0034 + 900, z * 0.0034 + 900) - 0.05) / 0.95;
    mountainMask = Math.max(0, Math.min(1, mountainMask));
    let h = SEA_LEVEL + 1 + continental * 17 + hills * 6;
    h += mountainMask * mountainMask * 44;
    return Math.max(4, Math.min(WORLD_HEIGHT - 10, Math.round(h)));
  }

  temperatureAt(x, z) {
    return this.noise.fbm2(x * 0.0011 + 2000, z * 0.0011 + 2000, 3);
  }

  humidityAt(x, z) {
    return this.noise.fbm2(x * 0.0011 - 3000, z * 0.0011 - 3000, 3);
  }

  /* biome: 'ocean' 'beach' 'desert' 'snow' 'forest' 'plains' 'mountain' */
  biomeAt(x, z, h) {
    if (h === undefined) h = this.heightAt(x, z);
    const t = this.temperatureAt(x, z);
    const m = this.humidityAt(x, z);
    if (h < SEA_LEVEL) return 'ocean';
    if (h <= SEA_LEVEL + 1) return 'beach';
    if (h > 74) return 'mountain';
    if (t < -0.38) return 'snow';
    if (t > 0.34 && m < 0.12) return 'desert';
    if (m > 0.14) return 'forest';
    return 'plains';
  }

  treeDensityAt(x, z) {
    const h = this.heightAt(x, z);
    if (h <= SEA_LEVEL + 1) return 0;
    const b = this.biomeAt(x, z, h);
    if (b === 'forest') return 0.028;
    if (b === 'plains') return 0.003;
    if (b === 'snow') return 0.006;
    return 0;
  }

  /* deterministic "is there a tree rooted at this column" test.
   * local maximum of a hash field => natural spacing. */
  treeAt(x, z) {
    const r = hash2(x, z, this.seed * 7 + 1);
    if (r >= 0.03) return null; // above the densest biome; skip work
    const density = this.treeDensityAt(x, z);
    if (r >= density) return null;
    // require local maximum in 3x3 to keep spacing
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue;
        if (hash2(x + dx, z + dz, this.seed * 7 + 1) > r) return null;
      }
    const birch = this.temperatureAt(x, z) > 0 && this.humidityAt(x, z) > 0.2 && r < density * 0.3;
    return { birch };
  }

  /* write a tree rooted at world (x, z) into chunk c if its blocks
   * fall inside c. Returns nothing. */
  placeTree(c, x, z, info) {
    const groundY = this.heightAt(x, z);
    const baseY = groundY + 1;
    const trunkH = info.birch ? 5 + (hash2(x, z, this.seed * 13 + 3) * 3 | 0)
      : 4 + (hash2(x, z, this.seed * 13 + 3) * 3 | 0);
    const logId = info.birch ? BLOCK.BIRCH_LOG : BLOCK.OAK_LOG;
    const leafId = info.birch ? BLOCK.BIRCH_LEAVES : BLOCK.OAK_LEAVES;

    const put = (wx, wy, wz, id, replaceAir) => {
      const lx = wx - c.cx * CHUNK_X, lz = wz - c.cz * CHUNK_Z;
      if (lx < 0 || lx >= CHUNK_X || lz < 0 || lz >= CHUNK_Z) return;
      if (wy < 0 || wy >= WORLD_HEIGHT) return;
      const cur = c.get(lx, wy, lz);
      if (replaceAir && cur !== BLOCK.AIR && cur !== BLOCK.TALL_GRASS) return;
      c.set(lx, wy, lz, id);
    };

    // trunk
    for (let i = 0; i < trunkH; i++) put(x, baseY + i, z, logId, false);
    // canopy
    const topY = baseY + trunkH;
    for (let ly = topY - 2; ly <= topY + 1; ly++) {
      const radius = ly <= topY - 1 ? 2 : 1;
      for (let dx = -radius; dx <= radius; dx++)
        for (let dz = -radius; dz <= radius; dz++) {
          if (Math.abs(dx) === radius && Math.abs(dz) === radius) {
            if (radius === 2 && hash3(x + dx, ly, z + dz, this.seed) < 0.5) continue;
            if (radius === 1) continue;
          }
          if (ly === topY + 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
          put(x + dx, ly, z + dz, leafId, true);
        }
    }
    // leaves directly on top of trunk already covered; done
  }

  generateChunk(c) {
    if (c.generated) return;
    const n = this.noise;
    const ox = c.cx * CHUNK_X, oz = c.cz * CHUNK_Z;
    const blocks = c.blocks;

    // --- terrain column fill ---
    for (let lz = 0; lz < CHUNK_Z; lz++) {
      for (let lx = 0; lx < CHUNK_X; lx++) {
        const x = ox + lx, z = oz + lz;
        const h = this.heightAt(x, z);
        c.heightMap[lz * CHUNK_X + lx] = h;
        const t = this.temperatureAt(x, z);
        const m = this.humidityAt(x, z);
        const biome = this.biomeAt(x, z, h);

        // decide surface & subsurface
        let surface = BLOCK.GRASS;
        let subsurface = BLOCK.DIRT;
        let subDepth = 3;
        if (biome === 'ocean' || biome === 'beach') {
          surface = BLOCK.SAND; subsurface = BLOCK.SAND; subDepth = 3;
          if (h < SEA_LEVEL - 10) { surface = BLOCK.GRAVEL; subsurface = BLOCK.GRAVEL; }
        } else if (biome === 'desert') {
          surface = BLOCK.SAND; subsurface = BLOCK.SANDSTONE; subDepth = 4;
        } else if (biome === 'snow') {
          surface = BLOCK.SNOW_BLOCK;
        } else if (biome === 'mountain') {
          surface = h > 82 ? BLOCK.SNOW_BLOCK : BLOCK.STONE;
          subsurface = BLOCK.STONE;
        }

        for (let y = 0; y <= h; y++) {
          let id;
          if (y === 0) id = BLOCK.BEDROCK;
          else if (y <= 4 && hash3(x, y, z, this.seed + 5) < 0.55) id = BLOCK.BEDROCK;
          else if (y === h) id = surface;
          else if (y > h - subDepth) id = subsurface;
          else id = BLOCK.STONE;

          // --- ores (gated by a cheap hash to save noise calls;
          //     each ore uses its own noise offset & threshold) ---
          if (id === BLOCK.STONE && hash3(x, y, z, this.seed + 17) < 0.12) {
            const o1 = n.simplex3(x * 0.13 + 31, y * 0.13 + 31, z * 0.13 + 31);
            if (y < 72 && o1 > 0.7) id = BLOCK.COAL_ORE;
            else {
              const o2 = n.simplex3(x * 0.11 + 101, y * 0.11 + 101, z * 0.11 + 101);
              if (y < 56 && o2 > 0.74) id = BLOCK.IRON_ORE;
              else {
                const o3 = n.simplex3(x * 0.12 + 202, y * 0.12 + 202, z * 0.12 + 202);
                if (y < 28 && o3 > 0.79) id = BLOCK.GOLD_ORE;
                else {
                  const o4 = n.simplex3(x * 0.14 + 303, y * 0.14 + 303, z * 0.14 + 303);
                  if (y < 16 && o4 > 0.83) id = BLOCK.DIAMOND_ORE;
                }
              }
            }
          }
          blocks[blockIndex(lx, y, lz)] = id;
        }

        // --- water (static, up to sea level) ---
        if (h < SEA_LEVEL) {
          for (let y = h + 1; y <= SEA_LEVEL; y++) {
            blocks[blockIndex(lx, y, lz)] = (t < -0.38 && y === SEA_LEVEL) ? BLOCK.ICE : BLOCK.WATER;
          }
        }

        // --- caves ---
        const underwaterCol = h < SEA_LEVEL + 1;
        const carveTop = underwaterCol ? SEA_LEVEL - 7 : h - 1;
        for (let y = 4; y <= carveTop; y++) {
          const cur = blocks[blockIndex(lx, y, lz)];
          if (cur !== BLOCK.STONE) continue;
          const c1 = n.simplex3(x * 0.048, y * 0.085, z * 0.048);
          if (c1 > 0.6) { blocks[blockIndex(lx, y, lz)] = y <= 7 ? BLOCK.LAVA : BLOCK.AIR; continue; }
          if (y < 26) {
            const c2 = n.simplex3(x * 0.03 + 77, y * 0.06 + 77, z * 0.03 + 77);
            if (c2 > 0.66) blocks[blockIndex(lx, y, lz)] = y <= 7 ? BLOCK.LAVA : BLOCK.AIR;
          }
        }
      }
    }

    // --- trees (scan a margin so cross-chunk trees are complete) ---
    for (let wz = oz - 3; wz < oz + CHUNK_Z + 3; wz++) {
      for (let wx = ox - 3; wx < ox + CHUNK_X + 3; wx++) {
        const info = this.treeAt(wx, wz);
        if (info) this.placeTree(c, wx, wz, info);
      }
    }

    // --- decorations: tall grass & flowers (inside chunk only) ---
    for (let lz = 0; lz < CHUNK_Z; lz++) {
      for (let lx = 0; lx < CHUNK_X; lx++) {
        const x = ox + lx, z = oz + lz;
        const h = c.heightMap[lz * CHUNK_X + lx];
        if (h + 1 >= WORLD_HEIGHT) continue;
        if (blocks[blockIndex(lx, h, lz)] !== BLOCK.GRASS) continue;
        if (blocks[blockIndex(lx, h + 1, lz)] !== BLOCK.AIR) continue;
        const r = hash2(x, z, this.seed * 29 + 11);
        let deco = BLOCK.AIR;
        if (r < 0.09) deco = BLOCK.TALL_GRASS;
        else if (r < 0.105) deco = BLOCK.POPPY;
        else if (r < 0.12) deco = BLOCK.DANDELION;
        if (deco !== BLOCK.AIR) blocks[blockIndex(lx, h + 1, lz)] = deco;
      }
    }

    // --- apply saved player edits for this chunk ---
    for (const [key, id] of this.changes) {
      const p = key.split(',');
      const x = +p[0], y = +p[1], z = +p[2];
      const cx = Math.floor(x / CHUNK_X), cz = Math.floor(z / CHUNK_Z);
      if (cx === c.cx && cz === c.cz) {
        c.set(x - cx * CHUNK_X, y, z - cz * CHUNK_Z, id);
      }
    }

    c.generated = true;
    c.dirty = true;
  }

  /* ---------- chunk lifecycle ---------- */

  ensureChunkGenerated(cx, cz) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c || !c.generated) this.getChunk(cx, cz);
    return this.chunks.get(chunkKey(cx, cz));
  }

  areNeighborsGenerated(cx, cz) {
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const c = this.chunks.get(chunkKey(cx + dx, cz + dz));
        if (!c || !c.generated) return false;
      }
    return true;
  }

  unloadChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    const c = this.chunks.get(key);
    if (!c) return;
    if (c.meshGroup) {
      disposeChunkMesh(c.meshGroup);
      c.meshGroup = null;
    }
    this.chunks.delete(key);
  }

  /* ---------- meshing ---------- */

  /* Build the 4 pass geometries (opaque / cutout / water / glow) for a
   * chunk. Returns a THREE.Group or null. */
  buildChunkMesh(chunk) {
    const ox = chunk.cx * CHUNK_X, oz = chunk.cz * CHUNK_Z;
    const buffers = {
      opaque: newMeshBuf(), cutout: newMeshBuf(), water: newMeshBuf(), glow: newMeshBuf(),
    };

    const getLocal = (x, y, z) => {
      // world-space get, generating neighbours on demand
      return this.getBlock(ox + x, y, oz + z);
    };

    for (let y = 0; y < WORLD_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_Z; lz++) {
        for (let lx = 0; lx < CHUNK_X; lx++) {
          const id = chunk.blocks[blockIndex(lx, y, lz)];
          if (id === BLOCK.AIR) continue;
          const def = BLOCKS[id];

          if (def.cross) {
            this.emitCross(buffers[def.emissive ? 'glow' : 'cutout'], ox + lx, y, oz + lz, def);
            continue;
          }

          const pass = def.pass === 'water' ? 'water'
            : def.emissive ? 'glow'
              : def.pass === 'cutout' ? 'cutout' : 'opaque';
          const buf = buffers[pass];

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = lx + face.dir[0], ny = y + face.dir[1], nz = lz + face.dir[2];
            // sample across chunk borders too (otherwise water/glass seams
            // appear along chunk edges); getBlock generates neighbours on demand
            const neighborId = (ny >= 0 && ny < WORLD_HEIGHT && nx >= 0 && nx < CHUNK_X && nz >= 0 && nz < CHUNK_Z)
              ? chunk.blocks[blockIndex(nx, ny, nz)]
              : this.getBlock(ox + nx, ny, oz + nz);

            let emit;
            if (pass === 'water') {
              // water only shows against air / cutout, not against itself or solids
              emit = neighborId === BLOCK.AIR ||
                (BLOCKS[neighborId] && BLOCKS[neighborId].pass === 'cutout');
              if (!emit) continue;
              // don't render water faces touching opaque blocks
              if (isOpaque(neighborId)) continue;
            } else {
              // opaque & cutout blocks hide faces against other opaque blocks
              if (id === BLOCK.GLASS && neighborId === BLOCK.GLASS) continue;
              emit = isTransparent(neighborId);
              if (!emit) continue;
              // glass/glass and leaves/leaves stay culled (fast graphics)
            }

            // choose tile per face
            let tile;
            if (face.dir[1] === 1) tile = def.tiles.top;
            else if (face.dir[1] === -1) tile = def.tiles.bottom !== undefined ? def.tiles.bottom : def.tiles.top;
            else tile = def.tiles.side;

            this.emitFace(buf, ox + lx, y, oz + lz, face, tile, pass === 'water',
              (wx, wy, wz) => getLocal(wx - ox, wy, wz - oz));
          }
        }
      }
    }

    const group = new THREE.Group();
    const mats = ChunkMaterials;
    for (const pass of ['opaque', 'cutout', 'water', 'glow']) {
      const buf = buffers[pass];
      if (buf.vertCount === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf.positions), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(buf.normals), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf.uvs), 2));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(buf.colors), 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.indices), 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mats[pass]);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = true;
      group.add(mesh);
    }
    return group;
  }

  /* emit one quad of a cube face with AO + baked shading */
  emitFace(buf, wx, wy, wz, face, tile, isWater, getWorld) {
    const uvRect = Textures.tileUV(tile);
    const base = buf.vertCount;
    const ao = [0, 0, 0, 0];

    // precompute AO per corner: sample the 3 neighbours around each corner
    // in the plane one step along the face normal.
    const n = face.dir;
    // tangent axes = the two axes where the normal is 0
    const axes = [];
    for (let a = 0; a < 3; a++) if (n[a] === 0) axes.push(a);

    for (let i = 0; i < 4; i++) {
      const corner = face.corners[i];
      // corner position relative to block (0/1 per axis)
      const cpos = corner.pos;
      let occ = 0;
      // neighbour cell one step along normal
      const bx = wx + n[0], by = wy + n[1], bz = wz + n[2];
      // tangent offsets from corner: sign = corner coord on that axis ? +1 : -1
      const s1 = cpos[axes[0]] === 1 ? 1 : -1;
      const s2 = cpos[axes[1]] === 1 ? 1 : -1;
      const o1 = [0, 0, 0]; o1[axes[0]] = s1;
      const o2 = [0, 0, 0]; o2[axes[1]] = s2;
      const side1 = isOpaque(getWorld(bx + o1[0], by + o1[1], bz + o1[2])) ? 1 : 0;
      const side2 = isOpaque(getWorld(bx + o2[0], by + o2[1], bz + o2[2])) ? 1 : 0;
      const cornerB = isOpaque(getWorld(bx + o1[0] + o2[0], by + o1[1] + o2[1], bz + o1[2] + o2[2])) ? 1 : 0;
      occ = (side1 && side2) ? 3 : side1 + side2 + cornerB;
      ao[i] = AO_LEVELS[occ];
    }

    const shade = face.shade;
    for (let i = 0; i < 4; i++) {
      const corner = face.corners[i];
      let py = corner.pos[1];
      // sink the top of water surfaces slightly (classic look)
      if (isWater && py === 1 && getWorld(wx, wy + 1, wz) !== BLOCK.WATER) py = 0.9;
      buf.positions.push(wx + corner.pos[0], wy + py, wz + corner.pos[2]);
      buf.normals.push(n[0], n[1], n[2]);
      const u = uvRect.u0 + corner.uv[0] * (uvRect.u1 - uvRect.u0);
      const v = uvRect.v0 + corner.uv[1] * (uvRect.v1 - uvRect.v0);
      buf.uvs.push(u, v);
      const l = shade * ao[i];
      buf.colors.push(l, l, l);
    }
    // triangulate (0,1,2, 2,1,3); flip winding when AO would look wrong
    // (kept simple: constant winding, AO is subtle)
    buf.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    buf.vertCount += 4;
  }

  /* emit two crossed quads for plants / torches */
  emitCross(buf, wx, wy, wz, def) {
    const uvRect = Textures.tileUV(def.tiles.side);
    const quads = [
      { a: [0.2, 0, 0.2], b: [0.8, 0, 0.8], n: [0.707, 0, 0.707] },
      { a: [0.8, 0, 0.2], b: [0.2, 0, 0.8], n: [-0.707, 0, 0.707] },
    ];
    for (const q of quads) {
      const base = buf.vertCount;
      const uvCorners = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const pts = [
        [q.a[0], 0, q.a[2]],
        [q.b[0], 0, q.b[2]],
        [q.b[0], 1, q.b[2]],
        [q.a[0], 1, q.a[2]],
      ];
      for (let i = 0; i < 4; i++) {
        buf.positions.push(wx + pts[i][0], wy + pts[i][1], wz + pts[i][2]);
        buf.normals.push(q.n[0], q.n[1], q.n[2]);
        const u = uvRect.u0 + uvCorners[i][0] * (uvRect.u1 - uvRect.u0);
        const v = uvRect.v0 + uvCorners[i][1] * (uvRect.v1 - uvRect.v0);
        buf.uvs.push(u, v);
        const l = 0.95;
        buf.colors.push(l, l, l);
      }
      buf.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      buf.vertCount += 4;
    }
  }

  /* ---------- spawn ---------- */

  findSpawn() {
    for (let r = 0; r < 40; r++) {
      for (let a = 0; a < 8; a++) {
        const x = Math.round(Math.cos(a * Math.PI / 4) * r * 4);
        const z = Math.round(Math.sin(a * Math.PI / 4) * r * 4);
        const h = this.heightAt(x, z);
        if (h > SEA_LEVEL + 1 && this.biomeAt(x, z, h) !== 'ocean') {
          // make sure no tree is on top
          if (!this.treeAt(x, z)) {
            this.spawnPoint = { x: x + 0.5, y: h + 1.01, z: z + 0.5 };
            return this.spawnPoint;
          }
        }
      }
    }
    const h = this.heightAt(0, 0);
    this.spawnPoint = { x: 0.5, y: Math.max(h, SEA_LEVEL) + 1.01, z: 0.5 };
    return this.spawnPoint;
  }
}

function newMeshBuf() {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [], vertCount: 0 };
}

/* shared materials (built once in main) */
const ChunkMaterials = {};

function buildChunkMaterials(atlasTexture) {
  ChunkMaterials.opaque = new THREE.MeshLambertMaterial({ map: atlasTexture, vertexColors: true });
  ChunkMaterials.cutout = new THREE.MeshLambertMaterial({
    map: atlasTexture, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide,
  });
  ChunkMaterials.water = new THREE.MeshLambertMaterial({
    map: atlasTexture, vertexColors: true, transparent: true, opacity: 0.72,
    side: THREE.DoubleSide, depthWrite: false,
  });
  ChunkMaterials.glow = new THREE.MeshBasicMaterial({
    map: atlasTexture, alphaTest: 0.3, side: THREE.DoubleSide,
  });
}

function disposeChunkMesh(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}