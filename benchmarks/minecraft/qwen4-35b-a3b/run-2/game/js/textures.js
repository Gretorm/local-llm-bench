/* ============================================================
 * textures.js — procedurally generated pixel-art texture atlas.
 * 16x16 tiles arranged in a 16x16 grid (256x256 px atlas).
 * Nothing is loaded from disk: every pixel is painted here with
 * deterministic per-tile RNG, so the look is stable.
 * ============================================================ */
'use strict';

const TILE = {
  GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, COBBLE: 4,
  SAND: 5, SANDSTONE_TOP: 6, SANDSTONE_SIDE: 7, GRAVEL: 8,
  LOG_SIDE: 9, LOG_TOP: 10, LEAVES: 11, PLANKS: 12, BEDROCK: 13,
  WATER: 14, COAL_ORE: 15, IRON_ORE: 16, GOLD_ORE: 17, DIAMOND_ORE: 18,
  GLASS: 19, BRICK: 20, SNOW: 21, ICE: 22, GLOWSTONE: 23, LAVA: 24,
  TALL_GRASS: 25, POPPY: 26, DANDELION: 27, BIRCH_LOG_SIDE: 28,
  BIRCH_LEAVES: 29, TORCH: 30, MOSSY_COBBLE: 31,
};
const ATLAS_TILES = 16;          // tiles per side
const TILE_PX = 16;              // pixels per tile
const ATLAS_PX = ATLAS_TILES * TILE_PX; // 256

/* Small deterministic RNG (mulberry32) */
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- pixel painting helpers (operate on a 16x16 local space) ---- */
function fill(ctx, color) { ctx.fillStyle = color; ctx.fillRect(0, 0, 16, 16); }

function noiseFill(ctx, rng, colors) {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = colors[(rng() * colors.length) | 0];
      ctx.fillRect(x, y, 1, 1);
    }
}

function speckle(ctx, rng, color, count) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) ctx.fillRect((rng() * 16) | 0, (rng() * 16) | 0, 1, 1);
}

/* ---- individual tile painters ---- */
const Painters = {
  [TILE.GRASS_TOP](ctx, rng) {
    noiseFill(ctx, rng, ['#5d9c3a', '#69a844', '#549032', '#71b04c', '#4f8a2e', '#61a03c']);
    speckle(ctx, rng, '#7cba55', 24);
  },
  [TILE.GRASS_SIDE](ctx, rng) {
    noiseFill(ctx, rng, ['#8b6b43', '#7a5c39', '#96754a', '#6f5233', '#84653e']);
    speckle(ctx, rng, '#5f4527', 20);
    // grass apron hanging over the top edge
    ctx.fillStyle = '#5d9c3a';
    for (let x = 0; x < 16; x++) {
      const d = 3 + ((rng() * 3) | 0);
      ctx.fillRect(x, 0, 1, d);
      if (rng() < 0.4) ctx.fillRect(x, d, 1, 1);
    }
    ctx.fillStyle = '#69a844';
    for (let x = 0; x < 16; x++) if (rng() < 0.5) ctx.fillRect(x, 0, 1, 1);
  },
  [TILE.DIRT](ctx, rng) {
    noiseFill(ctx, rng, ['#8b6b43', '#7a5c39', '#96754a', '#6f5233', '#84653e']);
    speckle(ctx, rng, '#5f4527', 26);
    speckle(ctx, rng, '#a08055', 12);
  },
  [TILE.STONE](ctx, rng) {
    noiseFill(ctx, rng, ['#8a8a8a', '#7d7d7d', '#949494', '#727272', '#878787']);
    speckle(ctx, rng, '#6a6a6a', 22);
    speckle(ctx, rng, '#9c9c9c', 14);
  },
  [TILE.COBBLE](ctx, rng) {
    fill(ctx, '#5c5c5c'); // mortar
    // voronoi-ish stones
    const pts = [];
    for (let i = 0; i < 9; i++) pts.push([rng() * 16, rng() * 16]);
    const shades = ['#8a8a8a', '#7b7b7b', '#959595', '#6e6e6e', '#878787'];
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        let best = 1e9, second = 1e9, bi = 0;
        for (let i = 0; i < pts.length; i++) {
          const dx = x - pts[i][0], dy = y - pts[i][1];
          const d = dx * dx + dy * dy;
          if (d < best) { second = best; best = d; bi = i; }
          else if (d < second) second = d;
        }
        if (second - best < 2.2) continue; // mortar edge
        ctx.fillStyle = shades[bi % shades.length];
        ctx.fillRect(x, y, 1, 1);
      }
  },
  [TILE.MOSSY_COBBLE](ctx, rng) {
    Painters[TILE.COBBLE](ctx, rng);
    ctx.fillStyle = 'rgba(90, 140, 60, 0.55)';
    for (let i = 0; i < 40; i++) ctx.fillRect((rng() * 16) | 0, (rng() * 16) | 0, 1, 1);
  },
  [TILE.SAND](ctx, rng) {
    noiseFill(ctx, rng, ['#e0d29a', '#d8c98f', '#e8dba6', '#d2c286', '#ddcf95']);
    speckle(ctx, rng, '#c9b878', 20);
  },
  [TILE.SANDSTONE_TOP](ctx, rng) {
    noiseFill(ctx, rng, ['#e0d29a', '#d8c98f', '#e5d7a0', '#d5c68b']);
    speckle(ctx, rng, '#c9b878', 16);
  },
  [TILE.SANDSTONE_SIDE](ctx, rng) {
    noiseFill(ctx, rng, ['#e0d29a', '#d8c98f', '#e5d7a0']);
    ctx.fillStyle = '#c9b878';
    ctx.fillRect(0, 3, 16, 1); ctx.fillRect(0, 9, 16, 1); ctx.fillRect(0, 14, 16, 1);
    ctx.fillStyle = '#d2c286';
    ctx.fillRect(0, 4, 16, 1); ctx.fillRect(0, 10, 16, 1);
  },
  [TILE.GRAVEL](ctx, rng) {
    noiseFill(ctx, rng, ['#8d8578', '#7c7468', '#98907f', '#6e675c', '#847c6e']);
    speckle(ctx, rng, '#5d564c', 30);
    speckle(ctx, rng, '#a29a89', 18);
  },
  [TILE.LOG_SIDE](ctx, rng) {
    const cols = ['#6b4f2d', '#5d4426', '#75572f', '#523c21', '#684d2b'];
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = cols[(rng() * cols.length) | 0];
      ctx.fillRect(x, 0, 1, 16);
    }
    // bark texture: short vertical scratches
    ctx.fillStyle = '#3f2d17';
    for (let i = 0; i < 26; i++) {
      const x = (rng() * 16) | 0, y = (rng() * 14) | 0;
      ctx.fillRect(x, y, 1, 2 + ((rng() * 3) | 0));
    }
    speckle(ctx, rng, '#7d5f36', 10);
  },
  [TILE.LOG_TOP](ctx, rng) {
    fill(ctx, '#6b4f2d');
    // concentric rings
    const cx = 7.5, cy = 7.5;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
        const ring = Math.floor(d * 1.4) % 2;
        if (d > 7.2) { ctx.fillStyle = '#5d4426'; }
        else ctx.fillStyle = ring ? '#8a6a3d' : '#a07c48';
        ctx.fillRect(x, y, 1, 1);
      }
    speckle(ctx, rng, '#75572f', 8);
  },
  [TILE.LEAVES](ctx, rng) {
    noiseFill(ctx, rng, ['#3e6d1f', '#356018', '#477a26', '#2d5514', '#417222']);
    speckle(ctx, rng, '#568f31', 26);
    speckle(ctx, rng, '#1f3d0e', 30);
  },
  [TILE.BIRCH_LEAVES](ctx, rng) {
    noiseFill(ctx, rng, ['#5d8f3a', '#548534', '#679c42', '#4a7a2e', '#5f9240']);
    speckle(ctx, rng, '#77ad52', 24);
    speckle(ctx, rng, '#3a6322', 26);
  },
  [TILE.PLANKS](ctx, rng) {
    const base = ['#b08a51', '#a67f47', '#b8925a', '#9d7740'];
    for (let board = 0; board < 4; board++) {
      const y0 = board * 4;
      for (let y = y0; y < y0 + 4; y++)
        for (let x = 0; x < 16; x++) {
          ctx.fillStyle = base[(rng() * base.length) | 0];
          // horizontal grain
          if (rng() < 0.18) ctx.fillStyle = '#8f6c3a';
          ctx.fillRect(x, y, 1, 1);
        }
      ctx.fillStyle = '#6e532c';
      ctx.fillRect(0, y0 + 3, 16, 1); // seam
      // occasional nail-ish dark spot
      ctx.fillRect(((rng() * 14) | 0) + 1, y0 + 1, 1, 1);
    }
  },
  [TILE.BEDROCK](ctx, rng) {
    noiseFill(ctx, rng, ['#4a4a4a', '#3b3b3b', '#565656', '#2f2f2f', '#444444']);
    speckle(ctx, rng, '#222222', 34);
    speckle(ctx, rng, '#616161', 14);
  },
  [TILE.WATER](ctx, rng) {
    noiseFill(ctx, rng, ['#3f76e4', '#3a6fd6', '#4580ec', '#3768c9', '#4178e0']);
    // lighter wave streaks
    ctx.fillStyle = 'rgba(160, 200, 255, 0.35)';
    for (let i = 0; i < 10; i++) {
      const y = (rng() * 16) | 0, x = (rng() * 12) | 0;
      ctx.fillRect(x, y, 2 + ((rng() * 3) | 0), 1);
    }
  },
  [TILE.COAL_ORE](ctx, rng) { orePainter(ctx, rng, '#2b2b2b', '#111111'); },
  [TILE.IRON_ORE](ctx, rng) { orePainter(ctx, rng, '#d8af93', '#b98d6f'); },
  [TILE.GOLD_ORE](ctx, rng) { orePainter(ctx, rng, '#f7ee4d', '#d8c22a'); },
  [TILE.DIAMOND_ORE](ctx, rng) { orePainter(ctx, rng, '#5decdb', '#2ec4b6'); },
  [TILE.GLASS](ctx, rng) {
    // mostly transparent, light frame + highlights
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(200, 225, 240, 0.9)';
    ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = 'rgba(235, 245, 255, 0.55)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(2 + i, 12 - i, 1, 1);
      ctx.fillRect(5 + i, 12 - i, 1, 1);
    }
    ctx.fillStyle = 'rgba(180, 210, 235, 0.35)';
    ctx.fillRect(0, 8, 16, 1);
  },
  [TILE.BRICK](ctx, rng) {
    fill(ctx, '#9c9c9c'); // mortar
    const bricks = ['#a4553c', '#96482f', '#b05f42', '#8d4530'];
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4;
      const offset = (row % 2) * 4;
      for (let bx = -1; bx < 3; bx++) {
        const x0 = bx * 8 + offset;
        for (let y = y0; y < y0 + 3; y++)
          for (let x = x0; x < x0 + 7; x++) {
            if (x < 0 || x > 15) continue;
            ctx.fillStyle = bricks[((rng() * bricks.length) | 0)];
            ctx.fillRect(x, y, 1, 1);
          }
      }
    }
    speckle(ctx, rng, '#7c3a26', 14);
  },
  [TILE.SNOW](ctx, rng) {
    noiseFill(ctx, rng, ['#f0f4f8', '#e8edf4', '#ffffff', '#e2e9f2', '#eef2f7']);
    speckle(ctx, rng, '#d4dce8', 14);
  },
  [TILE.ICE](ctx, rng) {
    noiseFill(ctx, rng, ['#a3c8f0', '#98bfe8', '#aed0f4', '#8fb8e4']);
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, 13); ctx.lineTo(6, 7); ctx.lineTo(5, 2);
    ctx.moveTo(9, 15); ctx.lineTo(12, 9); ctx.lineTo(15, 6);
    ctx.stroke();
  },
  [TILE.GLOWSTONE](ctx, rng) {
    noiseFill(ctx, rng, ['#ffd97a', '#f7c85e', '#ffe89a', '#e8b44a', '#ffdf8a']);
    speckle(ctx, rng, '#fff3c4', 30);
    speckle(ctx, rng, '#c98f2e', 16);
  },
  [TILE.LAVA](ctx, rng) {
    noiseFill(ctx, rng, ['#e8581a', '#d64a12', '#f77a24', '#c23e0c', '#ef6416']);
    speckle(ctx, rng, '#ffb43a', 26);
    speckle(ctx, rng, '#8f2a06', 18);
  },
  [TILE.TALL_GRASS](ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    const greens = ['#4f8a2e', '#5d9c3a', '#69a844', '#477a26'];
    for (let b = 0; b < 7; b++) {
      const x = 1 + ((rng() * 14) | 0);
      const h = 5 + ((rng() * 9) | 0);
      ctx.fillStyle = greens[(rng() * greens.length) | 0];
      let xx = x;
      for (let y = 15; y > 15 - h; y--) {
        if (rng() < 0.3) xx += rng() < 0.5 ? -1 : 1;
        if (xx < 0 || xx > 15) break;
        ctx.fillRect(xx, y, 1, 1);
      }
    }
  },
  [TILE.POPPY](ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    // stem
    ctx.fillStyle = '#3e6d1f';
    ctx.fillRect(7, 8, 1, 8); ctx.fillRect(8, 10, 1, 6);
    ctx.fillRect(5, 11, 2, 1); ctx.fillRect(9, 12, 2, 1);
    // flower head (pixel poppy)
    ctx.fillStyle = '#d43a2f';
    ctx.fillRect(5, 3, 5, 5); ctx.fillRect(4, 4, 7, 3); ctx.fillRect(6, 2, 3, 7);
    ctx.fillStyle = '#a02418';
    ctx.fillRect(6, 4, 3, 3);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(7, 5, 1, 1);
  },
  [TILE.DANDELION](ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = '#3e6d1f';
    ctx.fillRect(7, 8, 1, 8); ctx.fillRect(8, 11, 1, 5);
    ctx.fillRect(5, 12, 2, 1);
    ctx.fillStyle = '#f7d23a';
    ctx.fillRect(6, 4, 3, 3); ctx.fillRect(5, 5, 5, 1); ctx.fillRect(7, 3, 1, 5);
    ctx.fillStyle = '#e0a52a';
    ctx.fillRect(7, 5, 1, 1);
  },
  [TILE.BIRCH_LOG_SIDE](ctx, rng) {
    noiseFill(ctx, rng, ['#dcd6cc', '#d2ccc0', '#e4dfd6', '#c9c3b6']);
    // dark birch dashes
    ctx.fillStyle = '#3a3a36';
    for (let i = 0; i < 10; i++) {
      const y = (rng() * 15) | 0, x = (rng() * 12) | 0;
      ctx.fillRect(x, y, 2 + ((rng() * 3) | 0), 1);
    }
    speckle(ctx, rng, '#b5afa2', 12);
  },
  [TILE.TORCH](ctx, rng) {
    ctx.clearRect(0, 0, 16, 16);
    // stick
    ctx.fillStyle = '#6b4f2d';
    ctx.fillRect(7, 6, 2, 10);
    ctx.fillStyle = '#523c21';
    ctx.fillRect(8, 6, 1, 10);
    // flame
    ctx.fillStyle = '#f7a324';
    ctx.fillRect(6, 3, 4, 4);
    ctx.fillStyle = '#ffd93a';
    ctx.fillRect(7, 2, 2, 4);
    ctx.fillStyle = '#fff3a0';
    ctx.fillRect(7, 3, 1, 2);
  },
};

function orePainter(ctx, rng, oreColor, oreDark) {
  Painters[TILE.STONE](ctx, rng);
  // 3-5 blobs of ore
  const blobs = 3 + ((rng() * 3) | 0);
  for (let b = 0; b < blobs; b++) {
    const cx = 2 + ((rng() * 12) | 0), cy = 2 + ((rng() * 12) | 0);
    const r = 1 + rng() * 1.6;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
        if (d <= r) {
          ctx.fillStyle = (x + y) % 3 === 0 ? oreDark : oreColor;
          ctx.fillRect(x, y, 1, 1);
        }
      }
  }
}

/* ---- atlas construction ---- */
const Textures = {
  canvas: null,
  avgColors: null, // per tile average RGB for particles

  build() {
    if (this.canvas) return this.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_PX; canvas.height = ATLAS_PX;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (const key in Painters) {
      const idx = Number(key);
      const tx = (idx % ATLAS_TILES) * TILE_PX;
      const ty = Math.floor(idx / ATLAS_TILES) * TILE_PX;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.beginPath(); ctx.rect(0, 0, TILE_PX, TILE_PX); ctx.clip();
      Painters[idx](ctx, makeRng(0xC0FFEE ^ (idx * 2654435761)));
      ctx.restore();
    }
    this.canvas = canvas;
    this.computeAvgColors();
    return canvas;
  },

  /* average color of opaque pixels of each tile (for break particles) */
  computeAvgColors() {
    const ctx = this.canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, ATLAS_PX, ATLAS_PX);
    this.avgColors = [];
    for (let t = 0; t < ATLAS_TILES * ATLAS_TILES; t++) {
      const tx = (t % ATLAS_TILES) * TILE_PX, ty = Math.floor(t / ATLAS_TILES) * TILE_PX;
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = 0; y < TILE_PX; y++)
        for (let x = 0; x < TILE_PX; x++) {
          const o = ((ty + y) * ATLAS_PX + (tx + x)) * 4;
          if (img.data[o + 3] > 128) { r += img.data[o]; g += img.data[o + 1]; b += img.data[o + 2]; n++; }
        }
      if (n === 0) { r = 128; g = 128; b = 128; n = 1; }
      this.avgColors.push([r / n / 255, g / n / 255, b / n / 255]);
    }
  },

  /* UV rectangle of a tile inside the atlas, in THREE texture space
   * (v=0 bottom, v=1 top; the CanvasTexture is flipped on upload).
   * Small inset avoids bleeding at tile borders. */
  tileUV(tile) {
    const s = 1 / ATLAS_TILES;
    const col = tile % ATLAS_TILES, row = Math.floor(tile / ATLAS_TILES);
    const inset = 0.02 * s; // 2% of a tile
    return {
      u0: col * s + inset, u1: (col + 1) * s - inset,
      v0: 1 - (row + 1) * s + inset, v1: 1 - row * s - inset,
    };
  },

  /* image-space rectangle of a tile (for 2D canvas drawImage) */
  tileRect(tile) {
    const col = tile % ATLAS_TILES, row = Math.floor(tile / ATLAS_TILES);
    const inset = 0.3; // sub-pixel inset
    return {
      x: col * TILE_PX + inset, y: row * TILE_PX + inset,
      w: TILE_PX - inset * 2, h: TILE_PX - inset * 2,
    };
  },
};

/* ---- isometric block icons for hotbar / inventory ----
 * Draws a pseudo-3D cube from the block's textures onto a canvas. */
function drawBlockIcon(canvas, blockId, size) {
  const ctx = canvas.getContext('2d');
  canvas.width = size; canvas.height = size;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);
  const def = BLOCKS[blockId];
  if (!def) return;

  // cross-shaped blocks & torch: draw flat tile centered
  if (def.cross) {
    const r = Textures.tileRect(def.tiles.side);
    ctx.drawImage(Textures.canvas, r.x, r.y, r.w, r.h, size * 0.1, size * 0.1, size * 0.8, size * 0.8);
    return;
  }

  const w = size, h = size;
  const topTile = def.tiles.top, sideTile = def.tiles.side;
  const face = (tile, transform, shade) => {
    const r = Textures.tileRect(tile);
    ctx.save();
    ctx.transform(transform[0], transform[1], transform[2], transform[3], transform[4], transform[5]);
    ctx.drawImage(Textures.canvas, r.x, r.y, r.w, r.h, 0, 0, 1, 1);
    if (shade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${shade})`;
      ctx.fillRect(0, 0, 1, 1);
    }
    ctx.restore();
  };
  // top face: rhombus L(0,.25h) T(.5w,0) R(w,.25h) B(.5w,.5h)
  face(topTile, [w / 2, -h * 0.25, w / 2, h * 0.25, 0, h * 0.25], 0);
  // left face
  face(sideTile, [w / 2, h * 0.25, 0, h * 0.5, 0, h * 0.25], 0.28);
  // right face
  face(sideTile, [w / 2, -h * 0.25, 0, h * 0.5, w / 2, h * 0.5], 0.45);
}