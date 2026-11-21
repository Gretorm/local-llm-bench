// Procedural 16x16 pixel-art textures for all blocks.
// Drawn into an atlas canvas at load time — no external image assets.
import { mulberry32 } from './noise.js';

export const CELL = 16;
export const COLS = 16;
export const ROWS = 2;
export const ATLAS_SIZE = CELL * COLS; // 256

const DEFS = [
  { key: 'grass_top', draw: drawGrassTop },
  { key: 'grass_side', draw: drawGrassSide },
  { key: 'dirt', draw: drawDirt },
  { key: 'stone', draw: drawStone },
  { key: 'cobble', draw: drawCobble },
  { key: 'gravel', draw: drawGravel },
  { key: 'sand', draw: drawSand },
  { key: 'planks', draw: drawPlanks },
  { key: 'log_side', draw: drawLogSide },
  { key: 'log_top', draw: drawLogTop },
  { key: 'leaves', draw: drawLeaves },
  { key: 'water', draw: drawWater },
  { key: 'snow', draw: drawSnow },
  { key: 'glass', draw: drawGlass },
  { key: 'bedrock', draw: drawBedrock },
  { key: 'flower', draw: drawFlower },
  { key: 'ore_coal', draw: (c, s) => drawOre(c, s, '#26262b', '#3a3a40') },
  { key: 'ore_iron', draw: (c, s) => drawOre(c, s, '#d8a884', '#eac4a4') },
  { key: 'ore_gold', draw: (c, s) => drawOre(c, s, '#f2d051', '#ffed88') },
  { key: 'ore_diamond', draw: (c, s) => drawOre(c, s, '#5ce0cd', '#bafff0') },
];

export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = CELL * ROWS;
  const ctx = canvas.getContext('2d');
  const cells = {};

  DEFS.forEach((def, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    cells[def.key] = { col, row };
    const seed = (i + 1) * 7919;
    const sub = document.createElement('canvas');
    sub.width = CELL; sub.height = CELL;
    const sctx = sub.getContext('2d');
    def.draw(sctx, seed);
    ctx.drawImage(sub, col * CELL, row * CELL);
  });

  return { canvas, cells };
}

export function uvFor(cells, key) {
  const cell = cells[key];
  const u0 = cell.col * CELL / ATLAS_SIZE;
  const u1 = (cell.col + 1) * CELL / ATLAS_SIZE;
  // three.js CanvasTexture uses flipY=true by default:
  // v=1 corresponds to the top of the canvas (row 0).
  const v1 = 1 - cell.row * CELL / (CELL * ROWS);
  const v0 = v1 - CELL / (CELL * ROWS);
  return { u0, v0, u1, v1 };
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function speckle(ctx, rng, colors, count, sizeMax = 2, range = [0, 16]) {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rng() * (range[1] - range[0] - 1)) + range[0];
    const y = Math.floor(rng() * (range[1] - range[0] - 1)) + range[0];
    const s = rng() < 0.6 ? 1 : 2;
    px(ctx, x, y, s, s, colors[Math.floor(rng() * colors.length)]);
  }
}

function drawGrassTop(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#67a83f');
  speckle(ctx, rng, ['#5c9c36', '#74b74b', '#4f8a2e', '#7cc455'], 42);
  speckle(ctx, rng, ['#437a26'], 8);
}

function drawGrassSide(ctx, seed) {
  const rng = mulberry32(seed);
  drawDirt(ctx, seed);
  // green band across the top with a jagged lower edge
  for (let x = 0; x < 16; x++) {
    const h = 4 + Math.floor(rng() * 3);
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const col = t < 0.45 ? '#67a83f' : (t < 0.75 ? '#5c9c36' : '#4f8a2e');
      px(ctx, x, y, 1, 1, col);
    }
  }
  speckle(ctx, rng, ['#4f8a2e'], 6, 1, [4, 15]);
}

function drawDirt(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#7a5a3d');
  speckle(ctx, rng, ['#6b4c34', '#856449', '#5d4029'], 40);
  speckle(ctx, rng, ['#8f6f4b'], 8);
}

function drawStone(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#808080');
  speckle(ctx, rng, ['#747474', '#8c8c8c', '#6a6a6a', '#949494'], 46);
  speckle(ctx, rng, ['#5e5e5e'], 10);
}

function drawCobble(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#585858');
  const cell = 4;
  for (let y = 0; y < 16; y += cell) {
    for (let x = 0; x < 16; x += cell) {
      const v = 118 + Math.floor(rng() * 34) - 17;
      const gray = `rgb(${v},${v},${v})`;
      // inset stone with dark gap
      px(ctx, x + 1, y + 1, cell - 2, cell - 2, gray);
      px(ctx, x + 1, y + 1, cell - 2, 1, `rgba(255,255,255,0.28)`);
      px(ctx, x + 1, y + cell - 2, cell - 2, 1, `rgba(0,0,0,0.32)`);
      speckle(ctx, rng, ['#6b6b6b', '#9c9c9c'], 3, 1, [x, x + cell]);
    }
  }
}

function drawGravel(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#7c7c7c');
  speckle(ctx, rng, ['#676767', '#8f8f8f', '#736e63', '#93876f', '#5b5b5b'], 60, 2);
}

function drawSand(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#e0cd8e');
  speckle(ctx, rng, ['#d3bb7c', '#ecdc9f', '#c2ae6c'], 46);
  speckle(ctx, rng, ['#a99656'], 5);
}

function drawPlanks(ctx, seed) {
  const rng = mulberry32(seed);
  for (let y = 0; y < 16; y += 4) {
    const base = ['#a87c50', '#a1794c', '#ab7f52', '#9d7448'][Math.floor(rng() * 4)];
    px(ctx, 0, y, 16, 4, base);
    px(ctx, 0, y, 16, 1, '#c0945e');
    px(ctx, 0, y + 3, 16, 1, '#5f4426');
    // board seams
    const seam = Math.floor(rng() * 3 + 1) * 4;
    px(ctx, seam, y, 1, 4, '#5f4426');
    speckle(ctx, rng, ['#b98e5a', '#8e6840'], 4, 1, [0, 16]);
  }
}

function drawLogSide(ctx, seed) {
  const rng = mulberry32(seed);
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      const v = Math.sin((x / 16) * Math.PI * 3.2 + (seed % 7)) * 0.5 + 0.5;
      const base = v > 0.6 ? '#5d452c' : (v > 0.3 ? '#6b4e31' : '#4f3a24');
      px(ctx, x, y, 1, 1, base);
    }
  }
  speckle(ctx, rng, ['#3e2d1c', '#7d5c38'], 14, 2);
}

function drawLogTop(ctx, seed) {
  const rng = mulberry32(seed);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.floor(d * 1.4);
      const col = ring % 2 === 0 ? '#c79c63' : '#8d6136';
      px(ctx, x, y, 1, 1, col);
    }
  }
  speckle(ctx, rng, ['#7d5732'], 16, 1);
  px(ctx, 7, 7, 2, 2, '#5d452c');
}

function drawLeaves(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#44702e');
  speckle(ctx, rng, ['#376021', '#52823c', '#2e4d1d', '#5d8f40'], 70);
  speckle(ctx, rng, ['#1f3311'], 9, 2);
}

function drawWater(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#3d6fe0');
  // wave streaks
  for (let i = 0; i < 5; i++) {
    const y = Math.floor(rng() * 14) + 1;
    const xoff = Math.floor(rng() * 16);
    for (let x = 0; x < 16; x++) {
      const wx = Math.floor(Math.sin((x + xoff) * 0.55) * 1.5) + y;
      if (Math.floor(x + xoff) % 2 === 0) px(ctx, x, wx, 1, 1, x % 8 < 4 ? '#2b50b4' : '#5b8aea');
    }
  }
  speckle(ctx, rng, ['#4a7fe8'], 8);
}

function drawSnow(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#f4f7fa');
  speckle(ctx, rng, ['#dde6ee', '#ffffff', '#e8eef4'], 26);
  speckle(ctx, rng, ['#cfdae4'], 6);
}

function drawGlass(ctx, seed) {
  const rng = mulberry32(seed);
  ctx.clearRect(0, 0, 16, 16);
  // translucent body
  ctx.fillStyle = 'rgba(168, 216, 238, 0.22)';
  ctx.fillRect(0, 0, 16, 16);
  // border frame
  ctx.fillStyle = 'rgba(148, 196, 232, 0.85)';
  ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
  // diagonal glint
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(2 + i, 13 - i, 2, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  for (let i = 0; i < 5; i++) ctx.fillRect(2 + i, 12 - i, 1, 1);
}

function drawBedrock(ctx, seed) {
  const rng = mulberry32(seed);
  px(ctx, 0, 0, 16, 16, '#39393a');
  speckle(ctx, rng, ['#4d4d4f', '#2c2c2c', '#585858', '#1f1f20'], 46, 2);
}

function drawFlower(ctx, seed) {
  const rng = mulberry32(seed);
  ctx.clearRect(0, 0, 16, 16);
  const petal = ['#e3352b', '#f2d051', '#a04ad6', '#f27ec0', '#3f8ff2'][Math.floor(rng() * 5)];
  const center = '#f8e05a';
  // stem + leaf
  px(ctx, 7, 9, 2, 7, '#2e6e24');
  px(ctx, 5, 12, 2, 2, '#3e862e');
  px(ctx, 10, 12, 1, 2, '#3e862e');
  // petals around center
  px(ctx, 4, 4, 4, 4, petal);
  px(ctx, 9, 4, 3, 4, petal);
  px(ctx, 6, 2, 4, 2, petal);
  px(ctx, 7, 7, 2, 3, petal);
  px(ctx, 6, 6, 2, 2, center);
}

function drawOre(ctx, seed, dark, light) {
  const rng = mulberry32(seed);
  drawStone(ctx, seed);
  // clusters
  for (let i = 0; i < 5; i++) {
    const cx = 1 + Math.floor(rng() * 11);
    const cy = 1 + Math.floor(rng() * 11);
    px(ctx, cx, cy, 3, 2, dark);
    px(ctx, cx, cy, 1, 2, light);
    px(ctx, cx + 2, cy, 1, 1, light);
  }
}

export function buildIcons(atlasCanvas, cells, hotbarKeys) {
  const icons = {};
  for (const key of hotbarKeys) {
    const cell = cells[key];
    const big = document.createElement('canvas');
    big.width = 40; big.height = 40;
    const bctx = big.getContext('2d');
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(atlasCanvas, cell.col * CELL, cell.row * CELL, CELL, CELL, 0, 0, 40, 40);
    icons[key] = big.toDataURL('image/png');
  }
  return icons;
}
