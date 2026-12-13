/* blocks.js — block & item registry, recipes, tool logic. Pure data + functions. */
(function (root) {
  "use strict";

  const T = TEX.T;

  const AIR = 0;
  const BLOCKS = [];   // id < 100
  const ITEMS = {};    // id >= 100

  // helper to define a block
  function def(id, name, opts) {
    const b = {
      id, name,
      tiles: opts.tiles,            // {all} or {top,bottom,side}
      hardness: opts.hardness,      // seconds by hand; -1 = unbreakable
      tool: opts.tool || null,      // "pickaxe"|"axe"|"shovel"|null
      dropTier: opts.dropTier || 0, // min tool tier needed for the drop
      drop: opts.drop !== undefined ? opts.drop : id, // item id dropped, or null
      solid: opts.solid !== undefined ? opts.solid : true,
      transparent: !!opts.transparent, // neighbors render faces against it
      cutout: !!opts.cutout,        // alpha-test material
      cross: !!opts.cross,          // X-shaped plant
      liquid: !!opts.liquid,
      replaceable: !!opts.replaceable,
      gravity: !!opts.gravity,
      sound: opts.sound || "stone",
    };
    BLOCKS[id] = b;
    return b;
  }

  function defItem(id, name, opts) {
    const it = {
      id, name,
      icon: opts.icon,
      food: opts.food || 0,
      tool: opts.tool || null, // {type, tier, speed, durability, damage}
      stack: 64,
    };
    ITEMS[id] = it;
    return it;
  }

  // ---------------- blocks ----------------
  const ALL = (t) => ({ all: t });
  const SIDES = (side, top, bottom) => ({ side, top, bottom });

  def(1, "Grass Block", { tiles: SIDES(T.grass_side, T.grass_top, T.dirt), hardness: 0.6, tool: "shovel", drop: 2, sound: "grass" });
  def(2, "Dirt", { tiles: ALL(T.dirt), hardness: 0.5, tool: "shovel", sound: "grass" });
  def(3, "Stone", { tiles: ALL(T.stone), hardness: 1.5, tool: "pickaxe", dropTier: 1, drop: 4 });
  def(4, "Cobblestone", { tiles: ALL(T.cobble), hardness: 2.0, tool: "pickaxe", sound: "stone" });
  def(5, "Sand", { tiles: ALL(T.sand), hardness: 0.5, tool: "shovel", gravity: true, sound: "sand" });
  def(6, "Gravel", { tiles: ALL(T.gravel), hardness: 0.6, tool: "shovel", gravity: true, sound: "gravel" });
  def(7, "Oak Log", { tiles: SIDES(T.log_side, T.log_top, T.log_top), hardness: 2.0, tool: "axe", sound: "wood" });
  def(8, "Oak Leaves", { tiles: ALL(T.leaves), hardness: 0.2, transparent: true, cutout: true, sound: "grass" });
  def(9, "Planks", { tiles: ALL(T.planks), hardness: 2.0, tool: "axe", sound: "wood" });
  def(10, "Glass", { tiles: ALL(T.glass), hardness: 0.3, transparent: true, cutout: true, sound: "glass" });
  def(11, "Bedrock", { tiles: ALL(T.bedrock), hardness: -1 });
  def(12, "Water", { tiles: ALL(T.water), hardness: -1, solid: false, transparent: true, liquid: true, replaceable: true, sound: "water" });
  def(13, "Coal Ore", { tiles: ALL(T.coal_ore), hardness: 3.0, tool: "pickaxe", dropTier: 1, drop: 101 });
  def(14, "Iron Ore", { tiles: ALL(T.iron_ore), hardness: 3.0, tool: "pickaxe", dropTier: 2, drop: 102 });
  def(15, "Diamond Ore", { tiles: ALL(T.diamond_ore), hardness: 3.0, tool: "pickaxe", dropTier: 3, drop: 103 });
  def(16, "Snow Block", { tiles: ALL(T.snow), hardness: 0.4, tool: "shovel", sound: "snow" });
  def(17, "Ice", { tiles: ALL(T.ice), hardness: 0.5, transparent: true, sound: "glass" });
  def(18, "Cactus", { tiles: SIDES(T.cactus_side, T.cactus_top, T.cactus_top), hardness: 0.4, sound: "grass" });
  def(19, "Tall Grass", { tiles: ALL(T.tall_grass), hardness: 0, cross: true, solid: false, transparent: true, cutout: true, replaceable: true, drop: null, sound: "grass" });
  def(20, "Flower", { tiles: ALL(T.flower), hardness: 0, cross: true, solid: false, transparent: true, cutout: true, replaceable: true, sound: "grass" });
  def(21, "Crafting Table", { tiles: SIDES(T.craft_side, T.craft_top, T.planks), hardness: 2.0, tool: "axe", sound: "wood" });
  def(22, "Wool", { tiles: ALL(T.wool), hardness: 0.6, sound: "wool" });

  BLOCKS[AIR] = {
    id: 0, name: "Air", tiles: ALL(0), hardness: 0, solid: false, transparent: true,
    replaceable: true, liquid: false, cutout: false, cross: false, drop: null, sound: "stone",
  };

  // ---------------- items ----------------
  defItem(100, "Stick", { icon: T.item_stick });
  defItem(101, "Coal", { icon: T.item_coal });
  defItem(102, "Iron", { icon: T.item_iron });
  defItem(103, "Diamond", { icon: T.item_diamond });
  defItem(104, "Raw Porkchop", { icon: T.item_porkchop, food: 5 });
  defItem(105, "Raw Beef", { icon: T.item_beef, food: 4 });

  const TIERS = [null,
    { name: "Wooden", tier: 1, mat: 9, speed: 2, durability: 60, damage: 4 },
    { name: "Stone", tier: 2, mat: 4, speed: 4, durability: 132, damage: 5 },
    { name: "Iron", tier: 3, mat: 102, speed: 6, durability: 251, damage: 6 },
    { name: "Diamond", tier: 4, mat: 103, speed: 8, durability: 791, damage: 7 },
  ];
  const TOOL_TYPES = [
    { key: "pick", name: "Pickaxe", type: "pickaxe", iconBase: T.tool_wood_pick },
    { key: "axe", name: "Axe", type: "axe", iconBase: T.tool_wood_axe },
    { key: "shovel", name: "Shovel", type: "shovel", iconBase: T.tool_wood_shovel },
    { key: "sword", name: "Sword", type: "sword", iconBase: T.tool_wood_sword },
  ];
  let nextItem = 106;
  const toolIds = {}; // toolIds[tier][typeKey] = id
  for (let t = 1; t <= 4; t++) {
    toolIds[t] = {};
    for (const tt of TOOL_TYPES) {
      const id = nextItem++;
      defItem(id, TIERS[t].name + " " + tt.name, {
        icon: tt.iconBase + (t - 1) * 4 + TOOL_TYPES.indexOf(tt),
        tool: { type: tt.type, tier: t, speed: TIERS[t].speed, durability: TIERS[t].durability, damage: TIERS[t].damage },
      });
      toolIds[t][tt.key] = id;
    }
  }

  function isBlock(id) { return id > 0 && id < 100; }
  function isItem(id) { return id >= 100; }
  function defOf(id) { return id < 100 ? BLOCKS[id] : ITEMS[id]; }
  function nameOf(id) { const d = defOf(id); return d ? d.name : "?"; }

  // Icon tile for UI (blocks use their side texture)
  function iconTile(id) {
    if (isItem(id)) return ITEMS[id].icon;
    const b = BLOCKS[id];
    return b ? (b.tiles.all !== undefined ? b.tiles.all : b.tiles.side) : 0;
  }

  // Sound group of a block id
  function soundGroup(id) { return BLOCKS[id] ? BLOCKS[id].sound : "stone"; }

  // ---------------- tool / mining logic ----------------
  // Speed multiplier when mining block `blockId` holding item `heldId` (0 = hand)
  function miningSpeed(heldId, blockId) {
    const b = BLOCKS[blockId];
    if (!b) return 1;
    if (!heldId) return 1;
    const it = ITEMS[heldId];
    if (!it || !it.tool) return 1;
    if (it.tool.type === b.tool) return it.tool.speed;
    return 1;
  }

  // Can the drop be obtained with held item?
  function canDrop(heldId, blockId) {
    const b = BLOCKS[blockId];
    if (!b || b.drop === null) return false;
    if (b.dropTier === 0) return true;
    if (!heldId) return false;
    const it = ITEMS[heldId];
    if (!it || !it.tool) return false;
    return it.tool.type === b.tool && it.tool.tier >= b.dropTier;
  }

  function heldDamage(heldId) {
    if (!heldId) return 1;
    const it = ITEMS[heldId];
    return it && it.tool ? it.tool.damage : 1;
  }

  // ---------------- recipes ----------------
  // pattern: array of rows; each cell is a token string or "." for empty.
  // tokens map to item ids via `resolve` (token -> id or array of ids)
  const RECIPES = [];

  function shaped(out, outCount, pattern, resolve) {
    RECIPES.push({ kind: "shaped", out, outCount, pattern, resolve });
  }
  function shapeless(out, outCount, ings) {
    RECIPES.push({ kind: "shapeless", out, outCount, ings });
  }

  // Planks from log
  shapeless(9, 4, [{ id: 7, count: 1 }]);
  // Sticks
  shaped(100, 4, [["P"], ["P"]], { P: [9] });
  // Crafting table
  shaped(21, 1, [["P", "P"], ["P", "P"]], { P: [9] });
  // Glass: sand + coal (simplified "firing", no furnace in this game)
  shapeless(10, 2, [{ id: 5, count: 1 }, { id: 101, count: 1 }]);
  // Wool -> nothing; skip.

  // Tools per tier
  for (let t = 1; t <= 4; t++) {
    const mat = TIERS[t].mat;
    const matIds = [mat];
    shaped(toolIds[t].pick, 1, [["M", "M", "M"], [".", "S", "."], [".", "S", "."]], { M: matIds, S: [100] });
    shaped(toolIds[t].axe, 1, [["M", "M", "."], ["M", "S", "."], [".", "S", "."]], { M: matIds, S: [100] });
    shaped(toolIds[t].shovel, 1, [["M"], ["S"], ["S"]], { M: matIds, S: [100] });
    shaped(toolIds[t].sword, 1, [["M"], ["M"], ["S"]], { M: matIds, S: [100] });
  }

  // Trim all-empty rows/cols from a cell grid. getCell(y,x) must return a
  // falsy value (0) for empty cells. Returns {rows, h, w} or null if fully empty.
  function trimCells(getCell, h, w) {
    let y0 = h, y1 = -1, x0 = w, x1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (getCell(y, x)) {
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
        }
      }
    }
    if (y1 < 0) return null;
    const rows = [];
    for (let y = y0; y <= y1; y++) {
      const row = [];
      for (let x = x0; x <= x1; x++) row.push(getCell(y, x));
      rows.push(row);
    }
    return { rows, h: y1 - y0 + 1, w: x1 - x0 + 1 };
  }

  // Match a crafting grid (array of rows of item ids or null) against recipes.
  // Returns {recipe, used: Map<id,count>} or null.
  function matchRecipe(grid) {
    const h = grid.length, w = grid[0].length;
    // shaped: trim grid + pattern to their non-empty bounds, then exact match
    for (const r of RECIPES) {
      if (r.kind === "shaped") {
        const g = trimCells((y, x) => {
          const c = grid[y][x];
          return c === null || c === undefined ? 0 : c;
        }, h, w);
        if (!g) continue;
        const p = trimCells((y, x) => (r.pattern[y][x] === "." ? 0 : r.pattern[y][x]),
          r.pattern.length, r.pattern[0].length);
        if (!p || p.h !== g.h || p.w !== g.w) continue;
        let ok = true;
        const used = new Map();
        for (let y = 0; y < p.h && ok; y++) {
          for (let x = 0; x < p.w && ok; x++) {
            const token = p.rows[y][x];
            const cell = g.rows[y][x];
            if (token === 0) {
              if (cell !== 0) ok = false;
            } else {
              const allowed = r.resolve[token];
              if (!allowed || allowed.indexOf(cell) === -1) { ok = false; break; }
              used.set(cell, (used.get(cell) || 0) + 1);
            }
          }
        }
        if (ok) return { recipe: r, used };
      } else {
        // shapeless: multiset equality
        const need = new Map();
        let needTotal = 0;
        for (const ing of r.ings) {
          need.set(ing.id, (need.get(ing.id) || 0) + ing.count);
          needTotal += ing.count;
        }
        const have = new Map();
        let haveTotal = 0;
        for (const row of grid) for (const cell of row) {
          if (cell === null || cell === undefined) continue;
          have.set(cell, (have.get(cell) || 0) + 1);
          haveTotal++;
        }
        if (haveTotal !== needTotal) continue;
        let ok = true;
        for (const [id, n] of need) if (have.get(id) !== n) { ok = false; break; }
        if (ok) return { recipe: r, used: need };
      }
    }
    return null;
  }

  const B = {
    AIR, BLOCKS, ITEMS, RECIPES, TIERS, TOOL_TYPES, toolIds,
    isBlock, isItem, defOf, nameOf, iconTile, soundGroup,
    miningSpeed, canDrop, heldDamage, matchRecipe,
  };

  root.Blocks = B;
  if (typeof module !== "undefined" && module.exports) module.exports = B;
})(typeof window !== "undefined" ? window : globalThis);