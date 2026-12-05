// Smoke test: generate terrain, mesh a chunk, verify structure, save/load round-trip.
// Run with: node test/smoke.js
import { buildAtlas } from '../js/textures.js';
import { World, CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL } from '../js/world.js';
import { meshChunk } from '../js/mesher.js';

// Minimal DOM/localStorage stubs so modules work headless.
const store = {};
globalThis.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; },
};
const fakeCtx = () => new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx() }),
};
let t0 = Date.now();
globalThis.performance = { now: () => Date.now() - t0 };

function assert(cond, msg) { if (!cond) { console.error('FAIL: ' + msg); process.exit(1); } }

buildAtlas(); // populates the UV table (mesher needs it)

const world = new World(12345);
for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) world.ensureChunk(x, z);

let heights = 0, trees = 0, waterCols = 0, ores = 0, obsidian = 0, glow = 0;
let grass = 0, sand = 0, snow = 0, stoneSurf = 0;
for (let cx = -5; cx <= 5; cx++) for (let cz = -5; cz <= 5; cz++) {
  const c = world.getChunk(cx, cz);
  assert(c, 'chunk missing');
  for (let lx = 0; lx < CHUNK_SIZE; lx++) for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    const wx = c.cx * CHUNK_SIZE + lx, wz = c.cz * CHUNK_SIZE + lz;
    const h = world.heightAt(wx, wz);
    assert(h > 0, 'height should be > 0');
    heights++;
    if (world.get(wx, SEA_LEVEL - 1, wz) === 9) waterCols++;
    const surf = world.get(wx, h, wz);
    if (surf === 1) grass++; else if (surf === 5) sand++; else if (surf === 26) snow++; else if (surf === 3) stoneSurf++;
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      const b = world.get(wx, y, wz);
      if (b >= 20 && b <= 23) ores++;
      if (b === 24) obsidian++;
      if (b === 25) glow++;
      if (y > h && (b === 10 || b === 11)) trees++;
    }
  }
}
console.log(`chunks=121 columns=${heights} waterCols=${waterCols} treeBlocks=${trees} ores=${ores} obsidian=${obsidian} glowstone=${glow}`);
console.log(`surface: grass=${grass} sand=${sand} snow=${snow} stone=${stoneSurf}`);
assert(heights === 121 * 16 * 16, 'column count');
assert(grass + sand + snow + stoneSurf > 0, 'surface blocks found');
assert(waterCols > 0, 'some water columns expected in a wide sample');
assert(ores > 0, 'ores should generate');
assert(trees > 0, 'trees should generate somewhere');
assert(obsidian > 0, 'obsidian should generate');
assert(glow > 0, 'glowstone should generate');

// Bedrock floor + surface sanity
assert(world.get(0, 0, 0) === 8, 'bedrock at y=0');
assert(world.get(0, WORLD_HEIGHT - 1, 0) === 0 || world.get(0, WORLD_HEIGHT - 1, 0) !== 8, 'no bedrock in the sky');

// Meshing: chunks should produce geometry within budget.
let verts = 0, tris = 0;
for (let cx = -1; cx <= 1; cx++) for (let cz = -1; cz <= 1; cz++) {
  const c = world.getChunk(cx, cz);
  const m = meshChunk(c, world);
  for (const k of ['opaque', 'cutout', 'water', 'cross']) {
    assert(m[k] instanceof Float32Array, k + ' is Float32Array');
    verts += m[k].length;
  }
  // vertex count must be a multiple of 7-float stride; faces come in quads (6 verts)
  assert(verts % 7 === 0, 'vertex buffer multiple of 7 floats per vertex');
  tris += (m.opaque.length + m.cutout.length + m.water.length + m.cross.length) / 7 / 3;
}
console.log(`mesh: ~${verts / 7} verts, ~${tris} tris over 9 chunks`);
assert(verts > 0, 'mesh should not be empty');

// Block mutation + edit recording + dirty marking
const wx = 3, wy = SEA_LEVEL + 20, wz = 3;
world.set(wx, wy, wz, 25); // glowstone
assert(world.get(wx, wy, wz) === 25, 'set glowstone');
assert(world.edits.size === 1, 'edit recorded');
assert(world.dirty.size > 0, 'chunk marked dirty');
world.set(wx, wy, wz, 0); // remove
assert(world.get(wx, wy, wz) === 0, 'removed block is air');

// Serialize / loadEdits round-trip
const edits = world.serialize();
assert(Array.isArray(edits) && edits.length === 4, 'serialize format');
const world2 = new World(99999);
world2.loadEdits(edits);
assert(world2.edits.size === world.edits.size, 'edits round-tripped');
for (const [k, id] of world2.edits) {
  assert(world.edits.get(k) === id, 'edit values match');
}

// Streaming: update/prune
const w3 = new World(777);
w3.update(0, 0, 2000);
assert(w3.chunks.size > 0, 'update generated chunks');
const before = w3.chunks.size;
w3.prune(100000, 100000);
assert(w3.chunks.size < before, 'prune removed far chunks');

console.log('OK: all smoke tests passed');