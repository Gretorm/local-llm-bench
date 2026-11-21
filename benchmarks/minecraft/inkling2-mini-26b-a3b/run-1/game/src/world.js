// World: chunk storage + procedural generation + voxel raycast.
import { ID, BLOCKS, isSolid } from './blocks.js';
import { noise2, noise3, fbm2, smoothstep, lerp, clamp, mulberry32 } from './noise.js';

export const CHUNK = 16;
export const HEIGHT = 128;
export const WATER_LEVEL = 28;

const idx = (lx, lz, y) => (lx * CHUNK + lz) * HEIGHT + y;
const keyOf = (cx, cz) => String(cx) + "|" + String(cz);

function hashInt(x, y, z, seed) {
  let h = (x | 0) * 0x27d4eb2d + (y | 0) * 0x165667b1 + (z | 0) * 0x9e3779b1 + (seed | 0) * 0x85ebca6b;
  h = (h ^ (h >>> 15)) * 0x8c2d05c3 | 0;
  h = (h ^ (h >>> 13)) * 0x1b94c0e5 | 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

function biomeAt(wx, wz, seed) {
  const temp = noise2(wx * 0.0045, wz * 0.0045, seed + 101);
  const moist = noise2(wx * 0.0063, wz * 0.0063, seed + 202);
  const mountain = noise2(wx * 0.005, wz * 0.005, seed + 303);
  const hills = fbm2(wx * 0.008, wz * 0.008, 3, seed + 5);
  const mMask = smoothstep(0.62, 0.80, mountain);

  const d = Math.sqrt(wx * wx + wz * wz);

  let elevation = 34 + hills * 20; // 34..54
  if (temp > 0.60 && moist < 0.45) elevation += 4; // desert plateau
  elevation += mMask * 22; // mountain peaks

  // flatten near the spawn so the starting area is gentle plains
  const blend = smoothstep(20, 96, d);
  const flat = 38 + hills * 8;
  elevation = lerp(flat, elevation, blend);

  let biome = 'plains';
  if (blend > 0.4 && temp > 0.60 && moist < 0.45) biome = 'desert';
  if (blend > 0.4 && mMask > 0.15) biome = 'mountain';
  return { elevation, biome, blend, hills };
}

function setBlockAt(chunk, lx, lz, y, id) {
  if (lx >= 0 && lx < CHUNK && lz >= 0 && lz < CHUNK && y >= 0 && y < HEIGHT) {
    chunk.data[idx(lx, lz, y)] = id;
  }
}

function getBlockLocal(chunk, lx, lz, y) {
  if (y < 0 || y >= HEIGHT || lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) return ID.AIR;
  return chunk.data[idx(lx, lz, y)];
}

function topBlockAt(chunk, lx, lz) {
  for (let y = HEIGHT - 1; y > 1; y--) {
    const id = getBlockLocal(chunk, lx, lz, y);
    if (id !== ID.AIR && id !== ID.WATER) return { id, y };
  }
  return null;
}

function placeTrees(world, chunk) {
  const seed = world.seed;
  const rng = mulberry32(hashInt(chunk.cx, chunk.cz, 0, seed + 17) >>> 0);
  const mountain = chunk.biomeMap.size > 0 && [...chunk.biomeMap.values()].every(b => b === 'mountain');
  const desert = allBiomes(chunk, 'desert');
  const plains = !desert && !mountain;
  const treeCount = desert ? 0 : (mountain ? 1 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 3));
  if (treeCount === 0 || !plains && !mountain && !desert) return;

  for (let t = 0; t < treeCount; t++) {
    const tx = 2 + Math.floor(rng() * (CHUNK - 4));
    const tz = 2 + Math.floor(rng() * (CHUNK - 4));
    const biome = chunk.biomeMap.get(`${tx},${tz}`);
    if (biome === 'desert') continue;

    let base = -1;
    for (let y = HEIGHT - 2; y > 1; y--) {
      const id = getBlockLocal(chunk, tx, tz, y);
      if (isSolid(id) && id !== ID.BEDROCK) { base = y; break; }
    }
    if (base < 2) continue;
    const topId = getBlockLocal(chunk, tx, tz, base);
    if (topId !== ID.GRASS) continue; // only grass trees (mountain grass included)

    const trunkH = 4 + Math.floor(rng() * 3); // 4..6
    const leafY0 = base + trunkH - 2;
    const leafY1 = base + trunkH + 1;

    // leaves first (skipping occupied cells), then trunk
    for (let ly = leafY0; ly <= leafY1; ly++) {
      if (ly < 2 || ly > HEIGHT - 1) continue;
      const r = ly <= leafY0 + 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.abs(dx) + Math.abs(dz);
          if (d > r) continue;
          if (ly === leafY1 && d > 2) continue;
          const lx = tx + dx, lz = tz + dz;
          if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) continue;
          const cur = getBlockLocal(chunk, lx, lz, ly);
          if (cur === ID.AIR) setBlockAt(chunk, lx, lz, ly, ID.LEAVES);
        }
      }
    }
    for (let y = base + 1; y <= base + trunkH; y++) {
      const cur = getBlockLocal(chunk, tx, tz, y);
      if (cur === ID.AIR || cur === ID.LEAVES || cur === ID.WATER) {
        setBlockAt(chunk, tx, tz, y, ID.LOG);
      }
    }
  }
}

function allBiomes(chunk, name) {
  let count = 0;
  for (const v of chunk.biomeMap.values()) if (v === name) count++;
  return count === chunk.biomeMap.size && chunk.biomeMap.size > 0;
}

function placeFlowers(chunk) {
  const rng = mulberry32(hashInt(chunk.cx, chunk.cz, 0, 777) >>> 0);
  const count = 2 + Math.floor(rng() * 4); // 2..5
  for (let i = 0; i < count; i++) {
    const lx = 1 + Math.floor(rng() * (CHUNK - 2));
    const lz = 1 + Math.floor(rng() * (CHUNK - 2));
    const top = topBlockAt(chunk, lx, lz);
    if (!top) continue;
    const biome = chunk.biomeMap.get(`${lx},${lz}`);
    if (biome === 'desert') continue;
    if (top.id !== ID.GRASS && top.id !== ID.SNOW) continue;
    const above = getBlockLocal(chunk, lx, lz, top.y + 1);
    if (above !== ID.AIR) continue;
    setBlockAt(chunk, lx, lz, top.y + 1, ID.FLOWER);
  }
}

function generateChunkFull(world, cx, cz) {
  const chunk = { cx, cz, data: new Uint8Array(CHUNK * CHUNK * HEIGHT), biomeMap: new Map() };
  const seed = world.seed;

  for (let lz = 0; lz < CHUNK; lz++) {
    for (let lx = 0; lx < CHUNK; lx++) {
      const wx = cx * CHUNK + lx;
      const wz = cz * CHUNK + lz;
      const { elevation, biome } = biomeAt(wx, wz, seed);
      chunk.biomeMap.set(`${lx},${lz}`, biome);
      const top = Math.round(elevation);

      const desert = biome === 'desert';
      const mountain = biome === 'mountain';
      const nearWater = top <= WATER_LEVEL + 2;
      const snowPeaks = mountain && top > 62;

      let surfaceId = ID.GRASS;
      if (desert) surfaceId = ID.SAND;
      else if (snowPeaks) surfaceId = ID.SNOW;
      else if (nearWater) surfaceId = ID.SAND;

      for (let y = 0; y < HEIGHT; y++) {
        let id = ID.AIR;
        if (y <= 1) {
          id = ID.BEDROCK;
        } else if (y < top) {
          const belowTop = top - y;
          if (desert) {
            if (belowTop <= 5) id = ID.SAND;
            else if (belowTop <= 8) id = ID.DIRT;
            else id = ID.STONE;
          } else if (mountain) {
            if (belowTop <= 3) id = ID.DIRT;
            else id = ID.STONE;
          } else if (nearWater) {
            if (belowTop <= 5) id = ID.SAND;
            else if (belowTop <= 8) id = ID.DIRT;
            else id = ID.STONE;
          } else {
            if (belowTop <= 4) id = ID.DIRT;
            else id = ID.STONE;
          }
          if (id === ID.STONE && y > 2 && y < top - 3) {
            const h = hashInt(wx, wz, y, seed + 901);
            if (h < 0.016) id = ID.COAL_ORE;
            else if (h < 0.020) id = ID.IRON_ORE;
            else if (h < 0.024) id = ID.GOLD_ORE;
            else if (h < 0.0265) id = ID.DIAMOND_ORE;
            else if (h < 0.030) id = ID.GRAVEL;
          }
        } else if (y === top) {
          id = surfaceId;
        } else if (y <= WATER_LEVEL) {
          id = ID.WATER;
        }
        if (id !== ID.BEDROCK && id !== ID.AIR && id !== ID.WATER && id !== ID.FLOWER && y < top - 1) {
          const cave = noise3(wx / 30, y / 15, wz / 30, seed + 999);
          if (cave > 0.72) id = ID.AIR;
        }
        chunk.data[idx(lx, lz, y)] = id;
      }
    }
  }
  return chunk;
}

export function createWorld(seed) {
  const chunks = new Map();
  const world = {
    seed,
    chunks,
    getChunk,
    getBlock,
    setBlock,
    raycast,
    shouldTarget,
  };
  return world;

  function getChunk(cx, cz) {
    const key = keyOf(cx, cz);
    let chunk = chunks.get(key);
    if (!chunk) {
      chunk = generateChunkFull(world, cx, cz);
      chunks.set(key, chunk);
      placeTrees(world, chunk);
      placeFlowers(chunk);
    }
    return chunk;
  }

  function getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= HEIGHT) return ID.AIR;
    const cx = Math.floor(wx / CHUNK);
    const cz = Math.floor(wz / CHUNK);
    const chunk = getChunk(cx, cz);
    return getBlockLocal(chunk, wx - cx * CHUNK, wz - cz * CHUNK, wy);
  }

  function setBlock(wx, wy, wz, id) {
    if (wy < 0 || wy >= HEIGHT) return false;
    const cx = Math.floor(wx / CHUNK);
    const cz = Math.floor(wz / CHUNK);
    const chunk = getChunk(cx, cz);
    chunk.data[idx(wx - cx * CHUNK, wz - cz * CHUNK, wy)] = id;
    return true;
  }

  function shouldTarget(id) {
    const b = BLOCKS[id];
    return !!b && (b.solid || id === ID.WATER || id === ID.FLOWER);
  }

  function raycast(eye, dir, maxDist) {
    const ex = eye.x, ey = eye.y, ez = eye.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;
    let x = Math.floor(ex), y = Math.floor(ey), z = Math.floor(ez);
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tMaxX = dx > 0 ? (x + 1 - ex) / dx : (ex - x) / -dx;
    let tMaxY = dy > 0 ? (y + 1 - ey) / dy : (ey - y) / -dy;
    let tMaxZ = dz > 0 ? (z + 1 - ez) / dz : (ez - z) / -dz;
    let t = 0;
    let face = null;
    for (let i = 0; i < 256; i++) {
      const id = getBlock(x, y, z);
      if (shouldTarget(id)) {
        if (t <= maxDist) {
          return {
            block: { x, y, z, id },
            normal: face || { x: 0, y: 0, z: 0 },
            distance: t,
          };
        }
        return null;
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX;
        face = { x: -stepX, y: 0, z: 0 };
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY;
        face = { x: 0, y: -stepY, z: 0 };
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ;
        face = { x: 0, y: 0, z: -stepZ };
      }
      if (t > maxDist) return null;
    }
    return null;
  }

  return {
    seed,
    chunks,
    getChunk,
    getBlock,
    setBlock,
    raycast,
    shouldTarget,
  };
}
