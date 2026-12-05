// Block definitions. Every block references texture keys from the atlas.
// pass: 0 = opaque, 1 = alpha-test (cutout), 2 = translucent blend (water)
// opaque: blocks light/culling — faces against opaque neighbors are skipped.
// hardness: seconds to mine by hand (Minecraft-ish values).

export const BLOCKS = [];

function def(id, name, opts) {
  const b = {
    id, name,
    pass: 0,
    opaque: true,
    solid: true,        // collides with entities
    cross: false,       // X-shaped plant (no full cube collision)
    hardness: 1,
    material: 'stone',  // for sounds: stone|grass|wood|sand|glass|wool|gravel|cloth
    emissive: false,
    top: null, bottom: null, side: null,
    placeable: true,
    ...opts,
  };
  BLOCKS[id] = b;
  return b;
}

def(0, 'Air', { solid: false, opaque: false, placeable: false });
def(1, 'Grass', { top: 'grass_top', side: 'grass_side', bottom: 'dirt', hardness: 0.9, material: 'grass' });
def(2, 'Dirt', { top: 'dirt', side: 'dirt', bottom: 'dirt', hardness: 0.8, material: 'grass' });
def(3, 'Stone', { top: 'stone', side: 'stone', bottom: 'stone', hardness: 2.2, material: 'stone' });
def(4, 'Cobblestone', { top: 'cobble', side: 'cobble', bottom: 'cobble', hardness: 2.4, material: 'stone' });
def(5, 'Sand', { top: 'sand', side: 'sand', bottom: 'sand', hardness: 0.7, material: 'sand' });
def(6, 'Sandstone', { top: 'sandstone', side: 'sandstone', bottom: 'sandstone', hardness: 2, material: 'stone' });
def(7, 'Gravel', { top: 'gravel', side: 'gravel', bottom: 'gravel', hardness: 0.9, material: 'gravel' });
def(8, 'Bedrock', { top: 'bedrock', side: 'bedrock', bottom: 'bedrock', hardness: -1, material: 'stone' });
def(9, 'Water', { top: 'water', side: 'water', bottom: 'water', solid: false, opaque: false, pass: 2, hardness: -1, placeable: false });
def(10, 'Oak Log', { top: 'log_top', side: 'log_side', bottom: 'log_top', hardness: 1.6, material: 'wood' });
def(11, 'Leaves', { top: 'leaves', side: 'leaves', bottom: 'leaves', opaque: false, pass: 1, hardness: 0.4, material: 'grass' });
def(12, 'Oak Planks', { top: 'planks', side: 'planks', bottom: 'planks', hardness: 1.6, material: 'wood' });
def(13, 'Glass', { top: 'glass', side: 'glass', bottom: 'glass', opaque: false, pass: 1, hardness: 0.5, material: 'glass' });
def(14, 'Bricks', { top: 'brick', side: 'brick', bottom: 'brick', hardness: 2.4, material: 'stone' });
def(15, 'Stone Bricks', { top: 'stone_bricks', side: 'stone_bricks', bottom: 'stone_bricks', hardness: 2.4, material: 'stone' });
def(16, 'Cactus', { top: 'cactus', side: 'cactus', bottom: 'cactus', hardness: 0.6, material: 'grass' });
def(17, 'Tall Grass', { top: 'tall_grass', side: 'tall_grass', bottom: 'tall_grass', solid: false, opaque: false, cross: true, pass: 1, hardness: 0.1, material: 'grass' });
def(18, 'Rose', { top: 'flower_red', side: 'flower_red', bottom: 'flower_red', solid: false, opaque: false, cross: true, pass: 1, hardness: 0.1, material: 'grass' });
def(19, 'Dandelion', { top: 'flower_yellow', side: 'flower_yellow', bottom: 'flower_yellow', solid: false, opaque: false, cross: true, pass: 1, hardness: 0.1, material: 'grass' });
def(20, 'Coal Ore', { top: 'coal_ore', side: 'coal_ore', bottom: 'coal_ore', hardness: 3, material: 'stone' });
def(21, 'Iron Ore', { top: 'iron_ore', side: 'iron_ore', bottom: 'iron_ore', hardness: 3.5, material: 'stone' });
def(22, 'Gold Ore', { top: 'gold_ore', side: 'gold_ore', bottom: 'gold_ore', hardness: 3.5, material: 'stone' });
def(23, 'Diamond Ore', { top: 'diamond_ore', side: 'diamond_ore', bottom: 'diamond_ore', hardness: 4, material: 'stone' });
def(24, 'Obsidian', { top: 'obsidian', side: 'obsidian', bottom: 'obsidian', hardness: 6, material: 'stone' });
def(25, 'Glowstone', { top: 'glowstone', side: 'glowstone', bottom: 'glowstone', emissive: true, hardness: 0.6, material: 'glass' });
def(26, 'Snow', { top: 'snow', side: 'snow', bottom: 'snow', hardness: 0.4, material: 'grass' });
def(27, 'Ice', { top: 'ice', side: 'ice', bottom: 'ice', opaque: false, pass: 1, hardness: 0.8, material: 'glass' });
def(30, 'White Wool', { top: 'wool_white', side: 'wool_white', bottom: 'wool_white', hardness: 0.6, material: 'wool' });
def(31, 'Red Wool', { top: 'wool_red', side: 'wool_red', bottom: 'wool_red', hardness: 0.6, material: 'wool' });
def(32, 'Blue Wool', { top: 'wool_blue', side: 'wool_blue', bottom: 'wool_blue', hardness: 0.6, material: 'wool' });
def(33, 'Green Wool', { top: 'wool_green', side: 'wool_green', bottom: 'wool_green', hardness: 0.6, material: 'wool' });
def(34, 'Yellow Wool', { top: 'wool_yellow', side: 'wool_yellow', bottom: 'wool_yellow', hardness: 0.6, material: 'wool' });
def(35, 'Black Wool', { top: 'wool_black', side: 'wool_black', bottom: 'wool_black', hardness: 0.6, material: 'wool' });

export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, WATER = 9, BEDROCK = 8;

export function isOpaque(b) { return BLOCKS[b] && BLOCKS[b].opaque; }
export function isSolid(b) { return BLOCKS[b] && BLOCKS[b].solid; }
export function isLiquid(b) { return b === WATER; }
export function isCross(b) { return BLOCKS[b] && BLOCKS[b].cross; }

// Blocks the player can select in the inventory (all except air/water/bedrock)
export function placeableBlocks() {
  return BLOCKS.filter(b => b && b.placeable);
}