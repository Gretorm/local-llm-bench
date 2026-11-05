// Block registry for MineClone.
// Every block is an integer id. Numeric ids keep the voxel world memory layout simple.

var BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  BEDROCK: 5,
  LOG: 6,
  LEAVES: 7,
  PLANKS: 8,
  COBBLESTONE: 9,
  GLASS: 10,
  SNOW: 11,
  WATER: 12
};

// Creative inventory: the 8 placeable blocks of the hotbar (slot 0 == key "1").
var HOTBAR = [
  BLOCK.GRASS,
  BLOCK.DIRT,
  BLOCK.STONE,
  BLOCK.PLANKS,
  BLOCK.COBBLESTONE,
  BLOCK.SAND,
  BLOCK.LOG,
  BLOCK.GLASS,
  BLOCK.LEAVES
];

// Friendly display names (used by the HUD / debug info).
var BLOCK_NAMES = {
  1: "Grass",
  2: "Dirt",
  3: "Stone",
  4: "Sand",
  5: "Bedrock",
  6: "Log",
  7: "Leaves",
  8: "Planks",
  9: "Cobblestone",
  10: "Glass",
  11: "Snow",
  12: "Water"
};

// Base colors (RGB) used for quick visual identification.
var BLOCK_COLORS = {
  1: 0x5f9e3f,
  2: 0x7a5230,
  3: 0x7d7d7d,
  4: 0xd8c98a,
  5: 0x3a3a3c,
  6: 0x8a5f33,
  7: 0x2f6b1f,
  8: 0xb08a50,
  9: 0x8a8a8a,
  10: 0xbfe3f0,
  11: 0xf8f8f8,
  12: 0x3f76e4
};
