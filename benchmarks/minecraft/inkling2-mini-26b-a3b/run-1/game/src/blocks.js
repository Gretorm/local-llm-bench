// Block definitions: properties + texture face assignment.

export const ID = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  COBBLE: 5,
  GRAVEL: 6,
  LOG: 7,
  PLANKS: 8,
  LEAVES: 9,
  WATER: 10,
  BEDROCK: 11,
  SNOW: 12,
  GLASS: 13,
  FLOWER: 14,
  COAL_ORE: 15,
  IRON_ORE: 16,
  GOLD_ORE: 17,
  DIAMOND_ORE: 18,
};

export const BLOCKS = {};

function def(id, { name, faces, solid = false, transparent = false, breakable = false, placeable = false }) {
  BLOCKS[id] = { id, name, faces, solid, transparent, breakable, placeable };
}

def(ID.AIR,        { name: 'air', faces: { top: null, side: null, bottom: null } });
def(ID.GRASS,      { name: 'grass', faces: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' }, solid: true, breakable: true, placeable: true });
def(ID.DIRT,       { name: 'dirt', faces: { top: 'dirt', side: 'dirt', bottom: 'dirt' }, solid: true, breakable: true, placeable: true });
def(ID.STONE,      { name: 'stone', faces: { top: 'stone', side: 'stone', bottom: 'stone' }, solid: true, breakable: true, placeable: true });
def(ID.SAND,       { name: 'sand', faces: { top: 'sand', side: 'sand', bottom: 'sand' }, solid: true, breakable: true, placeable: true });
def(ID.COBBLE,     { name: 'cobblestone', faces: { top: 'cobble', side: 'cobble', bottom: 'cobble' }, solid: true, breakable: true, placeable: true });
def(ID.GRAVEL,     { name: 'gravel', faces: { top: 'gravel', side: 'gravel', bottom: 'gravel' }, solid: true, breakable: true, placeable: true });
def(ID.LOG,        { name: 'log', faces: { top: 'log_top', side: 'log_side', bottom: 'log_top' }, solid: true, breakable: true, placeable: true });
def(ID.PLANKS,     { name: 'planks', faces: { top: 'planks', side: 'planks', bottom: 'planks' }, solid: true, breakable: true, placeable: true });
def(ID.LEAVES,     { name: 'leaves', faces: { top: 'leaves', side: 'leaves', bottom: 'leaves' }, solid: true, breakable: true, placeable: true });
def(ID.WATER,      { name: 'water', faces: { top: 'water', side: 'water', bottom: 'water' }, transparent: true, breakable: true });
def(ID.BEDROCK,    { name: 'bedrock', faces: { top: 'bedrock', side: 'bedrock', bottom: 'bedrock' }, solid: true, breakable: false });
def(ID.SNOW,       { name: 'snow', faces: { top: 'snow', side: 'snow', bottom: 'snow' }, solid: true, breakable: true });
def(ID.GLASS,      { name: 'glass', faces: { top: 'glass', side: 'glass', bottom: 'glass' }, solid: true, transparent: true, breakable: true, placeable: true });
def(ID.FLOWER,     { name: 'flower', faces: { top: 'flower', side: 'flower', bottom: null }, breakable: true });
def(ID.COAL_ORE,   { name: 'coal ore', faces: { top: 'ore_coal', side: 'ore_coal', bottom: 'ore_coal' }, solid: true, breakable: true });
def(ID.IRON_ORE,   { name: 'iron ore', faces: { top: 'ore_iron', side: 'ore_iron', bottom: 'ore_iron' }, solid: true, breakable: true });
def(ID.GOLD_ORE,   { name: 'gold ore', faces: { top: 'ore_gold', side: 'ore_gold', bottom: 'ore_gold' }, solid: true, breakable: true });
def(ID.DIAMOND_ORE, { name: 'diamond ore', faces: { top: 'ore_diamond', side: 'ore_diamond', bottom: 'ore_diamond' }, solid: true, breakable: true });

export const HOTBAR_ORDER = [
  ID.GRASS, ID.DIRT, ID.STONE, ID.COBBLE, ID.PLANKS,
  ID.LOG, ID.SAND, ID.GRAVEL, ID.GLASS,
];

export const HOTBAR_ICONS = {
  [ID.GRASS]: 'grass_top',
  [ID.DIRT]: 'dirt',
  [ID.STONE]: 'stone',
  [ID.COBBLE]: 'cobble',
  [ID.PLANKS]: 'planks',
  [ID.LOG]: 'log_top',
  [ID.SAND]: 'sand',
  [ID.GRAVEL]: 'gravel',
  [ID.GLASS]: 'glass',
};

export function isSolid(id) { return BLOCKS[id] ? BLOCKS[id].solid : false; }
export function isBreakable(id) { return BLOCKS[id] ? BLOCKS[id].breakable : false; }
export function isTransparent(id) { return BLOCKS[id] ? !!BLOCKS[id].transparent : false; }
export function isOpaqueSolid(id) {
  const b = BLOCKS[id];
  return !!b && b.solid && !b.transparent;
}
export function getFaces(id) { return BLOCKS[id] ? BLOCKS[id].faces : null; }
