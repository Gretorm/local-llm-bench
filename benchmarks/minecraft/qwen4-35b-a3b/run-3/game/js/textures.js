/* ============ textures.js : procedural texture atlas + item icons ============
   Every texture in the game is generated here at runtime (no external assets). */
"use strict";

const Tex = {
  TILE: 16,
  COLS: 16,          // tiles per row in the atlas
  ATLAS: 256,        // atlas pixel size (16 x 16px tiles)
  tiles: {},         // name -> tile index
  canvas: null,
  icons: {},         // item id -> dataURL (lazy)
  avgColors: {},     // tile name -> 0xRRGGBB average

  /* ---------- low level pixel helpers ---------- */
  _set(d, x, y, r, g, b, a) {
    if (x < 0 || x > 15 || y < 0 || y > 15) return;
    const i = (y * 16 + x) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a === undefined ? 255 : a;
  },
  _fill(d, r, g, b, a) {
    for (let i = 0; i < 256; i++) { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = a === undefined ? 255 : a; }
  },
  _noise(d, rnd, base, vary, a) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = (rnd() - 0.5) * 2 * vary;
      this._set(d, x, y,
        U.clamp(base[0] + v, 0, 255), U.clamp(base[1] + v, 0, 255), U.clamp(base[2] + v, 0, 255), a);
    }
  },
  _blobs(d, rnd, n, color, sizeMin, sizeMax) {
    for (let b = 0; b < n; b++) {
      const cx = rnd() * 16, cy = rnd() * 16, s = sizeMin + rnd() * (sizeMax - sizeMin);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        let dd = Math.sqrt(dx * dx + dy * dy);
        // wrap distance for seamless-ish blobs
        const wdx = Math.min(Math.abs(dx), 16 - Math.abs(dx));
        const wdy = Math.min(Math.abs(dy), 16 - Math.abs(dy));
        dd = Math.sqrt(wdx * wdx + wdy * wdy);
        if (dd < s) {
          const i = (y * 16 + x) * 4;
          const j = 0.85 + rnd() * 0.3;
          d[i] = U.clamp(color[0] * j, 0, 255); d[i + 1] = U.clamp(color[1] * j, 0, 255);
          d[i + 2] = U.clamp(color[2] * j, 0, 255); d[i + 3] = 255;
        }
      }
    }
  },

  /* ---------- tile painters: (d, rnd) => void ---------- */
  _painters: {
    grass_top(d, rnd) { Tex._noise(d, rnd, [106, 170, 64], 22); Tex._blobs(d, rnd, 6, [88, 150, 52], 1.2, 2.4); },
    grass_side(d, rnd) {
      Tex._noise(d, rnd, [134, 96, 67], 18);
      for (let x = 0; x < 16; x++) {
        const h = 3 + Math.floor(rnd() * 3);
        for (let y = 0; y < h; y++) {
          const v = (rnd() - 0.5) * 30;
          Tex._set(d, x, y, 106 + v, 170 + v, 64 + v);
        }
      }
    },
    dirt(d, rnd) { Tex._noise(d, rnd, [134, 96, 67], 20); Tex._blobs(d, rnd, 5, [112, 78, 52], 1, 2); },
    stone(d, rnd) { Tex._noise(d, rnd, [125, 125, 125], 14); Tex._blobs(d, rnd, 4, [108, 108, 108], 1.5, 3); },
    cobble(d, rnd) {
      Tex._noise(d, rnd, [122, 122, 122], 16);
      // dark mortar cracks
      for (let k = 0; k < 7; k++) {
        let x = rnd() * 16, y = rnd() * 16;
        const ang = rnd() * Math.PI * 2;
        for (let s = 0; s < 7; s++) {
          x += Math.cos(ang + (rnd() - 0.5)) * 1.4; y += Math.sin(ang + (rnd() - 0.5)) * 1.4;
          Tex._set(d, x | 0, y | 0, 70, 70, 70);
          Tex._set(d, x | 0, (y | 0) + 1, 88, 88, 88);
        }
      }
      Tex._blobs(d, rnd, 5, [140, 140, 140], 1.2, 2.2);
    },
    sand(d, rnd) { Tex._noise(d, rnd, [219, 207, 160], 12); },
    log_side(d, rnd) {
      Tex._noise(d, rnd, [102, 81, 50], 10);
      for (let x = 0; x < 16; x++) {
        if (rnd() < 0.3) {
          const shade = 78 + rnd() * 20;
          for (let y = 0; y < 16; y++) Tex._set(d, x, y, shade, shade * 0.78, shade * 0.5);
        }
      }
    },
    log_top(d, rnd) {
      Tex._noise(d, rnd, [102, 81, 50], 8);
      const c = [178, 143, 88];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const dd = Math.sqrt((x - 7.5) * (x - 7.5) + (y - 7.5) * (y - 7.5));
        const ring = Math.sin(dd * 2.4) * 0.5 + 0.5;
        const i = (y * 16 + x) * 4;
        d[i] = U.lerp(c[0], 102, ring); d[i + 1] = U.lerp(c[1], 81, ring); d[i + 2] = U.lerp(c[2], 50, ring);
      }
    },
    leaves(d, rnd) {
      Tex._noise(d, rnd, [58, 122, 40], 26);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        if (rnd() < 0.14) Tex._set(d, x, y, 0, 0, 0, 0); // holes
      }
      Tex._blobs(d, rnd, 4, [44, 96, 30], 1, 2);
    },
    planks(d, rnd) {
      Tex._noise(d, rnd, [162, 130, 78], 12);
      for (let y = 0; y < 16; y++) {
        if (y % 4 === 3) for (let x = 0; x < 16; x++) Tex._set(d, x, y, 110, 86, 50);
      }
      // grain
      for (let k = 0; k < 10; k++) {
        const y = (rnd() * 16) | 0, x0 = rnd() * 16, len = 3 + rnd() * 6;
        for (let x = x0; x < x0 + len; x++) Tex._set(d, x | 0, y, 140, 110, 64);
      }
    },
    water(d, rnd) {
      Tex._noise(d, rnd, [52, 108, 199], 10);
      for (let k = 0; k < 5; k++) {
        const y = (rnd() * 16) | 0;
        for (let x = 0; x < 16; x++) if (rnd() < 0.5) Tex._set(d, x, y, 74, 130, 214);
      }
    },
    glass(d, rnd) {
      Tex._fill(d, 0, 0, 0, 0);
      for (let x = 0; x < 16; x++) { Tex._set(d, x, 0, 210, 230, 235); Tex._set(d, x, 15, 190, 210, 220); Tex._set(d, 0, x, 210, 230, 235); Tex._set(d, 15, x, 190, 210, 220); }
      for (let k = 0; k < 6; k++) { // shine streaks
        let x = 2 + rnd() * 12, y = 2 + rnd() * 12;
        for (let s = 0; s < 4; s++) { Tex._set(d, x | 0, y | 0, 235, 245, 250, 160); x += 1; y -= 1; }
      }
    },
    bedrock(d, rnd) { Tex._noise(d, rnd, [85, 85, 85], 40); Tex._blobs(d, rnd, 8, [40, 40, 40], 1, 2.5); },
    snow(d, rnd) { Tex._noise(d, rnd, [239, 246, 250], 7); },
    snow_side(d, rnd) {
      Tex._noise(d, rnd, [134, 96, 67], 18);
      for (let x = 0; x < 16; x++) {
        const h = 3 + Math.floor(rnd() * 3);
        for (let y = 0; y < h; y++) Tex._set(d, x, y, 239 + (rnd() - .5) * 10, 246, 250);
      }
    },
    coal_ore(d, rnd) { Tex._painters.stone(d, rnd); Tex._blobs(d, rnd, 5, [38, 36, 36], 1.3, 2.3); },
    iron_ore(d, rnd) { Tex._painters.stone(d, rnd); Tex._blobs(d, rnd, 5, [216, 176, 140], 1.2, 2.2); },
    gold_ore(d, rnd) { Tex._painters.stone(d, rnd); Tex._blobs(d, rnd, 5, [250, 222, 62], 1.2, 2.1); },
    diamond_ore(d, rnd) { Tex._painters.stone(d, rnd); Tex._blobs(d, rnd, 4, [92, 232, 222], 1.1, 2); },
    gravel(d, rnd) { Tex._noise(d, rnd, [131, 128, 126], 26); Tex._blobs(d, rnd, 7, [102, 99, 97], 1, 2); },
    cactus_side(d, rnd) {
      Tex._noise(d, rnd, [84, 122, 58], 10);
      for (let x = 0; x < 16; x++) if (x % 5 === 2) for (let y = 0; y < 16; y++) Tex._set(d, x, y, 62, 96, 42);
      for (let k = 0; k < 12; k++) Tex._set(d, (rnd() * 16) | 0, (rnd() * 16) | 0, 220, 220, 190);
    },
    cactus_top(d, rnd) {
      Tex._noise(d, rnd, [106, 140, 74], 10);
      for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) Tex._set(d, x, y, 92, 128, 62);
    },
    crafting_top(d, rnd) {
      Tex._painters.planks(d, rnd);
      for (let x = 0; x < 16; x++) { Tex._set(d, x, 0, 96, 74, 44); Tex._set(d, x, 15, 96, 74, 44); }
      for (let y = 0; y < 16; y++) { Tex._set(d, 0, y, 96, 74, 44); Tex._set(d, 15, y, 96, 74, 44); }
      for (let i = 1; i < 15; i += 4) { Tex._set(d, i, i, 120, 94, 56); }
    },
    crafting_side(d, rnd) {
      Tex._painters.planks(d, rnd);
      for (let y = 6; y < 12; y++) for (let x = 2; x < 14; x++) if ((x + y) % 3) Tex._set(d, x, y, 128, 100, 60, 255);
    },
    crafting_front(d, rnd) {
      Tex._painters.planks(d, rnd);
      // tool silhouettes
      for (let y = 4; y < 12; y++) Tex._set(d, 5, y, 90, 66, 40);
      for (let x = 3; x < 8; x++) Tex._set(d, x, 4, 90, 66, 40);
      for (let y = 4; y < 12; y++) Tex._set(d, 11, y, 90, 66, 40);
      for (let x = 9; x < 14; x++) Tex._set(d, x, 5, 90, 66, 40);
    },
    furnace_side(d, rnd) {
      Tex._noise(d, rnd, [110, 110, 110], 12);
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) Tex._set(d, x, y, 84, 84, 84);
    },
    furnace_top(d, rnd) {
      Tex._noise(d, rnd, [122, 122, 122], 10);
      for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) Tex._set(d, x, y, 96, 96, 96);
    },
    furnace_front(d, rnd) {
      Tex._painters.furnace_side(d, rnd);
      for (let y = 8; y < 14; y++) for (let x = 4; x < 12; x++) Tex._set(d, x, y, 40, 40, 40);
      for (let x = 4; x < 12; x++) Tex._set(d, x, 8, 70, 70, 70);
    },
    furnace_front_lit(d, rnd) {
      Tex._painters.furnace_front(d, rnd);
      for (let y = 10; y < 14; y++) for (let x = 5; x < 11; x++) {
        Tex._set(d, x, y, 255, 120 + rnd() * 80, 20);
      }
    },
    stone_brick(d, rnd) {
      Tex._noise(d, rnd, [122, 122, 120], 10);
      for (let x = 0; x < 16; x++) { Tex._set(d, x, 7, 80, 80, 80); Tex._set(d, x, 15, 80, 80, 80); }
      for (let y = 0; y < 16; y++) { Tex._set(d, 7, y, 80, 80, 80); if (y < 8) Tex._set(d, 15, y, 80, 80, 80); else Tex._set(d, 3, y, 80, 80, 80); }
      Tex._blobs(d, rnd, 3, [138, 138, 136], 1, 2);
    },
    torch(d, rnd) {
      // fully opaque: rendered as a small box (post + flame tip)
      Tex._noise(d, rnd, [128, 96, 50], 14);
      for (let x = 0; x < 16; x++) { Tex._set(d, x, 0, 255, 230, 130); Tex._set(d, x, 1, 255, 200, 90); Tex._set(d, x, 2, 255, 160, 50); }
      for (let y = 3; y < 16; y++) { Tex._set(d, 3, y, 100, 72, 36); Tex._set(d, 12, y, 100, 72, 36); }
    },
    tall_grass(d, rnd) {
      Tex._fill(d, 0, 0, 0, 0);
      for (let k = 0; k < 9; k++) {
        let x = 1 + rnd() * 14, y = 15;
        const lean = (rnd() - 0.5) * 0.8, h = 5 + rnd() * 8;
        const g = 130 + rnd() * 60;
        for (let s = 0; s < h; s++) {
          Tex._set(d, x | 0, y | 0, g * 0.55, g, g * 0.4);
          x += lean; y -= 1;
        }
      }
    },
    dandelion(d, rnd) {
      Tex._fill(d, 0, 0, 0, 0);
      for (let y = 8; y < 16; y++) Tex._set(d, 8, y, 60, 130, 50);
      Tex._set(d, 7, 11, 60, 150, 60); Tex._set(d, 9, 13, 60, 150, 60);
      Tex._blobsAt(d, 8, 6, 3, [250, 220, 60]);
      Tex._set(d, 8, 6, 200, 140, 20);
    },
    poppy(d, rnd) {
      Tex._fill(d, 0, 0, 0, 0);
      for (let y = 7; y < 16; y++) Tex._set(d, 8, y, 60, 130, 50);
      Tex._set(d, 7, 10, 60, 150, 60); Tex._set(d, 9, 12, 60, 150, 60);
      Tex._blobsAt(d, 8, 5, 3, [210, 40, 40]);
      Tex._set(d, 8, 5, 40, 40, 40);
    },
    // crack stages 0..9
    crack0(d) {}, crack1(d) {}, crack2(d) {}, crack3(d) {}, crack4(d) {},
    crack5(d) {}, crack6(d) {}, crack7(d) {}, crack8(d) {}, crack9(d) {}
  },

  _blobsAt(d, cx, cy, r, color) {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      const dd = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (dd <= r) this._set(d, x, y, color[0], color[1], color[2]);
    }
  },

  build() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.ATLAS; this.canvas.height = this.ATLAS;
    const ctx = this.canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const names = Object.keys(this._painters);
    names.forEach((name, idx) => {
      this.tiles[name] = idx;
      const img = new ImageData(16, 16);
      const rnd = U.rng(U.hashString(name) ^ 0x5EED);
      this._painters[name](img.data, rnd);
      if (name.startsWith("crack")) this._paintCrack(img.data, parseInt(name[5], 10), rnd);
      ctx.putImageData(img, (idx % this.COLS) * 16, Math.floor(idx / this.COLS) * 16);
      // average color for particles
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < 256; i++) {
        if (img.data[i * 4 + 3] > 128) { r += img.data[i * 4]; g += img.data[i * 4 + 1]; b += img.data[i * 4 + 2]; n++; }
      }
      this.avgColors[name] = n ? ((r / n) << 16 | (g / n) << 8 | (b / n)) : 0x888888;
    });
    return this;
  },

  _paintCrack(d, stage, rnd) {
    if (stage === 0) return;
    const lines = 2 + stage * 2;
    for (let k = 0; k < lines; k++) {
      let x = 2 + rnd() * 12, y = 2 + rnd() * 12;
      let ang = rnd() * Math.PI * 2;
      const len = 3 + stage + rnd() * 4;
      for (let s = 0; s < len; s++) {
        const xi = x | 0, yi = y | 0;
        if (xi >= 0 && xi < 16 && yi >= 0 && yi < 16) {
          const i = (yi * 16 + xi) * 4;
          d[i] = 20; d[i + 1] = 20; d[i + 2] = 20; d[i + 3] = 200;
        }
        ang += (rnd() - 0.5) * 1.2;
        x += Math.cos(ang); y += Math.sin(ang);
      }
    }
  },

  /* UV rect for a tile (with tiny inset to avoid edge bleeding) */
  uv(name) {
    const i = this.tiles[name];
    if (i === undefined) throw new Error("unknown tile " + name);
    const e = 0.02; // px inset
    const x0 = (i % this.COLS) * 16, y0 = Math.floor(i / this.COLS) * 16;
    return {
      u0: (x0 + e) / 256, v0: 1 - (y0 + 16 - e) / 256,
      u1: (x0 + 16 - e) / 256, v1: 1 - (y0 + e) / 256
    };
  },

  /* ================= item icons (32x32 dataURLs) ================= */
  _iconCanvas(draw) {
    const c = document.createElement("canvas");
    c.width = 32; c.height = 32;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    return c.toDataURL();
  },
  _px(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); },

  /* map a numeric item/tool id to the string key used by icon() */
  _itemKey(id) {
    switch (id) {
      case I.STICK: return "stick";
      case I.COAL: return "coal";
      case I.CHARCOAL: return "charcoal";
      case I.APPLE: return "apple";
      case I.RAW_BEEF: return "raw_beef";
      case I.COOKED_BEEF: return "cooked_beef";
      case I.RAW_PORK: return "raw_pork";
      case I.COOKED_PORK: return "cooked_pork";
      case I.IRON_INGOT: return "iron_ingot";
      case I.GOLD_INGOT: return "gold_ingot";
      case I.DIAMOND: return "diamond";
    }
    for (const t of TOOL_IDS) if (t.id === id) return t.mat + "_" + t.type;
    return "unknown_" + id;
  },

  icon(id) {
    if (typeof id === "number") {
      if (this.icons[id]) return this.icons[id];
      // blocks: draw their atlas tile scaled up to 32x32
      if (Blocks.isBlock(id)) {
        const d = Blocks.defs[id];
        const tile = d && d.tiles ? (d.tiles.side || d.tiles.top || d.tiles.front) : null;
        if (tile && this.tiles[tile] !== undefined && this.canvas) {
          const url = this._iconCanvas(ctx => {
            ctx.imageSmoothingEnabled = false;
            const i = this.tiles[tile];
            ctx.drawImage(this.canvas, (i % this.COLS) * 16, Math.floor(i / this.COLS) * 16, 16, 16, 0, 0, 32, 32);
          });
          this.icons[id] = url;
          return url;
        }
      }
      id = this._itemKey(id);
    }
    if (this.icons[id]) return this.icons[id];
    let url;
    const P = (ctx, x, y, w, h, c) => this._px(ctx, x, y, w, h, c);
    switch (id) {
      case "apple":
        url = this._iconCanvas(ctx => {
          P(ctx, 8, 10, 16, 16, "#d43"); P(ctx, 6, 12, 20, 12, "#d43");
          P(ctx, 10, 8, 12, 4, "#e65"); P(ctx, 12, 12, 4, 4, "#f9a");
          P(ctx, 15, 4, 2, 6, "#6b4"); P(ctx, 17, 4, 6, 3, "#4a3");
        }); break;
      case "stick":
        url = this._iconCanvas(ctx => {
          P(ctx, 8, 22, 4, 4, "#7a5a32"); P(ctx, 12, 18, 4, 4, "#8a6a3e");
          P(ctx, 16, 14, 4, 4, "#7a5a32"); P(ctx, 20, 10, 4, 4, "#8a6a3e");
          P(ctx, 22, 8, 4, 4, "#7a5a32");
        }); break;
      case "coal":
        url = this._iconCanvas(ctx => {
          P(ctx, 8, 10, 16, 14, "#2b2b2b"); P(ctx, 6, 14, 20, 8, "#2b2b2b");
          P(ctx, 10, 8, 8, 4, "#3a3a3a"); P(ctx, 12, 12, 4, 4, "#555");
        }); break;
      case "charcoal":
        url = this._iconCanvas(ctx => {
          P(ctx, 8, 10, 16, 14, "#1c1c1c"); P(ctx, 6, 14, 20, 8, "#1c1c1c");
          P(ctx, 12, 12, 4, 4, "#3c3c3c");
        }); break;
      case "iron_ingot":
        url = this._iconCanvas(ctx => {
          P(ctx, 6, 14, 20, 8, "#d8d8d8"); P(ctx, 8, 12, 16, 2, "#e8e8e8");
          P(ctx, 6, 20, 20, 2, "#a8a8a8"); P(ctx, 10, 13, 6, 2, "#fff");
        }); break;
      case "gold_ingot":
        url = this._iconCanvas(ctx => {
          P(ctx, 6, 14, 20, 8, "#f2c230"); P(ctx, 8, 12, 16, 2, "#ffe080");
          P(ctx, 6, 20, 20, 2, "#c09018"); P(ctx, 10, 13, 6, 2, "#fff2b0");
        }); break;
      case "diamond":
        url = this._iconCanvas(ctx => {
          P(ctx, 12, 6, 8, 4, "#7ff5ea"); P(ctx, 8, 10, 16, 6, "#4de8d8");
          P(ctx, 10, 16, 12, 4, "#3cd8c8"); P(ctx, 13, 20, 6, 3, "#2bc8b8");
          P(ctx, 12, 10, 4, 4, "#c8fffa");
        }); break;
      case "raw_beef":
        url = this._iconCanvas(ctx => {
          P(ctx, 7, 10, 18, 14, "#d05555"); P(ctx, 9, 8, 14, 4, "#e06a6a");
          P(ctx, 11, 13, 8, 3, "#f0a0a0"); P(ctx, 8, 20, 16, 2, "#b04040");
        }); break;
      case "cooked_beef":
        url = this._iconCanvas(ctx => {
          P(ctx, 7, 10, 18, 14, "#8a5a30"); P(ctx, 9, 8, 14, 4, "#9a6a3e");
          P(ctx, 11, 13, 8, 3, "#b58555"); P(ctx, 8, 20, 16, 2, "#6a4020");
        }); break;
      case "raw_pork":
        url = this._iconCanvas(ctx => {
          P(ctx, 7, 10, 18, 14, "#e8a0a0"); P(ctx, 9, 8, 14, 4, "#f0b8b8");
          P(ctx, 8, 18, 16, 4, "#f8d8d8"); P(ctx, 12, 12, 6, 3, "#c87878");
        }); break;
      case "cooked_pork":
        url = this._iconCanvas(ctx => {
          P(ctx, 7, 10, 18, 14, "#c08048"); P(ctx, 9, 8, 14, 4, "#d09058");
          P(ctx, 8, 18, 16, 4, "#e0b078"); P(ctx, 12, 12, 6, 3, "#905828");
        }); break;
      default: {
        // tools: mat_type
        const m = id.match(/^(wood|stone|iron|diamond)_(pickaxe|axe|sword|shovel)$/);
        if (m) {
          const colors = { wood: "#9b6f37", stone: "#8f8f8f", iron: "#d8d8d8", diamond: "#4ce8d8" };
          const head = colors[m[1]], type = m[2];
          url = this._iconCanvas(ctx => {
            // handle
            for (let i = 0; i < 10; i++) P(ctx, 6 + i * 2, 26 - i * 2, 4, 4, i % 2 ? "#6b4a26" : "#7a5a32");
            ctx.fillStyle = head;
            if (type === "pickaxe") {
              P(ctx, 14, 4, 14, 4, head); P(ctx, 12, 6, 4, 4, head); P(ctx, 26, 6, 4, 6, head);
              P(ctx, 18, 8, 6, 3, head);
            } else if (type === "axe") {
              P(ctx, 16, 4, 10, 10, head); P(ctx, 14, 6, 4, 8, head); P(ctx, 24, 6, 3, 6, head);
            } else if (type === "sword") {
              for (let i = 0; i < 8; i++) P(ctx, 12 + i * 2, 20 - i * 2, 4, 4, head);
              P(ctx, 8, 20, 8, 4, "#7a5a32"); P(ctx, 12, 24, 4, 4, "#5a3a16");
            } else { // shovel
              P(ctx, 18, 4, 8, 8, head); P(ctx, 16, 6, 4, 6, head); P(ctx, 24, 6, 4, 4, head);
            }
          });
        } else url = this._iconCanvas(ctx => { P(ctx, 4, 4, 24, 24, "#f0f"); });
      }
    }
    this.icons[id] = url;
    return url;
  },

  /* ================= HUD icons ================= */
  hudIcons: {},
  buildHudIcons() {
    const heartMap = [
      " XX XX ", "XXXXXXXX", "XXXXXXXX", "XXXXXXXX", "XXXXXXXX",
      ".XXXXXX", ".XXXXXX", "..XXXX.", "...XX..", "........"];
    const drawHeart = (fill, empty) => this._iconCanvas(ctx => {
      for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) {
        if (heartMap[y][x] !== "X") continue;
        let c;
        if (empty) c = "#3a3a3a";
        else if (fill === "half" && x >= 4) c = "#3a3a3a";
        else c = (x < 3 && y < 3) ? "#ff6a6a" : "#e02020";
        ctx.fillStyle = c; ctx.fillRect(x * 2, y * 2 + 2, 2, 2);
      }
    });
    this.hudIcons.heart_full = drawHeart("full");
    this.hudIcons.heart_half = drawHeart("half");
    this.hudIcons.heart_empty = drawHeart("empty");
    this.hudIcons.bubble = this._iconCanvas(ctx => {
      ctx.fillStyle = "#9fd8ff"; ctx.beginPath(); ctx.arc(8, 8, 6, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8f8ff"; ctx.fillRect(4, 4, 3, 3);
    });
    this.hudIcons.food_full = this._iconCanvas(ctx => {
      ctx.fillStyle = "#b5651d"; ctx.beginPath(); ctx.arc(9, 7, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#8a4a12"; ctx.beginPath(); ctx.arc(10, 8, 4, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8d8b0"; ctx.fillRect(4, 12, 8, 3); ctx.fillRect(3, 11, 3, 3);
    });
    this.hudIcons.food_half = this._iconCanvas(ctx => {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 8, 16); ctx.clip();
      ctx.drawImage(this._img(this.hudIcons.food_full), 0, 0); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(8, 0, 8, 16); ctx.clip();
      ctx.globalAlpha = 0.35; ctx.drawImage(this._img(this.hudIcons.food_full), 0, 0); ctx.restore();
    });
    this.hudIcons.food_empty = this._iconCanvas(ctx => {
      ctx.globalAlpha = 0.3; ctx.drawImage(this._img(this.hudIcons.food_full), 0, 0);
    });
  },
  _img(cache) { const i = new Image(); i.src = cache; return i; },

  /* ================= sky / misc textures ================= */
  sunTexture() {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, "#fff7c0"); g.addColorStop(0.8, "rgba(255,220,120,0.35)"); g.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    return c;
  },
  moonTexture() {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#e8e8d0"; ctx.beginPath(); ctx.arc(32, 32, 20, 0, 7); ctx.fill();
    ctx.fillStyle = "#c8c8b0";
    ctx.beginPath(); ctx.arc(26, 26, 5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(40, 36, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(30, 42, 3, 0, 7); ctx.fill();
    return c;
  },
  cloudTexture() {
    const S = 256, c = document.createElement("canvas"); c.width = c.height = S;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(S, S);
    const n = makeNoise2D(1234);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      // tileable-ish: blend noise with wrap
      const fx = x / S * 8, fy = y / S * 8;
      let v = fbm2(n, fx, fy, 4);
      const a = U.smoothstep(0.52, 0.62, v) * 235;
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  },
  dirtBackgroundDataURL() {
    // 64px tiled dirt for the title screen
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const ctx = c.getContext("2d");
    const rnd = U.rng(42);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = (rnd() - 0.5) * 36;
      ctx.fillStyle = `rgb(${134 + v | 0},${96 + v | 0},${67 + v | 0})`;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }
    return c.toDataURL();
  }
};