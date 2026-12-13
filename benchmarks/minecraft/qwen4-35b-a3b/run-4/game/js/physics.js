/* physics.js — AABB collision & movement shared by player and mobs. */
(function (root) {
  "use strict";

  const EPS = 1e-4;

  function blockSolid(world, x, y, z) {
    const id = world.getBlock(x, y, z);
    return id !== 0 && Blocks.BLOCKS[id].solid;
  }

  // Does the AABB (feet center x,z; y feet; half-width hw; height h) intersect any solid block?
  function collides(world, x, y, z, hw, h) {
    const x0 = Math.floor(x - hw), x1 = Math.floor(x + hw);
    const y0 = Math.floor(y), y1 = Math.floor(y + h - EPS);
    const z0 = Math.floor(z - hw), z1 = Math.floor(z + hw);
    for (let bx = x0; bx <= x1; bx++) {
      for (let by = y0; by <= y1; by++) {
        for (let bz = z0; bz <= z1; bz++) {
          if (blockSolid(world, bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  // Move an entity one axis at a time with collision resolution.
  // ent: {pos:{x,y,z}, vel:{x,y,z}, hw, height, onGround}
  // Returns {onGround, hitX, hitZ, hitCeiling}
  function move(world, ent, dt) {
    const res = { onGround: false, hitX: false, hitZ: false, hitCeiling: false };
    const axes = ["x", "y", "z"];
    for (const axis of axes) {
      const delta = ent.vel[axis] * dt;
      if (delta === 0) continue;
      const old = ent.pos[axis];
      ent.pos[axis] = old + delta;
      if (!collides(world, ent.pos.x, ent.pos.y, ent.pos.z, ent.hw, ent.height)) continue;
      // resolve: clamp against the blocking slab
      if (axis === "y") {
        if (delta < 0) {
          // find highest block top we hit: snap feet to top of the lowest blocking block
          let snap = null;
          const y0 = Math.floor(ent.pos.y), y1 = Math.floor(ent.pos.y + ent.height - EPS);
          const x0 = Math.floor(ent.pos.x - ent.hw), x1 = Math.floor(ent.pos.x + ent.hw);
          const z0 = Math.floor(ent.pos.z - ent.hw), z1 = Math.floor(ent.pos.z + ent.hw);
          for (let bx = x0; bx <= x1; bx++)
            for (let bz = z0; bz <= z1; bz++)
              for (let by = y0; by <= y1; by++) {
                if (blockSolid(world, bx, by, bz)) {
                  if (snap === null || by + 1 > snap) snap = by + 1;
                }
              }
          if (snap !== null) ent.pos.y = snap;
          ent.vel.y = 0;
          res.onGround = true;
        } else {
          ent.pos.y = old;
          ent.vel.y = 0;
          res.hitCeiling = true;
        }
      } else {
        // horizontal: clamp to the boundary of the blocking block(s)
        let clamp = null;
        const hw = ent.hw;
        const y0 = Math.floor(ent.pos.y), y1 = Math.floor(ent.pos.y + ent.height - EPS);
        const other1 = axis === "x" ? "z" : "x";
        const o0 = Math.floor(ent.pos[other1] - hw), o1 = Math.floor(ent.pos[other1] + hw);
        if (delta > 0) {
          const b = Math.floor(ent.pos[axis] + hw);
          for (let by = y0; by <= y1; by++)
            for (let bo = o0; bo <= o1; bo++) {
              const bx = axis === "x" ? b : bo;
              const bz = axis === "z" ? b : bo;
              if (blockSolid(world, bx, by, bz)) {
                const target = b - hw - EPS;
                if (clamp === null || target < clamp) clamp = target;
              }
            }
        } else {
          const b = Math.floor(ent.pos[axis] - hw);
          for (let by = y0; by <= y1; by++)
            for (let bo = o0; bo <= o1; bo++) {
              const bx = axis === "x" ? b : bo;
              const bz = axis === "z" ? b : bo;
              if (blockSolid(world, bx, by, bz)) {
                const target = b + 1 + hw + EPS;
                if (clamp === null || target > clamp) clamp = target;
              }
            }
        }
        if (clamp !== null) {
          ent.pos[axis] = clamp;
        } else {
          ent.pos[axis] = old;
        }
        ent.vel[axis] = 0;
        if (axis === "x") res.hitX = true; else res.hitZ = true;
      }
    }
    return res;
  }

  // Raycast (Amanatides & Woo DDA). Returns {x,y,z (block), nx,ny,nz (face normal), dist} or null.
  function raycast(world, ox, oy, oz, dx, dy, dz, maxDist) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tMaxX = dx !== 0 ? ((dx > 0 ? (x + 1 - ox) : (ox - x)) * tDeltaX) : Infinity;
    let tMaxY = dy !== 0 ? ((dy > 0 ? (y + 1 - oy) : (oy - y)) * tDeltaY) : Infinity;
    let tMaxZ = dz !== 0 ? ((dz > 0 ? (z + 1 - oz) : (oz - z)) * tDeltaZ) : Infinity;
    let nx = 0, ny = 0, nz = 0;
    let t = 0;
    for (let i = 0; i < 256; i++) {
      const id = world.getBlock(x, y, z);
      if (id !== 0 && !Blocks.BLOCKS[id].liquid) {
        // hit (water is skipped so you can target the ground under shallow water)
        return { x, y, z, nx, ny, nz, dist: t, id };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
      if (t > maxDist) return null;
    }
    return null;
  }

  // Ray vs AABB (for attacking mobs). Returns distance or null.
  function rayAABB(ox, oy, oz, dx, dy, dz, min, max, maxDist) {
    let tmin = 0, tmax = maxDist;
    for (let a = 0; a < 3; a++) {
      const o = [ox, oy, oz][a], d = [dx, dy, dz][a];
      const lo = min[a], hi = max[a];
      if (Math.abs(d) < 1e-8) {
        if (o < lo || o > hi) return null;
      } else {
        let t1 = (lo - o) / d, t2 = (hi - o) / d;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }

  const P = { collides, move, raycast, rayAABB, blockSolid };
  root.Phys = P;
  if (typeof module !== "undefined" && module.exports) module.exports = P;
})(typeof window !== "undefined" ? window : globalThis);