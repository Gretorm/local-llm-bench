/* textures.js — procedural pixel-art texture atlas + item icons.
 * Everything is generated at runtime; no external assets. */
(function (root) {
  "use strict";

  const TILE = 16;          // tile size in px
  const COLS = 16;          // tiles per atlas row
  const ATLAS = TILE * COLS; // 256

  // Tile indices (names -> atlas slot)
  const T = {
    grass_top: 0, grass_side: 1, dirt: 2, stone: 3, cobble: 4, sand: 5, gravel: 6,
    log_side: 7, log_top: 8, leaves: 9, planks: 10, glass: 11, bedrock: 12, water: 13,
    coal_ore: 14, iron_ore: 15, diamond_ore: 16, snow: 17, ice: 18,
    cactus_side: 19, cactus_top: 20, tall_grass: 21, flower: 22,
    craft_top: 23, craft_side: 24, craft_front: 25, wool: 26,
    mob_noise: 27, cloud: 28,
    crack0: 29, crack1: 30, crack2: 31, crack3: 32,
    item_stick: 33, item_coal: 34, item_iron: 35, item_diamond: 36,
    item_porkchop: 37, item_beef: 38,
    tool_wood_pick: 39, tool_wood_axe: 40, tool_wood_shovel: 41, tool_wood_sword: 42,
    tool_stone_pick: 43, tool_stone_axe: 44, tool_stone_shovel: 45, tool_stone_sword: 46,
    tool_iron_pick: 47, tool_iron_axe: 48, tool_iron_shovel: 49, tool_iron_sword: 50,
    tool_diamond_pick: 51, tool_diamond_axe: 52, tool_diamond_shovel: 53, tool_diamond_sword: 54,
    CRACK_COUNT: 4,
  };

  const TEX = { T, TILE, COLS, ATLAS };

  let canvas = null;
  let ctx = null;
  const iconCache = {};

  // ---- low level helpers ----
  function rng(seed) { return U.mulberry32(seed); }

  function tileOrigin(idx) {
    return [(idx % COLS) * TILE, Math.floor(idx / COLS) * TILE];
  }

  function px(idx, x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= TILE || y >= TILE) return;
    const [ox, oy] = tileOrigin(idx);
    ctx.fillStyle = "rgba(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + "," + (a === undefined ? 1 : a) + ")";
    ctx.fillRect(ox + x, oy + y, 1, 1);
  }

  function fillTile(idx, r, g, b) {
    const [ox, oy] = tileOrigin(idx);
    ctx.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
    ctx.fillRect(ox, oy, TILE, TILE);
  }

  function clearTile(idx) {
    const [ox, oy] = tileOrigin(idx);
    ctx.clearRect(ox, oy, TILE, TILE);
  }

  // speckle noise over a tile: vary brightness
  function speckle(idx, seed, amount, base) {
    const rand = rng(seed);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const d = (rand() - 0.5) * amount;
        px(idx, x, y,
          U.clamp(base[0] + d, 0, 255),
          U.clamp(base[1] + d, 0, 255),
          U.clamp(base[2] + d, 0, 255));
      }
    }
  }

  function blobs(idx, seed, count, color, minR, maxR) {
    const rand = rng(seed);
    for (let i = 0; i < count; i++) {
      const cx = rand() * TILE, cy = rand() * TILE;
      const r = minR + rand() * (maxR - minR);
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const dx = x - cx, dy = y - cy;
          if (dx * dx + dy * dy <= r * r) px(idx, x, y, color[0], color[1], color[2]);
        }
      }
    }
  }

  // ---- individual tiles ----
  function buildTiles() {
    // Grass top
    speckle(T.grass_top, 11, 34, [92, 158, 62]);
    blobs(T.grass_top, 12, 3, [78, 140, 50], 1.5, 3);

    // Dirt
    speckle(T.dirt, 13, 30, [134, 96, 60]);
    blobs(T.dirt, 14, 4, [110, 78, 48], 1, 2.5);

    // Grass side: dirt with grass cap
    speckle(T.grass_side, 15, 30, [134, 96, 60]);
    blobs(T.grass_side, 16, 4, [110, 78, 48], 1, 2.5);
    {
      const rand = rng(17);
      for (let x = 0; x < TILE; x++) {
        const h = 2 + Math.floor(rand() * 3); // irregular grass edge
        for (let y = 0; y < h; y++) {
          const d = (rand() - 0.5) * 30;
          px(T.grass_side, x, y, 92 + d, 158 + d, 62 + d);
        }
      }
    }

    // Stone
    speckle(T.stone, 18, 24, [127, 127, 127]);
    blobs(T.stone, 19, 3, [110, 110, 110], 2, 4);

    // Cobblestone: lumpy with dark seams
    speckle(T.cobble, 20, 20, [122, 122, 122]);
    {
      const rand = rng(21);
      for (let i = 0; i < 7; i++) {
        const cx = rand() * TILE, cy = rand() * TILE, r = 2 + rand() * 3;
        for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d > r && d < r + 1) px(T.cobble, x, y, 88, 88, 88);
        }
      }
    }

    // Sand
    speckle(T.sand, 22, 20, [219, 207, 160]);

    // Gravel
    speckle(T.gravel, 23, 36, [136, 126, 126]);
    blobs(T.gravel, 24, 6, [110, 102, 102], 1, 2.5);
    blobs(T.gravel, 25, 4, [160, 150, 150], 1, 2);

    // Log side (bark, vertical striations)
    speckle(T.log_side, 26, 18, [102, 81, 50]);
    {
      const rand = rng(27);
      for (let x = 0; x < TILE; x++) {
        if (rand() < 0.3) {
          const y0 = Math.floor(rand() * 4), len = 6 + Math.floor(rand() * 10);
          for (let y = y0; y < Math.min(TILE, y0 + len); y++) px(T.log_side, x, y, 82, 64, 38);
        }
      }
    }

    // Log top (rings)
    speckle(T.log_top, 28, 14, [160, 130, 82]);
    {
      const cx = 7.5, cy = 7.5;
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const d = Math.hypot(x - cx, y - cy);
        const ring = Math.floor(d) % 3;
        if (ring === 0) px(T.log_top, x, y, 120, 96, 58);
      }
    }

    // Leaves (with holes -> alpha test cutout)
    {
      const rand = rng(29);
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        if (rand() < 0.14) { px(T.leaves, x, y, 0, 0, 0, 0); continue; }
        const d = (rand() - 0.5) * 44;
        px(T.leaves, x, y, 58 + d, 122 + d, 46 + d);
      }
    }

    // Planks
    speckle(T.planks, 30, 16, [176, 143, 88]);
    {
      const rand = rng(31);
      for (let y = 0; y < TILE; y++) {
        if (y % 4 === 3) {
          for (let x = 0; x < TILE; x++) px(T.planks, x, y, 120, 96, 58);
        }
      }
      // nail-ish dark spots
      for (let i = 0; i < 4; i++) {
        const x = Math.floor(rand() * TILE), y = Math.floor(rand() * 4) * 4 + 1;
        px(T.planks, x, y, 100, 80, 50);
      }
    }

    // Glass: transparent center, light frame + streaks
    clearTile(T.glass);
    {
      const frame = [205, 230, 240];
      for (let i = 0; i < TILE; i++) {
        px(T.glass, i, 0, frame[0], frame[1], frame[2]);
        px(T.glass, i, TILE - 1, frame[0], frame[1], frame[2]);
        px(T.glass, 0, i, frame[0], frame[1], frame[2]);
        px(T.glass, TILE - 1, i, frame[0], frame[1], frame[2]);
      }
      // diagonal shine
      for (let i = 3; i < 9; i++) px(T.glass, i, i + 2, 235, 245, 250);
      for (let i = 6; i < 12; i++) px(T.glass, i, i - 3, 225, 240, 248);
    }

    // Bedrock
    speckle(T.bedrock, 32, 40, [85, 85, 85]);
    blobs(T.bedrock, 33, 5, [55, 55, 55], 1.5, 3.5);
    blobs(T.bedrock, 34, 4, [120, 120, 120], 1, 2.5);

    // Water
    speckle(T.water, 35, 18, [52, 108, 198]);

    // Ores: stone base + colored blobs
    function ore(tile, seed, color) {
      // copy stone look
      const rand = rng(seed);
      speckle(T.stone, seed + 500, 24, [127, 127, 127]); // note: draws on stone tile; we redo below
      // Instead draw ore on its own tile:
      clearTile(tile);
      // stone base
      const r2 = rng(seed);
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const d = (r2() - 0.5) * 24;
        px(tile, x, y, 127 + d, 127 + d, 127 + d);
      }
      blobs(tile, seed + 1, 4, color, 1.6, 3);
    }
    ore(T.coal_ore, 36, [42, 42, 42]);
    ore(T.iron_ore, 37, [198, 152, 118]);
    ore(T.diamond_ore, 38, [96, 222, 222]);

    // Snow
    speckle(T.snow, 39, 12, [240, 246, 250]);

    // Ice
    speckle(T.ice, 40, 14, [160, 200, 240]);
    {
      const rand = rng(41);
      for (let i = 0; i < 5; i++) {
        let x = Math.floor(rand() * TILE), y = Math.floor(rand() * TILE);
        for (let s = 0; s < 6; s++) { px(T.ice, x, y, 200, 226, 250); x = (x + 1) % TILE; y = (y + 1) % TILE; }
      }
    }

    // Cactus
    speckle(T.cactus_side, 42, 16, [72, 122, 62]);
    {
      const rand = rng(43);
      for (let i = 0; i < 8; i++) {
        const x = 1 + Math.floor(rand() * (TILE - 2)), y = Math.floor(rand() * TILE);
        px(T.cactus_side, x, y, 220, 230, 200);
      }
      // edges darker
      for (let y = 0; y < TILE; y++) { px(T.cactus_side, 0, y, 52, 92, 46); px(T.cactus_side, TILE - 1, y, 52, 92, 46); }
    }
    speckle(T.cactus_top, 44, 12, [92, 142, 78]);
    blobs(T.cactus_top, 45, 1, [130, 176, 110], 3, 4);

    // Tall grass (cross plant, transparent bg)
    clearTile(T.tall_grass);
    {
      const rand = rng(46);
      for (let b = 0; b < 7; b++) {
        let x = 1 + Math.floor(rand() * (TILE - 2));
        const h = 5 + Math.floor(rand() * 8);
        const lean = rand() < 0.5 ? -1 : 1;
        for (let s = 0; s < h; s++) {
          const g = 120 + Math.floor(rand() * 50);
          px(T.tall_grass, x, TILE - 1 - s, g * 0.55, g, g * 0.45);
          if (s > h * 0.6 && rand() < 0.5) x += lean > 0 ? 1 : -1;
          x = U.clamp(x, 0, TILE - 1);
        }
      }
    }

    // Flower (dandelion-ish): stem + petals, transparent bg
    clearTile(T.flower);
    {
      const stem = [58, 122, 46];
      for (let y = 8; y < 16; y++) px(T.flower, 8, y, stem[0], stem[1], stem[2]);
      px(T.flower, 7, 11, stem[0], stem[1], stem[2]);
      px(T.flower, 9, 13, stem[0], stem[1], stem[2]);
      const petal = [235, 210, 60];
      const spots = [[7, 5], [9, 5], [6, 6], [8, 6], [10, 6], [7, 7], [9, 7], [8, 4], [8, 8], [6, 7], [10, 7]];
      for (const [x, y] of spots) px(T.flower, x, y, petal[0], petal[1], petal[2]);
      px(T.flower, 8, 6, 200, 160, 40);
    }

    // Crafting table
    speckle(T.craft_top, 47, 12, [160, 128, 76]);
    {
      // grid lines
      for (let i = 0; i < TILE; i++) {
        px(T.craft_top, i, 5, 110, 86, 52); px(T.craft_top, i, 10, 110, 86, 52);
        px(T.craft_top, 5, i, 110, 86, 52); px(T.craft_top, 10, i, 110, 86, 52);
      }
    }
    speckle(T.craft_side, 48, 14, [150, 118, 70]);
    speckle(T.craft_front, 49, 14, [150, 118, 70]);
    {
      // saw + nail decorations on front
      for (let x = 2; x < 8; x++) px(T.craft_front, x, 4, 90, 90, 96);
      for (let y = 4; y < 9; y++) px(T.craft_front, 9, y, 120, 90, 50);
      px(T.craft_front, 10, 9, 120, 90, 50);
    }
    // top border for side/front tiles (planks strip)
    for (const t of [T.craft_side, T.craft_front]) {
      for (let x = 0; x < TILE; x++) { px(t, x, 0, 110, 86, 52); px(t, x, 1, 110, 86, 52); }
    }

    // Wool
    speckle(T.wool, 50, 16, [234, 234, 234]);
    {
      const rand = rng(51);
      for (let i = 0; i < 24; i++) {
        const x = Math.floor(rand() * TILE), y = Math.floor(rand() * TILE);
        px(T.wool, x, y, 216, 216, 220);
      }
    }

    // Mob noise (gray, will be tinted)
    speckle(T.mob_noise, 52, 26, [178, 178, 178]);

    // Cloud tile (white puffs with alpha)
    clearTile(T.cloud);
    {
      const rand = rng(53);
      // blobby alpha via summed circles
      const grid = [];
      for (let y = 0; y < TILE; y++) {
        grid[y] = [];
        for (let x = 0; x < TILE; x++) {
          let v = 0;
          for (let i = 0; i < 5; i++) {
            const cx = rand() * TILE, cy = rand() * TILE, r = 3 + rand() * 5;
            const d = Math.hypot(x - cx, y - cy);
            if (d < r) v += 1 - d / r;
          }
          grid[y][x] = v;
        }
      }
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const a = U.clamp((grid[y][x] - 1.2) * 1.4, 0, 1);
        if (a > 0.05) px(T.cloud, x, y, 250, 250, 252, a);
      }
    }

    // Crack overlays (4 stages), transparent bg with dark jagged lines
    for (let s = 0; s < T.CRACK_COUNT; s++) {
      clearTile(T.crack0 + s);
      const rand = rng(60 + s);
      const lines = 2 + s * 2;
      for (let i = 0; i < lines; i++) {
        let x = Math.floor(rand() * TILE), y = Math.floor(rand() * TILE);
        const steps = 4 + s * 3;
        for (let st = 0; st < steps; st++) {
          px(T.crack0 + s, x, y, 20, 20, 20, 0.75);
          const dir = Math.floor(rand() * 4);
          if (dir === 0) x++; else if (dir === 1) x--; else if (dir === 2) y++; else y--;
          x = U.clamp(x, 0, TILE - 1); y = U.clamp(y, 0, TILE - 1);
        }
      }
    }

    // ---- item icons ----
    function stickIcon(tile) {
      clearTile(tile);
      for (let i = 0; i < 9; i++) {
        px(tile, 3 + i, 12 - i, 140, 106, 60);
        px(tile, 4 + i, 12 - i, 120, 90, 50);
      }
      px(tile, 3, 13, 100, 76, 42); px(tile, 12, 3, 100, 76, 42);
    }
    stickIcon(T.item_stick);

    // Coal: black lump
    clearTile(T.item_coal);
    blobs(T.item_coal, 70, 3, [40, 40, 40], 3, 4.5);
    blobs(T.item_coal, 71, 2, [70, 70, 70], 1, 2);

    // Iron ingot
    clearTile(T.item_iron);
    {
      for (let y = 6; y < 11; y++) for (let x = 3; x < 13; x++) {
        const shade = 200 - (y - 6) * 12;
        px(T.item_iron, x, y, shade, shade, shade + 6);
      }
      for (let x = 4; x < 12; x++) px(T.item_iron, x, 6, 230, 230, 236);
    }

    // Diamond: cyan gem
    clearTile(T.item_diamond);
    {
      for (let y = 3; y < 13; y++) {
        const w = y < 8 ? (y - 3) * 1.6 + 2 : (13 - y) * 1.4 + 1;
        for (let x = Math.floor(8 - w / 2); x < Math.ceil(8 + w / 2); x++) {
          px(T.item_diamond, x, y, 96, 222, 226);
        }
      }
      px(T.item_diamond, 7, 5, 200, 245, 245); px(T.item_diamond, 6, 6, 200, 245, 245);
    }

    // Food
    clearTile(T.item_porkchop);
    {
      blobs(T.item_porkchop, 72, 2, [230, 140, 140], 3.5, 4.5);
      blobs(T.item_porkchop, 73, 1, [245, 190, 190], 2, 2.5);
      px(T.item_porkchop, 12, 4, 240, 240, 235); px(T.item_porkchop, 13, 5, 240, 240, 235);
    }
    clearTile(T.item_beef);
    {
      blobs(T.item_beef, 74, 2, [190, 70, 70], 3.5, 4.5);
      blobs(T.item_beef, 75, 1, [220, 120, 120], 2, 2.5);
    }

    // Tools: stick handle + head per type, color per tier
    const tierColors = {
      wood: [150, 118, 70],
      stone: [140, 140, 140],
      iron: [220, 220, 226],
      diamond: [96, 222, 222],
    };
    function toolIcon(tile, type, tier) {
      clearTile(tile);
      // handle (diagonal stick)
      for (let i = 0; i < 8; i++) {
        px(tile, 3 + i, 13 - i, 140, 106, 60);
        px(tile, 4 + i, 13 - i, 110, 82, 46);
      }
      const c = tierColors[tier];
      const c2 = [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8];
      if (type === "pick") {
        for (let x = 5; x < 14; x++) {
          const y = 5 + Math.abs(9 - x) * 0.5;
          px(tile, x, Math.floor(y), c[0], c[1], c[2]);
          px(tile, x, Math.floor(y) + 1, c2[0], c2[1], c2[2]);
        }
        px(tile, 6, 4, c[0], c[1], c[2]); px(tile, 12, 4, c[0], c[1], c[2]);
      } else if (type === "axe") {
        blobs(tile, 80, 1, c, 3.4, 3.8);
        // shift blob toward top-left
        for (let x = 6; x < 12; x++) for (let y = 3; y < 8; y++) {
          if (Math.hypot(x - 8, y - 5) < 3) px(tile, x, y, c[0], c[1], c[2]);
        }
        for (let x = 7; x < 11; x++) px(tile, x, 4, c2[0], c2[1], c2[2]);
      } else if (type === "shovel") {
        for (let y = 3; y < 8; y++) for (let x = 9; x < 14; x++) {
          if (Math.hypot(x - 11.5, y - 5.5) < 2.6) px(tile, x, y, c[0], c[1], c[2]);
        }
        px(tile, 10, 4, c2[0], c2[1], c2[2]);
      } else if (type === "sword") {
        for (let i = 0; i < 8; i++) {
          px(tile, 5 + i, 10 - i, c[0], c[1], c[2]);
          px(tile, 6 + i, 10 - i, c2[0], c2[1], c2[2]);
        }
        // guard
        px(tile, 3, 9, 120, 90, 50); px(tile, 4, 10, 120, 90, 50); px(tile, 2, 10, 120, 90, 50);
        px(tile, 3, 11, 90, 68, 38);
      }
    }
    const tiers = ["wood", "stone", "iron", "diamond"];
    const types = ["pick", "axe", "shovel", "sword"];
    let ti = T.tool_wood_pick;
    for (const tier of tiers) {
      for (const type of types) {
        toolIcon(ti, type, tier);
        ti++;
      }
    }
  }

  TEX.build = function () {
    if (canvas) return canvas;
    canvas = document.createElement("canvas");
    canvas.width = ATLAS;
    canvas.height = ATLAS;
    ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    buildTiles();
    return canvas;
  };

  // Data URL for a single tile (used by DOM UI icons)
  TEX.tileURL = function (tileIdx) {
    const key = "t" + tileIdx;
    if (iconCache[key]) return iconCache[key];
    const c = document.createElement("canvas");
    c.width = TILE; c.height = TILE;
    const cc = c.getContext("2d");
    const [ox, oy] = tileOrigin(tileIdx);
    cc.drawImage(canvas, ox, oy, TILE, TILE, 0, 0, TILE, TILE);
    iconCache[key] = c.toDataURL();
    return iconCache[key];
  };

  TEX.canvas = function () { return canvas; };

  root.TEX = TEX;
})(typeof window !== "undefined" ? window : globalThis);