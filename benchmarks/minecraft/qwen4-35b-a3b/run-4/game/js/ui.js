/* ui.js — DOM HUD, menus, inventory & crafting screens. */
(function (root) {
  "use strict";

  const UI = {
    game: null,
    el: {},
    cursor: null,       // {id, count, dur} held by mouse in inventory
    invGrid: new Array(27).fill(null),   // player inventory slots 9..35 mapped to grid
    craftGrid: null,    // array of slots for crafting (4 or 9)
    craftSize: 0,
    debugVisible: false,
  };

  const $ = (id) => document.getElementById(id);

  UI.init = function (game) {
    UI.game = game;
    const el = UI.el;
    el.canvas = $("game");
    el.hud = $("hud");
    el.crosshair = $("crosshair");
    el.hotbar = $("hotbar");
    el.hearts = $("hearts");
    el.food = $("food");
    el.debug = $("debug");
    el.vignette = $("vignette");
    el.waterOverlay = $("water-overlay");
    el.toast = $("toast");
    el.menuMain = $("menu-main");
    el.menuPause = $("menu-pause");
    el.menuDeath = $("menu-death");
    el.overlayInv = $("overlay-inventory");
    el.overlayCraft = $("overlay-crafting");
    el.cursorItem = $("cursor-item");
    el.seedInput = $("seed-input");
    el.rdSelect = $("rd-select");
    el.musicToggle = $("music-toggle");
    el.sfxRange = $("sfx-range");
    el.autotest = $("autotest-status");

    // build hotbar slots
    el.hotbarSlots = [];
    for (let i = 0; i < 9; i++) {
      const slot = document.createElement("div");
      slot.className = "slot hotbar-slot";
      slot.innerHTML = '<img draggable="false"/><span class="count"></span>';
      slot.addEventListener("click", () => { game.player.selected = i; UI.renderHotbar(); AudioSys.click(); });
      el.hotbar.appendChild(slot);
      el.hotbarSlots.push(slot);
    }

    // hearts & food icons
    el.heartIcons = [];
    for (let i = 0; i < 10; i++) {
      const s = document.createElement("span");
      s.className = "heart";
      el.hearts.appendChild(s);
      el.heartIcons.push(s);
    }
    el.foodIcons = [];
    for (let i = 0; i < 10; i++) {
      const s = document.createElement("span");
      s.className = "food-icon";
      el.food.appendChild(s);
      el.foodIcons.push(s);
    }

    // inventory grids
    el.invGridEl = $("inv-grid");
    el.invGridSlots = [];
    for (let i = 0; i < 27; i++) {
      const slot = makeSlot(i, UI.onInvSlotClick);
      el.invGridEl.appendChild(slot);
      el.invGridSlots.push(slot);
    }
    el.invHotbarEl = $("inv-hotbar");
    el.invHotbarSlots = [];
    for (let i = 0; i < 9; i++) {
      const slot = makeSlot(27 + i, UI.onInvSlotClick); // 27..35 -> inventory 0..8 (hotbar)
      el.invHotbarEl.appendChild(slot);
      el.invHotbarSlots.push(slot);
    }
    UI.buildCraftGrid(2, $("craft-grid"), UI.onCraftSlotClick, $("craft-out"), UI.onCraftOutClick);
    UI.buildCraftGrid(3, $("craft3-grid"), UI.onCraft3SlotClick, $("craft3-out"), UI.onCraft3OutClick);

    // menu buttons
    $("btn-play").addEventListener("click", () => game.startFromMenu());
    $("btn-new").addEventListener("click", () => game.newWorld());
    $("btn-resume").addEventListener("click", () => game.resume());
    $("btn-save-quit").addEventListener("click", () => game.saveAndQuit());
    $("btn-respawn").addEventListener("click", () => game.respawnPlayer());
    $("btn-inv-close").addEventListener("click", () => game.closeOverlay());
    $("btn-craft-close").addEventListener("click", () => game.closeOverlay());

    el.rdSelect.value = String(game.settings.renderDistance);
    el.rdSelect.addEventListener("change", () => game.setRenderDistance(Number(el.rdSelect.value)));
    el.musicToggle.checked = game.settings.music;
    el.musicToggle.addEventListener("change", () => game.setMusic(el.musicToggle.checked));
    el.sfxRange.value = String(Math.round(game.settings.sfx * 100));
    el.sfxRange.addEventListener("input", () => game.setSfx(Number(el.sfxRange.value) / 100));

    // cursor follows mouse
    document.addEventListener("mousemove", (e) => {
      if (UI.cursor) {
        UI.el.cursorItem.style.left = e.clientX + "px";
        UI.el.cursorItem.style.top = e.clientY + "px";
      }
    });
    document.addEventListener("contextmenu", (e) => {
      if (UI.el.overlayInv.style.display !== "none" || UI.el.overlayCraft.style.display !== "none") e.preventDefault();
    });
  };

  function heartSVG(state) {
    // state: "full" | "half" | "empty"
    const path = "M8 14 C-2 7 1 1 8 5 C15 1 18 7 8 14 Z";
    if (state === "full") {
      return '<svg viewBox="0 0 16 16" width="16" height="16"><path d="' + path + '" fill="#d33" stroke="#400" stroke-width="1"/></svg>';
    }
    if (state === "half") {
      return '<svg viewBox="0 0 16 16" width="16" height="16">' +
        '<defs><clipPath id="hc"><rect x="0" y="0" width="8" height="16"/></clipPath></defs>' +
        '<path d="' + path + '" fill="#311" stroke="#400" stroke-width="1"/>' +
        '<path d="' + path + '" fill="#d33" stroke="#400" stroke-width="1" clip-path="url(#hc)"/></svg>';
    }
    return '<svg viewBox="0 0 16 16" width="16" height="16"><path d="' + path + '" fill="#311" stroke="#400" stroke-width="1"/></svg>';
  }

  function foodSVG(state) {
    if (state === "full") {
      return '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 10 C3 5 8 3 11 5 C14 7 13 12 9 13 C6 14 3 13 3 10 Z" fill="#b5651d" stroke="#5a3010"/><circle cx="12" cy="4" r="2" fill="#e8d8b0" stroke="#5a3010"/></svg>';
    }
    if (state === "half") {
      return '<svg viewBox="0 0 16 16" width="14" height="14">' +
        '<defs><clipPath id="fc"><rect x="0" y="0" width="7" height="16"/></clipPath></defs>' +
        '<path d="M3 10 C3 5 8 3 11 5 C14 7 13 12 9 13 C6 14 3 13 3 10 Z" fill="#3a2a18" stroke="#5a3010"/>' +
        '<path d="M3 10 C3 5 8 3 11 5 C14 7 13 12 9 13 C6 14 3 13 3 10 Z" fill="#b5651d" stroke="#5a3010" clip-path="url(#fc)"/></svg>';
    }
    return '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 10 C3 5 8 3 11 5 C14 7 13 12 9 13 C6 14 3 13 3 10 Z" fill="#3a2a18" stroke="#5a3010"/></svg>';
  }

  function makeSlot(index, onClick) {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.innerHTML = '<img draggable="false"/><span class="count"></span>';
    slot.addEventListener("click", (e) => onClick(index, e, false));
    slot.addEventListener("contextmenu", (e) => { e.preventDefault(); onClick(index, e, true); });
    return slot;
  }

  function setSlotVisual(slot, stack) {
    const img = slot.querySelector("img");
    const count = slot.querySelector(".count");
    if (stack) {
      img.src = TEX.tileURL(Blocks.iconTile(stack.id));
      img.style.display = "block";
      slot.title = Blocks.nameOf(stack.id) + (stack.dur !== undefined ? " (durability " + stack.dur + ")" : "");
      count.textContent = stack.count > 1 ? String(stack.count) : "";
    } else {
      img.style.display = "none";
      slot.title = "";
      count.textContent = "";
    }
  }

  // ---------- HUD ----------
  UI.renderHotbar = function () {
    const p = UI.game.player;
    for (let i = 0; i < 9; i++) {
      const slot = UI.el.hotbarSlots[i];
      setSlotVisual(slot, p.inventory[i]);
      slot.classList.toggle("selected", i === p.selected);
    }
  };

  UI.renderStats = function () {
    const p = UI.game.player;
    for (let i = 0; i < 10; i++) {
      const v = p.health - i * 2;
      UI.el.heartIcons[i].innerHTML = heartSVG(v >= 2 ? "full" : v >= 1 ? "half" : "empty");
    }
    for (let i = 0; i < 10; i++) {
      const v = p.food - i * 2;
      UI.el.foodIcons[i].innerHTML = foodSVG(v >= 2 ? "full" : v >= 1 ? "half" : "empty");
    }
  };

  UI.renderDebug = function (info) {
    UI.el.debug.style.display = UI.debugVisible ? "block" : "none";
    if (!UI.debugVisible) return;
    UI.el.debug.textContent = info;
  };

  UI.flashHurt = function () {
    const v = UI.el.vignette;
    v.style.opacity = "0.5";
    setTimeout(() => { v.style.opacity = "0"; }, 220);
  };

  UI.setWaterOverlay = function (on) {
    UI.el.waterOverlay.style.display = on ? "block" : "none";
  };

  UI.toast = function (msg) {
    const t = UI.el.toast;
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(UI._toastTimer);
    UI._toastTimer = setTimeout(() => { t.style.opacity = "0"; }, 1800);
  };

  // Move the player-inventory panel (and the 2x2 crafting area that travels
  // with it) between the inventory and crafting overlays.
  UI._moveInvPanel = function (toCrafting) {
    const panel = $("inv-panel");
    const craft2 = $("craft2-wrap");
    const target = toCrafting ? $("craft-inv-area") : $("inv-main-area");
    if (!panel || !target) return;
    if (panel.parentElement !== target) target.appendChild(panel);
    if (craft2 && panel.parentElement !== null && craft2.parentElement !== target) {
      target.appendChild(craft2);
    }
  };

  function showCraftArea(size) {
    const c2 = $("craft2-wrap"), o2 = $("craft-out");
    const c3 = $("craft3-grid"), o3 = $("craft3-out");
    if (c2) c2.style.display = size === 4 ? "flex" : "none";
    if (o2) o2.style.display = size === 4 ? "flex" : "none";
    if (c3) c3.style.display = size === 3 ? "grid" : "none";
    if (o3) o3.style.display = size === 3 ? "flex" : "none";
  }

  // ---------- screens ----------
  UI.showScreen = function (name) {
    const el = UI.el;
    el.menuMain.style.display = name === "menu" ? "flex" : "none";
    el.menuPause.style.display = name === "pause" ? "flex" : "none";
    el.menuDeath.style.display = name === "death" ? "flex" : "none";
    el.overlayInv.style.display = name === "inventory" ? "flex" : "none";
    el.overlayCraft.style.display = name === "crafting" ? "flex" : "none";
    el.hud.style.display = (name === "playing") ? "block" : "none";
    if (name === "playing") el.hud.style.display = "block";
  };

  // ---------- inventory ----------
  UI.openInventory = function () {
    UI.craftSize = 4;
    UI.craftGrid = new Array(4).fill(null);
    UI._moveInvPanel(false);
    showCraftArea(4);
    UI.renderInventory();
    UI.showScreen("inventory");
  };

  UI.openCrafting = function (size) {
    UI.craftSize = size;
    UI.craftGrid = new Array(size * size).fill(null);
    UI._moveInvPanel(true);
    showCraftArea(size);
    UI.renderCrafting();
    UI.renderInventory();
    UI.showScreen("crafting");
  };

  UI.onInvSlotClick = function (index, e, rightClick) {
    const p = UI.game.player;
    // index 0..26 -> inventory 9..35; hotbar 27..35 -> 0..8
    const invIndex = index < 27 ? index + 9 : index - 27;
    handleSlotClick(UI.game.player.inventory, invIndex, rightClick);
    UI.renderInventory();
    UI.renderHotbar();
    AudioSys.click();
  };

  function handleSlotClick(inv, invIndex, rightClick) {
    const stack = inv[invIndex];
    if (rightClick) {
      if (UI.cursor) {
        if (!stack) {
          inv[invIndex] = { id: UI.cursor.id, count: 1, dur: UI.cursor.dur };
          UI.cursor.count--;
          if (UI.cursor.count <= 0) UI.cursor = null;
        } else if (stack.id === UI.cursor.id) {
          const max = stackSizeOf(stack.id);
          if (stack.count < max) { stack.count++; UI.cursor.count--; if (UI.cursor.count <= 0) UI.cursor = null; }
        }
      } else if (stack) {
        const take = Math.ceil(stack.count / 2);
        UI.cursor = { id: stack.id, count: take, dur: stack.dur };
        stack.count -= take;
        if (stack.count <= 0) inv[invIndex] = null;
      }
    } else {
      if (UI.cursor) {
        if (!stack) {
          inv[invIndex] = UI.cursor;
          UI.cursor = null;
        } else if (stack.id === UI.cursor.id) {
          const max = stackSizeOf(stack.id);
          const add = Math.min(max - stack.count, UI.cursor.count);
          stack.count += add;
          UI.cursor.count -= add;
          if (UI.cursor.count <= 0) UI.cursor = null;
        } else {
          inv[invIndex] = UI.cursor;
          UI.cursor = stack;
        }
      } else if (stack) {
        UI.cursor = stack;
        inv[invIndex] = null;
      }
    }
  }

  function stackSizeOf(id) {
    return Blocks.isItem(id) && Blocks.ITEMS[id].tool ? 1 : 64;
  }

  UI.renderInventory = function () {
    const inv = UI.game.player.inventory;
    for (let i = 0; i < 27; i++) setSlotVisual(UI.el.invGridSlots[i], inv[i + 9]);
    for (let i = 0; i < 9; i++) setSlotVisual(UI.el.invHotbarSlots[i], inv[i]);
    UI.renderCursor();
    UI.renderCraftOutput();
  };

  UI.renderCursor = function () {
    const c = UI.el.cursorItem;
    if (UI.cursor) {
      c.style.display = "block";
      c.querySelector("img").src = TEX.tileURL(Blocks.iconTile(UI.cursor.id));
      c.querySelector(".count").textContent = UI.cursor.count > 1 ? String(UI.cursor.count) : "";
    } else {
      c.style.display = "none";
    }
  };

  // ---------- crafting ----------
  UI.buildCraftGrid = function (size, gridEl, slotClick, outEl, outClick) {
    gridEl.innerHTML = "";
    const slots = [];
    for (let i = 0; i < size * size; i++) {
      const slot = makeSlot(i, (index, e, right) => slotClick(index, e, right, size, gridEl, outEl));
      gridEl.appendChild(slot);
      slots.push(slot);
    }
    outEl.innerHTML = '<img draggable="false"/><span class="count"></span>';
    outEl.addEventListener("click", (e) => outClick(size, outEl));
    return slots;
  };

  UI.craftSlotsFor = function (size) {
    return size === 4 ? collectSlots($("craft-grid")) : UI.el.craft3Slots || (UI.el.craft3Slots = collectSlots($("craft3-grid")));
  };

  function collectSlots(gridEl) {
    return Array.from(gridEl.children);
  }

  UI.onCraftSlotClick = function (index, e, right, size, gridEl, outEl) {
    craftSlotClick(index, right, 2, outEl);
  };
  UI.onCraft3SlotClick = function (index, e, right, size, gridEl, outEl) {
    craftSlotClick(index, right, 3, outEl);
  };

  function craftSlotClick(index, right, size, outEl) {
    if (!UI.craftGrid) return;
    const stack = UI.craftGrid[index];
    if (right) {
      if (UI.cursor) {
        if (!stack) {
          UI.craftGrid[index] = { id: UI.cursor.id, count: 1, dur: UI.cursor.dur };
          UI.cursor.count--;
          if (UI.cursor.count <= 0) UI.cursor = null;
        } else if (stack.id === UI.cursor.id && stack.count < stackSizeOf(stack.id)) {
          stack.count++; UI.cursor.count--;
          if (UI.cursor.count <= 0) UI.cursor = null;
        }
      } else if (stack) {
        const take = Math.ceil(stack.count / 2);
        UI.cursor = { id: stack.id, count: take, dur: stack.dur };
        stack.count -= take;
        if (stack.count <= 0) UI.craftGrid[index] = null;
      }
    } else {
      if (UI.cursor) {
        if (!stack) { UI.craftGrid[index] = UI.cursor; UI.cursor = null; }
        else if (stack.id === UI.cursor.id) {
          const add = Math.min(stackSizeOf(stack.id) - stack.count, UI.cursor.count);
          stack.count += add; UI.cursor.count -= add;
          if (UI.cursor.count <= 0) UI.cursor = null;
        } else { UI.craftGrid[index] = UI.cursor; UI.cursor = stack; }
      } else if (stack) { UI.cursor = stack; UI.craftGrid[index] = null; }
    }
    UI.renderCrafting();
    AudioSys.click();
  }

  UI.craftMatch = function () {
    if (!UI.craftGrid) return null;
    // craftSize is a mode marker: 4 = 2x2 grid, 3 = 3x3 grid
    const dim = UI.craftSize === 4 ? 2 : UI.craftSize;
    const grid = [];
    for (let y = 0; y < dim; y++) {
      const row = [];
      for (let x = 0; x < dim; x++) {
        const s = UI.craftGrid[y * dim + x];
        row.push(s ? s.id : null);
      }
      grid.push(row);
    }
    return Blocks.matchRecipe(grid);
  };

  UI.renderCraftOutput = function () {
    const outEl = UI.craftSize === 4 ? $("craft-out") : $("craft3-out");
    const match = UI.craftMatch();
    const img = outEl.querySelector("img");
    const count = outEl.querySelector(".count");
    if (match) {
      img.src = TEX.tileURL(Blocks.iconTile(match.recipe.out));
      img.style.display = "block";
      count.textContent = match.recipe.outCount > 1 ? String(match.recipe.outCount) : "";
      outEl.title = Blocks.nameOf(match.recipe.out);
    } else {
      img.style.display = "none";
      count.textContent = "";
      outEl.title = "";
    }
  };

  UI.onCraftOutClick = function (size, outEl) {
    craftTakeOutput(size);
  };
  UI.onCraft3OutClick = function (size, outEl) {
    craftTakeOutput(size);
  };

  function craftTakeOutput(size) {
    const match = UI.craftMatch();
    if (!match) return;
    const p = UI.game.player;
    // consume one of each used item
    for (const [id, n] of match.used) {
      for (let k = 0; k < n; k++) {
        for (let i = 0; i < UI.craftGrid.length; i++) {
          const s = UI.craftGrid[i];
          if (s && s.id === id) {
            s.count--;
            if (s.count <= 0) UI.craftGrid[i] = null;
            break;
          }
        }
      }
    }
    const out = { id: match.recipe.out, count: match.recipe.outCount };
    if (Blocks.isItem(match.recipe.out) && Blocks.ITEMS[match.recipe.out].tool) {
      out.dur = Blocks.ITEMS[match.recipe.out].tool.durability;
    }
    if (UI.cursor) {
      if (UI.cursor.id === out.id && UI.cursor.count + out.count <= stackSizeOf(out.id)) {
        UI.cursor.count += out.count;
      } else {
        // swap: put cursor back into grid? simplest: drop into inventory
        if (!p.addItem(UI.cursor.id, UI.cursor.count)) {
          UI.game.entities.spawnDrop(UI.cursor.id, UI.cursor.count, p.pos.x, p.pos.y + 1, p.pos.z);
        }
        UI.cursor = out;
      }
    } else {
      if (!p.addItem(out.id, out.count)) {
        UI.game.entities.spawnDrop(out.id, out.count, p.pos.x, p.pos.y + 1, p.pos.z);
      }
    }
    AudioSys.click();
    UI.renderCrafting();
  }

  UI.renderCrafting = function () {
    // 2x2 crafting uses its own 4 slots (#craft-grid); we store them in UI.craftGrid
    const gridEl = UI.craftSize === 4 ? $("craft-grid") : $("craft3-grid");
    const slotEls = collectSlots(gridEl);
    for (let i = 0; i < UI.craftGrid.length; i++) {
      setSlotVisual(slotEls[i], UI.craftGrid[i]);
    }
    UI.renderCursor();
    UI.renderCraftOutput();
  };

  // when closing a crafting screen, return grid items to inventory
  UI.returnCraftGrid = function () {
    if (!UI.craftGrid) return;
    const p = UI.game.player;
    for (const s of UI.craftGrid) {
      if (!s) continue;
      if (!p.addItem(s.id, s.count)) {
        UI.game.entities.spawnDrop(s.id, s.count, p.pos.x, p.pos.y + 1, p.pos.z);
      }
    }
    UI.craftGrid = null;
    if (UI.cursor) {
      if (!p.addItem(UI.cursor.id, UI.cursor.count)) {
        UI.game.entities.spawnDrop(UI.cursor.id, UI.cursor.count, p.pos.x, p.pos.y + 1, p.pos.z);
      }
      UI.cursor = null;
    }
  };

  root.UI = UI;
})(typeof window !== "undefined" ? window : globalThis);