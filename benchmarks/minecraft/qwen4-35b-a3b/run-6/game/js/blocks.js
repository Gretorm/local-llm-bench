"use strict";
/*
 * blocks.js — Block registry. Each block defines its textures (tile names),
 * physical properties and gameplay parameters.
 */

const BLOCKS = [];

function defBlock(id, opts) {
  // Explicit tiles win; otherwise a tile named after the block is used
  // (air has no tile — it is never meshed or drawn).
  const t = opts.tiles || (id === 0 ? null : { top: opts.name });
  BLOCKS[id] = {
    id,
    name: opts.name,
    label: opts.label || opts.name,
    // tiles: { top, bottom, side } — tile NAMES (resolved to atlas indices later)
    // null for blocks that have no texture (e.g. air)
    tiles: t ? { top: t.top, bottom: t.bottom || t.top, side: t.side || t.top } : null,
    solid: opts.solid !== undefined ? opts.solid : true,   // collides with the player
    opaque: opts.opaque !== undefined ? opts.opaque : true, // hides neighbor faces
    cross: !!opts.cross,          // plant: two crossed quads, no cube mesh
    liquid: !!opts.liquid,        // water
    breakTime: opts.breakTime !== undefined ? opts.breakTime : 1.0, // seconds by hand
    sound: opts.sound || "stone", // footstep / break sound material
    placeable: opts.placeable !== undefined ? opts.placeable : true,
    particleColor: opts.particleColor || null,
  };
  return BLOCKS[id];
}

// ids
const B = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  SAND: 5,
  LOG: 6,
  LEAVES: 7,
  PLANKS: 8,
  GLASS: 9,
  WATER: 10,
  BEDROCK: 11,
  COAL_ORE: 12,
  IRON_ORE: 13,
  SNOW_BLOCK: 14,
  SNOW_GRASS: 15,
  CACTUS: 16,
  GRAVEL: 17,
  TALL_GRASS: 18,
  FLOWER_RED: 19,
  FLOWER_YELLOW: 20,
  BRICK: 21,
  STONE_BRICKS: 22,
  MOSSY_COBBLE: 23,
  OBSIDIAN: 24,
};

defBlock(B.AIR, { name: "air", solid: false, opaque: false, placeable: false, breakTime: 0 });
defBlock(B.GRASS, { name: "grass", label: "Grass Block", tiles: { top: "grass_top", bottom: "dirt", side: "grass_side" }, breakTime: 0.6, sound: "grass" });
defBlock(B.DIRT, { name: "dirt", label: "Dirt", breakTime: 0.55, sound: "grass" });
defBlock(B.STONE, { name: "stone", label: "Stone", breakTime: 1.9, sound: "stone" });
defBlock(B.COBBLESTONE, { name: "cobblestone", label: "Cobblestone", breakTime: 2.0, sound: "stone" });
defBlock(B.SAND, { name: "sand", label: "Sand", breakTime: 0.5, sound: "sand" });
defBlock(B.LOG, { name: "log", label: "Oak Log", tiles: { top: "log_top", bottom: "log_top", side: "log_side" }, breakTime: 1.2, sound: "wood" });
defBlock(B.LEAVES, { name: "leaves", label: "Leaves", opaque: false, breakTime: 0.25, sound: "grass" });
defBlock(B.PLANKS, { name: "planks", label: "Oak Planks", breakTime: 1.2, sound: "wood" });
defBlock(B.GLASS, { name: "glass", label: "Glass", opaque: false, breakTime: 0.35, sound: "glass" });
defBlock(B.WATER, { name: "water", label: "Water", solid: false, opaque: false, liquid: true, placeable: false, breakTime: Infinity, sound: "sand" });
defBlock(B.BEDROCK, { name: "bedrock", label: "Bedrock", breakTime: Infinity, sound: "stone" });
defBlock(B.COAL_ORE, { name: "coal_ore", label: "Coal Ore", breakTime: 2.2, sound: "stone" });
defBlock(B.IRON_ORE, { name: "iron_ore", label: "Iron Ore", breakTime: 2.4, sound: "stone" });
defBlock(B.SNOW_BLOCK, { name: "snow_block", label: "Snow Block", tiles: { top: "snow", bottom: "snow", side: "snow" }, breakTime: 0.4, sound: "snow" });
defBlock(B.SNOW_GRASS, { name: "snow_grass", label: "Snowy Grass", tiles: { top: "snow", bottom: "dirt", side: "snow_side" }, breakTime: 0.6, sound: "snow" });
defBlock(B.CACTUS, { name: "cactus", label: "Cactus", tiles: { top: "cactus_top", bottom: "cactus_top", side: "cactus_side" }, breakTime: 0.4, sound: "grass" });
defBlock(B.GRAVEL, { name: "gravel", label: "Gravel", breakTime: 0.6, sound: "gravel" });
defBlock(B.TALL_GRASS, { name: "tall_grass", label: "Tall Grass", cross: true, solid: false, opaque: false, breakTime: 0.05, sound: "grass" });
defBlock(B.FLOWER_RED, { name: "flower_red", label: "Rose", cross: true, solid: false, opaque: false, breakTime: 0.05, sound: "grass" });
defBlock(B.FLOWER_YELLOW, { name: "flower_yellow", label: "Dandelion", cross: true, solid: false, opaque: false, breakTime: 0.05, sound: "grass" });
defBlock(B.BRICK, { name: "brick", label: "Bricks", breakTime: 2.0, sound: "stone" });
defBlock(B.STONE_BRICKS, { name: "stone_bricks", label: "Stone Bricks", breakTime: 2.0, sound: "stone" });
defBlock(B.MOSSY_COBBLE, { name: "mossy_cobble", label: "Mossy Cobblestone", breakTime: 2.0, sound: "stone" });
defBlock(B.OBSIDIAN, { name: "obsidian", label: "Obsidian", breakTime: 6.0, sound: "stone" });

// Blocks shown in the creative inventory, in order
const INVENTORY_BLOCKS = [
  B.GRASS, B.DIRT, B.STONE, B.COBBLESTONE, B.MOSSY_COBBLE, B.SAND, B.GRAVEL,
  B.LOG, B.PLANKS, B.LEAVES, B.GLASS, B.BRICK, B.STONE_BRICKS, B.OBSIDIAN,
  B.SNOW_BLOCK, B.SNOW_GRASS, B.CACTUS, B.TALL_GRASS, B.FLOWER_RED, B.FLOWER_YELLOW,
];

// Resolve tile names -> atlas indices (after TextureAtlas.init)
function resolveBlockTiles() {
  for (const block of BLOCKS) {
    if (!block || !block.tiles) continue;
    block.tileIdx = {
      top: TextureAtlas.tileIndex[block.tiles.top],
      bottom: TextureAtlas.tileIndex[block.tiles.bottom],
      side: TextureAtlas.tileIndex[block.tiles.side],
    };
  }
}

function isSolid(id) { return BLOCKS[id] && BLOCKS[id].solid; }
function isOpaque(id) { return BLOCKS[id] && BLOCKS[id].opaque; }
function isCross(id) { return BLOCKS[id] && BLOCKS[id].cross; }
function isLiquid(id) { return BLOCKS[id] && BLOCKS[id].liquid; }
function breakable(id) { return !!BLOCKS[id] && isFinite(BLOCKS[id].breakTime); }