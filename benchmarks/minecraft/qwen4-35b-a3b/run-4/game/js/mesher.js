/* mesher.js — builds chunk geometry (opaque + water queues) with ambient occlusion.
 * Pure data: takes a World, returns vertex/index arrays. */
(function (root) {
  "use strict";

  const CHUNK = WorldMod.CHUNK;
  const HEIGHT = WorldMod.HEIGHT;

  const FACE_SHADE = [0.62, 0.62, 1.0, 0.5, 0.8, 0.8]; // +X,-X,+Y,-Y,+Z,-Z
  const AO_MUL = [0.45, 0.65, 0.82, 1.0];

  // face definitions: normal axis (0=x,1=y,2=z), sign, tangent axes, corner sign order (bl,br,tr,tl)
  const FACES = [
    { n: 0, s: 1, t: [1, 2], corners: [[-1, 1], [-1, -1], [1, -1], [1, 1]] },   // +X
    { n: 0, s: -1, t: [1, 2], corners: [[-1, -1], [-1, 1], [1, 1], [1, -1]] },  // -X
    { n: 1, s: 1, t: [0, 2], corners: [[-1, 1], [1, 1], [1, -1], [-1, -1]] },   // +Y
    { n: 1, s: -1, t: [0, 2], corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },  // -Y
    { n: 2, s: 1, t: [0, 1], corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },   // +Z
    { n: 2, s: -1, t: [0, 1], corners: [[1, -1], [-1, -1], [-1, 1], [1, 1]] },  // -Z
  ];

  const TILE_UV_INSET = 0.04; // fraction of tile to avoid atlas bleeding

  function tileUV(tile, u, v) {
    const tx = tile % 16, ty = Math.floor(tile / 16);
    const uu = TILE_UV_INSET + u * (1 - 2 * TILE_UV_INSET);
    const vv = TILE_UV_INSET + v * (1 - 2 * TILE_UV_INSET);
    return [(tx + uu) / 16, (ty + vv) / 16];
  }

  function tileOf(blockDef, faceIdx) {
    const t = blockDef.tiles;
    if (t.all !== undefined) return t.all;
    if (faceIdx === 2) return t.top;
    if (faceIdx === 3) return t.bottom;
    return t.side;
  }

  function isOpaque(id) {
    if (id === 0) return false;
    const b = Blocks.BLOCKS[id];
    return b.solid && !b.transparent;
  }

  function isCutoutNeighbor(id) {
    // leaves/glass: faces against them are drawn (they're transparent)
    return id === 0 || Blocks.BLOCKS[id].transparent;
  }

  class MeshBuilder {
    constructor() {
      this.verts = [];   // opaque queue: x,y,z,u,v,light
      this.idx = [];
      this.wverts = [];  // water queue
      this.widx = [];
      this.vcount = 0;
      this.wcount = 0;
    }

    face(queue, vbase, positions, uvs, lights) {
      // positions: 4x3, uvs: 4x2, lights: 4
      const start = queue === this.idx ? this.vcount : this.wcount;
      for (let i = 0; i < 4; i++) {
        (queue === this.idx ? this.verts : this.wverts).push(
          positions[i][0], positions[i][1], positions[i][2],
          uvs[i][0], uvs[i][1], lights[i]
        );
      }
      (queue === this.idx ? this.idx : this.widx).push(
        start, start + 1, start + 2, start, start + 2, start + 3
      );
      if (queue === this.idx) this.vcount += 4; else this.wcount += 4;
    }

    result() {
      return {
        opaque: {
          verts: new Float32Array(this.verts),
          indices: this.idx.length ? new Uint32Array(this.idx) : null,
          count: this.vcount,
        },
        water: {
          verts: new Float32Array(this.wverts),
          indices: this.widx.length ? new Uint32Array(this.widx) : null,
          count: this.wcount,
        },
      };
    }
  }

  // Build the mesh for one chunk. Returns {opaque, water}.
  function buildChunkMesh(world, ch) {
    const mb = new MeshBuilder();
    const wx0 = ch.cx * CHUNK, wz0 = ch.cz * CHUNK;
    const blocks = ch.blocks;

    for (let y = 0; y < HEIGHT; y++) {
      for (let z = 0; z < CHUNK; z++) {
        for (let x = 0; x < CHUNK; x++) {
          const id = blocks[(y << 8) | (z << 4) | x];
          if (id === 0) continue;
          const def = Blocks.BLOCKS[id];
          const wx = wx0 + x, wz = wz0 + z;

          if (def.cross) {
            // two diagonal quads, double-sided, full bright
            const t = def.tiles.all;
            const quads = [
              [[0.15, 0, 0.15], [0.85, 0, 0.85], [0.85, 1, 0.85], [0.15, 1, 0.15]],
              [[0.85, 0, 0.15], [0.15, 0, 0.85], [0.15, 1, 0.85], [0.85, 1, 0.15]],
            ];
            const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
            for (const q of quads) {
              const pos = q.map((p) => [wx + p[0], y + p[1], wz + p[2]]);
              mb.face(mb.idx, 0, pos, uvs.map((uv) => tileUV(t, uv[0], uv[1])), [1, 1, 1, 1]);
              // reversed winding for back side
              mb.face(mb.idx, 0, [pos[3], pos[2], pos[1], pos[0]], [uvs[3], uvs[2], uvs[1], uvs[0]], [1, 1, 1, 1]);
            }
            continue;
          }

          if (def.liquid) {
            // water: top face (lowered if air above) + sides against non-water non-opaque
            const above = world.peekBlock(wx, y + 1, wz);
            const isSurface = above !== 12;
            const topY = isSurface && (above === 0 || Blocks.BLOCKS[above].transparent || Blocks.BLOCKS[above].cross) ? 0.87 : 1.0;
            const t = def.tiles.all;
            if (isSurface) {
              const pos = [
                [wx, y + topY, wz + 1], [wx + 1, y + topY, wz + 1],
                [wx + 1, y + topY, wz], [wx, y + topY, wz],
              ];
              const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]].map((uv) => tileUV(t, uv[0], uv[1]));
              mb.face(mb.widx, 0, pos, uvs, [1, 1, 1, 1]);
            }
            // sides
            for (let f = 0; f < 6; f++) {
              const F = FACES[f];
              if (F.n === 1) continue; // skip top/bottom (top handled, bottom hidden)
              const nx = wx + (F.n === 0 ? F.s : 0);
              const ny = y + (F.n === 1 ? F.s : 0);
              const nz = wz + (F.n === 2 ? F.s : 0);
              const nid = world.peekBlock(nx, ny, nz);
              if (nid === 12 || isOpaque(nid)) continue;
              const pos = facePositions(wx, y, wz, F, 0, topY);
              const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]].map((uv) => tileUV(t, uv[0], uv[1]));
              mb.face(mb.widx, 0, pos, uvs, [FACE_SHADE[f], FACE_SHADE[f], FACE_SHADE[f], FACE_SHADE[f]]);
            }
            continue;
          }

          // opaque / cutout blocks: 6 faces with culling + AO
          for (let f = 0; f < 6; f++) {
            const F = FACES[f];
            const nx = wx + (F.n === 0 ? F.s : 0);
            const ny = y + (F.n === 1 ? F.s : 0);
            const nz = wz + (F.n === 2 ? F.s : 0);
            const nid = world.peekBlock(nx, ny, nz);
            if (!isCutoutNeighbor(nid)) continue;
            if (nid === id && (id === 8 || id === 10 || id === 17)) continue; // cull same-type for leaves/glass/ice

            const tile = tileOf(def, f);
            const positions = facePositions(wx, y, wz, F, 0, 1);
            const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
            const lights = [];
            for (let c = 0; c < 4; c++) {
              const [sa, sb] = F.corners[c];
              let ao = 3;
              if (!(sa === 0 && sb === 0)) {
                // sample neighbors in the plane offset by the face normal
                const p = [nx, ny, nz];
                p[F.t[0]] += sa;
                p[F.t[1]] += sb;
                const s1 = isOpaque(world.peekBlock(
                  nx + (F.t[0] === 0 ? sa : 0),
                  ny + (F.t[0] === 1 ? sa : 0),
                  nz + (F.t[0] === 2 ? sa : 0)
                )) ? 1 : 0;
                const s2 = isOpaque(world.peekBlock(
                  nx + (F.t[1] === 0 ? sb : 0),
                  ny + (F.t[1] === 1 ? sb : 0),
                  nz + (F.t[1] === 2 ? sb : 0)
                )) ? 1 : 0;
                const co = isOpaque(world.peekBlock(p[0], p[1], p[2])) ? 1 : 0;
                ao = (s1 && s2) ? 0 : 3 - (s1 + s2 + co);
              }
              lights.push(FACE_SHADE[f] * AO_MUL[ao]);
            }
            mb.face(mb.idx, 0, positions, uvs.map((uv) => tileUV(tile, uv[0], uv[1])), lights);
          }
        }
      }
    }
    return mb.result();
  }

  // 4 corner positions of a face; topY scales the +Y extent (for lowered water)
  function facePositions(wx, y, wz, F, unused, topY) {
    const pos = [];
    for (let c = 0; c < 4; c++) {
      const [sa, sb] = F.corners[c];
      const p = [0, 0, 0];
      // normal axis offset
      p[F.n] = F.s > 0 ? 1 : 0;
      // tangent axes
      p[F.t[0]] = sa > 0 ? 1 : 0;
      p[F.t[1]] = sb > 0 ? 1 : 0;
      // water top lowering: if this corner is at the top of the block, lower it
      if (F.n !== 1 && topY < 1) {
        if (p[1] === 1) p[1] = topY;
      }
      pos.push([wx + p[0], y + p[1], wz + p[2]]);
    }
    return pos;
  }

  // Single-block mesh in local coords (0..1 cube) for overlays (break crack, highlight).
  // tileOverride: array of 6 tile indices or null to use block tiles.
  function singleBlockMesh(id, tileOverride) {
    const def = Blocks.BLOCKS[id];
    const verts = [], idx = [];
    let vc = 0;
    for (let f = 0; f < 6; f++) {
      const F = FACES[f];
      const positions = facePositions(0, 0, 0, F, 0, 1);
      const tile = tileOverride ? tileOverride[f] : tileOf(def, f);
      const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]].map((uv) => tileUV(tile, uv[0], uv[1]));
      const shade = FACE_SHADE[f];
      for (let i = 0; i < 4; i++) {
        verts.push(positions[i][0], positions[i][1], positions[i][2], uvs[i][0], uvs[i][1], shade);
      }
      idx.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
      vc += 4;
    }
    return { verts: new Float32Array(verts), indices: new Uint32Array(idx), count: vc };
  }

  // Box mesh from (0,0,0) to (w,h,d), single tile or array of 6 tiles.
  function boxMesh(w, h, d, tile) {
    const verts = [], idx = [];
    let vc = 0;
    for (let f = 0; f < 6; f++) {
      const F = FACES[f];
      const t = Array.isArray(tile) ? tile[f] : tile;
      const pos = [];
      for (let c = 0; c < 4; c++) {
        const [sa, sb] = F.corners[c];
        const p = [0, 0, 0];
        p[F.n] = F.s > 0 ? 1 : 0;
        p[F.t[0]] = sa > 0 ? 1 : 0;
        p[F.t[1]] = sb > 0 ? 1 : 0;
        pos.push([p[0] * w, p[1] * h, p[2] * d]);
      }
      const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]].map((uv) => tileUV(t, uv[0], uv[1]));
      for (let i = 0; i < 4; i++) {
        verts.push(pos[i][0], pos[i][1], pos[i][2], uvs[i][0], uvs[i][1], FACE_SHADE[f]);
      }
      idx.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
      vc += 4;
    }
    return { verts: new Float32Array(verts), indices: new Uint32Array(idx), count: vc };
  }

  const M = { buildChunkMesh, singleBlockMesh, boxMesh, tileUV, FACE_SHADE, FACES };
  root.Mesher = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;
})(typeof window !== "undefined" ? window : globalThis);