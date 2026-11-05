// Voxel world: terrain generation, chunk storage, mesh building.

var CHUNK_SIZE = 16;
var RENDER_DISTANCE = 3;
var WORLD_HEIGHT = 256;
var SEA_LEVEL = 64;

function chunkKeyOf(cx, cz) { return cx + "," + cz; }

var World = function World(seed) {
  this.seed = seed;
  this.chunkMap = new Map();
  this.chunkMeshes = new Map();
  this.dirty = new Set();
  this.scene = null;
};

World.prototype.getChunk = function(cx, cz) {
  const k = chunkKeyOf(cx, cz);
  let c = this.chunkMap.get(k);
  if (c) return c;
  c = { cx: cx, cz: cz, blocks: null };
  this.chunkMap.set(k, c);
  c.blocks = this.generateBlocks(cx, cz);
  this.dirty.add(k);
  return c;
};

World.prototype.generateBlocks = function(cx, cz) {
  const blocks = new Int16Array(CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT);
  const baseX = cx * CHUNK_SIZE;
  const baseZ = cz * CHUNK_SIZE;
  for (let bx = 0; bx < CHUNK_SIZE; bx++) {
    for (let bz = 0; bz < CHUNK_SIZE; bz++) {
      const h = terrainHeight(baseX + bx, baseZ + bz, this.seed);
      const topBlock = h < SEA_LEVEL + 4 ? BLOCK.SAND : (h > 100 ? BLOCK.SNOW : BLOCK.GRASS);
      for (let y = 0; y <= h; y++) {
        let b;
        if (y < 5) b = BLOCK.BEDROCK;
        else if (y < h) b = BLOCK.STONE;
        else b = topBlock;
        blocks[(y * CHUNK_SIZE + bx) * CHUNK_SIZE + bz] = b;
      }
      // random tree on grass columns
      if (topBlock === BLOCK.GRASS && Math.random() < 0.02) {
        const tx = baseX + bx;
        const tz = baseZ + bz;
        const trunkTop = h + 5;
        for (let dy = 1; dy <= 5; dy++) {
          const y = h + dy;
          if (y >= 0 && y < WORLD_HEIGHT) blocks[(y * CHUNK_SIZE + bx) * CHUNK_SIZE + bz] = BLOCK.LOG;
        }
        for (let dy = -2; dy <= 3; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              if (dx === 0 && dz === 0 && dy === 0) continue;
              const lx = bx + dx;
              const lz = bz + dz;
              if (lx < 0 || lz < 0 || lx >= CHUNK_SIZE || lz >= CHUNK_SIZE) continue;
              const x = baseX + lx;
              const z = baseZ + lz;
              const y = trunkTop + dy;
              if (y < 0 || y >= WORLD_HEIGHT) continue;
              const idx = (y * CHUNK_SIZE + lx) * CHUNK_SIZE + lz;
              if (blocks[idx] === BLOCK.AIR) blocks[idx] = BLOCK.LEAVES;
            }
          }
        }
      }
    }
  }
  return blocks;
};

World.prototype.getBlock = function(x, y, z) {
  if (y < 0 || y >= WORLD_HEIGHT) return BLOCK.AIR;
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  const c = this.getChunk(cx, cz);
  const bx = x - cx * CHUNK_SIZE;
  const bz = z - cz * CHUNK_SIZE;
  return c.blocks[(y * CHUNK_SIZE + bx) * CHUNK_SIZE + bz];
};

World.prototype.setBlock = function(x, y, z, b) {
  if (y < 0 || y >= WORLD_HEIGHT) return;
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  let c = this.chunkMap.get(chunkKeyOf(cx, cz));
  if (!c) { c = this.getChunk(cx, cz); }
  const bx = x - cx * CHUNK_SIZE;
  const bz = z - cz * CHUNK_SIZE;
  c.blocks[(y * CHUNK_SIZE + bx) * CHUNK_SIZE + bz] = b;
  this.dirty.add(chunkKeyOf(cx, cz));
};

World.prototype.getOverlap = function(pos) {
  const minX = pos.x - 0.3, maxX = pos.x + 0.3;
  const minY = pos.y, maxY = pos.y + 1.8;
  const minZ = pos.z - 0.3, maxZ = pos.z + 0.3;
  const x0 = Math.floor(minX), x1 = Math.floor(maxX - 1e-4);
  const y0 = Math.floor(minY), y1 = Math.floor(maxY - 1e-4);
  const z0 = Math.floor(minZ), z1 = Math.floor(maxZ - 1e-4);
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        if (this.getBlock(x, y, z) !== BLOCK.AIR) {
          return { block: { x: x, y: y, z: z }, minX: minX, maxX: maxX, minY: minY, maxY: maxY, minZ: minZ, maxZ: maxZ };
        }
      }
    }
  }
  return null;
};

var FACE_DEFS = [
  { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], u: 1, v: 2 }, // +x
  { n: [-1, 0, 0], corners: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], u: 1, v: 2 }, // -x
  { n: [0, 1, 0], corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], u: 0, v: 2 }, // +y
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], u: 0, v: 2 }, // -y
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], u: 0, v: 1 }, // +z
  { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], u: 0, v: 1 } // -z
];

var MAT_CACHE = {};
function getMeshMaterial(block) {
  let m = MAT_CACHE[block];
  if (!m) {
    m = {
      mat: new THREE.MeshLambertMaterial({ map: getBlockTexture(block, "all"), side: THREE.FrontSide }),
      water: false,
      glass: false
    };
    MAT_CACHE[block] = m;
  }
  const mat = m.mat;
  if (block === BLOCK.WATER) { m.water = true; mat.transparent = true; mat.opacity = 0.72; mat.depthWrite = false; }
  if (block === BLOCK.GLASS) { m.glass = true; mat.transparent = true; mat.opacity = 0.25; mat.depthWrite = false; }
  return mat;
}

World.prototype.buildMeshes = function(cx, cz) {
  const chunk = this.getChunk(cx, cz);
  const blocks = chunk.blocks;
  const baseX = cx * CHUNK_SIZE;
  const baseZ = cz * CHUNK_SIZE;

  const groups = new Map(); // block -> {positions, normals, uvs, indices}

  const emitFace = function(g, nx, ny, nz, corners, u, v, x0, y0, z0) {
    const start = g.positions.length / 3;
    for (let i = 0; i < 4; i++) {
      g.positions.push(x0 + corners[i][0], y0 + corners[i][1], z0 + corners[i][2]);
      g.normals.push(nx, ny, nz);
      g.uvs.push(corners[i][u], corners[i][v]);
    }
    g.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  };

  const getGroup = function(b) {
    let g = groups.get(b);
    if (!g) {
      g = { positions: [], normals: [], uvs: [], indices: [] };
      groups.set(b, g);
    }
    return g;
  };

  for (let by = 0; by < WORLD_HEIGHT; by++) {
    for (let bx = 0; bx < CHUNK_SIZE; bx++) {
      for (let bz = 0; bz < CHUNK_SIZE; bz++) {
        const b = blocks[(by * CHUNK_SIZE + bx) * CHUNK_SIZE + bz];
        if (b === BLOCK.AIR) continue;
        const x0 = baseX + bx;
        const y0 = by;
        const z0 = baseZ + bz;
        const isWater = (b === BLOCK.WATER);
        for (let f = 0; f < FACE_DEFS.length; f++) {
          const def = FACE_DEFS[f];
          const nx = def.n[0], ny = def.n[1], nz = def.n[2];
          if (isWater && (ny === -1)) continue; // water has no bottom face
          const wx = x0 + nx;
          const wy = y0 + ny;
          const wz = z0 + nz;
          if (this.getBlock(wx, wy, wz) === BLOCK.AIR) {
            emitFace(getGroup(b), nx, ny, nz, def.corners, def.u, def.v, x0, y0, z0);
          }
        }
      }
    }
  }

  const meshes = [];
  for (const key of Array.from(groups.keys())) {
    const g = groups.get(key);
    if (g.positions.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(g.positions), 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(g.normals), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.uvs), 2));
    geo.setIndex(g.indices);
    const mesh = new THREE.Mesh(geo, getMeshMaterial(key));
    mesh.userData.block = key;
    mesh.chunkKey = chunkKeyOf(cx, cz);
    // compute bounding sphere manually (this three build lacks computeBoundingSphere)
    const posAttr = geo.getAttribute("position");
    const arr = posAttr.array;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < arr.length; i += 3) {
      const x = arr[i], y = arr[i + 1], z = arr[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const center = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    const radius = Math.max(
      Math.abs(center.x - minX), Math.abs(maxX - center.x),
      Math.abs(center.y - minY), Math.abs(maxY - center.y),
      Math.abs(center.z - minZ), Math.abs(maxZ - center.z)
    ) + 0.5;
    mesh.boundingSphere = new THREE.Sphere(center, radius);
    meshes.push(mesh);
  }
  return meshes;
};

World.prototype.rebuildChunk = function(cx, cz) {
  const key = chunkKeyOf(cx, cz);
  const meshes = this.buildMeshes(cx, cz);
  const oldMeshes = this.chunkMeshes.get(key);
  if (oldMeshes) {
    for (let i = 0; i < oldMeshes.length; i++) {
      const m = oldMeshes[i];
      this.scene.remove(m);
      m.geometry.dispose();
    }
  }
  const fresh = [];
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i];
    this.scene.add(m);
    fresh.push(m);
  }
  this.chunkMeshes.set(key, fresh);
  return fresh;
};

World.prototype.getChunkForPos = function(x, z) {
  return this.getChunk(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE));
};
