// Procedurally generated block textures (canvas -> THREE.CanvasTexture).
// No external image assets: every block texture is painted at runtime.

var TEX_SIZE = 64;

function createCanvasContext() {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const data = img.data;
  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    data[i * 4] = 0; data[i * 4 + 1] = 0; data[i * 4 + 2] = 0; data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: canvas, ctx: ctx, img: img, data: data };
}

function valueNoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const g = function (x, y, s) {
    const hv = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return hv - Math.floor(hv);
  };
  const a = g(xi, yi, 1), b = g(xi + 1, yi, 2);
  const c = g(xi, yi + 1, 3), d = g(xi + 1, yi + 1, 4);
  const ab = a + (b - a) * u;
  const cd = c + (d - c) * u;
  const bc = b + (c - b) * u;
  const bd = d + (b - c) * u;
  const abc = ab + (bc - ab) * v;
  const abd = cd + (bd - cd) * v;
  return abc + (abd - abc) * v;
}

function fillAll(ctx, r, g, b) {
  const img = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
  const d = img.data;
  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    const o = i * 4;
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function applyNoise(ctx, base, variance, seed, darken) {
  const img = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
  const d = img.data;
  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    const n = valueNoise(i % TEX_SIZE, Math.floor(i / TEX_SIZE), seed) * 2 - 1;
    const v = Math.max(0, Math.min(255, Math.round(base + n * variance)));
    const o = i * 4;
    d[o] = darken ? Math.round(v * 0.55) : v;
    d[o + 1] = darken ? Math.round((v * 0.55) * 0.8) : Math.round(v * 0.8);
    d[o + 2] = darken ? Math.round((v * 0.55) * 0.7) : Math.round(v * 0.85);
    d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function createTexture(block, side) {
  const key = block + "|" + (side || "all");
  if (TextureCache[key]) return TextureCache[key];
  const { canvas, ctx } = createCanvasContext();

  function finish() {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    TextureCache[key] = tex;
    return tex;
  }

  if (block === BLOCK.DIRT) {
    fillAll(ctx, 122, 82, 48);
    applyNoise(ctx, 122, 26, 11, false);
    return finish();
  }
  if (block === BLOCK.STONE) {
    fillAll(ctx, 125, 125, 125);
    applyNoise(ctx, 125, 22, 23, false);
    return finish();
  }
  if (block === BLOCK.SAND) {
    fillAll(ctx, 216, 201, 138);
    applyNoise(ctx, 216, 30, 31, false);
    return finish();
  }
  if (block === BLOCK.COBBLESTONE) {
    fillAll(ctx, 138, 138, 138);
    applyNoise(ctx, 138, 30, 37, true);
    return finish();
  }
  if (block === BLOCK.PLANKS) {
    fillAll(ctx, 176, 138, 80);
    applyNoise(ctx, 176, 14, 41, false);
    ctx.fillStyle = "rgba(90, 60, 30, 0.55)";
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y += 4) {
      ctx.fillRect(0, y, TEX_SIZE, 1);
    }
    return finish();
  }
  if (block === BLOCK.LOG) {
    if (side === "top") {
      fillAll(ctx, 138, 95, 51);
      applyNoise(ctx, 138, 16, 43, false);
      const img = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
      const d = img.data;
      for (let i =  0; i < 5; i++) {
        const y = Math.floor((i / 5) * TEX_SIZE);
        const o = (y * TEX_SIZE) * 4;
        for (let x = 0; x < TEX_SIZE; x++) {
          const oo = (y * TEX_SIZE + x) * 4;
          d[oo] = 90; d[oo + 1] = 56; d[oo + 2] = 25; d[oo + 3] = 255;
        }
        const o2 = (y * TEX_SIZE) * 4;
        for (let x = 0; x < TEX_SIZE; x++) {
          const oo2 = ((y + 1) * TEX_SIZE + x) * 4;
          d[oo2] = 150; d[oo2 + 1] = 110; d[oo2 + 2] = 60; d[oo2 + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return finish();
    }
    fillAll(ctx, 138, 95, 51);
    applyNoise(ctx, 138, 16, 43, false);
    const img = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
    const d = img.data;
    for (let r = 0; r < 4; r++) {
      const cx = 32 + (r - 1.5) * 14;
      const cy = 32;
      const rr = 9 - r * 2;
      for (let y = 0; y < TEX_SIZE; y++) {
        for (let x = 0; x < TEX_SIZE; x++) {
          const dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
          const ring = Math.max(0, 1 - dist / rr);
          const o = (y * TEX_SIZE + x) * 4;
          if (ring > 0) {
            d[o] = 60; d[o + 1] = 38; d[o + 2] = 18; d[o + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return finish();
  }
  if (block === BLOCK.LEAVES) {
    fillAll(ctx, 47, 107, 31);
    applyNoise(ctx, 47, 26, 47, true);
    return finish();
  }
  if (block === BLOCK.SNOW) {
    fillAll(ctx, 248, 248, 248);
    applyNoise(ctx, 248, 10, 53, false);
    return finish();
  }
  if (block === BLOCK.GLASS) {
    fillAll(ctx, 191, 227, 240);
    applyNoise(ctx, 191, 16, 59, false);
    const tex = finish();
    tex.transparent = true;
    return tex;
  }
  if (block === BLOCK.WATER) {
    fillAll(ctx, 63, 118, 228);
    applyNoise(ctx, 63, 26, 61, false);
    const tex = finish();
    tex.transparent = true;
    return tex;
  }
  if (block === BLOCK.GRASS) {
    if (side === "top") {
      fillAll(ctx, 95, 158, 63);
      applyNoise(ctx, 95, 20, 67, false);
      return finish();
    }
    if (side === "bottom") {
      fillAll(ctx, 122, 82, 48);
      applyNoise(ctx, 122, 26, 11, false);
      return finish();
    }
    // side: dirt with a grass top strip
    fillAll(ctx, 122, 82, 48);
    applyNoise(ctx, 122, 26, 11, false);
    const img = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
    const d = img.data;
    const o = (32 * TEX_SIZE) * 4;
    for (let x = 0; x < TEX_SIZE; x++) {
      const oo = o + x * 4;
      const n = valueNoise(x, 32, 71) * 2 - 1;
      const g = Math.max(0, Math.min(255, Math.round(95 + n * 20)));
      d[oo] = g; d[oo + 1] = Math.max(60, g - 20); d[oo + 2] = Math.min(60, g - 30); d[oo + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return finish();
  }
  if (block === BLOCK.BEDROCK) {
    fillAll(ctx, 58, 58, 60);
    applyNoise(ctx, 58, 16, 73, true);
    return finish();
  }
  fillAll(ctx, 125, 125, 125);
  applyNoise(ctx, 125, 22, 23, false);
  return finish();
}

var TextureCache = {};

function getBlockTexture(block, side) {
  return createTexture(block, side);
}

function getHotbarTexture(block) {
  const key = block + "|all";
  if (TextureCache[key]) return TextureCache[key];
  const tex = createTexture(block, "all");
  TextureCache[key] = tex;
  return tex;
}
