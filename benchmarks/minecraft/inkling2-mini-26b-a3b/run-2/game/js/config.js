// ------------------------------------------------------------------
// Shared constants and block definitions.
// ------------------------------------------------------------------
const WORLD = {
  CHUNK_SIZE: 16,
  CHUNKS_X: 48,
  CHUNKS_Z: 48,
  HEIGHT: 48,
  MAX_HEIGHT: 32,
};

// Block ids (index into BLOCK_DEFS, index 0 is air).
const BLOCK_DEFS = [
  { id: 0,  name: 'Air',          solid: false, color: '#000000' },
  { id: 1,  name: 'Grass Block',  solid: true,  textureKind: 'grass' },
  { id: 2,  name: 'Dirt',         solid: true,  textureKind: 'dirt' },
  { id: 3,  name: 'Stone',        solid: true,  textureKind: 'stone' },
  { id: 4,  name: 'Cobblestone',  solid: true,  textureKind: 'cobblestone' },
  { id: 5,  name: 'Bricks',       solid: true,  textureKind: 'brick' },
  { id: 6,  name: 'Sand',         solid: true,  textureKind: 'sand' },
  { id: 7,  name: 'Gravel',       solid: true,  textureKind: 'gravel' },
  { id: 8,  name: 'Oak Log',      solid: true,  textureKind: 'log' },
  { id: 9,  name: 'Oak Leaves',   solid: true,  textureKind: 'leaves', alpha: true },
  { id: 10, name: 'Oak Planks',   solid: true,  textureKind: 'planks' },
  { id: 11, name: 'Glass',        solid: true,  textureKind: 'glass', alpha: true, transparent: true },
  { id: 12, name: 'Water',        solid: false, textureKind: 'water', alpha: true, transparent: true },
  { id: 13, name: 'Bedrock',      solid: true,  textureKind: 'bedrock' },
  { id: 14, name: 'White Wool',   solid: true,  textureKind: 'wool' },
  { id: 15, name: 'Ice',          solid: true,  textureKind: 'ice', transparent: true },
  { id: 16, name: 'Sandstone',    solid: true,  textureKind: 'sandstone' },
  { id: 17, name: 'Mossy Stone',  solid: true,  textureKind: 'mossy' },
];

const HOTBAR_BLOCKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17];

// Palette (used by the procedural texture/skin generators).
const PALETTE = {
  grassTop: '#6ec24b', grassSideGreen: '#6ec24b', dirt: '#8a6238', dirtDark: '#75522e',
  stone: '#8f8f8f', stoneDark: '#7d7d7d', stoneLight: '#a2a2a2',
  cobble: '#7d7d7d', cobbleDark: '#5f5f5f', cobbleLight: '#959595',
  brick: '#9b4a30', brickDark: '#7a381f', brickMortar: '#c9b99f',
  sand: '#e6d7a0', sandDark: '#d3c28a',
  gravel: '#8d8272', gravelDark: '#6f6656', gravelLight: '#a29a88',
  logBark: '#6e4b28', logBarkDark: '#553718', logBarkLight: '#805a31', logRing: '#8d6b3d', logRingDark: '#5c4123',
  leaves: '#3b7230', leavesDark: '#2a5522', leavesLight: '#4c8a3d',
  planks: '#c39a5b', planksDark: '#a5803f', planksLight: '#d8b678',
  glass: '#dff3ff', water: '#3f74ff', bedrock: '#585858', bedrockDark: '#3a3a3a',
  wool: '#e8e8e8', woolDark: '#cfcfcf',
  ice: '#cfeeff', sandstone: '#d6c084', sandstoneDark: '#c2ac6f',
  mossy: '#7b8f5a', mossyDark: '#63754a', mossyLight: '#91a86e',
};
