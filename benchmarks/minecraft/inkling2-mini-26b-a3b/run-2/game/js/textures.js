// ------------------------------------------------------------------
// Procedural texture atlas. Draws pixel-art block textures on a canvas
// and creates a THREE.CanvasTexture. No image files are loaded.
// Textures are drawn at 16x16 and upscaled 2x (nearest) for a crisp
// retro pixel look.
// ------------------------------------------------------------------
const TextureFactory = (() => {
  const CELL = 16;          // source pixel size
  const UPSCALE = 2;        // 32px cells
  const COLS = 8;
  const ROWS = 3;
  const W = COLS * CELL * UPSCALE;
  const H = ROWS * CELL * UPSCALE;

  const SUB_TEXTURES = [
    'grass_top', 'grass_side', 'grass_bottom', // 0,1,2
    'dirt',                                     // 3
    'stone',                                    // 4
    'cobblestone',                              // 5
    'brick',                                    // 6
    'sand',                                     // 7
    'gravel',                                   // 8
    'log_side', 'log_top', 'log_bottom',        // 9,10,11
    'leaves',                                   // 12
    'planks',                                   // 13
    'glass',                                    // 14
    'water',                                    // 15
    'bedrock',                                  // 16
    'wool',                                     // 17
    'ice',                                      // 18
    'sandstone',                                // 19
    'mossy',                                    // 20
  ];
  const CELL_INDEX = {};
  SUB_TEXTURES.forEach((name, i) => CELL_INDEX[name] = i);

  // Block textureKind -> atlas cell for top/bottom/side faces.
  const BLOCK_FACE_CELL = {
    grass:      { top: 'grass_top', side: 'grass_side', bottom: 'grass_bottom' },
    dirt:       { top: 'dirt', side: 'dirt', bottom: 'dirt' },
    stone:      { top: 'stone', side: 'stone', bottom: 'stone' },
    cobblestone:{ top: 'cobblestone', side: 'cobblestone', bottom: 'cobblestone' },
    brick:      { top: 'brick', side: 'brick', bottom: 'brick' },
    sand:       { top: 'sand', side: 'sand', bottom: 'sand' },
    gravel:     { top: 'gravel', side: 'gravel', bottom: 'gravel' },
    log:        { top: 'log_top', side: 'log_side', bottom: 'log_bottom' },
    leaves:     { top: 'leaves', side: 'leaves', bottom: 'leaves' },
    planks:     { top: 'planks', side: 'planks', bottom: 'planks' },
    glass:      { top: 'glass', side: 'glass', bottom: 'glass' },
    water:      { top: 'water', side: 'water', bottom: 'water' },
    bedrock:    { top: 'bedrock', side: 'bedrock', bottom: 'bedrock' },
    wool:       { top: 'wool', side: 'wool', bottom: 'wool' },
    ice:        { top: 'ice', side: 'ice', bottom: 'ice' },
    sandstone:  { top: 'sandstone', side: 'sandstone', bottom: 'sandstone' },
    mossy:      { top: 'mossy', side: 'mossy', bottom: 'mossy' },
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return { r: parseInt(h.substring(0, 2), 16), g: parseInt(h.substring(2, 4), 16), b: parseInt(h.substring(4, 6), 16) };
  }

  function makeSmallCanvas() {
    const c = document.createElement('canvas');
    c.width = CELL; c.height = CELL;
    return c;
  }

  function speckleFill(ctx, base, colors, count, rng) {
    const cols = colors.map(hexToRgb);
    const baseRGB = hexToRgb(base);
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        // slight base banding for organic feel
        const shade = Math.floor(rng() * 10 - 5);
        ctx.fillStyle = `rgb(${baseRGB.r + shade},${baseRGB.g + shade},${baseRGB.b + shade})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    for (let n = 0; n < count; n++) {
      const x = Math.floor(rng() * CELL);
      const y = Math.floor(rng() * CELL);
      const c = cols[Math.floor(rng() * cols.length)];
      const px = 1 + (rng() < 0.25 ? 1 : 0);
      ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`;
      ctx.fillRect(x, y, px, px);
    }
  }

  function drawGrassTop(ctx, rng) {
    speckleFill(ctx, PALETTE.grassTop, [PALETTE.grassSideGreen, '#81d35e', '#57a639', '#6ec24b'], 90, rng);
  }

  function drawGrassSide(ctx, rng) {
    // dirt base first (whole 16px) so the blend looks organic
    speckleFill(ctx, PALETTE.dirt, [PALETTE.dirtDark, PALETTE.dirtDark, '#7a532e'], 80, rng);
    // grass cap (top 4-6px)
    const cap = 4;
    for (let y = 0; y < cap; y++) {
      for (let x = 0; x < CELL; x++) {
        const v = 105 + Math.floor(rng() * 55);
        ctx.fillStyle = `rgb(${v - 65},${v},${v - 55})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // dithered transition row under the cap
    for (let x = 0; x < CELL; x++) {
      const v = 90 + Math.floor(rng() * 40);
      ctx.fillStyle = `rgb(${v - 55},${v},${v - 45})`;
      ctx.fillRect(x, cap, 1, 1);
    }
  }

  function drawGrassBottom(ctx, rng) {
    speckleFill(ctx, PALETTE.dirt, [PALETTE.dirtDark, PALETTE.dirtDark, '#7a532e'], 90, rng);
  }

  function drawDirt(ctx, rng) {
    speckleFill(ctx, PALETTE.dirt, [PALETTE.dirtDark, PALETTE.dirtDark, '#6f4e2b', '#9a7040'], 90, rng);
    for (let n = 0; n < 6; n++) {
      const x = Math.floor(rng() * (CELL - 2)), y = Math.floor(rng() * (CELL - 2));
      ctx.fillStyle = '#8a7a6a';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function drawStone(ctx, rng) {
    speckleFill(ctx, PALETTE.stone, [PALETTE.stoneDark, PALETTE.stoneLight, PALETTE.stoneDark], 70, rng);
    for (let n = 0; n < 4; n++) {
      let x = Math.floor(rng() * CELL), y = Math.floor(rng() * CELL);
      ctx.fillStyle = PALETTE.stoneDark;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x, y, 1, 1);
        x = Math.max(0, Math.min(CELL - 1, x + Math.floor(rng() * 3) - 1));
        y = Math.max(0, Math.min(CELL - 1, y + (rng() < 0.5 ? 1 : 0)));
      }
    }
  }

  function drawCobble(ctx, rng) {
    speckleFill(ctx, PALETTE.cobbleDark, [PALETTE.cobbleDark], 5, rng);
    const step = 5;
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        const x = gx * step + 1 + (rng() < 0.5 ? 0 : 1);
        const y = gy * step + 1 + (rng() < 0.5 ? 0 : 1);
        const w = 3 + Math.floor(rng() * 2);
        const h = 3 + Math.floor(rng() * 2);
        const t = rng();
        ctx.fillStyle = t < 0.4 ? PALETTE.cobble : t < 0.8 ? PALETTE.cobbleLight : PALETTE.cobbleDark;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x, y, w, 1);
        ctx.fillRect(x, y, 1, h);
      }
    }
  }

  function drawBrick(ctx, rng) {
    speckleFill(ctx, PALETTE.brickMortar, [PALETTE.brickMortar], 5, rng);
    const rows = 4, rowH = CELL / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2 === 0) ? 0 : 8;
      for (let c = -1; c < 3; c++) {
        const x = c * 8 + offset;
        const y = r * rowH;
        const t = rng();
        ctx.fillStyle = t < 0.3 ? PALETTE.brickDark : t < 0.75 ? PALETTE.brick : '#b85c40';
        ctx.fillRect(x + 1, y + 1, 6, rowH - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 1, y + 1, 6, 1);
      }
    }
  }

  function drawSand(ctx, rng) {
    speckleFill(ctx, PALETTE.sand, [PALETTE.sandDark, '#eee2b8', PALETTE.sandDark], 95, rng);
    ctx.fillStyle = 'rgba(210,195,150,0.5)';
    for (let y = 4; y < CELL; y += 6) ctx.fillRect(0, y, CELL, 1);
  }

  function drawGravel(ctx, rng) {
    speckleFill(ctx, PALETTE.gravelDark, [PALETTE.gravelDark], 5, rng);
    for (let n = 0; n < 22; n++) {
      const x = 2 + Math.floor(rng() * (CELL - 5)), y = 2 + Math.floor(rng() * (CELL - 5));
      const t = rng();
      ctx.fillStyle = t < 0.45 ? PALETTE.gravel : t < 0.8 ? PALETTE.gravelLight : PALETTE.gravelDark;
      ctx.fillRect(x, y, 2 + (rng() < 0.4 ? 1 : 0), 2 + (rng() < 0.4 ? 1 : 0));
    }
  }

  function drawLogSide(ctx, rng) {
    speckleFill(ctx, PALETTE.logBark, [PALETTE.logBarkDark, PALETTE.logBarkDark], 5, rng);
    for (let x = 0; x < CELL; x += 3 + Math.floor(rng() * 2)) {
      const w = 1 + Math.floor(rng() * 2);
      const base = rng() < 0.5 ? PALETTE.logBarkDark : (rng() < 0.6 ? PALETTE.logBark : PALETTE.logBarkLight);
      ctx.fillStyle = base;
      ctx.fillRect(x, 0, w, CELL);
      if (rng() < 0.7) {
        ctx.fillStyle = PALETTE.logBarkDark;
        ctx.fillRect(x, Math.floor(rng() * CELL), w, 2);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, 1, CELL);
    ctx.fillRect(CELL - 1, 0, 1, CELL);
  }

  function drawLogRing(ctx, rng) {
    const cols = [PALETTE.logRing, PALETTE.logRing];
    speckleFill(ctx, PALETTE.logRing, cols, 8, rng);
    for (let r = 7; r >= 1; r -= 2) {
      ctx.strokeStyle = r % 4 === 0 ? PALETTE.logRingDark : PALETTE.logRing;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(8, 8, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.logRingDark;
    ctx.fillRect(7, 7, 3, 3);
  }

  function drawLeaves(ctx, rng) {
    ctx.clearRect(0, 0, CELL, CELL);
    // origin: transparent background, opaque leaves
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        if (rng() < 0.16) continue; // transparent holes
        const v = rng();
        ctx.fillStyle = v < 0.45 ? PALETTE.leaves : v < 0.8 ? PALETTE.leavesDark : PALETTE.leavesLight;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function drawPlanks(ctx, rng) {
    speckleFill(ctx, PALETTE.planks, [PALETTE.planksLight], 8, rng);
    const step = 4;
    for (let p = 0; p < CELL; p += step) {
      const t = rng();
      const band = t < 0.3 ? PALETTE.planksDark : (t < 0.8 ? PALETTE.planks : PALETTE.planksLight);
      for (let x = 0; x < CELL; x++) {
        ctx.fillStyle = band;
        ctx.fillRect(x, p, 1, step);
      }
      ctx.fillStyle = PALETTE.planksDark;
      ctx.fillRect(0, p, CELL, 1);
      if (rng() < 0.5) {
        ctx.fillStyle = PALETTE.planksDark;
        ctx.fillRect(Math.floor(rng() * CELL), p + 1, 2, 1);
      }
    }
  }

  function drawGlass(ctx) {
    ctx.clearRect(0, 0, CELL, CELL);
    ctx.strokeStyle = 'rgba(223,243,255,0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, CELL - 2, CELL - 2);
    ctx.fillStyle = 'rgba(230,246,255,0.10)';
    ctx.fillRect(2, 2, CELL - 4, CELL - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let y = 0; y < 7; y++) ctx.fillRect(2 + y, 4 + y, 1, 1);
    for (let y = 0; y < 3; y++) ctx.fillRect(2 + y, 4 + y + 2, 1, 1);
  }

  function drawWater(ctx, rng) {
    speckleFill(ctx, PALETTE.water, ['#2f5fd4', '#5a89ff', '#3570e0'], 110, rng);
    ctx.fillStyle = 'rgba(160,190,255,0.55)';
    for (let n = 0; n < 3; n++) {
      const y = 2 + Math.floor(rng() * (CELL - 3));
      ctx.fillRect(Math.floor(rng() * 4), y, 5 + Math.floor(rng() * 6), 1);
    }
    // make water slightly translucent so blocks beneath are visible
    const img = ctx.getImageData(0, 0, CELL, CELL);
    for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = 205;
    ctx.putImageData(img, 0, 0);
  }

  function drawBedrock(ctx, rng) {
    speckleFill(ctx, PALETTE.bedrock, [PALETTE.bedrockDark, '#707070', PALETTE.bedrockDark], 130, rng);
    for (let n = 0; n < 7; n++) {
      const x = Math.floor(rng() * CELL), y = Math.floor(rng() * CELL);
      ctx.fillStyle = PALETTE.bedrockDark;
      ctx.fillRect(x, y, 2 + Math.floor(rng() * 2), 2 + Math.floor(rng() * 2));
    }
  }

  function drawWool(ctx, rng) {
    speckleFill(ctx, PALETTE.wool, [PALETTE.woolDark, PALETTE.wool, PALETTE.woolDark], 60, rng);
  }

  function drawIce(ctx, rng) {
    speckleFill(ctx, PALETTE.ice, ['#b8e2f5', '#e8f7ff', PALETTE.ice], 100, rng);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let n = 0; n < 6; n++) {
      let x = Math.floor(rng() * CELL), y = Math.floor(rng() * CELL);
      ctx.fillRect(x, y, 1, 3);
      y += 2; x = Math.max(0, Math.min(CELL - 2, x + Math.floor(rng() * 3) - 1));
      ctx.fillRect(x, y, 2, 1);
    }
  }

  function drawSandstone(ctx, rng) {
    speckleFill(ctx, PALETTE.sandstone, [PALETTE.sandstoneDark, '#e0cf95', PALETTE.sandstoneDark], 100, rng);
    ctx.fillStyle = 'rgba(190,170,110,0.45)';
    ctx.fillRect(0, 4, CELL, 1);
    ctx.fillRect(0, 10, CELL, 1);
  }

  function drawMossy(ctx, rng) {
    speckleFill(ctx, PALETTE.stone, [PALETTE.stoneDark, PALETTE.stoneLight], 40, rng);
    for (let n = 0; n < 12; n++) {
      const x = Math.floor(rng() * CELL), y = Math.floor(rng() * CELL);
      ctx.fillStyle = [PALETTE.mossy, PALETTE.mossyDark, PALETTE.mossyLight][Math.floor(rng() * 3)];
      ctx.fillRect(x, y, 1 + Math.floor(rng() * 2), 1 + Math.floor(rng() * 2));
    }
  }

  const DRAWERS = {
    grass_top: drawGrassTop, grass_side: drawGrassSide, grass_bottom: drawGrassBottom,
    dirt: drawDirt, stone: drawStone, cobblestone: drawCobble, brick: drawBrick,
    sand: drawSand, gravel: drawGravel, log_side: drawLogSide, log_top: drawLogRing, log_bottom: drawLogRing,
    leaves: drawLeaves, planks: drawPlanks, glass: drawGlass, water: drawWater,
    bedrock: drawBedrock, wool: drawWool, ice: drawIce, sandstone: drawSandstone, mossy: drawMossy,
  };

  function buildCell(kind, seed) {
    const small = makeSmallCanvas();
    const ctx = small.getContext('2d');
    DRAWERS[kind](ctx, mulberry32(seed));
    const big = document.createElement('canvas');
    big.width = big.height = CELL * UPSCALE;
    const bctx = big.getContext('2d');
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(small, 0, 0, CELL * UPSCALE, CELL * UPSCALE);
    return big;
  }

  const atlas = document.createElement('canvas');
  atlas.width = W; atlas.height = H;
  const actx = atlas.getContext('2d');
  actx.imageSmoothingEnabled = false;
  SUB_TEXTURES.forEach((name, idx) => {
    const col = idx % COLS, row = Math.floor(idx / COLS);
    const img = buildCell(name, 1000 + idx * 17);
    actx.drawImage(img, col * CELL * UPSCALE, row * CELL * UPSCALE);
  });

  const atlasTexture = new THREE.CanvasTexture(atlas);
  atlasTexture.magFilter = THREE.NearestFilter;
  atlasTexture.minFilter = THREE.NearestMipmapLinearFilter;
  atlasTexture.generateMipmaps = true;
  atlasTexture.colorSpace = THREE.SRGBColorSpace;

  const cs = CELL * UPSCALE;

  function cellRect(cellIndex) {
    const col = cellIndex % COLS, row = Math.floor(cellIndex / COLS);
    const vBottom = 1 - (row + 1) / ROWS;
    const vTop = 1 - row / ROWS;
    return {
      u0: col / COLS, v0: vBottom,   // bottom-left
      u1: (col + 1) / COLS, v1: vTop, // top-right
      cs,
    };
  }

  function cellForBlockFace(blockId, face) {
    const def = BLOCK_DEFS.find(b => b.id === blockId);
    if (!def || !def.textureKind) return null;
    const map = BLOCK_FACE_CELL[def.textureKind];
    if (!map) return null;
    const name = face === 'bottom' ? map.bottom : (face === 'side' ? map.side : map.top);
    return cellRect(CELL_INDEX[name]);
  }

  function getCellCanvas(blockId, face = 'top') {
    const rect = cellForBlockFace(blockId, face);
    if (!rect) return null;
    const COLS_LOCAL = COLS;
    const cs = rect.cs;
    const col = rect.u0 * COLS_LOCAL;
    const rowIndex = Math.round((1 - rect.v1) * ROWS);
    const srcX = col * cs;
    const srcY = rowIndex * cs;
    const out = document.createElement('canvas');
    out.width = cs; out.height = cs;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(atlas, srcX, srcY, cs, cs, 0, 0, cs, cs);
    return out;
  }

  return {
    atlasTexture,
    cellRect,
    cellForBlockFace,
    getCellCanvas,
    cellSize: CELL * UPSCALE,
    atlasWidth: W, atlasHeight: H,
  };
})();
