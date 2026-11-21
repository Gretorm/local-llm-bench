// ------------------------------------------------------------------
// Naive (correct, still decent) voxel chunk mesher with face culling.
// Builds merged geometry per chunk in two buckets:
//  - opaque    (solid blocks, leaves cutout via alphaTest)
//  - transparent (glass, water, ice)
// Texture UVs come from the procedural atlas (non-minecraft content).
// ------------------------------------------------------------------
const Mesher = (() => {
  // Standard face table. Corners are CCW when viewed from outside.
  const FACES = [
    { dir: [1, 0, 0],  verts: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }, // +x
    { dir: [-1, 0, 0], verts: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }, // -x
    { dir: [0, 1, 0],  verts: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }, // +y top
    { dir: [0, -1, 0], verts: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }, // -y bottom
    { dir: [0, 0, 1],  verts: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }, // +z
    { dir: [0, 0, -1], verts: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], uvs: [[0, 0], [1, 0], [1, 1], [0, 1]] }, // -z
  ];

  function isTransparent(id) {
    if (id === 0) return false;
    return !!BLOCK_DEFS[id].transparent;
  }

  function faceVisible(x, y, z, dx, dy, dz) {
    const id = World.get(x, y, z);
    if (id === 0) return false;
    const nid = World.get(x + dx, y + dy, z + dz);
    if (nid === id) return false;
    if (nid === 0) return true;
    // Opaque solid neighbor: face is internal, cull. Transparent/water/glass neighbors still render.
    const ndef = BLOCK_DEFS[nid];
    if (ndef.solid && !ndef.transparent) return false;
    return true;
  }

  function buildGeometry(cx, cz) {
    const CHUNK = WORLD.CHUNK_SIZE;
    const H = World.HEIGHT;
    const x0 = cx * CHUNK, z0 = cz * CHUNK;

    const opaquePos = [], opaqueNormals = [], opaqueUVs = [];
    const transPos = [], transNormals = [], transUVs = [];

    for (let lx = 0; lx < CHUNK; lx++) {
      for (let lz = 0; lz < CHUNK; lz++) {
        for (let y = 0; y < H; y++) {
          const x = x0 + lx, z = z0 + lz;
          const id = World.get(x, y, z);
          if (id === 0) continue;
          const transparent = isTransparent(id);
          const pos = transparent ? transPos : opaquePos;
          const normals = transparent ? transNormals : opaqueNormals;
          const uvs = transparent ? transUVs : opaqueUVs;

          for (let f = 0; f < 6; f++) {
            const { dir, verts, uvs: faceUVs } = FACES[f];
            if (!faceVisible(x, y, z, dir[0], dir[1], dir[2])) continue;
            const rect = TextureFactory.cellForBlockFace(id, f === 2 ? 'top' : f === 3 ? 'bottom' : 'side');
            if (!rect) continue;
            const cx0 = x, cy0 = y, cz0 = z;

            // 6 verts = two CCW triangles: (v0,v1,v2) + (v0,v2,v3)
            const triIdx = [0, 1, 2, 0, 2, 3];
            for (let k = 0; k < 6; k++) {
              const vi = triIdx[k];
              pos.push(cx0 + verts[vi][0], cy0 + verts[vi][1], cz0 + verts[vi][2]);
              normals.push(dir[0], dir[1], dir[2]);
              const u = rect.u0 + faceUVs[vi][0] * (rect.u1 - rect.u0);
              const v = rect.v0 + faceUVs[vi][1] * (rect.v1 - rect.v0);
              uvs.push(u, v);
            }
          }
        }
      }
    }

    function makeGeometry(posArr, normalsArr, uvsArr) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normalsArr, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvsArr, 2));
      return g;
    }

    const geoms = { opaque: null, transparent: null };
    if (opaquePos.length > 0) geoms.opaque = makeGeometry(opaquePos, opaqueNormals, opaqueUVs);
    if (transPos.length > 0) geoms.transparent = makeGeometry(transPos, transNormals, transUVs);
    return geoms;
  }

  return { buildGeometry, faceVisible };
})();
