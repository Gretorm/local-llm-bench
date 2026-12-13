/* Block registry: ids, names, textures, hardness, collision/rendering properties. */
(function () {
  'use strict';

  // type: 'cube' | 'cross' | 'liquid'
  // hardness: seconds to break by hand; -1 = unbreakable
  // solid: blocks the player; opaque: culls neighbor faces & blocks AO/light
  const BLOCKS = [];

  function def(id, name, opts) {
    BLOCKS[id] = Object.assign({
      id, name,
      type: 'cube',
      hardness: 1,
      solid: true,
      opaque: true,
      tiles: { top: 'stone', bottom: 'stone', side: 'stone' },
    }, opts);
  }

  def(0, 'Air', { solid: false, opaque: false, hardness: 0 });

  def(1, 'Grass Block', { hardness: 0.6, tiles: { top: 'grass_top', bottom: 'dirt', side: 'grass_side' } });
  def(2, 'Dirt', { hardness: 0.5, tiles: { top: 'dirt', bottom: 'dirt', side: 'dirt' } });
  def(3, 'Stone', { hardness: 1.5, tiles: { top: 'stone', bottom: 'stone', side: 'stone' } });
  def(4, 'Sand', { hardness: 0.5, tiles: { top: 'sand', bottom: 'sand', side: 'sand' } });
  def(5, 'Water', { type: 'liquid', hardness: -1, solid: false, opaque: false, tiles: { top: 'water', bottom: 'water', side: 'water' } });
  def(6, 'Oak Log', { hardness: 2, tiles: { top: 'log_top', bottom: 'log_top', side: 'log_side' } });
  def(7, 'Leaves', { hardness: 0.2, opaque: false, tiles: { top: 'leaves', bottom: 'leaves', side: 'leaves' } });
  def(8, 'Oak Planks', { hardness: 2, tiles: { top: 'planks', bottom: 'planks', side: 'planks' } });
  def(9, 'Glass', { hardness: 0.3, opaque: false, tiles: { top: 'glass', bottom: 'glass', side: 'glass' } });
  def(10, 'Cobblestone', { hardness: 2, tiles: { top: 'cobblestone', bottom: 'cobblestone', side: 'cobblestone' } });
  def(11, 'Coal Ore', { hardness: 3, tiles: { top: 'coal_ore', bottom: 'coal_ore', side: 'coal_ore' } });
  def(12, 'Iron Ore', { hardness: 3, tiles: { top: 'iron_ore', bottom: 'iron_ore', side: 'iron_ore' } });
  def(13, 'Gold Ore', { hardness: 3, tiles: { top: 'gold_ore', bottom: 'gold_ore', side: 'gold_ore' } });
  def(14, 'Diamond Ore', { hardness: 3, tiles: { top: 'diamond_ore', bottom: 'diamond_ore', side: 'diamond_ore' } });
  def(15, 'Bedrock', { hardness: -1, tiles: { top: 'bedrock', bottom: 'bedrock', side: 'bedrock' } });
  def(16, 'Snow Block', { hardness: 0.6, tiles: { top: 'snow', bottom: 'snow', side: 'snow' } });
  def(17, 'Gravel', { hardness: 0.6, tiles: { top: 'gravel', bottom: 'gravel', side: 'gravel' } });
  def(18, 'Bricks', { hardness: 2, tiles: { top: 'brick', bottom: 'brick', side: 'brick' } });
  def(19, 'Cactus', { hardness: 0.4, tiles: { top: 'cactus_top', bottom: 'cactus_top', side: 'cactus_side' } });
  def(20, 'Poppy', { type: 'cross', hardness: 0, solid: false, opaque: false, tiles: { top: 'poppy', bottom: 'poppy', side: 'poppy' } });
  def(21, 'Dandelion', { type: 'cross', hardness: 0, solid: false, opaque: false, tiles: { top: 'dandelion', bottom: 'dandelion', side: 'dandelion' } });
  def(22, 'Tall Grass', { type: 'cross', hardness: 0, solid: false, opaque: false, tiles: { top: 'tall_grass', bottom: 'tall_grass', side: 'tall_grass' } });
  def(23, 'White Wool', { hardness: 0.8, tiles: { top: 'wool_white', bottom: 'wool_white', side: 'wool_white' } });
  def(24, 'Red Wool', { hardness: 0.8, tiles: { top: 'wool_red', bottom: 'wool_red', side: 'wool_red' } });
  def(25, 'Blue Wool', { hardness: 0.8, tiles: { top: 'wool_blue', bottom: 'wool_blue', side: 'wool_blue' } });
  def(26, 'Green Wool', { hardness: 0.8, tiles: { top: 'wool_green', bottom: 'wool_green', side: 'wool_green' } });
  def(27, 'Black Wool', { hardness: 0.8, tiles: { top: 'wool_black', bottom: 'wool_black', side: 'wool_black' } });
  def(28, 'Yellow Wool', { hardness: 0.8, tiles: { top: 'wool_yellow', bottom: 'wool_yellow', side: 'wool_yellow' } });

  // blocks that appear in the creative inventory / hotbar
  const PLACEABLE = [];
  for (let i = 1; i < BLOCKS.length; i++) {
    if (BLOCKS[i] && BLOCKS[i].id !== 5) PLACEABLE.push(i); // water not placeable from inventory
  }

  function isOpaque(id) { return BLOCKS[id] && BLOCKS[id].opaque; }
  function isSolid(id) { return BLOCKS[id] && BLOCKS[id].solid; }
  function isAir(id) { return id === 0; }

  window.Blocks = { BLOCKS, PLACEABLE, isOpaque, isSolid, isAir };
})();