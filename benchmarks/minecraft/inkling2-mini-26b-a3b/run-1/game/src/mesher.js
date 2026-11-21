// Chunk mesh builder: culls hidden faces, bakes classic directional shading.
import * as THREE from '../vendor/three.module.js';
import { ID, BLOCKS, isOpaqueSolid } from './blocks.js';
import { CHUNK, HEIGHT } from './world.js';
import { uvFor } from './textures.js';

const FACES = [
  { name: 'py', normal: [0, 1, 0],  shade: 1.0,  corner: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { name: 'ny', normal: [0, -1, 0], shade: 0.5,  corner: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { name: 'pz', normal: [0, 0, 1],  shade: 0.8,  corner: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { name: 'nz', normal: [0, 0, -1], shade: 0.8,  corner: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  { name: 'px', normal: [1, 0, 0],  shade: 0.6,  corner: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { name: 'nx', normal: [-1, 0, 0], shade: 0.6,  corner: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
];

const DIR = {
  py: [0, 1, 0], ny: [0, -1, 0], pz: [0, 0, 1], nz: [0, 0, -1], px: [1, 0, 0], nx: [-1, 0, 0],
};

const idx = (lx, lz, y) => (lx * CHUNK + lz) * HEIGHT + y;

function pushQuad(arr, corners, normal, uvR, shade) {
  const base = arr.position.length / 3;
  const u = [uvR.u0, uvR.u1, uvR.u1, uvR.u0];
  const v = [uvR.v0, uvR.v0, uvR.v1, uvR.v1];
  // corners order: BL, BR, TR, TL
  for (let i = 0; i < 4; i++) {
    arr.position.push(corners[i][0], corners[i][1], corners[i][2]);
    arr.normal.push(normal[0], normal[1], normal[2]);
    arr.uv.push(u[i], v[i]);
    arr.color.push(shade, shade, shade);
  }
  arr.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function newArrays() {
  return { position: [], normal: [], uv: [], color: [], index: [] };
}

function makeGeometry(arr) {
  if (arr.index.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(arr.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(arr.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(arr.color, 3));
  g.setIndex(arr.index);
  g.computeBoundingSphere();
  return g;
}

export function buildChunkMeshes(world, chunk, cells) {
  const opaque = newArrays();
  const transparent = newArrays();

  for (let lx = 0; lx < CHUNK; lx++) {
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let y = 0; y < HEIGHT; y++) {
        const id = chunk.data[idx(lx, lz, y)];
        if (id === ID.AIR) continue;
        const b = BLOCKS[id];
        const wx = chunk.cx * CHUNK + lx;
        const wz = chunk.cz * CHUNK + lz;

        if (id === ID.FLOWER) {
          // two crossing quads (+/-z, +/-x) around the cell centre
          const uvR = uvFor(cells, 'flower');
          const cx = lx + 0.5, cz = lz + 0.5;
          const quadA = [[cx - 0.5, y, cz], [cx + 0.5, y, cz], [cx + 0.5, y + 1, cz], [cx - 0.5, y + 1, cz]];
          const quadB = [[cx, y, cz - 0.5], [cx, y, cz + 0.5], [cx, y + 1, cz + 0.5], [cx, y + 1, cz - 0.5]];
          pushQuad(opaque, quadA, [0, 0, 1], uvR, 0.82);
          pushQuad(opaque, quadB, [1, 0, 0], uvR, 0.82);
          continue;
        }

        const isWater = id === ID.WATER;
        const isGlass = id === ID.GLASS;
        const isTrans = isWater || isGlass;
        const target = isTrans ? transparent : opaque;

        for (const f of FACES) {
          const [dx, dy, dz] = DIR[f.name];
          const nId = world.getBlock(wx + dx, y + dy, wz + dz);
          if (isOpaqueSolid(nId)) continue;
          if (isWater && nId === ID.WATER) continue;
          if (isGlass && nId === ID.GLASS) continue;

          const texKey =
            f.name === 'py' ? b.faces.top :
            f.name === 'ny' ? b.faces.bottom :
            b.faces.side;
          if (!texKey) continue;
          const uvR = uvFor(cells, texKey);
          const corners = f.corner.map(([c0, c1, c2]) => [lx + c0, y + c1, lz + c2]);
          pushQuad(target, corners, f.normal, uvR, f.shade);
        }
      }
    }
  }

  return {
    opaque: makeGeometry(opaque),
    transparent: makeGeometry(transparent),
  };
}

export { idx };
