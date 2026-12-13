/* test/smoke.js — headless smoke tests for WebCraft's pure-logic modules.
 * Run with:  node test/smoke.js
 * Loads the same modules as index.html (minus the DOM-bound renderer/ui/main)
 * and verifies: noise determinism, world generation, save/load, gravity,
 * meshing, physics, crafting recipes, tool tiers, entities, and the player. */
"use strict";

const path = require("path");
const load = (f) => require(path.join(__dirname, "..", "js", f));

// Load order mirrors index.html. textures/audio are headless-safe
// (canvas is lazy, WebAudio is a no-op until init()).
load("util.js");
load("textures.js");
load("blocks.js");
load("world.js");
load("mesher.js");
load("physics.js");
load("audio.js");
load("entities.js");
load("player.js");

const U = globalThis.U;
const Blocks = globalThis.Blocks;
const WorldMod = globalThis.WorldMod;
const Mesher = globalThis.Mesher;
const Phys = globalThis.Phys;
const Entities = globalThis.Entities;
const PlayerClass = globalThis.PlayerClass;

let pass = 0;
let fail = 0;
const failures = [];

function check(name, cond) {
  if (cond) {
    pass++;
  } else {
    fail++;
    failures.push(name);
    console.log("  FAIL: " + name);
  }
}
function section(name) {
  console.log("\n[" + name + "]");
}

/* ------------------------------------------------------------------ */
section("util: determinism & ranges");
{
  check("hashI deterministic", U.hashI(3, -7, 11, 1234) === U.hashI(3, -7, 11, 1234));
  check("hashI input-sensitive", U.hashI(1, 2, 3, 0) !== U.hashI(1, 2, 4, 0));

  let hfOk = true;
  for (let i = 0; i < 1000; i++) {
    const v = U.hashF(i * 17, i * 31, -i, 999);
    if (!(v >= 0 && v < 1)) { hfOk = false; break; }
  }
  check("hashF within [0,1)", hfOk);

  let noiseOk = true;
  for (let i = 0; i < 300; i++) {
    const a = U.noise2(i * 0.37, -i * 0.11, 5);
    const b = U.noise2(i * 0.37, -i * 0.11, 5);
    if (a !== b || !(a >= 0 && a <= 1)) { noiseOk = false; break; }
    const c = U.noise3(i * 0.21, i * 0.13, -i * 0.07, 6);
    const d = U.noise3(i * 0.21, i * 0.13, -i * 0.07, 6);
    if (c !== d || !(c >= 0 && c <= 1)) { noiseOk = false; break; }
    const f = U.fbm2(i * 0.05, i * 0.02, 8, 4);
    if (!(f >= 0 && f <= 1)) { noiseOk = false; break; }
  }
  check("noise/fbm deterministic and within [0,1]", noiseOk);

  const r1 = U.mulberry32(777), r2 = U.mulberry32(777);
  let rngOk = true;
  for (let i = 0; i < 100; i++) {
    const a = r1(), b = r2();
    if (a !== b || !(a >= 0 && a < 1)) { rngOk = false; break; }
  }
  check("mulberry32 deterministic", rngOk);

  check("seedFromString stable", U.seedFromString("webcraft") === U.seedFromString("webcraft"));
  check("seedFromString distinct", U.seedFromString("a") !== U.seedFromString("b"));
  check("seedFromString is uint32", (() => {
    const s = U.seedFromString("any seed !@#");
    return Number.isInteger(s) && s >= 0 && s <= 0xffffffff;
  })());

  check("clamp/lerp/smoothstep",
    U.clamp(5, 0, 3) === 3 && U.clamp(-1, 0, 3) === 0 &&
    U.lerp(0, 10, 0.5) === 5 &&
    U.smoothstep(0) === 0 && U.smoothstep(1) === 1 && U.smoothstep(0.5) === 0.5);
}

/* ------------------------------------------------------------------ */
section("world: deterministic generation");
{
  const seed = U.seedFromString("smoke-world");
  const w1 = new WorldMod.World(seed);
  const w2 = new WorldMod.World(seed);

  const c1 = w1.getChunk(0, 0), c2 = w2.getChunk(0, 0);
  check("same seed -> identical chunk (0,0)",
    Buffer.compare(Buffer.from(c1.blocks), Buffer.from(c2.blocks)) === 0);

  const c3 = w1.getChunk(2, -3), c4 = w2.getChunk(2, -3);
  check("same seed -> identical chunk (2,-3)",
    Buffer.compare(Buffer.from(c3.blocks), Buffer.from(c4.blocks)) === 0);

  const w3 = new WorldMod.World(U.seedFromString("a-different-seed"));
  const d1 = w1.getChunk(0, 0), d3 = w3.getChunk(0, 0);
  let differ = false;
  for (let i = 0; i < d1.blocks.length; i += 61) {
    if (d1.blocks[i] !== d3.blocks[i]) { differ = true; break; }
  }
  check("different seed -> different terrain", differ);

  check("below world is bedrock", w1.getBlock(0, -5, 0) === 11);
  check("above world is air", w1.getBlock(0, WorldMod.HEIGHT, 0) === 0);
  check("bedrock layer at y=0", w1.getBlock(7, 0, 7) === 11);

  let solidSurface = false;
  for (let x = 0; x < 16 && !solidSurface; x++) {
    for (let z = 0; z < 16; z++) {
      if (w1.isSolid(x, w1.heightAt(x, z), z)) { solidSurface = true; break; }
    }
  }
  check("terrain surface is solid", solidSurface);

  const h = w1.heightAt(100, -50);
  check("height within world bounds", h >= 6 && h < WorldMod.HEIGHT);

  // heightCache must not break determinism across repeated queries
  check("heightAt cached & stable", w1.heightAt(100, -50) === h);
}

/* ------------------------------------------------------------------ */
section("world: edits, gravity, save/load");
{
  const w = new WorldMod.World(U.seedFromString("smoke-edits"));
  const ex = 3, ez = 3;
  const ey = w.heightAt(ex, ez) + 5; // guaranteed air (max terrain < 108)

  w.setBlock(ex, ey, ez, 9); // planks
  check("setBlock stores block", w.peekBlock(ex, ey, ez) === 9);
  check("setBlock marks chunk dirty", w.dirty.size > 0);
  check("setBlock same id is a no-op", w.setBlock(ex, ey, ez, 9) === false);

  // gravity: sand must fall when its support is removed
  const gw = new WorldMod.World(42);
  const gx = 5, gz = 5, gy = 115; // above any terrain
  gw.setBlockRawNoGravity(gx, gy, gz, 3);     // floating stone platform
  gw.setBlockRawNoGravity(gx, gy + 1, gz, 5); // sand on top
  gw.setBlockRawNoGravity(gx, gy, gz, 0);     // remove the support
  gw.settleColumn(gx, gy + 1, gz);
  check("sand falls when unsupported",
    gw.getBlock(gx, gy, gz) === 5 && gw.getBlock(gx, gy + 1, gz) === 0);

  // sand with support stays put
  gw.setBlockRawNoGravity(gx, gy + 5, gz, 3);
  gw.setBlockRawNoGravity(gx, gy + 6, gz, 5);
  gw.settleColumn(gx, gy + 6, gz);
  check("supported sand does not fall",
    gw.getBlock(gx, gy + 6, gz) === 5 && gw.getBlock(gx, gy + 5, gz) === 3);

  // save/load round-trip through JSON
  const saved = JSON.parse(JSON.stringify(w.serialize()));
  const w2 = new WorldMod.World(U.seedFromString("smoke-edits"));
  w2.load(saved);
  check("edits survive serialize/load (JSON round-trip)",
    w2.getBlock(ex, ey, ez) === 9);
  check("unedited terrain identical after load",
    w2.getBlock(ex + 40, w2.heightAt(ex + 40, ez), ez) ===
    w.getBlock(ex + 40, w.heightAt(ex + 40, ez), ez));

  // unloadFar drops chunks but keeps edits; regeneration re-applies them
  w.unloadFar(50, 50, 0);
  check("chunk unloaded", !w.hasChunk(0, 0));
  check("edits re-applied on regeneration", w.getBlock(ex, ey, ez) === 9);
}

/* ------------------------------------------------------------------ */
section("mesher: chunk & overlay geometry");
{
  const w = new WorldMod.World(U.seedFromString("smoke-mesh"));
  const mesh = Mesher.buildChunkMesh(w, w.getChunk(0, 0));

  function queueConsistent(q) {
    if (!q) return false;
    if (q.count % 4 !== 0) return false;
    if (q.verts.length !== q.count * 6) return false; // stride 6: x,y,z,u,v,light
    if (q.count === 0) return q.indices === null;
    if (!q.indices) return false;
    if (q.indices.length !== (q.count / 4) * 6) return false; // 6 indices per 4 verts
    for (let i = 0; i < q.indices.length; i++) {
      if (q.indices[i] < 0 || q.indices[i] >= q.count) return false;
    }
    return true;
  }
  function allFinite(q) {
    for (let i = 0; i < q.verts.length; i++) {
      if (!Number.isFinite(q.verts[i])) return false;
    }
    return true;
  }

  check("chunk mesh has opaque geometry", mesh.opaque.count > 0);
  check("opaque queue consistent", queueConsistent(mesh.opaque));
  check("opaque vertices finite", allFinite(mesh.opaque));
  check("water queue consistent", queueConsistent(mesh.water));

  const sb = Mesher.singleBlockMesh(1);
  check("singleBlockMesh: 24 verts / 36 indices",
    sb.count === 24 && sb.verts.length === 144 && sb.indices.length === 36);

  const crack = Mesher.singleBlockMesh(1, [0, 0, 0, 0, 0, 0]);
  check("singleBlockMesh accepts tile override", crack.count === 24);

  const box = Mesher.boxMesh(0.32, 0.32, 0.32, 2);
  check("boxMesh: 24 verts / 36 indices",
    box.count === 24 && box.verts.length === 144 && box.indices.length === 36);
  let inBounds = true;
  for (let i = 0; i < box.verts.length; i += 6) {
    const x = box.verts[i], y = box.verts[i + 1], z = box.verts[i + 2];
    if (x < -1e-6 || x > 0.32 + 1e-6 || y < -1e-6 || y > 0.32 + 1e-6 ||
        z < -1e-6 || z > 0.32 + 1e-6) { inBounds = false; break; }
  }
  check("boxMesh vertices within bounds", inBounds);
}

/* ------------------------------------------------------------------ */
section("physics: collision, movement, raycast");
{
  const w = new WorldMod.World(7);
  const bx = 5, bz = 5, by = 115; // testbed high above terrain
  w.setBlockRawNoGravity(bx, by, bz, 3);          // floor
  w.setBlockRawNoGravity(bx + 5, by + 1, bz, 3);  // wall ahead

  check("collides: inside solid block", Phys.collides(w, bx + 0.5, by, bz + 0.5, 0.3, 1.8) === true);
  check("collides: in open air", Phys.collides(w, bx + 0.5, by + 5, bz + 0.5, 0.3, 1.8) === false);

  // falling entity lands on the floor
  const ent = {
    pos: { x: bx + 0.5, y: by + 6, z: bz + 0.5 },
    vel: { x: 0, y: 0, z: 0 },
    hw: 0.3, height: 1.8, onGround: false,
  };
  const dt = 1 / 60;
  let steps = 0;
  while (!ent.onGround && steps < 600) {
    ent.vel.y -= 20 * dt;
    const r = Phys.move(w, ent, dt);
    ent.onGround = r.onGround; // move() reports landing via its result, like entities.js does
    steps++;
  }
  check("entity falls and lands", ent.onGround === true && steps < 600);
  check("lands exactly on floor top", Math.abs(ent.pos.y - (by + 1)) < 1e-6);
  check("vertical velocity zeroed on landing", ent.vel.y === 0);
  check("physics state stays finite",
    Number.isFinite(ent.pos.x) && Number.isFinite(ent.pos.y) &&
    Number.isFinite(ent.pos.z) && Number.isFinite(ent.vel.x) && Number.isFinite(ent.vel.z));

  // horizontal movement blocked by wall
  const ent2 = {
    pos: { x: bx + 0.5, y: by + 1, z: bz + 0.5 },
    vel: { x: 5, y: 0, z: 0 },
    hw: 0.3, height: 1.8, onGround: true,
  };
  let hitWall = false;
  for (let i = 0; i < 120 && !hitWall; i++) {
    const r = Phys.move(w, ent2, dt);
    if (r.hitX) hitWall = true;
  }
  check("wall stops horizontal movement", hitWall);
  check("stopped just before the wall", ent2.pos.x <= bx + 5 - 0.3 + 1e-3);

  // raycast down onto the floor
  const hit = Phys.raycast(w, bx + 0.5, by + 4.5, bz + 0.5, 0, -1, 0, 10);
  check("raycast hits floor block",
    hit !== null && hit.x === bx && hit.y === by && hit.z === bz && hit.id === 3);
  check("raycast reports top face normal", hit !== null && hit.ny === 1 && hit.nx === 0 && hit.nz === 0);
  check("raycast distance correct", hit !== null && Math.abs(hit.dist - 3.5) < 1e-6);

  check("raycast into the sky misses", Phys.raycast(w, bx + 0.5, by + 4.5, bz + 0.5, 0, 1, 0, 10) === null);
  check("raycast respects max distance", Phys.raycast(w, bx + 0.5, by + 4.5, bz + 0.5, 0, -1, 0, 1) === null);

  // ray vs AABB (mob attacking). Box spans (4..6, 116..118, 4..6);
  // origin 2 units above its top, pointing down.
  const boxMin = [bx - 1, by + 1, bz - 1], boxMax = [bx + 1, by + 3, bz + 1];
  const t = Phys.rayAABB(bx + 0.5, by + 5, bz + 0.5, 0, -1, 0, boxMin, boxMax, 10);
  check("rayAABB hits box from above", t !== null && Math.abs(t - 2) < 1e-6);
  check("rayAABB misses when pointing away",
    Phys.rayAABB(bx + 0.5, by + 5, bz + 0.5, 1, 0, 0, boxMin, boxMax, 10) === null);
}

/* ------------------------------------------------------------------ */
section("blocks: recipes, tools, drops");
{
  const N = null;
  let m;

  m = Blocks.matchRecipe([[7, N], [N, N]]);
  check("1 log -> 4 planks", m !== null && m.recipe.out === 9 && m.recipe.outCount === 4);

  m = Blocks.matchRecipe([[9, N], [9, N]]);
  check("2 planks vertical -> 4 sticks", m !== null && m.recipe.out === 100 && m.recipe.outCount === 4);

  m = Blocks.matchRecipe([[9, 9], [9, 9]]);
  check("4 planks -> crafting table", m !== null && m.recipe.out === 21 && m.recipe.outCount === 1);

  m = Blocks.matchRecipe([[5, 101, N], [N, N, N], [N, N, N]]);
  check("sand + coal -> 2 glass", m !== null && m.recipe.out === 10 && m.recipe.outCount === 2);

  m = Blocks.matchRecipe([[9, 9, 9], [N, 100, N], [N, 100, N]]);
  check("wooden pickaxe recipe", m !== null && m.recipe.out === Blocks.toolIds[1].pick);

  m = Blocks.matchRecipe([[9, 9, N], [9, 100, N], [N, 100, N]]);
  check("wooden axe recipe", m !== null && m.recipe.out === Blocks.toolIds[1].axe);

  m = Blocks.matchRecipe([[103], [103], [100]]);
  check("diamond sword recipe", m !== null && m.recipe.out === Blocks.toolIds[4].sword);

  check("empty grid crafts nothing", Blocks.matchRecipe([[N, N], [N, N]]) === null);
  check("random junk crafts nothing", Blocks.matchRecipe([[103, 103], [103, 103]]) === null);
  check("3-wide recipe impossible in 2x2 grid",
    Blocks.matchRecipe([[103, 103], [100, 100]]) === null);

  // tool tiers & mining speed
  check("hand mines stone at speed 1", Blocks.miningSpeed(0, 3) === 1);
  check("wooden pickaxe mines stone at speed 2", Blocks.miningSpeed(Blocks.toolIds[1].pick, 3) === 2);
  check("diamond pickaxe mines stone at speed 8", Blocks.miningSpeed(Blocks.toolIds[4].pick, 3) === 8);
  check("wrong tool type gives no speed bonus", Blocks.miningSpeed(Blocks.toolIds[1].axe, 3) === 1);
  check("shovel is fast on dirt", Blocks.miningSpeed(Blocks.toolIds[1].shovel, 2) === 2);

  // drop rules
  check("grass drops dirt by hand", Blocks.canDrop(0, 1) === true);
  check("stone needs a pickaxe to drop", Blocks.canDrop(0, 3) === false);
  check("wooden pickaxe collects stone", Blocks.canDrop(Blocks.toolIds[1].pick, 3) === true);
  check("iron ore needs stone-tier pickaxe",
    Blocks.canDrop(Blocks.toolIds[1].pick, 14) === false &&
    Blocks.canDrop(Blocks.toolIds[2].pick, 14) === true);
  check("diamond ore needs iron-tier pickaxe",
    Blocks.canDrop(Blocks.toolIds[3].pick, 15) === true &&
    Blocks.canDrop(Blocks.toolIds[2].pick, 15) === false);
  check("tall grass drops nothing", Blocks.canDrop(0, 19) === false);
  check("bedrock is unbreakable", Blocks.BLOCKS[11].hardness === -1);

  // held damage
  check("bare hand deals 1", Blocks.heldDamage(0) === 1);
  check("wooden sword deals 4", Blocks.heldDamage(Blocks.toolIds[1].sword) === 4);
  check("diamond sword deals 7", Blocks.heldDamage(Blocks.toolIds[4].sword) === 7);

  // registry sanity
  check("blocks numbered 1..22", Blocks.BLOCKS[1] && Blocks.BLOCKS[22] && !Blocks.BLOCKS[23]);
  check("items start at 100", Blocks.ITEMS[100] && Blocks.isItem(100) && Blocks.isBlock(1));
  check("every block has a sound group", (() => {
    for (let id = 1; id <= 22; id++) {
      if (typeof Blocks.soundGroup(id) !== "string") return false;
    }
    return true;
  })());
  check("icon tiles defined for blocks & items",
    Number.isInteger(Blocks.iconTile(1)) && Number.isInteger(Blocks.iconTile(100)));
}

/* ------------------------------------------------------------------ */
section("entities: mobs, drops, particles");
{
  const w = new WorldMod.World(99);
  // 7x7 stone platform high above terrain
  for (let x = 2; x <= 8; x++) {
    for (let z = 2; z <= 8; z++) w.setBlockRawNoGravity(x, 115, z, 3);
  }

  const em = new Entities.EntityManager(w);
  em.spawnTimer = 1e9; // no ambient spawning during the test
  em.spawnMob("pig", 5.5, 118, 5.5);

  const fakePlayer = { pos: { x: 5.5, y: 116, z: 5.5 }, health: 20 };
  const ctx = {
    player: fakePlayer,
    day: 1,
    damagePlayer() {},
    pickup() { return true; },
    playerInWaterSwim: false,
  };

  for (let i = 0; i < 180; i++) em.update(1 / 60, ctx);

  const pig = em.mobs.find((m) => m.type === "pig");
  check("pig alive after 3s of simulation", !!pig);
  if (pig) {
    check("pig landed on the platform", pig.onGround === true && Math.abs(pig.pos.y - 116) < 1e-6);
    check("pig stayed on the platform",
      pig.pos.x >= 2 && pig.pos.x <= 9 && pig.pos.z >= 2 && pig.pos.z <= 9);
    check("pig state finite",
      Number.isFinite(pig.pos.x) && Number.isFinite(pig.pos.y) && Number.isFinite(pig.pos.z));
  }

  // killing the pig drops porkchops
  em.hurtMob(pig, 999, fakePlayer.pos.x, fakePlayer.pos.z);
  check("lethal damage flags mob for removal", pig.removing === true);
  check("pig drops raw porkchop", em.drops.some((d) => d.itemId === 104 && d.count >= 1));
  for (let i = 0; i < 30; i++) em.update(1 / 60, ctx);
  check("dead mob culled from list", em.mobs.indexOf(pig) === -1);

  // item drop: falls, gets magnetised, picked up
  let picked = null;
  const ctx2 = {
    player: fakePlayer,
    day: 1,
    damagePlayer() {},
    pickup(id, n) { picked = { id, n }; return true; },
    playerInWaterSwim: false,
  };
  em.drops.length = 0; // clear leftovers from the pig fight
  em.spawnTimer = 1e9;
  em.spawnDrop(2, 3, 5.5, 117.5, 5.5);
  for (let i = 0; i < 240 && !picked; i++) em.update(1 / 60, ctx2);
  check("drop is picked up near the player",
    picked !== null && picked.id === 2 && picked.n === 3);

  // particles live and expire
  em.spawnParticles(5.5, 116.5, 5.5, 0, 5, 2);
  check("particles spawned", em.particles.length === 5);
  for (let i = 0; i < 120; i++) em.update(1 / 60, ctx2);
  check("particles expire", em.particles.length === 0);

  // zombie chases and damages the player at night
  const em2 = new Entities.EntityManager(w);
  em2.spawnTimer = 1e9;
  em2.spawnMob("zombie", 5.5, 116, 8.5); // 3 blocks from player
  let dmg = 0;
  const nightCtx = {
    player: { pos: { x: 5.5, y: 116, z: 5.5 }, health: 20 },
    day: 0.1,
    damagePlayer(a) { dmg += a; },
    pickup() { return false; },
    playerInWaterSwim: false,
  };
  for (let i = 0; i < 120; i++) em2.update(1 / 60, nightCtx);
  check("zombie chases and hurts the player", dmg > 0);
}

/* ------------------------------------------------------------------ */
section("player: movement, survival, mining, building");
{
  // --- natural terrain: findSpawn + gentle landing ---
  const nw = new WorldMod.World(U.seedFromString("hello")); // scanned: grass near origin above sea level
  const nem = new Entities.EntityManager(nw);
  nem.spawnTimer = 1e9;
  let deaths = 0;
  const stub = {
    entities: nem,
    flashHurt() {},
    onPlayerDeath() { deaths++; },
    onRespawn() {},
    openCrafting() {},
  };
  const pNat = new PlayerClass(nw, stub);
  pNat.findSpawn();
  check("findSpawn puts player above sea level on grass",
    pNat.spawn.y > WorldMod.SEA_LEVEL &&
    nw.getBlock(Math.floor(pNat.spawn.x), pNat.spawn.y - 1, Math.floor(pNat.spawn.z)) === 1);
  check("player starts at spawn point",
    pNat.pos.x === pNat.spawn.x && pNat.pos.y === pNat.spawn.y && pNat.pos.z === pNat.spawn.z);

  // drop 2 blocks and settle
  pNat.pos.y = pNat.spawn.y + 2;
  for (let i = 0; i < 120; i++) pNat.update(1 / 60, { mouse0: false });
  check("player lands on the ground", pNat.onGround === true);
  check("short fall deals no damage", pNat.health === 20 && deaths === 0);
  check("player state finite",
    Number.isFinite(pNat.pos.x) && Number.isFinite(pNat.pos.y) &&
    Number.isFinite(pNat.pos.z) && Number.isFinite(pNat.vel.x) && Number.isFinite(pNat.vel.z));

  // respawn resets health and position
  pNat.takeDamage(15, pNat.pos.x, pNat.pos.z);
  check("takeDamage reduces health", pNat.health === 5);
  pNat.respawn();
  check("respawn restores health & position",
    pNat.health === 20 && pNat.pos.x === pNat.spawn.x && pNat.pos.y === pNat.spawn.y);

  // --- constructed platform: movement, mining, building, eating ---
  const w = new WorldMod.World(5);
  for (let x = 1; x <= 9; x++) {
    for (let z = -6; z <= 9; z++) w.setBlockRawNoGravity(x, 115, z, 3);
  }
  const em = new Entities.EntityManager(w);
  em.spawnTimer = 1e9;
  const game = {
    entities: em,
    flashHurt() {},
    onPlayerDeath() {},
    onRespawn() {},
    openCrafting(n) { game.craftOpened = n; },
    craftOpened: 0,
  };
  const p = new PlayerClass(w, game);
  p.pos.x = 5.5; p.pos.y = 116; p.pos.z = 5.5;
  p.spawn = { x: 5.5, y: 116, z: 5.5 };

  // settle onto the platform
  for (let i = 0; i < 30; i++) p.update(1 / 60, { mouse0: false });
  check("player stands on platform", p.onGround === true && Math.abs(p.pos.y - 116) < 1e-6);

  // walking: yaw 0 -> forward is -Z
  const z0 = p.pos.z;
  for (let i = 0; i < 60; i++) p.update(1 / 60, { mouse0: false, forward: true });
  check("player walks forward", p.pos.z < z0 - 1.5);

  // sprinting is faster than walking over the same duration
  const p2 = new PlayerClass(w, game);
  p2.pos.x = 5.5; p2.pos.y = 116; p2.pos.z = 5.5;
  for (let i = 0; i < 30; i++) p2.update(1 / 60, { mouse0: false });
  const pz0 = p2.pos.z;
  for (let i = 0; i < 60; i++) p2.update(1 / 60, { mouse0: false, forward: true, sprint: true });
  check("sprint moves further than walk", (pz0 - p2.pos.z) > (z0 - p.pos.z) * 0.9);

  // jumping
  const p3 = new PlayerClass(w, game);
  p3.pos.x = 5.5; p3.pos.y = 116; p3.pos.z = 5.5;
  for (let i = 0; i < 10; i++) p3.update(1 / 60, { mouse0: false });
  p3.update(1 / 60, { mouse0: false, jump: true });
  check("jump gives upward velocity", p3.vel.y > 0);
  for (let i = 0; i < 120; i++) p3.update(1 / 60, { mouse0: false });
  check("player lands after jumping", p3.onGround === true && Math.abs(p3.pos.y - 116) < 1e-6);

  // inventory: stacking rules
  p.addItem(7, 5);
  check("addItem fills a slot", p.inventory[0] && p.inventory[0].id === 7 && p.inventory[0].count === 5);
  p.addItem(7, 70);
  check("addItem stacks to 64 then spills",
    p.inventory[0].count === 64 && p.inventory[1] && p.inventory[1].count === 11);
  p.addItem(Blocks.toolIds[1].pick, 1);
  check("tools do not stack", p.inventory[2] && p.inventory[2].id === Blocks.toolIds[1].pick &&
    p.inventory[2].dur === Blocks.TIERS[1].durability);

  // mining: look straight down at the floor with a wooden pickaxe
  // (earlier walk tests moved p along -Z; reset to (5.5, 116, 5.5) and settle)
  p.pos.x = 5.5; p.pos.z = 5.5; p.vel.x = 0; p.vel.z = 0;
  for (let i = 0; i < 10; i++) p.update(1 / 60, { mouse0: false });
  p.selected = 2; // pickaxe slot
  p.pitch = Math.PI / 2 - 0.05;
  for (let i = 0; i < 60; i++) p.update(1 / 60, { mouse0: true });
  check("pickaxe mines the stone block", w.getBlock(5, 115, 5) === 0);
  check("mined stone drops cobblestone",
    em.drops.some((d) => d.itemId === 4));
  check("mining spawned break particles", em.particles.length >= 1);
  check("tool durability consumed", p.inventory[2].dur === Blocks.TIERS[1].durability - 1);

  // hand mining: breaks the block but yields no drop (stone needs a pickaxe)
  const dropsBefore = em.drops.length;
  const pHand = new PlayerClass(w, game);
  pHand.pos.x = 6.5; pHand.pos.y = 116; pHand.pos.z = 5.5;
  pHand.pitch = Math.PI / 2 - 0.05;
  for (let i = 0; i < 30; i++) pHand.update(1 / 60, { mouse0: false });
  check("hand targets the block below", pHand.target !== null && pHand.target.id === 3);
  for (let i = 0; i < 100; i++) pHand.update(1 / 60, { mouse0: true });
  check("hand breaks stone (slowly)", w.getBlock(6, 115, 5) === 0);
  check("stone mined by hand drops nothing", em.drops.length === dropsBefore);

  // placing: wall + planks, facing +X (yaw = PI/2)
  w.setBlockRawNoGravity(8, 116, 5, 3);
  w.setBlockRawNoGravity(8, 117, 5, 3);
  const p4 = new PlayerClass(w, game);
  p4.pos.x = 5.5; p4.pos.y = 116; p4.pos.z = 5.5;
  p4.yaw = Math.PI / 2; // forward = +X
  p4.pitch = 0;
  p4.inventory[0] = { id: 9, count: 5 };
  p4.selected = 0;
  p4.update(1 / 60, { mouse0: false }); // establish target
  check("player targets the wall", p4.target !== null && p4.target.id === 3);
  p4.usePressed();
  check("block placed against the wall", w.getBlock(7, 117, 5) === 9);
  check("placement consumed one item", p4.inventory[0].count === 4);

  // crafting table: right-click opens the 3x3 UI
  w.setBlockRawNoGravity(7, 117, 5, 21);
  p4.update(1 / 60, { mouse0: false });
  check("player now targets the crafting table", p4.target !== null && p4.target.id === 21);
  p4.usePressed();
  check("right-click opens crafting UI", game.craftOpened === 3);

  // eating food
  const p5 = new PlayerClass(w, game);
  p5.pos.x = 5.5; p5.pos.y = 116; p5.pos.z = 5.5;
  p5.food = 10;
  p5.inventory[0] = { id: 104, count: 2 };
  p5.selected = 0;
  p5.usePressed();
  check("eating restores food", p5.food === 15);
  check("eating consumed one porkchop", p5.inventory[0].count === 1);

  // starvation: food 0 -> damage over time
  const p6 = new PlayerClass(w, game);
  p6.pos.x = 5.5; p6.pos.y = 116; p6.pos.z = 5.5;
  p6.food = 0;
  p6.health = 2; // two starvation ticks are enough
  let died = false;
  const stub6 = {
    entities: em, flashHurt() {}, onRespawn() {}, openCrafting() {},
    onPlayerDeath() { died = true; },
  };
  p6.game = stub6;
  for (let i = 0; i < 60 * 20 && !died; i++) p6.update(1 / 60, { mouse0: false });
  check("starvation eventually kills", died === true);
}

/* ------------------------------------------------------------------ */
console.log("\n=================================");
console.log(`Smoke tests: ${pass} passed, ${fail} failed`);
if (fail > 0) {
  console.log("Failed checks:");
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
} else {
  console.log("All systems OK.");
  process.exit(0);
}
