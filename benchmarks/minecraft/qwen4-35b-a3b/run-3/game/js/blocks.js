/* ============ blocks.js : block & item definitions, recipes ============ */
"use strict";

/* ---- block ids ---- */
const B = {
  AIR: 0, STONE: 1, GRASS: 2, DIRT: 3, COBBLE: 4, PLANKS: 5, SAND: 6, WATER: 7,
  LOG: 8, LEAVES: 9, GLASS: 10, BEDROCK: 11, COAL_ORE: 12, IRON_ORE: 13,
  GOLD_ORE: 14, DIAMOND_ORE: 15, SNOW: 16, SNOWY_GRASS: 17, CACTUS: 18,
  CRAFTING_TABLE: 19, FURNACE: 20, FURNACE_LIT: 21, TORCH: 22,
  TALL_GRASS: 23, DANDELION: 24, POPPY: 25, GRAVEL: 26, STONE_BRICK: 27
};

/* ---- item ids ---- */
const I = {
  STICK: 100, COAL: 101, CHARCOAL: 102, APPLE: 103,
  RAW_BEEF: 104, COOKED_BEEF: 105, RAW_PORK: 106, COOKED_PORK: 107,
  IRON_INGOT: 108, GOLD_INGOT: 109, DIAMOND: 110
};
const TOOL_IDS = []; // 200..215
{
  const mats = ["wood", "stone", "iron", "diamond"];
  const types = ["pickaxe", "axe", "sword", "shovel"];
  for (let m = 0; m < 4; m++) for (let t = 0; t < 4; t++) TOOL_IDS.push({ id: 200 + m * 4 + t, mat: mats[m], type: types[t] });
}

const Blocks = {
  defs: [],   // index = block id
  items: {},  // item id -> def

  init() {
    const D = this.defs;
    const def = (id, name, o) => { D[id] = Object.assign({ id, name, solid: true, opaque: true, render: "cube", hardness: 1, tool: null, tier: 0, drop: id, light: 0, sound: "stone" }, o); };

    def(B.AIR, "Air", { solid: false, opaque: false, render: "none", hardness: 0, drop: 0 });
    def(B.STONE, "Stone", { hardness: 3.0, tool: "pickaxe", tier: 1, drop: B.COBBLE });
    def(B.GRASS, "Grass Block", { hardness: 0.7, tool: "shovel", drop: B.DIRT, sound: "grass", tiles: { top: "grass_top", side: "grass_side", bottom: "dirt" } });
    def(B.DIRT, "Dirt", { hardness: 0.6, tool: "shovel", sound: "grass" });
    def(B.COBBLE, "Cobblestone", { hardness: 3.5, tool: "pickaxe", tier: 1 });
    def(B.PLANKS, "Oak Planks", { hardness: 2.0, tool: "axe", sound: "wood" });
    def(B.SAND, "Sand", { hardness: 0.6, tool: "shovel", sound: "sand" });
    def(B.WATER, "Water", { solid: false, opaque: false, render: "water", hardness: -1, drop: 0 });
    def(B.LOG, "Oak Log", { hardness: 2.5, tool: "axe", sound: "wood", tiles: { top: "log_top", side: "log_side", bottom: "log_top" } });
    def(B.LEAVES, "Oak Leaves", { hardness: 0.25, opaque: false, sound: "grass", drop: -1 }); // special drops
    def(B.GLASS, "Glass", { hardness: 0.4, opaque: false, drop: 0, sound: "glass" });
    def(B.BEDROCK, "Bedrock", { hardness: -1, drop: 0 });
    def(B.COAL_ORE, "Coal Ore", { hardness: 4.0, tool: "pickaxe", tier: 1, drop: I.COAL });
    def(B.IRON_ORE, "Iron Ore", { hardness: 4.5, tool: "pickaxe", tier: 2, drop: B.IRON_ORE });
    def(B.GOLD_ORE, "Gold Ore", { hardness: 4.5, tool: "pickaxe", tier: 3, drop: B.GOLD_ORE });
    def(B.DIAMOND_ORE, "Diamond Ore", { hardness: 5.0, tool: "pickaxe", tier: 3, drop: I.DIAMOND });
    def(B.SNOW, "Snow Block", { hardness: 0.4, tool: "shovel", sound: "grass" });
    def(B.SNOWY_GRASS, "Snowy Grass Block", { hardness: 0.7, tool: "shovel", sound: "grass", drop: B.DIRT, tiles: { top: "snow", side: "snow_side", bottom: "dirt" } });
    def(B.CACTUS, "Cactus", { hardness: 0.5, sound: "grass" });
    def(B.CRAFTING_TABLE, "Crafting Table", { hardness: 2.0, tool: "axe", sound: "wood", use: "crafting",
      tiles: { top: "crafting_top", side: "crafting_side", front: "crafting_front" } });
    def(B.FURNACE, "Furnace", { hardness: 4.0, tool: "pickaxe", tier: 1, use: "furnace",
      tiles: { top: "furnace_top", side: "furnace_side", front: "furnace_front" } });
    def(B.FURNACE_LIT, "Furnace", { hardness: 4.0, tool: "pickaxe", tier: 1, use: "furnace", light: 9,
      tiles: { top: "furnace_top", side: "furnace_side", front: "furnace_front_lit" } });
    def(B.TORCH, "Torch", { solid: false, opaque: false, render: "box", hardness: 0.05, light: 14, sound: "wood", box: [0.16, 0.62, 0.16] });
    def(B.TALL_GRASS, "Tall Grass", { solid: false, opaque: false, render: "cross", hardness: 0.02, drop: 0, sound: "grass" });
    def(B.DANDELION, "Dandelion", { solid: false, opaque: false, render: "cross", hardness: 0.02, sound: "grass" });
    def(B.POPPY, "Poppy", { solid: false, opaque: false, render: "cross", hardness: 0.02, sound: "grass" });
    def(B.GRAVEL, "Gravel", { hardness: 0.7, tool: "shovel", sound: "sand", drop: B.GRAVEL });
    def(B.STONE_BRICK, "Stone Bricks", { hardness: 3.5, tool: "pickaxe", tier: 1 });

    // default tiles
    for (const d of D) {
      if (!d || !d.tiles) {
        const n = d ? d.name.toLowerCase().replace(/[^a-z]+/g, "_") : "";
        d.tiles = d && d.tiles ? d.tiles : null;
      }
    }
    const tileMap = {
      [B.STONE]: "stone", [B.DIRT]: "dirt", [B.COBBLE]: "cobble", [B.PLANKS]: "planks",
      [B.SAND]: "sand", [B.WATER]: "water", [B.LEAVES]: "leaves", [B.GLASS]: "glass",
      [B.BEDROCK]: "bedrock", [B.COAL_ORE]: "coal_ore", [B.IRON_ORE]: "iron_ore",
      [B.GOLD_ORE]: "gold_ore", [B.DIAMOND_ORE]: "diamond_ore", [B.SNOW]: "snow",
      [B.CACTUS]: "cactus_side", [B.GRAVEL]: "gravel", [B.STONE_BRICK]: "stone_brick",
      [B.TORCH]: "torch"
    };
    for (const id in tileMap) {
      const d = D[id];
      if (d && !d.tiles) {
        const t = tileMap[id];
        if (id === B.CACTUS) d.tiles = { top: "cactus_top", side: t, bottom: t };
        else d.tiles = { top: t, side: t, bottom: t };
      }
    }
    D[B.TORCH].tiles = { top: "torch", side: "torch", bottom: "torch" };
    D[B.TALL_GRASS].tiles = { side: "tall_grass" };
    D[B.DANDELION].tiles = { side: "dandelion" };
    D[B.POPPY].tiles = { side: "poppy" };

    /* ---- items ---- */
    const item = (id, name, o) => { this.items[id] = Object.assign({ id, name, stack: 64 }, o); };
    item(I.STICK, "Stick");
    item(I.COAL, "Coal", { fuel: 80 });
    item(I.CHARCOAL, "Charcoal", { fuel: 80 });
    item(I.APPLE, "Apple", { food: 4 });
    item(I.RAW_BEEF, "Raw Beef", { food: 3 });
    item(I.COOKED_BEEF, "Steak", { food: 8 });
    item(I.RAW_PORK, "Raw Porkchop", { food: 3 });
    item(I.COOKED_PORK, "Cooked Porkchop", { food: 8 });
    item(I.IRON_INGOT, "Iron Ingot");
    item(I.GOLD_INGOT, "Gold Ingot");
    item(I.DIAMOND, "Diamond");
    const matInfo = {
      wood: { tier: 1, speed: 2, dur: 60, dmg: { pickaxe: 2, axe: 3, sword: 4, shovel: 2 } },
      stone: { tier: 2, speed: 4, dur: 132, dmg: { pickaxe: 3, axe: 4, sword: 5, shovel: 3 } },
      iron: { tier: 3, speed: 6, dur: 251, dmg: { pickaxe: 4, axe: 5, sword: 6, shovel: 4 } },
      diamond: { tier: 4, speed: 8, dur: 791, dmg: { pickaxe: 5, axe: 6, sword: 7, shovel: 5 } }
    };
    const matName = { wood: "Wooden", stone: "Stone", iron: "Iron", diamond: "Diamond" };
    for (const t of TOOL_IDS) {
      const mi = matInfo[t.mat];
      item(t.id, matName[t.mat] + " " + t.type[0].toUpperCase() + t.type.slice(1), {
        stack: 1, tool: { type: t.type, tier: mi.tier, speed: mi.speed, durability: mi.dur, damage: mi.dmg[t.type] }
      });
    }
  },

  get(id) { return this.defs[id]; },
  isBlock(id) { return id > 0 && id < 100; },
  isItem(id) { return id >= 100; },
  isSolid(id) { const d = this.defs[id]; return !!(d && d.solid); },
  isOpaque(id) { const d = this.defs[id]; return !!(d && d.opaque); },
  isAir(id) { return id === B.AIR; },
  nameOf(id) { return this.isBlock(id) ? (this.defs[id] ? this.defs[id].name : "?") : (this.items[id] ? this.items[id].name : "?"); },
  stackSize(id) { return this.isBlock(id) ? 64 : (this.items[id] ? this.items[id].stack : 64); },

  /* break time in seconds with held item (or null for hand) */
  breakTime(blockId, heldItem) {
    const d = this.defs[blockId];
    if (!d || d.hardness < 0) return Infinity;
    let speed = 1;
    if (heldItem && this.items[heldItem] && this.items[heldItem].tool) {
      const t = this.items[heldItem].tool;
      if (t.type === d.tool) speed = t.speed;
    }
    return d.hardness / speed;
  },
  /* can this held item harvest the block? */
  canHarvest(blockId, heldItem) {
    const d = this.defs[blockId];
    if (!d || d.tier === 0) return true;
    if (!heldItem) return false;
    const it = this.items[heldItem];
    return !!(it && it.tool && it.tool.tier >= d.tier);
  },
  dropsFor(blockId, rnd) {
    const d = this.defs[blockId];
    if (!d) return [];
    if (blockId === B.LEAVES) {
      const out = [];
      if (rnd < 0.06) out.push({ id: I.APPLE, count: 1 });
      else if (rnd < 0.16) out.push({ id: I.STICK, count: 1 });
      return out;
    }
    if (d.drop === 0) return [];
    if (d.drop === -1) return [{ id: blockId, count: 1 }];
    return [{ id: d.drop, count: 1 }];
  }
};

/* ================= crafting ================= */
const Crafting = {
  // ingredient spec: {id:n} or {tag:"coal"|"planks"|"log"}
  shaped: [
    { pattern: ["PP", "PP"], key: { P: { tag: "planks" } }, out: { id: B.CRAFTING_TABLE, count: 1 } },
    { pattern: ["CCC", "C C", "CCC"], key: { C: { id: B.COBBLE } }, out: { id: B.FURNACE, count: 1 } },
    { pattern: ["P", "P"], key: { P: { tag: "planks" } }, out: { id: I.STICK, count: 4 } },
    { pattern: ["C", "S"], key: { C: { tag: "coal" }, S: { id: I.STICK } }, out: { id: B.TORCH, count: 4 } },
    { pattern: ["SS", "SS"], key: { S: { id: B.STONE } }, out: { id: B.STONE_BRICK, count: 4 } },
    // tools
    { pattern: ["XXX", " X ", " X "], key: { X: { tag: "wood" } }, out: { id: 200, count: 1 } },
    { pattern: ["XXX", " X ", " X "], key: { X: { tag: "stone" } }, out: { id: 204, count: 1 } },
    { pattern: ["XXX", " X ", " X "], key: { X: { tag: "iron" } }, out: { id: 208, count: 1 } },
    { pattern: ["XXX", " X ", " X "], key: { X: { tag: "diamond" } }, out: { id: 212, count: 1 } },
    { pattern: ["XX", "XS", " S"], key: { X: { tag: "wood" }, S: { id: I.STICK } }, out: { id: 201, count: 1 } },
    { pattern: ["XX", "XS", " S"], key: { X: { tag: "stone" }, S: { id: I.STICK } }, out: { id: 205, count: 1 } },
    { pattern: ["XX", "XS", " S"], key: { X: { tag: "iron" }, S: { id: I.STICK } }, out: { id: 209, count: 1 } },
    { pattern: ["XX", "XS", " S"], key: { X: { tag: "diamond" }, S: { id: I.STICK } }, out: { id: 213, count: 1 } },
    { pattern: ["X", "X", "S"], key: { X: { tag: "wood" }, S: { id: I.STICK } }, out: { id: 202, count: 1 } },
    { pattern: ["X", "X", "S"], key: { X: { tag: "stone" }, S: { id: I.STICK } }, out: { id: 206, count: 1 } },
    { pattern: ["X", "X", "S"], key: { X: { tag: "iron" }, S: { id: I.STICK } }, out: { id: 210, count: 1 } },
    { pattern: ["X", "X", "S"], key: { X: { tag: "diamond" }, S: { id: I.STICK } }, out: { id: 214, count: 1 } },
    { pattern: ["X", "S", "S"], key: { X: { tag: "wood" }, S: { id: I.STICK } }, out: { id: 203, count: 1 } },
    { pattern: ["X", "S", "S"], key: { X: { tag: "stone" }, S: { id: I.STICK } }, out: { id: 207, count: 1 } },
    { pattern: ["X", "S", "S"], key: { X: { tag: "iron" }, S: { id: I.STICK } }, out: { id: 211, count: 1 } },
    { pattern: ["X", "S", "S"], key: { X: { tag: "diamond" }, S: { id: I.STICK } }, out: { id: 215, count: 1 } }
  ],
  shapeless: [
    { in: [{ id: B.LOG, count: 1 }], out: { id: B.PLANKS, count: 4 } }
  ],
  tags: {
    coal: [I.COAL, I.CHARCOAL],
    planks: [B.PLANKS],
    wood: [B.PLANKS],
    stone: [B.COBBLE],
    iron: [I.IRON_INGOT],
    diamond: [I.DIAMOND],
    log: [B.LOG]
  },
  matchIngredient(spec, id) {
    if (!id) return false;
    if (spec.id !== undefined) return id === spec.id;
    return this.tags[spec.tag] && this.tags[spec.tag].includes(id);
  },
  /* grid: array of w*w ids (0 = empty). returns {out, recipe} or null */
  match(grid, w) {
    // trim
    let minR = w, maxR = -1, minC = w, maxC = -1;
    for (let r = 0; r < w; r++) for (let c = 0; c < w; c++) {
      if (grid[r * w + c]) { if (r < minR) minR = r; if (r > maxR) maxR = r; if (c < minC) minC = c; if (c > maxC) maxC = c; }
    }
    if (maxR < 0) return null;
    const h = maxR - minR + 1, wd = maxC - minC + 1;
    const trimmed = [];
    for (let r = 0; r < h; r++) { trimmed[r] = []; for (let c = 0; c < wd; c++) trimmed[r][c] = grid[(minR + r) * w + (minC + c)] || 0; }

    for (const rec of this.shaped) {
      const ph = rec.pattern.length, pw = rec.pattern[0].length;
      if (ph !== h || pw !== wd) continue;
      let ok = true;
      for (let r = 0; r < h && ok; r++) for (let c = 0; c < wd; c++) {
        const ch = rec.pattern[r][c];
        const gid = trimmed[r][c];
        if (ch === " ") { if (gid) { ok = false; break; } }
        else {
          const spec = rec.key[ch];
          if (!spec || !this.matchIngredient(spec, gid)) { ok = false; break; }
        }
      }
      if (ok) return { out: rec.out, recipe: rec };
    }
    // shapeless: compare multisets
    for (const rec of this.shapeless) {
      if (rec.in.length !== h * wd) continue;
      const need = rec.in.map(x => ({ ...x }));
      let ok = true;
      const flat = trimmed.flat().filter(x => x);
      if (flat.length !== rec.in.length) continue;
      for (const f of flat) {
        // shapeless ingredients are exact ids
        const i2 = need.findIndex(n => n.id === f);
        if (i2 < 0) { ok = false; break; }
        need.splice(i2, 1);
      }
      if (ok) return { out: rec.out, recipe: rec };
    }
    return null;
  }
};

/* ================= smelting & fuel ================= */
const Smelting = {
  recipes: {
    [B.SAND]: { id: B.GLASS },
    [B.COBBLE]: { id: B.STONE },
    [B.IRON_ORE]: { id: I.IRON_INGOT },
    [B.GOLD_ORE]: { id: I.GOLD_INGOT },
    [I.RAW_BEEF]: { id: I.COOKED_BEEF },
    [I.RAW_PORK]: { id: I.COOKED_PORK },
    [B.LOG]: { id: I.CHARCOAL }
  },
  fuelTime(id) {
    if (Blocks.isItem(id) && Blocks.items[id] && Blocks.items[id].fuel) return Blocks.items[id].fuel;
    if (id === B.PLANKS) return 15;
    if (id === B.LOG) return 15;
    if (id === B.CRAFTING_TABLE) return 15;
    if (id === I.STICK) return 5;
    return 0;
  },
  SMELT_TIME: 8 // seconds per item
};