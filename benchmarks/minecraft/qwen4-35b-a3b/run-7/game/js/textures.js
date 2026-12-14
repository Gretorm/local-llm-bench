/* textures.js — every texture is generated at runtime on a canvas. No files from any original game. */
"use strict";

const Tex = (() => {
  const TILE_PX = 16, ATLAS_TILES = 16, ATLAS_PX = TILE_PX * ATLAS_TILES;

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }

  function tileOrigin(t) {
    return [(t % ATLAS_TILES) * TILE_PX, Math.floor(t / ATLAS_TILES) * TILE_PX];
  }

  // Per-pixel noise fill helper. colorFn(x,y,rng) -> [r,g,b,a]
  function fillTile(ctx, t, colorFn, seed) {
    const [ox, oy] = tileOrigin(t);
    const img = ctx.createImageData(TILE_PX, TILE_PX);
    const rng = Noise.mulberry32(seed * 7919 + t * 104729 + 13);
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const c = colorFn(x, y, rng);
        const i = (y * TILE_PX + x) * 4;
        img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2];
        img.data[i + 3] = c.length > 3 ? c[3] : 255;
      }
    }
    ctx.putImageData(img, ox, oy);
  }

  function rgb(r, g, b) { return [r, g, b]; }
  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }

  function buildAtlas(seed) {
    const cv = makeCanvas(ATLAS_PX, ATLAS_PX);
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, ATLAS_PX, ATLAS_PX);

    // Grass top
    fillTile(ctx, TILE.GRASS_TOP, (x, y, r) => {
      const v = (r() - 0.5) * 46;
      let base = rgb(106, 168, 62);
      if (r() < 0.08) base = rgb(88, 148, 52);
      if (r() < 0.05) base = rgb(126, 186, 78);
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v * 0.6)];
    }, seed + 1);

    // Grass side: dirt with a jagged green crust on top
    fillTile(ctx, TILE.GRASS_SIDE, (x, y, r) => {
      const crust = 3 + ((Noise.hash2(x, 0, seed) * 3) | 0);
      if (y < crust) {
        const v = (r() - 0.5) * 40;
        return [clamp255(96 + v), clamp255(152 + v), clamp255(56 + v * 0.5)];
      }
      const v = (r() - 0.5) * 44;
      let base = rgb(134, 96, 67);
      if (r() < 0.1) base = rgb(116, 82, 56);
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 2);

    // Dirt
    fillTile(ctx, TILE.DIRT, (x, y, r) => {
      const v = (r() - 0.5) * 48;
      let base = rgb(134, 96, 67);
      if (r() < 0.12) base = rgb(112, 79, 54);
      if (r() < 0.06) base = rgb(150, 110, 78);
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 3);

    // Stone
    fillTile(ctx, TILE.STONE, (x, y, r) => {
      const v = (r() - 0.5) * 30;
      let base = rgb(127, 127, 127);
      if (r() < 0.09) base = rgb(112, 112, 112);
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 4);

    // Sand
    fillTile(ctx, TILE.SAND, (x, y, r) => {
      const v = (r() - 0.5) * 26;
      let base = rgb(219, 209, 160);
      if (r() < 0.08) base = rgb(203, 192, 143);
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 5);

    // Water (atlas copy; the animated water material uses its own texture)
    fillTile(ctx, TILE.WATER, (x, y, r) => {
      const v = (r() - 0.5) * 24;
      const w = Math.sin((x + y) * 0.9) * 8;
      return [clamp255(46 + v + w), clamp255(102 + v + w), clamp255(200 + v * 0.5)];
    }, seed + 6);

    // Log side: vertical bark stripes
    fillTile(ctx, TILE.LOG_SIDE, (x, y, r) => {
      const stripe = Noise.hash2(x, 7, seed);
      let base = rgb(102, 81, 50);
      if (stripe < 0.22) base = rgb(84, 66, 40);
      if (stripe > 0.85) base = rgb(118, 95, 60);
      const v = (r() - 0.5) * 22;
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 7);

    // Log top: growth rings
    fillTile(ctx, TILE.LOG_TOP, (x, y, r) => {
      const dx = x - 7.5, dy = y - 7.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.sin(d * 2.1) * 0.5 + 0.5;
      let base = [110 - ring * 24, 88 - ring * 20, 55 - ring * 14];
      if (d > 7) base = [84, 66, 40];
      const v = (r() - 0.5) * 16;
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 8);

    // Leaves
    fillTile(ctx, TILE.LEAVES, (x, y, r) => {
      const v = (r() - 0.5) * 60;
      let base = rgb(62, 124, 44);
      if (r() < 0.16) base = rgb(46, 100, 34);
      if (r() < 0.08) base = rgb(84, 148, 58);
      return [clamp255(base[0] + v * 0.6), clamp255(base[1] + v), clamp255(base[2] + v * 0.5)];
    }, seed + 9);

    // Planks: horizontal boards
    fillTile(ctx, TILE.PLANKS, (x, y, r) => {
      const board = (y / 4) | 0;
      const shade = Noise.hash2(board, 3, seed) * 26 - 13;
      let base = rgb(163, 131, 78);
      if (y % 4 === 3) base = rgb(116, 90, 52); // dark seam
      const v = (r() - 0.5) * 20 + shade;
      // occasional vertical nail seam
      if ((board % 2 === 0 && x === 11) || (board % 2 === 1 && x === 4)) {
        if (r() < 0.5) return [110, 86, 50];
      }
      return [clamp255(base[0] + v), clamp255(base[1] + v), clamp255(base[2] + v)];
    }, seed + 10);

    // Cobblestone: voronoi cells
    (function () {
      const cells = [];
      const rng = Noise.mulberry32(seed * 31 + 7);
      for (let i = 0; i < 8; i++) {
        cells.push([rng() * 16, rng() * 16, 0.82 + rng() * 0.36]);
      }
      fillTile(ctx, TILE.COBBLE, (x, y) => {
        let d1 = 1e9, d2 = 1e9, shade = 1;
        for (const c of cells) {
          let dx = Math.abs(x + 0.5 - c[0]); dx = Math.min(dx, 16 - dx);
          let dy = Math.abs(y + 0.5 - c[1]); dy = Math.min(dy, 16 - dy);
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) { d2 = d1; d1 = d; shade = c[2]; }
          else if (d < d2) d2 = d;
        }
        const edge = d2 - d1 < 1.1 ? 0.55 : 1;
        const base = 122 * shade * edge;
        return [clamp255(base), clamp255(base), clamp255(base + 4)];
      }, seed + 11);
    })();

    // Bedrock: chunky dark noise
    fillTile(ctx, TILE.BEDROCK, (x, y, r) => {
      const cell = Noise.hash2((x / 2) | 0, (y / 2) | 0, seed + 77);
      const v = 40 + cell * 70 + (r() - 0.5) * 24;
      return [clamp255(v), clamp255(v), clamp255(v)];
    }, seed + 12);

    // Glass: transparent with frame + streaks
    fillTile(ctx, TILE.GLASS, (x, y, r) => {
      const frame = x === 0 || y === 0 || x === 15 || y === 15;
      if (frame) return [196, 216, 228, 235];
      if ((x === y || x === y + 1) && x > 2 && x < 9) return [235, 245, 250, 150];
      if ((x === y - 5 || x === y - 4) && x > 8 && x < 14) return [235, 245, 250, 120];
      return [210, 230, 240, 26];
    }, seed + 13);

    // Snow
    fillTile(ctx, TILE.SNOW, (x, y, r) => {
      const v = (r() - 0.5) * 14;
      return [clamp255(238 + v), clamp255(244 + v), clamp255(250 + v)];
    }, seed + 14);

    // Tall grass: blades on transparent background
    fillTile(ctx, TILE.TALLGRASS, (x, y, r) => {
      for (let b = 0; b < 7; b++) {
        const bx = 1 + b * 2 + ((Noise.hash2(b, 1, seed) * 2) | 0);
        const h = 6 + ((Noise.hash2(b, 2, seed) * 8) | 0);
        const sway = Math.sin((y + b) * 0.7) * 1.2;
        if (x === ((bx + sway) | 0) && y >= 16 - h) {
          const g = 120 + ((Noise.hash2(b, 3, seed) * 70) | 0);
          return [40, g, 34, 255];
        }
      }
      return [0, 0, 0, 0];
    }, seed + 15);

    // Poppy
    fillTile(ctx, TILE.POPPY, (x, y, r) => {
      if (x === 7 || x === 8) {
        if (y >= 8) return [46, 110, 40, 255]; // stem
        if (y === 7) return [200, 40, 30, 255];
      }
      if (y >= 3 && y <= 7 && x >= 4 && x <= 11) {
        const dx = x - 7.5, dy = y - 5;
        if (dx * dx + dy * dy < 12) {
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return [40, 30, 20, 255];
          const v = (r() - 0.5) * 40;
          return [clamp255(206 + v), clamp255(44 + v * 0.4), clamp255(34 + v * 0.4), 255];
        }
      }
      if ((x === 5 || x === 10) && (y === 9 || y === 10)) return [46, 110, 40, 255]; // leaf
      return [0, 0, 0, 0];
    }, seed + 16);

    // Dandelion
    fillTile(ctx, TILE.DANDELION, (x, y, r) => {
      if (x === 7 || x === 8) {
        if (y >= 8) return [46, 110, 40, 255];
        if (y >= 4 && y <= 7) return [232, 210, 58, 255];
      }
      if ((x === 5 || x === 10) && (y === 10 || y === 11)) return [46, 110, 40, 255];
      return [0, 0, 0, 0];
    }, seed + 17);

    // Gravel
    fillTile(ctx, TILE.GRAVEL, (x, y, r) => {
      const cell = Noise.hash2((x / 2) | 0, (y / 2) | 0, seed + 99);
      const v = 108 + cell * 56 + (r() - 0.5) * 30;
      let c = [v, v * 0.98, v * 0.95];
      if (cell < 0.18) c = [92, 88, 84];
      if (cell > 0.88) c = [168, 162, 156];
      return [clamp255(c[0]), clamp255(c[1]), clamp255(c[2])];
    }, seed + 18);

    return cv;
  }

  // Animated water texture (own material, tiled in world space)
  function buildWaterTexture() {
    const cv = makeCanvas(64, 64);
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(64, 64);
    const p = new Noise.Perlin(1234);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const n = Noise.fbm2(p, x * 0.09, y * 0.09, 3);
        const v = n * 18;
        const i = (y * 64 + x) * 4;
        img.data[i] = clamp255(42 + v);
        img.data[i + 1] = clamp255(96 + v * 1.4);
        img.data[i + 2] = clamp255(196 + v);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  // Block-breaking crack overlays (10 stages)
  function buildCrackTextures() {
    const stages = [];
    for (let s = 0; s < 10; s++) {
      const cv = makeCanvas(TILE_PX, TILE_PX);
      const ctx = cv.getContext("2d");
      const rng = Noise.mulberry32(4242 + s);
      ctx.strokeStyle = "rgba(20,20,20,0.85)";
      ctx.lineWidth = 1;
      const lines = 2 + s * 2;
      for (let i = 0; i < lines; i++) {
        let x = rng() * 16, y = rng() * 16;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const segs = 2 + ((rng() * 3) | 0);
        for (let k = 0; k < segs; k++) {
          x += (rng() - 0.5) * 8; y += (rng() - 0.5) * 8;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      stages.push(tex);
    }
    return stages;
  }

  function buildCloudTexture() {
    const S = 256;
    const cv = makeCanvas(S, S);
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(S, S);
    const p = new Noise.Perlin(9001);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        // tileable-ish: blend with wrapped sample
        const nx = x / S, ny = y / S;
        let n = Noise.fbm2(p, nx * 8, ny * 8, 4);
        const i = (y * S + x) * 4;
        const a = n > 0.12 ? Math.min(1, (n - 0.12) * 3) : 0;
        img.data[i] = 250; img.data[i + 1] = 252; img.data[i + 2] = 255;
        img.data[i + 3] = (a * 235) | 0;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  function buildSunTexture() {
    const cv = makeCanvas(64, 64);
    const ctx = cv.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, "rgba(255,255,235,1)");
    g.addColorStop(0.35, "rgba(255,240,170,0.95)");
    g.addColorStop(0.7, "rgba(255,220,120,0.35)");
    g.addColorStop(1, "rgba(255,220,120,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return cv;
  }

  function buildMoonTexture() {
    const cv = makeCanvas(64, 64);
    const ctx = cv.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 26);
    g.addColorStop(0, "rgba(235,240,250,1)");
    g.addColorStop(0.6, "rgba(210,220,240,0.9)");
    g.addColorStop(0.75, "rgba(190,200,230,0.25)");
    g.addColorStop(1, "rgba(190,200,230,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    // a few craters
    ctx.fillStyle = "rgba(170,180,205,0.6)";
    ctx.beginPath(); ctx.arc(26, 28, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(38, 36, 3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(34, 22, 2, 0, 7); ctx.fill();
    return cv;
  }

  // Isometric block icon drawn from atlas tiles (used by hotbar & inventory)
  const iconCache = {};
  function blockIcon(atlasCanvas, blockId, size) {
    const key = blockId + "_" + size;
    if (iconCache[key]) return iconCache[key];
    const b = BLOCKS[blockId];
    const cv = makeCanvas(size, size);
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (b.cross) {
      // flat sprite icon
      const [tx, ty] = tileOrigin(b.tiles.side);
      ctx.drawImage(atlasCanvas, tx, ty, TILE_PX, TILE_PX, size * 0.1, size * 0.1, size * 0.8, size * 0.8);
      iconCache[key] = cv;
      return cv;
    }

    const w = size * 0.92;           // cube width
    const th = w / 4;                // top diamond half-height (2:1 iso)
    const sideH = w * 0.42;          // side face height
    const cx = size / 2;
    const topY = (size - th * 2 - sideH) / 2;

    const [txS, tyS] = tileOrigin(blockTile(blockId, 4));
    const [txT, tyT] = tileOrigin(blockTile(blockId, 2));

    function face(tex, ox, oy, ax, ay, bx, by, shade) {
      ctx.save();
      ctx.transform(ax / TILE_PX, ay / TILE_PX, bx / TILE_PX, by / TILE_PX, ox, oy);
      ctx.drawImage(tex, 0, 0);
      ctx.restore();
      if (shade > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + ax, oy + ay);
        ctx.lineTo(ox + ax + bx, oy + ay + by);
        ctx.lineTo(ox + bx, oy + by);
        ctx.closePath();
        ctx.fillStyle = "rgba(0,0,0," + shade + ")";
        ctx.fill();
        ctx.restore();
      }
    }

    // top face: origin at left corner L
    const Lx = cx - w / 2, Ly = topY + th;
    face(atlasCanvas, Lx, Ly, w / 2, -th, w / 2, th, 0);
    // left face: origin L, axes to B and down
    face(atlasCanvas, Lx, Ly, w / 2, th, 0, sideH, 0.28);
    // right face: origin B (bottom of diamond), axes to R and down
    face(atlasCanvas, cx, Ly + th, w / 2, -th, 0, sideH, 0.45);

    iconCache[key] = cv;
    return cv;
  }

  return {
    TILE_PX, ATLAS_PX, buildAtlas, buildWaterTexture, buildCrackTextures,
    buildCloudTexture, buildSunTexture, buildMoonTexture, blockIcon, tileOrigin,
  };
})();