// Procedural pixel-art texture generation.
// All textures are drawn with code at 16x16 into a single atlas canvas.
// No external assets: everything is generated here.

const TILE = 16;

// Small deterministic PRNG so textures look identical between sessions
function mulberry32(a) {
  const f = function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (max) => Math.floor(f() * max);
  return f;
}

// helpers ---------------------------------------------------------------
function px(ctx, x, y, r, g, b, a = 255) {
  ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a / 255})`;
  ctx.fillRect(x, y, 1, 1);
}
function rect(ctx, x, y, w, h, r, g, b, a = 255) {
  ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a / 255})`;
  ctx.fillRect(x, y, w, h);
}
function noiseFill(ctx, rng, base, variation, alpha = 255, y0 = 0, y1 = TILE) {
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = (rng() * 2 - 1) * variation;
      px(ctx, x, y, base[0] + v, base[1] + v * 0.9, base[2] + v * 0.8, alpha);
    }
  }
}
function speckle(ctx, rng, color, count, y0 = 0, y1 = TILE) {
  for (let i = 0; i < count; i++) {
    const x = rng.int(TILE), y = y0 + rng.int(y1 - y0);
    px(ctx, x, y, color[0], color[1], color[2]);
  }
}

// Individual 16x16 texture painters --------------------------------------
const painters = {};

painters.grass_top = (c, rng) => {
  noiseFill(c, rng, [88, 166, 66], 26);
  speckle(c, rng, [104, 190, 74], 26);
  speckle(c, rng, [70, 140, 52], 20);
};

painters.dirt = (c, rng) => {
  noiseFill(c, rng, [134, 96, 64], 24);
  speckle(c, rng, [110, 76, 48], 30);
  speckle(c, rng, [158, 116, 78], 18);
};

painters.grass_side = (c, rng) => {
  painters.dirt(c, rng);
  // grass overhang
  for (let x = 0; x < TILE; x++) {
    const depth = 2 + (rng() < 0.5 ? 1 : 0) + (rng() < 0.3 ? 1 : 0);
    for (let y = 0; y < depth; y++) {
      px(c, x, y, 88 + rng.int(20), 160 + rng.int(26), 62 + rng.int(18));
    }
  }
};

painters.stone = (c, rng) => {
  noiseFill(c, rng, [126, 126, 126], 20);
  speckle(c, rng, [108, 108, 112], 34);
  speckle(c, rng, [146, 146, 150], 18);
};

painters.cobble = (c, rng) => {
  noiseFill(c, rng, [110, 110, 114], 14);
  // random stones
  const stones = [];
  for (let i = 0; i < 10; i++) stones.push({ x: rng.int(TILE), y: rng.int(TILE), r: 2 + rng.int(2) });
  for (const s of stones) {
    const shade = 118 + rng.int(24);
    for (let y = -s.r; y <= s.r; y++) for (let x = -s.r; x <= s.r; x++) {
      if (x * x + y * y > s.r * s.r) continue;
      const w = ((s.x + x + TILE) % TILE), h = ((s.y + y + TILE) % TILE);
      const v = shade + (rng() * 2 - 1) * 10;
      px(c, w, h, v, v, v + 4);
    }
  }
  speckle(c, rng, [80, 80, 86], 22);
};

painters.sand = (c, rng) => {
  noiseFill(c, rng, [219, 205, 158], 16);
  speckle(c, rng, [206, 190, 142], 26);
  speckle(c, rng, [232, 220, 176], 14);
};

painters.sandstone = (c, rng) => {
  noiseFill(c, rng, [214, 200, 152], 10);
  for (let y = 0; y < TILE; y += 4) {
    rect(c, 0, y, TILE, 1, 190, 176, 130);
  }
  speckle(c, rng, [228, 214, 168], 16);
};

painters.gravel = (c, rng) => {
  noiseFill(c, rng, [130, 124, 118], 26);
  speckle(c, rng, [98, 94, 90], 30);
  speckle(c, rng, [160, 156, 150], 24);
};

painters.bedrock = (c, rng) => {
  noiseFill(c, rng, [70, 70, 74], 30);
  for (let i = 0; i < 8; i++) {
    const x = rng.int(TILE), y = rng.int(TILE);
    rect(c, x, y, 2 + rng.int(3), 2 + rng.int(2), 40, 40, 44);
  }
};

painters.planks = (c, rng) => {
  noiseFill(c, rng, [162, 126, 82], 18);
  for (let y = 0; y < TILE; y += 4) {
    rect(c, 0, y, TILE, 1, 118, 88, 56);
    for (let x = 0; x < TILE; x++) px(c, x, y + 1, 150 + rng.int(24), 116 + rng.int(20), 76 + rng.int(16));
  }
  // vertical seams
  rect(c, 3, 0, 1, 4, 118, 88, 56);
  rect(c, 11, 4, 1, 4, 118, 88, 56);
  rect(c, 6, 8, 1, 4, 118, 88, 56);
  rect(c, 2, 12, 1, 4, 118, 88, 56);
};

painters.log_side = (c, rng) => {
  noiseFill(c, rng, [104, 78, 48], 16);
  for (let x = 0; x < TILE; x += 3) {
    rect(c, x + rng.int(2), 0, 1, TILE, 88, 64, 40);
  }
  speckle(c, rng, [122, 94, 60], 18);
};

painters.log_top = (c, rng) => {
  noiseFill(c, rng, [104, 78, 48], 12);
  // rings
  const cx = 7.5, cy = 7.5;
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
    if (Math.floor(d) % 3 === 0) px(c, x, y, 122, 96, 62);
    if (Math.floor(d) % 3 === 1) px(c, x, y, 96, 70, 42);
  }
  rect(c, 0, 0, TILE, 1, 90, 66, 40);
  rect(c, 0, TILE - 1, TILE, 1, 90, 66, 40);
  rect(c, 0, 0, 1, TILE, 90, 66, 40);
  rect(c, TILE - 1, 0, 1, TILE, 90, 66, 40);
};

painters.leaves = (c, rng) => {
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    if (rng() < 0.14) { px(c, x, y, 0, 0, 0, 0); continue; } // transparent holes
    const v = rng() * 40;
    px(c, x, y, 46 + v, 120 + v * 1.2, 44 + v);
  }
  speckle(c, rng, [70, 168, 66], 26);
};

painters.glass = (c, rng) => {
  rect(c, 0, 0, TILE, TILE, 190, 226, 240, 40);
  rect(c, 0, 0, TILE, 1, 235, 250, 255, 200);
  rect(c, 0, TILE - 1, TILE, 1, 235, 250, 255, 200);
  rect(c, 0, 0, 1, TILE, 235, 250, 255, 200);
  rect(c, TILE - 1, 0, 1, TILE, 235, 250, 255, 200);
  // diagonal shine
  for (let i = 2; i < 7; i++) px(c, i, i + 6, 255, 255, 255, 160);
  for (let i = 3; i < 10; i++) px(c, i, i - 2, 255, 255, 255, 120);
};

painters.brick = (c, rng) => {
  rect(c, 0, 0, TILE, TILE, 150, 96, 84);
  const rowH = 4;
  for (let y = 0; y < TILE; y += rowH) {
    rect(c, 0, y, TILE, 1, 200, 190, 184);
    const off = (y / rowH) % 2 === 0 ? 0 : 8;
    for (let x = off; x < TILE; x += 8) {
      rect(c, x, y + 1, 1, rowH - 1, 200, 190, 184);
    }
  }
  // brick tone variation
  for (let i = 0; i < 24; i++) {
    const x = rng.int(TILE), y = rng.int(TILE);
    px(c, x, y, 140 + rng.int(30), 88 + rng.int(20), 76 + rng.int(18));
  }
};

painters.stone_bricks = (c, rng) => {
  noiseFill(c, rng, [122, 122, 126], 12);
  for (let y = 0; y < TILE; y += 8) {
    rect(c, 0, y, TILE, 1, 88, 88, 92);
    const off = (y / 8) % 2 === 0 ? 0 : 8;
    for (let x = off; x < TILE; x += 8) rect(c, x, y + 1, 1, 7, 88, 88, 92);
  }
  speckle(c, rng, [138, 138, 142], 14);
};

painters.cactus = (c, rng) => {
  noiseFill(c, rng, [62, 138, 62], 16);
  for (let y = 0; y < TILE; y++) {
    px(c, 1, y, 40, 96, 44);
    px(c, TILE - 2, y, 40, 96, 44);
  }
  // spines
  for (let y = 1; y < TILE; y += 3) {
    px(c, 3, y, 200, 210, 190);
    px(c, TILE - 4, y + 1, 200, 210, 190);
  }
};

painters.tall_grass = (c, rng) => {
  rect(c, 0, 0, TILE, TILE, 0, 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    const x = 1 + rng.int(TILE - 2);
    const h = 5 + rng.int(9);
    const lean = rng() < 0.5 ? -1 : 1;
    for (let y = 0; y < h; y++) {
      const xx = x + Math.round(lean * y * 0.25);
      if (xx < 0 || xx >= TILE) continue;
      const g = 120 + rng.int(70);
      px(c, xx, TILE - 1 - y, 46, g, 44);
    }
  }
};

painters.flower_red = (c, rng) => {
  rect(c, 0, 0, TILE, TILE, 0, 0, 0, 0);
  // stem
  for (let y = 6; y < 15; y++) px(c, 7, y, 44, 110, 42);
  px(c, 5, 10, 44, 110, 42); px(c, 6, 9, 50, 126, 48);
  // petals
  const pet = [[6, 3], [8, 3], [5, 4], [9, 4], [6, 5], [8, 5], [7, 4]];
  for (const [x, y] of pet) px(c, x, y, 208, 62, 54);
  px(c, 7, 4, 240, 210, 90);
};

painters.flower_yellow = (c, rng) => {
  rect(c, 0, 0, TILE, TILE, 0, 0, 0, 0);
  for (let y = 6; y < 15; y++) px(c, 8, y, 44, 110, 42);
  px(c, 10, 11, 44, 110, 42); px(c, 9, 10, 50, 126, 48);
  const pet = [[7, 3], [9, 3], [6, 4], [10, 4], [7, 5], [9, 5], [8, 4]];
  for (const [x, y] of pet) px(c, x, y, 236, 200, 60);
  px(c, 8, 4, 190, 150, 40);
};

function paintOre(c, rng, base) {
  painters.stone(c, rng);
  for (let i = 0; i < 6; i++) {
    const x = 1 + rng.int(TILE - 4), y = 1 + rng.int(TILE - 4);
    const w = 2 + rng.int(2), h = 2 + rng.int(2);
    rect(c, x, y, w, h, base[0], base[1], base[2]);
    rect(c, x + 1, y + 1, w - 1, h - 1,
      Math.min(255, base[0] + 40), Math.min(255, base[1] + 40), Math.min(255, base[2] + 40));
  }
}

painters.coal_ore = (c, rng) => paintOre(c, rng, [28, 28, 30]);
painters.iron_ore = (c, rng) => paintOre(c, rng, [214, 176, 150]);
painters.gold_ore = (c, rng) => paintOre(c, rng, [240, 208, 60]);
painters.diamond_ore = (c, rng) => paintOre(c, rng, [110, 226, 224]);

painters.obsidian = (c, rng) => {
  noiseFill(c, rng, [22, 16, 34], 12);
  speckle(c, rng, [58, 44, 88], 16);
  speckle(c, rng, [10, 8, 18], 14);
};

painters.glowstone = (c, rng) => {
  noiseFill(c, rng, [224, 168, 70], 26);
  for (let i = 0; i < 14; i++) {
    const x = rng.int(TILE), y = rng.int(TILE);
    rect(c, x, y, 2, 2, 255, 226, 150);
    px(c, x, y, 255, 255, 200);
  }
  speckle(c, rng, [160, 110, 40], 12);
};

function paintWool(c, rng, col) {
  noiseFill(c, rng, col, 18);
  speckle(c, rng, [col[0] * 0.85 | 0, col[1] * 0.85 | 0, col[2] * 0.85 | 0], 24);
  speckle(c, rng, [Math.min(255, col[0] * 1.12) | 0, Math.min(255, col[1] * 1.12) | 0, Math.min(255, col[2] * 1.12) | 0], 16);
}
painters.wool_white = (c, rng) => paintWool(c, rng, [232, 232, 236]);
painters.wool_red = (c, rng) => paintWool(c, rng, [186, 58, 52]);
painters.wool_blue = (c, rng) => paintWool(c, rng, [64, 92, 200]);
painters.wool_green = (c, rng) => paintWool(c, rng, [74, 168, 66]);
painters.wool_yellow = (c, rng) => paintWool(c, rng, [214, 186, 60]);
painters.wool_black = (c, rng) => paintWool(c, rng, [36, 36, 40]);

painters.water = (c, rng) => {
  noiseFill(c, rng, [46, 96, 200], 22, 200);
  // subtle waves
  for (let y = 0; y < TILE; y += 4) {
    for (let x = 0; x < TILE; x++) {
      if ((x + y) % 5 === 0) px(c, x, y, 70, 128, 220, 190);
    }
  }
};

painters.snow = (c, rng) => {
  noiseFill(c, rng, [236, 244, 250], 10);
  speckle(c, rng, [255, 255, 255], 20);
  speckle(c, rng, [214, 226, 240], 10);
};

painters.ice = (c, rng) => {
  noiseFill(c, rng, [150, 200, 240], 16, 210);
  for (let i = 0; i < 5; i++) {
    let x = rng.int(TILE), y = rng.int(TILE);
    for (let s = 0; s < 6; s++) {
      px(c, ((x + TILE) % TILE), ((y + TILE) % TILE), 200, 230, 250, 220);
      x += rng.int(3) - 1; y += rng.int(3) - 1;
    }
  }
};

// Crack overlay stages (mining progress), 7 stages ------------------------
function paintCrack(c, rng, stage) {
  rect(c, 0, 0, TILE, TILE, 0, 0, 0, 0);
  const count = (stage + 1) * 6;
  for (let i = 0; i < count; i++) {
    const x = rng.int(TILE), y = rng.int(TILE);
    px(c, x, y, 20, 20, 20, 160 + stage * 12);
    if (rng() < 0.4) px(c, (x + 1) % TILE, y, 30, 30, 30, 120);
  }
  if (stage >= 3) {
    // jagged cracks
    for (let s = 0; s <= stage; s++) {
      let x = rng.int(TILE), y = rng.int(TILE);
      for (let i = 0; i < 8; i++) {
        px(c, x, y, 10, 10, 10, 190);
        x = (x + rng.int(3) - 1 + TILE) % TILE;
        y = (y + rng.int(3) - 1 + TILE) % TILE;
      }
    }
  }
}

// Atlas --------------------------------------------------------------------
// Order matters: texture keys are registered and packed row-major.
let atlasCanvas = null;
const uvOf = {};
let tileCount = 0;

export function buildAtlas() {
  const cols = 32;
  const rows = Math.ceil((Object.keys(painters).length) / cols) + 8;
  atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = cols * TILE;
  atlasCanvas.height = rows * TILE;
  const ctx = atlasCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  let rngSeed = 1337;
  for (const key of Object.keys(painters)) {
    const idx = tileCount++;
    const tx = (idx % cols) * TILE;
    const ty = Math.floor(idx / cols) * TILE;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.beginPath();
    ctx.rect(0, 0, TILE, TILE);
    ctx.clip();
    rngSeed = (rngSeed * 1103515245 + 12345) & 0x7fffffff;
    const rng = mulberry32(rngSeed);
    if (key === 'crack0') paintCrack(ctx, rng, 0);
    else if (key === 'crack1') paintCrack(ctx, rng, 1);
    else if (key === 'crack2') paintCrack(ctx, rng, 2);
    else if (key === 'crack3') paintCrack(ctx, rng, 3);
    else if (key === 'crack4') paintCrack(ctx, rng, 4);
    else if (key === 'crack5') paintCrack(ctx, rng, 5);
    else if (key === 'crack6') paintCrack(ctx, rng, 6);
    else painters[key](ctx, rng);
    ctx.restore();
    uvOf[key] = { u0: (tx) / atlasCanvas.width, v0: (ty) / atlasCanvas.height, u1: (tx + TILE) / atlasCanvas.width, v1: (ty + TILE) / atlasCanvas.height };
  }
  return atlasCanvas;
}

export function getAtlas() { return atlasCanvas; }

export function getUV(key) {
  const uv = uvOf[key];
  if (!uv) throw new Error('unknown texture: ' + key);
  // Inset half a texel to avoid bleeding with NEAREST sampling
  const inset = 0.0008;
  return {
    u0: uv.u0 + inset, v0: uv.v0 + inset,
    u1: uv.u1 - inset, v1: uv.v1 - inset,
  };
}

export function getTileCanvas(key) {
  // used for inventory icons
  const uv = uvOf[key];
  const t = TILE;
  const c = document.createElement('canvas');
  c.width = t; c.height = t;
  const cx = c.getContext('2d');
  cx.imageSmoothingEnabled = false;
  cx.drawImage(atlasCanvas, uv.u0 * atlasCanvas.width, uv.v0 * atlasCanvas.height, t, t, 0, 0, t, t);
  return c;
}

// Block "break" icon: draws an isometric-ish cube from the atlas tiles.
export function drawBlockIcon(ctx, x, y, size, topKey, sideKey) {
  const top = getTileCanvas(topKey);
  const side = getTileCanvas(sideKey);
  ctx.save();
  ctx.translate(x, y);
  ctx.imageSmoothingEnabled = false;
  const w = size;
  // top face (skewed parallelogram)
  ctx.transform(1, 0.5, -1, 0.5, w * 0.5, w * 0.1);
  ctx.drawImage(top, 0, 0, w * 0.5, w * 0.5);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(x, y);
  ctx.imageSmoothingEnabled = false;
  // left face
  ctx.transform(1, 0.5, 0, 1, w * 0.1, w * 0.35);
  ctx.drawImage(side, 0, 0, w * 0.4, w * 0.55);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(x, y);
  // right face (darker)
  ctx.transform(1, -0.5, 0, 1, w * 0.55, w * 0.55);
  ctx.globalAlpha = 1;
  ctx.drawImage(side, 0, 0, w * 0.35, w * 0.45);
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.restore();
}