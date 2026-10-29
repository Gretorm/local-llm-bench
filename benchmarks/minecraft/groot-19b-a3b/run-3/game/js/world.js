// world.js - World generation and block management for Minecraft clone

const BLOCK_AIR = 0;
const BLOCK_DIRT = 1;
const BLOCK_WATER = 2;
const BLOCK_GRASS = 3;
const BLOCK_SAND = 4;

class World {
  constructor(width, depth, height) {
    this.width = width;
    this.depth = depth;
    this.height = height;
    this.blocks = new Uint8Array(width * depth * height);
  }

  idx(x, y, z) {
    return (y * this.depth + z) * this.width + x;
  }

  get(x, y, z) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height || z < 0 || z >= this.depth) {
      return BLOCK_AIR;
    }
    return this.blocks[this.idx(x, y, z)];
  }

  set(x, y, z, type) {
    this.blocks[this.idx(x, y, z)] = type;
  }
}

// Generate terrain using a Minecraft-like pixelation algorithm
function generateTerrain(world) {
  const w = world.width, d = world.depth, h = world.height;

  // Ocean level: blocks below this are water (ocean)
  const oceanLevel = Math.floor(h * 0.32);

  // Coarse grid for terrain level base values
  const coarseW = 16, coarseD = 16;
  const cellW = w / coarseW, cellD = d / coarseD;
  const coarseLevels = new Int32Array(coarseW * coarseD);

  // Generate random coarse terrain levels (between oceanLevel and h-2)
  for (let i = 0; i < coarseW; i++) {
    for (let j = 0; j < coarseD; j++) {
      coarseLevels[i * coarseD + j] = oceanLevel + Math.floor(Math.random() * (h - oceanLevel - 4));
    }
  }

  // Pixelation: smooth the coarse levels across the full grid
  for (let x = 0; x < w; x++) {
    for (let z = 0; z < d; z++) {
      const cx = Math.floor(x / cellW);
      const cz = Math.floor(z / cellD);
      let level = coarseLevels[cx * coarseD + cz];

      // Local pixelation noise (Minecraft-style)
      const noise = Math.floor((Math.random() - 0.5) * 3);
      level += noise;
      level = Math.max(oceanLevel, Math.min(h - 2, level));

      // Fill column
      for (let y = 0; y < h; y++) {
        if (y < level && y < oceanLevel) {
          world.set(x, y, z, BLOCK_WATER);
        } else if (y < level) {
          // Land below surface: dirt
          world.set(x, y, z, BLOCK_DIRT);
        } else if (y === level) {
          // Surface: grass on some, dirt on others
          world.set(x, y, z, BLOCK_GRASS);
        }
        // y > level: air (default 0)
      }
    }
  }
}

// Procedurally generate textures using canvas (no original assets)
function makeTexture(canvasFactory) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  canvasFactory(ctx, 64, 64);
  return c.toDataURL();
}

function dirtTexture(ctx, w, h) {
  // Base brown
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(0, 0, w, h);
  // Noise
  for (let i = 0; i < 900; i++) {
    const s = 20 + Math.floor(Math.random() * 30);
    ctx.fillStyle = Math.random() > 0.5 ? '#7a5739' : '#5c3d26';
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

function dirtTopTexture(ctx, w, h) {
  // Grass-like top of dirt
  ctx.fillStyle = '#4a8f2f';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#3d7a24' : '#5aa038';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
}

function waterTexture(ctx, w, h) {
  ctx.fillStyle = '#2a5a8f';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#346ba0' : '#214a7a';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
}

function sandTexture(ctx, w, h) {
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#d4b478' : '#b89458';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

export { World, generateTerrain, makeTexture, dirtTexture, dirtTopTexture, waterTexture, sandTexture,
  BLOCK_AIR, BLOCK_DIRT, BLOCK_WATER, BLOCK_GRASS, BLOCK_SAND };
