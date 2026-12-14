/* blocks.js — block registry. Tile indices refer to the procedural texture atlas (see textures.js). */
"use strict";

// Atlas tile layout (16x16 px tiles inside a 256x256 atlas)
const TILE = {
  GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5,
  LOG_SIDE: 6, LOG_TOP: 7, LEAVES: 8, PLANKS: 9, COBBLE: 10, BEDROCK: 11,
  GLASS: 12, SNOW: 13, TALLGRASS: 14, POPPY: 15, DANDELION: 16, GRAVEL: 17,
};

const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, LOG: 6, LEAVES: 7,
  PLANKS: 8, COBBLE: 9, BEDROCK: 10, GLASS: 11, SNOW: 12, TALLGRASS: 13,
  POPPY: 14, DANDELION: 15, GRAVEL: 16,
};

// face order: 0:+x 1:-x 2:+y(top) 3:-y(bottom) 4:+z 5:-z
const BLOCKS = [];
function def(id, o) {
  BLOCKS[id] = Object.assign({
    id, name: "?", tiles: null, // {top,bottom,side} or [6 faces]
    solid: true, opaque: true, liquid: false, cross: false,
    hardness: 1, placeable: true, sound: "dirt", particle: "#888888",
  }, o);
}

def(B.AIR, { name: "Air", solid: false, opaque: false, placeable: false, hardness: 0 });
def(B.GRASS, {
  name: "Grass Block", tiles: { top: TILE.GRASS_TOP, bottom: TILE.DIRT, side: TILE.GRASS_SIDE },
  hardness: 0.6, sound: "grass", particle: "#6aaa44",
});
def(B.DIRT, { name: "Dirt", tiles: { top: TILE.DIRT, bottom: TILE.DIRT, side: TILE.DIRT }, hardness: 0.55, sound: "dirt", particle: "#866043" });
def(B.STONE, { name: "Stone", tiles: { top: TILE.STONE, bottom: TILE.STONE, side: TILE.STONE }, hardness: 1.6, sound: "stone", particle: "#7d7d7d" });
def(B.SAND, { name: "Sand", tiles: { top: TILE.SAND, bottom: TILE.SAND, side: TILE.SAND }, hardness: 0.55, sound: "sand", particle: "#dbd1a0" });
def(B.WATER, {
  name: "Water", tiles: { top: TILE.WATER, bottom: TILE.WATER, side: TILE.WATER },
  solid: false, opaque: false, liquid: true, hardness: Infinity, placeable: false, sound: "splash", particle: "#3b6fd4",
});
def(B.LOG, {
  name: "Oak Log", tiles: { top: TILE.LOG_TOP, bottom: TILE.LOG_TOP, side: TILE.LOG_SIDE },
  hardness: 1.2, sound: "wood", particle: "#66512f",
});
def(B.LEAVES, { name: "Oak Leaves", tiles: { top: TILE.LEAVES, bottom: TILE.LEAVES, side: TILE.LEAVES }, hardness: 0.25, sound: "grass", particle: "#3f7d2c" });
def(B.PLANKS, { name: "Oak Planks", tiles: { top: TILE.PLANKS, bottom: TILE.PLANKS, side: TILE.PLANKS }, hardness: 1.2, sound: "wood", particle: "#a2824e" });
def(B.COBBLE, { name: "Cobblestone", tiles: { top: TILE.COBBLE, bottom: TILE.COBBLE, side: TILE.COBBLE }, hardness: 1.7, sound: "stone", particle: "#7a7a7a" });
def(B.BEDROCK, { name: "Bedrock", tiles: { top: TILE.BEDROCK, bottom: TILE.BEDROCK, side: TILE.BEDROCK }, hardness: Infinity, placeable: false, sound: "stone", particle: "#505050" });
def(B.GLASS, {
  name: "Glass", tiles: { top: TILE.GLASS, bottom: TILE.GLASS, side: TILE.GLASS },
  opaque: false, hardness: 0.35, sound: "glass", particle: "#cfe4ef",
});
def(B.SNOW, { name: "Snow Block", tiles: { top: TILE.SNOW, bottom: TILE.SNOW, side: TILE.SNOW }, hardness: 0.3, sound: "snow", particle: "#eef6fb" });
def(B.TALLGRASS, {
  name: " Tall Grass", tiles: { top: TILE.TALLGRASS, bottom: TILE.TALLGRASS, side: TILE.TALLGRASS },
  solid: false, opaque: false, cross: true, hardness: 0.05, sound: "grass", particle: "#5aa03c",
});
def(B.POPPY, {
  name: "Poppy", tiles: { top: TILE.POPPY, bottom: TILE.POPPY, side: TILE.POPPY },
  solid: false, opaque: false, cross: true, hardness: 0.05, sound: "grass", particle: "#d43a2a",
});
def(B.DANDELION, {
  name: "Dandelion", tiles: { top: TILE.DANDELION, bottom: TILE.DANDELION, side: TILE.DANDELION },
  solid: false, opaque: false, cross: true, hardness: 0.05, sound: "grass", particle: "#e8d23a",
});
def(B.GRAVEL, { name: "Gravel", tiles: { top: TILE.GRAVEL, bottom: TILE.GRAVEL, side: TILE.GRAVEL }, hardness: 0.65, sound: "gravel", particle: "#84807c" });

// Helpers -------------------------------------------------------------
function isSolid(id) { return BLOCKS[id].solid; }
function isOpaque(id) { return BLOCKS[id].opaque; }
function isLiquid(id) { return BLOCKS[id].liquid; }
function isCross(id) { return BLOCKS[id].cross; }
// Blocks the player can see through / walk through for culling purposes
function blockTile(id, face) {
  const t = BLOCKS[id].tiles;
  if (Array.isArray(t)) return t[face];
  if (face === 2) return t.top;
  if (face === 3) return t.bottom;
  return t.side;
}
// Can this block replace a block when placing? (air, water, plants)
function replaceable(id) { return id === B.AIR || id === B.WATER || isCross(id); }