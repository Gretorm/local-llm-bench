/* Voxel world: terrain generation, chunks, meshing (with ambient occlusion), edits & save. */
(function () {
  'use strict';

  const CH = 16;          // chunk width/depth
  const H = 80;           // world height
  const SEA = 30;         // sea level
  const B = window.Blocks;

  // --- face table ---------------------------------------------------------
  // verts wound CCW seen from outside; u: horizontal, v: vertical (1 = up)
  const FACES = [
    { dir: [1, 0, 0], shade: 0.80, verts: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]], uvs: [[0,0],[0,1],[1,1],[1,0]] },
    { dir: [-1,0,0], shade: 0.80, verts: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]], uvs: [[0,0],[0,1],[1,1],[1,0]] },
    { dir: [0,1,0], shade: 1.00, verts: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], uvs: [[0,0],[1,0],[1,1],[0,1]] },
    { dir: [0,-1,0], shade: 0.55, verts: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], uvs: [[0,0],[1,0],[1,1],[0,1]] },
    { dir: [0,0,1], shade: 0.65, verts: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], uvs: [[0,0],[1,0],[1,1],[0,1]] },
    { dir: [0,0,-1], shade: 0.65, verts: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], uvs: [[0,0],[1,0],[1,1],[0,1]] },
  ];
  const AO_LEVELS = [1.0, 0.8, 0.62, 0.48];

  class World {
    constructor(scene, solidMat, waterMat, seed) {
      this.scene = scene;
      this.solidMat = solidMat;
      this.waterMat = waterMat;
      this.seed = seed | 0;
      this.n2 = new Noise.SimplexNoise(this.seed);
      this.n3 = new Noise.SimplexNoise((this.seed ^ 0x5f3759df) | 0);
      this.chunks = new Map();      // "cx,cz" -> chunk
      this.editChunks = new Map();  // "cx,cz" -> Map(localIdx -> id)
      this.spiral = World.spiralOrder(9);
    }

    static spiralOrder(r) {
      const out = [];
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++)
          out.push([dx, dz, dx * dx + dz * dz]);
      out.sort((a, b) => a[2] - b[2]);
      return out.map(([dx, dz]) => [dx, dz]);
    }

    static key(cx, cz) { return cx + ',' + cz; }

    // --- pure terrain functions -------------------------------------------

    heightAt(x, z) {
      const n2 = this.n2;
      let h = 32 + Noise.fbm2(n2, x * 0.0016, z * 0.0016, 4, 2, 0.5) * 16;
      h += Noise.fbm2(n2, x * 0.008 + 500, z * 0.008 + 500, 3, 2, 0.5) * 6;
      const m = n2.noise2D(x * 0.0035 + 1000, z * 0.0035 + 1000);
      if (m > 0.1) {
        const ridge = 1 - Math.abs(n2.noise2D(x * 0.01 + 300, z * 0.01 + 300));
        h += m * m * ridge * 30;
      }
      h = Math.round(h);
      return Math.max(4, Math.min(H - 6, h));
    }

    biomeAt(x, z) {
      const temp = this.n2.noise2D(x * 0.0028 + 7777, z * 0.0028 + 7777);
      const hum = this.n2.noise2D(x * 0.0028 + 4242, z * 0.0028 + 4242);
      if (temp > 0.3 && hum < -0.1) return 'desert';
      if (temp < -0.35) return 'snowy';
      if (hum > 0.2) return 'forest';
      return 'plains';
    }

    // --- chunk access -------------------------------------------------------

    getChunk(cx, cz) { return this.chunks.get(World.key(cx, cz)); }

    getBlock(x, y, z) {
      if (y < 0) return 3;      // solid below world
      if (y >= H) return 0;
      const cx = x >> 4, cz = z >> 4;
      const ch = this.chunks.get(World.key(cx, cz));
      if (!ch) return 0;
      return ch.data[(((z - cz * 16) * CH) + (x - cx * 16)) * H + y];
    }

    setBlock(x, y, z, id) {
      if (y < 0 || y >= H) return false;
      const cx = x >> 4, cz = z >> 4;
      const ch = this.chunks.get(World.key(cx, cz));
      if (!ch) return false;
      const lx = x - cx * 16, lz = z - cz * 16;
      const idx = (lz * CH + lx) * H + y;
      ch.data[idx] = id;
      // record edit
      let em = this.editChunks.get(World.key(cx, cz));
      if (!em) { em = new Map(); this.editChunks.set(World.key(cx, cz), em); }
      em.set(idx, id);
      this.markDirty(cx, cz);
      if (lx === 0) this.markDirty(cx - 1, cz);
      if (lx === CH - 1) this.markDirty(cx + 1, cz);
      if (lz === 0) this.markDirty(cx, cz - 1);
      if (lz === CH - 1) this.markDirty(cx, cz + 1);
      return true;
    }

    markDirty(cx, cz) {
      const ch = this.chunks.get(World.key(cx, cz));
      if (ch && ch.meshed) ch.dirty = true;
    }

    // --- generation ---------------------------------------------------------

    generateChunk(cx, cz) {
      const key = World.key(cx, cz);
      const data = new Uint8Array(CH * CH * H);
      const n3 = this.n3;
      const ox = cx * CH, oz = cz * CH;

      for (let lz = 0; lz < CH; lz++) {
        for (let lx = 0; lx < CH; lx++) {
          const wx = ox + lx, wz = oz + lz;
          const h = this.heightAt(wx, wz);
          const biome = this.biomeAt(wx, wz);
          const base = (lz * CH + lx) * H;

          for (let y = 0; y < H; y++) {
            let id = 0;
            if (y > h) {
              if (y <= SEA) id = 5; // water
            } else if (y === h) {
              if (h < SEA - 1) id = (h > SEA - 7) ? 4 : 17;       // underwater: sand / gravel
              else if (h <= SEA + 1 && biome !== 'snowy') id = 4; // beach
              else if (biome === 'desert') id = 4;
              else if (biome === 'snowy') id = 16;                // snow block
              else id = 1;                                        // grass
            } else if (y > h - 4) {
              id = (biome === 'desert') ? 4 : 2;                  // dirt / sand
            } else {
              id = 3; // stone
              // ores
              if (y < 60 && n3.noise3D(wx * 0.17 + 11, y * 0.17, wz * 0.17) > 0.62) id = 11;
              else if (y < 44 && n3.noise3D(wx * 0.19 + 23, y * 0.19, wz * 0.19) > 0.66) id = 12;
              else if (y < 26 && n3.noise3D(wx * 0.21 + 37, y * 0.21, wz * 0.21) > 0.72) id = 13;
              else if (y < 15 && n3.noise3D(wx * 0.23 + 51, y * 0.23, wz * 0.23) > 0.78) id = 14;
              // caves
              if (y <= h - 2 && y > 1) {
                const a = n3.noise3D(wx * 0.07, y * 0.09, wz * 0.07);
                const b = n3.noise3D(wx * 0.07 + 999, y * 0.09 + 999, wz * 0.07 + 999);
                if (a * a + b * b < 0.012) id = 0;
              }
            }
            // bedrock
            if (y === 0) id = 15;
            else if (y <= 2 && Noise.hash3(wx, y, wz, this.seed) < 0.5) id = 15;
            data[base + y] = id;
          }
        }
      }

      const ch = { cx, cz, data, meshed: false, dirty: false, meshSolid: null, meshWater: null };
      this.chunks.set(key, ch);

      // apply player edits for this chunk
      const em = this.editChunks.get(key);
      if (em) for (const [idx, id] of em) data[idx] = id;

      // trees & decorations (with margin so cross-border trees are consistent)
      this.decorate(ch, ox, oz);
      return ch;
    }

    decorate(ch, ox, oz) {
      const data = ch.data;
      const setLocal = (wx, y, wz, id, overwrite) => {
        const lx = wx - ox, lz = wz - oz;
        if (lx < 0 || lx >= CH || lz < 0 || lz >= CH || y < 0 || y >= H) return;
        const idx = (lz * CH + lx) * H + y;
        if (overwrite || data[idx] === 0) data[idx] = id;
      };

      for (let mz = -3; mz < CH + 3; mz++) {
        for (let mx = -3; mx < CH + 3; mx++) {
          const wx = ox + mx, wz = oz + mz;
          const h = this.heightAt(wx, wz);
          if (h <= SEA || h > H - 10) continue;
          const biome = this.biomeAt(wx, wz);
          const r = Noise.hash3(wx, 17, wz, this.seed);

          if (biome === 'desert') {
            if (r < 0.006) { // cactus
              const hgt = 1 + ((Noise.hash3(wx, 3, wz, this.seed) * 3) | 0);
              for (let i = 1; i <= hgt; i++) setLocal(wx, h + i, wz, 19, true);
            }
            continue;
          }

          const isTreeBiome = (biome === 'forest') || (biome === 'plains') || (biome === 'snowy');
          const density = biome === 'forest' ? 0.02 : 0.004;
          if (isTreeBiome && r < density) {
            const trunkH = 4 + ((Noise.hash3(wx, 5, wz, this.seed) * 3) | 0);
            const topY = h + trunkH;
            // leaves
            for (let ly = topY - 2; ly <= topY + 1; ly++) {
              const rad = (ly >= topY) ? 1 : 2;
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) {
                    if (Noise.hash3(wx + dx, ly, wz + dz, this.seed + 7) < 0.5) continue; // ragged corners
                  }
                  if (ly === topY + 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
                  setLocal(wx + dx, ly, wz + dz, 7, false);
                }
              }
            }
            // trunk
            for (let y = h + 1; y <= topY; y++) setLocal(wx, y, wz, 6, true);
            continue;
          }

          // flowers / tall grass on grass surface
          if ((biome === 'plains' || biome === 'forest') && r < 0.12) {
            const r2 = Noise.hash3(wx, 29, wz, this.seed);
            const id = r2 < 0.4 ? 22 : (r2 < 0.7 ? 20 : 21);
            setLocal(wx, h + 1, wz, id, false);
          }
        }
      }
    }

    // --- meshing -------------------------------------------------------------

    neighborsGenerated(cx, cz) {
      return this.chunks.has(World.key(cx + 1, cz)) && this.chunks.has(World.key(cx - 1, cz)) &&
             this.chunks.has(World.key(cx, cz + 1)) && this.chunks.has(World.key(cx, cz - 1));
    }

    shouldDrawFace(selfId, neighborId) {
      if (neighborId === 0) return true;
      if (B.isOpaque(neighborId)) return false;
      return true; // water vs water culled below; cutout blocks draw against non-opaque
    }

    buildMesh(ch) {
      const solid = { pos: [], uv: [], col: [], idx: [] };
      const water = { pos: [], uv: [], col: [], idx: [] };
      const ox = ch.cx * CH, oz = ch.cz * CH;
      const data = ch.data;

      const pushQuad = (bucket, verts, uvs, colors) => {
        const base = bucket.pos.length / 3;
        for (let i = 0; i < 4; i++) {
          bucket.pos.push(verts[i][0], verts[i][1], verts[i][2]);
          bucket.uv.push(uvs[i][0], uvs[i][1]);
          const c = colors[i];
          bucket.col.push(c, c, c);
        }
        bucket.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };

      for (let lz = 0; lz < CH; lz++) {
        for (let lx = 0; lx < CH; lx++) {
          const base = (lz * CH + lx) * H;
          const wx = ox + lx, wz = oz + lz;
          for (let y = 0; y < H; y++) {
            const id = data[base + y];
            if (id === 0) continue;
            const def = B.BLOCKS[id];

            if (def.type === 'cross') {
              const [u0, v0, u1, v1] = Textures.tileUV(def.tiles.side);
              const uvA = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
              const bright = [0.9, 0.9, 0.9, 0.9];
              // two diagonal planes
              pushQuad(solid, [[lx, y, lz], [lx + 1, y, lz + 1], [lx + 1, y + 1, lz + 1], [lx, y + 1, lz]], uvA, bright);
              pushQuad(solid, [[lx + 1, y, lz], [lx, y, lz + 1], [lx, y + 1, lz + 1], [lx + 1, y + 1, lz]], uvA, bright);
              continue;
            }

            const isLiquid = def.type === 'liquid';
            const bucket = isLiquid ? water : solid;

            for (let f = 0; f < 6; f++) {
              const face = FACES[f];
              const d = face.dir;
              const ny = y + d[1];
              const neighborId = (ny < 0) ? 3 : (ny >= H ? 0 : this.getBlock(wx + d[0], ny, wz + d[2]));
              if (isLiquid && neighborId === id) continue; // water-water cull
              if (!this.shouldDrawFace(id, neighborId)) continue;

              const tileName = d[1] === 1 ? def.tiles.top : (d[1] === -1 ? def.tiles.bottom : def.tiles.side);
              const [u0, v0, u1, v1] = Textures.tileUV(tileName);
              const du = u1 - u0, dv = v1 - v0;

              const verts = [], uvs = [], cols = [];
              // AO axes
              const a = d[0] !== 0 ? 0 : (d[1] !== 0 ? 1 : 2);
              const t = (a + 1) % 3, u = (a + 2) % 3;
              const nb = [wx + d[0], y + d[1], wz + d[2]]; // neighbor cell

              for (let i = 0; i < 4; i++) {
                const v = face.verts[i];
                verts.push([lx + v[0], y + v[1], lz + v[2]]);
                uvs.push([u0 + face.uvs[i][0] * du, v0 + face.uvs[i][1] * dv]);
                let bright = face.shade;
                if (!isLiquid) {
                  // ambient occlusion
                  const vt = [v[0], v[1], v[2]];
                  const duo = vt[t] * 2 - 1, dvo = vt[u] * 2 - 1;
                  const off = [0, 0, 0];
                  off[t] = duo; off[u] = dvo;
                  const s1 = B.isOpaque(this.getBlock(nb[0] + (t === 0 ? duo : 0), nb[1] + (t === 1 ? duo : 0), nb[2] + (t === 2 ? duo : 0))) ? 1 : 0;
                  const s2 = B.isOpaque(this.getBlock(nb[0] + (u === 0 ? dvo : 0), nb[1] + (u === 1 ? dvo : 0), nb[2] + (u === 2 ? dvo : 0))) ? 1 : 0;
                  const co = B.isOpaque(this.getBlock(nb[0] + off[0], nb[1] + off[1], nb[2] + off[2])) ? 1 : 0;
                  const level = (s1 && s2) ? 3 : (s1 + s2 + co);
                  bright *= AO_LEVELS[level];
                }
                cols.push(bright);
              }
              pushQuad(bucket, verts, uvs, cols);
            }
          }
        }
      }

      this.applyGeometry(ch, solid, ch.meshSolid, this.solidMat, new THREE.Vector3(ox, 0, oz));
      this.applyGeometry(ch, water, ch.meshWater, this.waterMat, new THREE.Vector3(ox, 0, oz), true);
    }

    applyGeometry(ch, data, oldMesh, mat, position, transparent) {
      if (oldMesh) {
        this.scene.remove(oldMesh);
        oldMesh.geometry.dispose();
        if (transparent) ch.meshWater = null; else ch.meshSolid = null;
      }
      if (data.idx.length === 0) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
      geo.setIndex(data.idx);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(position);
      mesh.renderOrder = transparent ? 1 : 0;
      this.scene.add(mesh);
      if (transparent) ch.meshWater = mesh; else ch.meshSolid = mesh;
    }

    // --- streaming -----------------------------------------------------------

    update(pcX, pcZ, radius, budgetMs) {
      const t0 = performance.now();
      const pcx = Math.floor(pcX / CH), pcz = Math.floor(pcZ / CH);
      const R = radius + 1;

      for (const [ox, oz] of this.spiral) {
        if (ox * ox + oz * oz > R * R) continue;
        const cx = pcx + ox, cz = pcz + oz;
        const key = World.key(cx, cz);
        let ch = this.chunks.get(key);
        if (!ch) {
          ch = this.generateChunk(cx, cz);
          if (performance.now() - t0 > budgetMs) continue;
        }
        const inRenderRadius = ox * ox + oz * oz <= radius * radius;
        if (inRenderRadius && (ch.dirty || !ch.meshed) && this.neighborsGenerated(cx, cz)) {
          this.buildMesh(ch);
          ch.meshed = true;
          ch.dirty = false;
          if (performance.now() - t0 > budgetMs) break;
        }
      }

      // unload far chunks
      const unloadR = radius + 3;
      for (const [key, ch] of this.chunks) {
        const dx = ch.cx - pcx, dz = ch.cz - pcz;
        if (dx * dx + dz * dz > unloadR * unloadR) {
          if (ch.meshSolid) { this.scene.remove(ch.meshSolid); ch.meshSolid.geometry.dispose(); }
          if (ch.meshWater) { this.scene.remove(ch.meshWater); ch.meshWater.geometry.dispose(); }
          this.chunks.delete(key);
        }
      }
    }

    // --- save / load ----------------------------------------------------------

    serialize() {
      const edits = [];
      for (const [key, em] of this.editChunks) {
        const [cx, cz] = key.split(',').map(Number);
        const list = [];
        for (const [idx, id] of em) list.push([idx, id]);
        edits.push([cx, cz, list]);
      }
      return edits;
    }

    loadEdits(edits) {
      this.editChunks.clear();
      for (const [cx, cz, list] of edits) {
        const em = new Map();
        for (const [idx, id] of list) em.set(idx, id);
        this.editChunks.set(World.key(cx, cz), em);
      }
    }
  }

  World.CH = CH; World.H = H; World.SEA = SEA;
  window.World = World;
})();