// Chunk mesher: builds triangle soups from voxel data with per-vertex ambient occlusion.
// Produces three meshes per chunk: opaque, cutout (alpha-tested), water (blended).
// Vertex layout (7 floats): px,py,pz, u,v,emissive, shade

import { BLOCKS, AIR } from './blocks.js';
import { WORLD_HEIGHT, CHUNK_SIZE } from './world.js';

const CX = CHUNK_SIZE, CZ = CHUNK_SIZE;

// face tables: normal, corner order as (cu,cv) pairs, uv mapping mode
// cu/cv are corner coordinates in the face plane; uvFn converts them to atlas coords.
const FACES = [
  { // +X
    n: [1, 0, 0], uAxis: [0, 0, 1], vAxis: [0, 1, 0],
    corners: [[1, 0], [0, 0], [0, 1], [1, 1]],
    topFace: false,
  },
  { // -X
    n: [-1, 0, 0], uAxis: [0, 0, 1], vAxis: [0, 1, 0],
    corners: [[0, 0], [1, 0], [1, 1], [0, 1]],
    topFace: false,
  },
  { // +Y (top)
    n: [0, 1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
    corners: [[0, 0], [0, 1], [1, 1], [1, 0]],
    topFace: true,
  },
  { // -Y (bottom)
    n: [0, -1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
    corners: [[0, 0], [1, 0], [1, 1], [0, 1]],
    topFace: true,
  },
  { // +Z
    n: [0, 0, 1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
    corners: [[0, 0], [1, 0], [1, 1], [0, 1]],
    topFace: false,
  },
  { // -Z
    n: [0, 0, -1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
    corners: [[1, 0], [0, 0], [0, 1], [1, 1]],
    topFace: false,
  },
];

const FACE_SHADE = [0.75, 0.75, 1.0, 0.55, 0.85, 0.85]; // px,nx,py,ny,pz,nz
const AO_MULT = [0.42, 0.62, 0.8, 1.0];

const idx = (x, y, z) => (y * CZ + z) * CX + x;

class ChunkBuilder {
  constructor(uv) {
    this.verts = []; // interleaved
    this.uv = uv;
  }
  push(px, py, pz, u, v, e, s) {
    this.verts.push(px, py, pz, u, v, e, s);
  }
  quad(f, x, y, z, texUv, emissive, aoLevels) {
    const c = f.corners;
    const p = (cu, cv) => {
      return [
        x + f.n[0] + cu * f.uAxis[0] + cv * f.vAxis[0],
        y + f.n[1] + cu * f.uAxis[1] + cv * f.vAxis[1],
        z + f.n[2] + cu * f.uAxis[2] + cv * f.vAxis[2],
      ];
    };
    const v0 = p(c[0][0], c[0][1]), v1 = p(c[1][0], c[1][1]), v2 = p(c[2][0], c[2][1]), v3 = p(c[3][0], c[3][1]);
    const uvAt = (cu, cv) => f.topFace
      ? [texUv.u0 + cu * (texUv.u1 - texUv.u0), texUv.v0 + cv * (texUv.v1 - texUv.v0)]
      : [texUv.u0 + cu * (texUv.u1 - texUv.u0), texUv.v1 - cv * (texUv.v1 - texUv.v0)];
    const uvs = [uvAt(c[0][0], c[0][1]), uvAt(c[1][0], c[1][1]), uvAt(c[2][0], c[2][1]), uvAt(c[3][0], c[3][1])];
    const verts = [v0, v1, v2, v3];
    const order = [0, 1, 2, 0, 2, 3];
    for (const oi of order) {
      const vi = verts[oi];
      const shade = FACE_SHADE[facesIndex(f)] * AO_MULT[aoLevels[oi]];
      this.push(vi[0], vi[1], vi[2], uvs[oi][0], uvs[oi][1], emissive, shade);
    }
  }
}

function facesIndex(f) {
  // map face object back to its index in FACES for shading
  for (let i = 0; i < FACES.length; i++) if (FACES[i] === f) return i;
  return 0;
}

export function meshChunk(chunk, world) {
  const data = chunk.data;
  const ox = chunk.cx * CX, oz = chunk.cz * CZ;

  const opaqueB = new ChunkBuilder();
  const cutoutB = new ChunkBuilder();
  const waterB = new ChunkBuilder();
  const crossB = new ChunkBuilder();

  const at = (wx, wy, wz) => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return AIR;
    if (wx < ox || wx >= ox + CX || wz < oz || wz >= oz + CZ) return world.get(wx, wy, wz);
    return data[idx(wx - ox, wy, wz - oz)];
  };
  const opaqueAt = (wx, wy, wz) => {
    const b = at(wx, wy, wz);
    return b !== AIR && BLOCKS[b] && BLOCKS[b].opaque;
  };

  for (let y = 0; y < WORLD_HEIGHT; y++) {
    for (let z = 0; z < CZ; z++) {
      for (let x = 0; x < CX; x++) {
        const id = data[idx(x, y, z)];
        if (id === AIR) continue;
        const def = BLOCKS[id];
        if (!def) continue;
        const wx = ox + x, wz = oz + z;

        if (def.cross) {
          // two diagonal quads, double-sided
          addCross(crossB, wx, y, wz, def, world);
          continue;
        }

        const isWater = id === 9;
        const builder = isWater ? waterB : (def.pass === 1 ? cutoutB : opaqueB);

        for (let fi = 0; fi < 6; fi++) {
          const f = FACES[fi];
          const nx = wx + f.n[0], ny = y + f.n[1], nz = wz + f.n[2];
          const nb = at(nx, ny, nz);
          const nDef = nb !== AIR ? BLOCKS[nb] : null;

          let skip = false;
          if (isWater) {
            // water: render face only if neighbour is not water and not opaque
            if (nb === id || (nDef && nDef.opaque)) skip = true;
            if (fi === 2 && nb !== AIR) skip = true; // top face only against air
          } else if (nDef) {
            if (nDef.opaque) skip = true;
            else if (nb === id && def.opaque) skip = true; // glass/glass: keep faces
          }
          if (skip) continue;

          let tex;
          if (fi === 2) tex = def.top;
          else if (fi === 3) tex = def.bottom || def.top;
          else tex = def.side || def.top;
          const uv = world.uv(tex);
          const emissive = def.emissive ? 1 : 0;

          // AO levels for the 4 corners
          const ao = [0, 0, 0, 0];
          const fdu = f.uAxis, fdv = f.vAxis;
          for (let ci = 0; ci < 4; ci++) {
            const cu = f.corners[ci][0] * 2 - 1, cv = f.corners[ci][1] * 2 - 1;
            const s1 = opaqueAt(nx + cu * fdu[0], ny + cu * fdu[1], nz + cu * fdu[2]) ? 1 : 0;
            const s2 = opaqueAt(nx + cv * fdv[0], ny + cv * fdv[1], nz + cv * fdv[2]) ? 1 : 0;
            let corner = 0;
            if (!(s1 && s2)) {
              corner = s1 + s2 + (opaqueAt(nx + cu * fdu[0] + cv * fdv[0], ny + cu * fdu[1] + cv * fdv[1], nz + cu * fdu[2] + cv * fdv[2]) ? 1 : 0);
            }
            ao[ci] = 3 - corner;
          }
          builder.quad(f, wx, y, wz, uv, emissive, ao);
        }
      }
    }
  }

  return {
    opaque: new Float32Array(opaqueB.verts),
    cutout: new Float32Array(cutoutB.verts),
    water: new Float32Array(waterB.verts),
    cross: new Float32Array(crossB.verts),
  };
}

function addCross(builder, wx, y, wz, def, world) {
  const uv = world.uv(def.top);
  const x0 = wx, z0 = wz, y0 = y;
  const quads = [
    // diagonal 1: from (x0+0.15,z0+0.15) to (x0+0.85,z0+0.85)
    [[x0 + 0.15, y0, z0 + 0.15], [x0 + 0.85, y0, z0 + 0.85], [x0 + 0.85, y0 + 1, z0 + 0.85], [x0 + 0.15, y0 + 1, z0 + 0.15]],
    // diagonal 2
    [[x0 + 0.85, y0, z0 + 0.15], [x0 + 0.15, y0, z0 + 0.85], [x0 + 0.15, y0 + 1, z0 + 0.85], [x0 + 0.85, y0 + 1, z0 + 0.15]],
  ];
  for (const q of quads) {
    for (const wi of [0, 1, 2, 0, 2, 3]) {
      const v = q[wi];
      const uvp = [[uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]][wi];
      builder.push(v[0], v[1], v[2], uvp[0], uvp[1], 0, wi < 2 ? 0.9 : 1.0);
    }
  }
}