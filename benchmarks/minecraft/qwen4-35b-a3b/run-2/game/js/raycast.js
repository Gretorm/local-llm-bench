/* ============================================================
 * raycast.js — voxel DDA raycast (Amanatides & Woo).
 * Used for block targeting (break/place/highlight).
 * ============================================================ */
'use strict';

/* Returns { x, y, z, nx, ny, nz, dist } for the first targetable
 * block along the ray, or null. Targetable = any block except air
 * and water. (nx,ny,nz) is the face normal of the hit face. */
function raycastVoxels(world, origin, dir, maxDist) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
  const stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
  const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;

  const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;

  let tMaxX = stepX !== 0
    ? ((stepX > 0 ? (x + 1 - origin.x) : (origin.x - x)) * tDeltaX)
    : Infinity;
  let tMaxY = stepY !== 0
    ? ((stepY > 0 ? (y + 1 - origin.y) : (origin.y - y)) * tDeltaY)
    : Infinity;
  let tMaxZ = stepZ !== 0
    ? ((stepZ > 0 ? (z + 1 - origin.z) : (origin.z - z)) * tDeltaZ)
    : Infinity;

  let nx = 0, ny = 0, nz = 0;
  let t = 0;
  // check the starting cell too (camera can be inside a plant block)
  if (isTargetable(world.getBlock(x, y, z))) {
    return { x, y, z, nx: 0, ny: 1, nz: 0, dist: 0 };
  }

  while (t <= maxDist) {
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX; t = tMaxX; tMaxX += tDeltaX;
      nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY; t = tMaxY; tMaxY += tDeltaY;
      nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ;
      nx = 0; ny = 0; nz = -stepZ;
    }
    if (y < 0 || y >= WORLD_HEIGHT) {
      if (tMaxX > maxDist && tMaxY > maxDist && tMaxZ > maxDist) break;
      continue;
    }
    if (isTargetable(world.getBlock(x, y, z))) {
      return { x, y, z, nx, ny, nz, dist: t };
    }
  }
  return null;
}

function isTargetable(id) {
  return id !== BLOCK.AIR && id !== BLOCK.WATER;
}