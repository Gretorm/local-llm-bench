/* mesher.js — builds BufferGeometry for chunks with face culling, atlas UVs and baked face shading. */
"use strict";

const Mesher = (() => {
  // face definitions: dir vector + 4 corner offsets + normal
  const FACES = [
    { // +x  (winding flipped: see index order below)
      dir: [1, 0, 0],
      corners: [[1, 1, 0], [1, 0, 0], [1, 1, 1], [1, 0, 1]],
      shade: 0.80, flip: true,
    },
    { // -x
      dir: [-1, 0, 0],
      corners: [[0, 1, 1], [0, 0, 1], [0, 1, 0], [0, 0, 0]],
      shade: 0.80, flip: true,
    },
    { // +y (top)
      dir: [0, 1, 0],
      corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]],
      shade: 1.0,
    },
    { // -y (bottom)
      dir: [0, -1, 0],
      corners: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]],
      shade: 0.55,
    },
    { // +z
      dir: [0, 0, 1],
      corners: [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1]],
      shade: 0.70,
    },
    { // -z
      dir: [0, 0, -1],
      corners: [[0, 1, 0], [1, 1, 0], [0, 0, 0], [1, 0, 0]],
      shade: 0.70,
    },
  ];
  // UV corners per face vertex (matches corner order above)
  const FACE_UVS = [[0, 1], [0, 0], [1, 1], [1, 0]];

  const INSET = 0.08 / Tex.ATLAS_PX; // bleed guard

  function tileUV(tile, u, v) {
    const tx = (tile % 16) / 16, ty = Math.floor(tile / 16) / 16;
    return [tx + u * (1 / 16 - INSET * 2) + INSET, ty + (1 - v) * (1 / 16 - INSET * 2) + INSET];
  }

  function buildChunkMeshes(world, chunk) {
    const ox = chunk.cx * CHUNK, oz = chunk.cz * CHUNK;
    const data = chunk.data;

    const opq = { pos: [], uv: [], col: [], nrm: [], idx: [] };
    const wat = { pos: [], uv: [], col: [], nrm: [], idx: [] };
    const gls = { pos: [], uv: [], col: [], nrm: [], idx: [] };
    const crs = { pos: [], uv: [], col: [], nrm: [], idx: [] };

    function getW(x, y, z) {
      // local fast path
      if (x >= 0 && x < CHUNK && z >= 0 && z < CHUNK && y >= 0 && y < WORLD_H) {
        return data[((y * CHUNK) + z) * CHUNK + x];
      }
      return world.getBlock(ox + x, y, oz + z);
    }

    function faceVisible(cur, neighbor) {
      if (neighbor === B.AIR) return true;
      const nb = BLOCKS[neighbor];
      if (nb.opaque) return false;
      if (cur === B.GLASS) return neighbor !== B.GLASS; // opaque neighbor face would z-fight
      if (cur === B.WATER) return neighbor === B.AIR || nb.cross;
      return true; // leaves & others next to transparent
    }

    for (let y = 0; y < WORLD_H; y++) {
      for (let z = 0; z < CHUNK; z++) {
        for (let x = 0; x < CHUNK; x++) {
          const id = data[(y * CHUNK + z) * CHUNK + x];
          if (id === B.AIR) continue;
          const b = BLOCKS[id];

          if (b.cross) {
            addCross(crs, x, y, z, id);
            continue;
          }

          const isWater = id === B.WATER;
          const target = isWater ? wat : (id === B.GLASS ? gls : opq);

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nb = getW(x + face.dir[0], y + face.dir[1], z + face.dir[2]);
            if (!faceVisible(id, nb)) continue;

            const base = target.pos.length / 3;
            const tile = blockTile(id, f);
            for (let ci = 0; ci < 4; ci++) {
              const c = face.corners[ci];
              target.pos.push(x + c[0], y + c[1], z + c[2]);
              target.nrm.push(face.dir[0], face.dir[1], face.dir[2]);
              let u, v;
              if (isWater) {
                // planar world-space UVs (animated with texture offset)
                const wx = ox + x + c[0], wy = y + c[1], wz = oz + z + c[2];
                if (f === 2 || f === 3) { u = wx * 0.25; v = wz * 0.25; }
                else if (f === 0 || f === 1) { u = wz * 0.25; v = wy * 0.25; }
                else { u = wx * 0.25; v = wy * 0.25; }
              } else {
                const uv = tileUV(tile, FACE_UVS[ci][0], FACE_UVS[ci][1]);
                u = uv[0]; v = uv[1];
              }
              target.uv.push(u, v);
              const s = face.shade;
              target.col.push(s, s, s);
            }
            if (face.flip) target.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
            else target.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
          }
        }
      }
    }

    return { opq, wat, gls, crs };
  }

  function addCross(g, x, y, z, id) {
    const tile = blockTile(id, 4);
    const o = 0.146; // inset from block edge like Minecraft plants
    // two diagonal planes, each emitted twice (both windings) so they're visible from all sides
    const planes = [
      [[o, 0, o], [1 - o, 0, 1 - o]],
      [[1 - o, 0, o], [o, 0, 1 - o]],
    ];
    for (const p of planes) {
      for (let w = 0; w < 2; w++) {
        const base = g.pos.length / 3;
        const a = p[0], b = p[1];
        const verts = [
          [a[0], 0, a[2]], [b[0], 0, b[2]], [a[0], 1, a[2]], [b[0], 1, b[2]],
        ];
        const uvs = [[0, 0], [1, 0], [0, 1], [1, 1]];
        for (let i = 0; i < 4; i++) {
          g.pos.push(x + verts[i][0], y + verts[i][1], z + verts[i][2]);
          g.nrm.push(0, 1, 0);
          const uv = tileUV(tile, uvs[i][0], uvs[i][1]);
          g.uv.push(uv[0], uv[1]);
          g.col.push(0.95, 0.95, 0.95);
        }
        if (w === 0) g.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        else g.idx.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
      }
    }
  }

  function makeGeometry(g) {
    if (g.idx.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(g.nrm, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(g.uv, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(g.col, 3));
    geo.setIndex(g.idx);
    geo.computeBoundingSphere();
    return geo;
  }

  return { buildChunkMeshes, makeGeometry };
})();