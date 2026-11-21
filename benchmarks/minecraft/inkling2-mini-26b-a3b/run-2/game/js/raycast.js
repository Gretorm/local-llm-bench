// ------------------------------------------------------------------
// Voxel DDA raycast — returns the first solid/visible block hit along
// a ray, including the face normal. Used for break/place targeting.
// ------------------------------------------------------------------
const Raycast = (() => {
  function trace(ox, oy, oz, dx, dy, dz, maxDist) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;

    let tMaxX, tMaxY, tMaxZ;
    if (dx > 0) tMaxX = (x + 1 - ox) * tDeltaX;
    else if (dx < 0) tMaxX = (ox - x) * tDeltaX;
    else tMaxX = Infinity;

    if (dy > 0) tMaxY = (y + 1 - oy) * tDeltaY;
    else if (dy < 0) tMaxY = (oy - y) * tDeltaY;
    else tMaxY = Infinity;

    if (dz > 0) tMaxZ = (z + 1 - oz) * tDeltaZ;
    else if (dz < 0) tMaxZ = (oz - z) * tDeltaZ;
    else tMaxZ = Infinity;

    let faceX = 0, faceY = 0, faceZ = 0;
    let t = 0;
    const eps = 1e-9;

    while (t <= maxDist) {
      const id = World.get(x, y, z);
      if (id !== 0 && id !== 12) { // skip air and water (water not placeable/breakable here)
        return { x, y, z, nx: faceX, ny: faceY, nz: faceZ, distance: t, blockId: id };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        t = tMaxX; x += stepX; tMaxX += tDeltaX;
        faceX = -stepX; faceY = 0; faceZ = 0;
      } else if (tMaxY < tMaxZ) {
        t = tMaxY; y += stepY; tMaxY += tDeltaY;
        faceX = 0; faceY = -stepY; faceZ = 0;
      } else {
        t = tMaxZ; z += stepZ; tMaxZ += tDeltaZ;
        faceX = 0; faceY = 0; faceZ = -stepZ;
      }
    }
    return null;
  }

  return { trace };
})();
