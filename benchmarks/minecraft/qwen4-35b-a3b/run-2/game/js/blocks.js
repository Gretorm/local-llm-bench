/* ============================================================
 * blocks.js — block registry.
 * Each block defines its textures (per face), rendering pass,
 * collision, hardness (dig time in seconds) and sound material.
 * The numeric ids are stored in the world; keep them stable.
 * ============================================================ */
'use strict';

const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  SAND: 5,
  SANDSTONE: 6,
  GRAVEL: 7,
  GOLD_ORE: 8,
  OAK_LOG: 9,
  OAK_LEAVES: 10,
  PLANKS: 11,
  BEDROCK: 12,
  WATER: 13,
  COAL_ORE: 14,
  IRON_ORE: 15,
  DIAMOND_ORE: 16,
  GLASS: 17,
  BRICKS: 18,
  SNOW_BLOCK: 19,
  ICE: 20,
  GLOWSTONE: 21,
  LAVA: 22,
  BIRCH_LOG: 23,
  BIRCH_LEAVES: 24,
  TORCH: 25,
  TALL_GRASS: 26,
  POPPY: 27,
  DANDELION: 28,
  MOSSY_COBBLE: 29,
};

/* pass: 'opaque' (full cube, light-blocking), 'cutout' (alpha-tested
 * textures: glass, plants, torch), 'water' (transparent liquid),
 * 'none' (air).
 * solid: participates in player collision.
 * cross: rendered as two crossed quads instead of a cube. */
const BLOCKS = [];

function defBlock(id, name, tiles, opts) {
  opts = opts || {};
  // allow a single tile index for blocks that look the same on all faces
  if (typeof tiles === 'number') tiles = { top: tiles, bottom: tiles, side: tiles };
  BLOCKS[id] = {
    id, name,
    tiles, // {top, bottom, side} tile indices, or single number
    pass: opts.pass || 'opaque',
    solid: opts.solid !== undefined ? opts.solid : (opts.pass || 'opaque') === 'opaque',
    cross: !!opts.cross,
    emissive: !!opts.emissive,
    hardness: opts.hardness !== undefined ? opts.hardness : 1,
    sound: opts.sound || 'stone',
    filterBelow: opts.filterBelow || null, // placed only if block below is in list
  };
}

const T = TILE;

defBlock(BLOCK.AIR, 'Air', null, { pass: 'none', solid: false, hardness: 0 });
defBlock(BLOCK.GRASS, 'Grass Block', { top: T.GRASS_TOP, bottom: T.DIRT, side: T.GRASS_SIDE }, { hardness: 0.75, sound: 'grass' });
defBlock(BLOCK.DIRT, 'Dirt', T.DIRT, { hardness: 0.65, sound: 'gravel' });
defBlock(BLOCK.STONE, 'Stone', T.STONE, { hardness: 2.2 });
defBlock(BLOCK.COBBLESTONE, 'Cobblestone', T.COBBLE, { hardness: 2.4 });
defBlock(BLOCK.SAND, 'Sand', T.SAND, { hardness: 0.6, sound: 'sand' });
defBlock(BLOCK.SANDSTONE, 'Sandstone', { top: T.SANDSTONE_TOP, bottom: T.SANDSTONE_TOP, side: T.SANDSTONE_SIDE }, { hardness: 2.0 });
defBlock(BLOCK.GRAVEL, 'Gravel', T.GRAVEL, { hardness: 0.7, sound: 'gravel' });
defBlock(BLOCK.GOLD_ORE, 'Gold Ore', T.GOLD_ORE, { hardness: 2.6 });
defBlock(BLOCK.OAK_LOG, 'Oak Log', { top: T.LOG_TOP, bottom: T.LOG_TOP, side: T.LOG_SIDE }, { hardness: 1.8, sound: 'wood' });
defBlock(BLOCK.OAK_LEAVES, 'Oak Leaves', T.LEAVES, { hardness: 0.4, sound: 'grass' });
defBlock(BLOCK.PLANKS, 'Oak Planks', T.PLANKS, { hardness: 1.8, sound: 'wood' });
defBlock(BLOCK.BEDROCK, 'Bedrock', T.BEDROCK, { hardness: -1 }); // unbreakable
defBlock(BLOCK.WATER, 'Water', T.WATER, { pass: 'water', solid: false, hardness: -1 });
defBlock(BLOCK.COAL_ORE, 'Coal Ore', T.COAL_ORE, { hardness: 2.6 });
defBlock(BLOCK.IRON_ORE, 'Iron Ore', T.IRON_ORE, { hardness: 2.8 });
defBlock(BLOCK.DIAMOND_ORE, 'Diamond Ore', T.DIAMOND_ORE, { hardness: 3.2 });
defBlock(BLOCK.GLASS, 'Glass', T.GLASS, { pass: 'cutout', hardness: 0.4, sound: 'glass' });
defBlock(BLOCK.BRICKS, 'Bricks', T.BRICK, { hardness: 2.2 });
defBlock(BLOCK.SNOW_BLOCK, 'Snow Block', T.SNOW, { hardness: 0.4, sound: 'snow' });
defBlock(BLOCK.ICE, 'Ice', T.ICE, { pass: 'opaque', hardness: 0.5, sound: 'glass' });
defBlock(BLOCK.GLOWSTONE, 'Glowstone', T.GLOWSTONE, { emissive: true, hardness: 0.4, sound: 'glass' });
defBlock(BLOCK.LAVA, 'Lava', T.LAVA, { pass: 'opaque', emissive: true, hardness: 0.6, sound: 'grass' });
defBlock(BLOCK.BIRCH_LOG, 'Birch Log', { top: T.LOG_TOP, bottom: T.LOG_TOP, side: T.BIRCH_LOG_SIDE }, { hardness: 1.8, sound: 'wood' });
defBlock(BLOCK.BIRCH_LEAVES, 'Birch Leaves', T.BIRCH_LEAVES, { hardness: 0.4, sound: 'grass' });
defBlock(BLOCK.TORCH, 'Torch', T.TORCH, { pass: 'cutout', solid: false, cross: true, emissive: true, hardness: 0.1, sound: 'wood' });
defBlock(BLOCK.TALL_GRASS, 'Tall Grass', T.TALL_GRASS, { pass: 'cutout', solid: false, cross: true, hardness: 0.05, sound: 'grass' });
defBlock(BLOCK.POPPY, 'Poppy', T.POPPY, { pass: 'cutout', solid: false, cross: true, hardness: 0.05, sound: 'grass' });
defBlock(BLOCK.DANDELION, 'Dandelion', T.DANDELION, { pass: 'cutout', solid: false, cross: true, hardness: 0.05, sound: 'grass' });
defBlock(BLOCK.MOSSY_COBBLE, 'Mossy Cobblestone', T.MOSSY_COBBLE, { hardness: 2.4 });

/* helper predicates used everywhere */
function isOpaque(id) {
  return id !== BLOCK.AIR && BLOCKS[id] && BLOCKS[id].pass === 'opaque';
}
function isSolid(id) {
  return id !== BLOCK.AIR && BLOCKS[id] && BLOCKS[id].solid;
}
function isWater(id) { return id === BLOCK.WATER; }
function isTransparent(id) {
  // faces of opaque blocks are hidden against these
  return id === BLOCK.AIR || id === BLOCK.WATER ||
    (BLOCKS[id] && BLOCKS[id].pass === 'cutout');
}
function blockSound(id) { return BLOCKS[id] ? BLOCKS[id].sound : 'stone'; }

/* blocks the player can select in the creative inventory */
const INVENTORY_BLOCKS = [
  BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.COBBLESTONE, BLOCK.MOSSY_COBBLE,
  BLOCK.SAND, BLOCK.SANDSTONE, BLOCK.GRAVEL, BLOCK.OAK_LOG, BLOCK.OAK_LEAVES,
  BLOCK.PLANKS, BLOCK.BIRCH_LOG, BLOCK.BIRCH_LEAVES, BLOCK.BRICKS,
  BLOCK.GLASS, BLOCK.SNOW_BLOCK, BLOCK.ICE, BLOCK.GLOWSTONE,
  BLOCK.COAL_ORE, BLOCK.IRON_ORE, BLOCK.GOLD_ORE, BLOCK.DIAMOND_ORE,
  BLOCK.TORCH, BLOCK.TALL_GRASS, BLOCK.POPPY, BLOCK.DANDELION,
];