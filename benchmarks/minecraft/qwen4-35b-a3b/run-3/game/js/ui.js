/* ============ ui.js : HUD, inventory / crafting / furnace screens ============ */
"use strict";

const UI = {
  cursor: null,          // stack under mouse
  containerType: null,   // null | "inventory" | "crafting" | "furnace" | "creative"
  grid: [],              // crafting grid slots (4 or 9)
  gridSize: 0,
  furnaceBE: null,       // block entity being viewed
  craftResult: null,
  dirty: true,
  settings: { render: 6, music: true, sfx: true, bob: true },
  el: {},

  init() {
    const $ = id => document.getElementById(id);
    this.el = {
      hud: $("hud"), hotbar: $("hotbar"), hearts: $("hearts"), hunger: $("hunger"), bubbles: $("bubbles"),
      debug: $("debug"), toast: $("toast"), crosshair: $("crosshair"),
      waterTint: $("water-tint"), damageFlash: $("damage-flash"),
      screenContainer: $("screen-container"), containerArea: $("container-area"), containerTitle: $("container-title"),
      cursorItem: $("cursor-item"), tooltip: $("tooltip")
    };
    // load settings
    try {
      const s = JSON.parse(localStorage.getItem("vc_settings") || "null");
      if (s) Object.assign(this.settings, s);
    } catch (e) { }
    World.renderDistance = this.settings.render;
    AudioSys.musicOn = this.settings.music;
    AudioSys.sfxOn = this.settings.sfx;

    // build hotbar
    this.el.hotbar.innerHTML = "";
    for (let i = 0; i < 9; i++) {
      const d = document.createElement("div");
      d.className = "slot";
      d.dataset.hb = i;
      this.el.hotbar.appendChild(d);
    }
    this.el.hotbar.addEventListener("mousedown", e => {
      const hb = e.target.closest("[data-hb]");
      if (!hb) return;
      e.preventDefault();
      // pick up / place with cursor from hotbar while container open? (hotbar shown in containers)
    });

    // container interactions (delegation)
    this.el.screenContainer.addEventListener("mousedown", e => {
      const slot = e.target.closest("[data-ref]");
      if (!slot) {
        // clicked outside: if holding cursor item over empty space, keep it (MC drops nothing)
        return;
      }
      e.preventDefault();
      this.slotClick(slot.dataset.ref, e.button === 2, e.shiftKey);
    });
    this.el.screenContainer.addEventListener("contextmenu", e => e.preventDefault());

    // creative grid
    document.addEventListener("mousemove", e => {
      if (this.cursor) {
        this.el.cursorItem.classList.remove("hidden");
        this.el.cursorItem.style.left = e.clientX + "px";
        this.el.cursorItem.style.top = e.clientY + "px";
      } else this.el.cursorItem.classList.add("hidden");
      // tooltip
      const slot = e.target.closest ? e.target.closest("[data-ref]") : null;
      if (slot && slot.dataset.ref) {
        const st = this.getStack(slot.dataset.ref);
        if (st) this.showTooltip(e.clientX, e.clientY, st);
        else this.hideTooltip();
      } else this.hideTooltip();
    });
    window.addEventListener("beforeunload", () => this.saveSettings());
  },

  saveSettings() {
    localStorage.setItem("vc_settings", JSON.stringify(this.settings));
  },

  showTooltip(x, y, stack) {
    const t = this.el.tooltip;
    let html = "<b>" + Blocks.nameOf(stack.id) + "</b>";
    const it = Blocks.items[stack.id];
    if (it && it.tool) {
      html += "<br>" + it.tool.damage + " attack damage";
      if (stack.dur !== undefined) html += "<br>Durability: " + stack.dur + "/" + it.tool.durability;
    }
    if (it && it.food) html += "<br>Restores " + it.food + " hunger";
    if (it && it.fuel) html += "<br>Fuel: burns " + it.fuel + "s";
    t.innerHTML = html;
    t.classList.remove("hidden");
    t.style.left = (x + 14) + "px";
    t.style.top = (y - 10) + "px";
  },
  hideTooltip() { this.el.tooltip.classList.add("hidden"); },

  /* ---------------- HUD ---------------- */
  markDirty() { this.dirty = true; },

  refreshHUD() {
    // hearts
    let hh = "";
    for (let i = 0; i < 10; i++) {
      const v = Player.health - i * 2;
      const icon = v >= 2 ? Tex.hudIcons.heart_full : (v >= 1 ? Tex.hudIcons.heart_half : Tex.hudIcons.heart_empty);
      hh += "<img src='" + icon + "'>";
    }
    this.el.hearts.innerHTML = hh;
    // hunger
    let hu = "";
    for (let i = 0; i < 10; i++) {
      const v = Player.hunger - i * 2;
      const icon = v >= 2 ? Tex.hudIcons.food_full : (v >= 1 ? Tex.hudIcons.food_half : Tex.hudIcons.food_empty);
      hu += "<img src='" + icon + "'>";
    }
    this.el.hunger.innerHTML = hu;
    // bubbles
    if (Player.air < 10 && Player.mode === "survival") {
      this.el.bubbles.classList.remove("hidden");
      let bu = "";
      const full = Math.ceil(Player.air);
      for (let i = 0; i < 10; i++) bu += i < full ? "<img src='" + Tex.hudIcons.bubble + "'>" : "";
      this.el.bubbles.innerHTML = bu;
    } else this.el.bubbles.classList.add("hidden");

    // hotbar
    const slots = this.el.hotbar.children;
    for (let i = 0; i < 9; i++) {
      const d = slots[i];
      d.className = "slot" + (i === Player.selected ? " selected" : "");
      const s = Player.inventory[i];
      d.innerHTML = this.stackHTML(s) + this.durHTML(i);
    }
    // water tint
    this.el.waterTint.style.display = Player.headInWater ? "block" : "none";
  },

  stackHTML(s) {
    if (!s) return "";
    let h = "<img class='icon' src='" + Tex.icon(s.id) + "'>";
    if (s.count > 1) h += "<span class='count'>" + s.count + "</span>";
    return h;
  },
  durHTML(slotIdx) {
    const r = Player.durabilityOf(slotIdx);
    if (r === null || r >= 1) return "";
    return "<div class='dur'><i style='width:" + (r * 100) + "%'></i></div>";
  },

  damageFlash() {
    const f = this.el.damageFlash;
    f.style.opacity = 1;
    setTimeout(() => f.style.opacity = 0, 120);
  },

  toastTimer: null,
  toast(msg) {
    const t = this.el.toast;
    t.textContent = msg;
    t.style.opacity = 1;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.style.opacity = 0, 2200);
  },

  /* ---------------- containers ---------------- */
  openContainer(type, furnaceBE) {
    this.containerType = type;
    this.furnaceBE = furnaceBE || null;
    this.gridSize = type === "crafting" ? 9 : 4;
    if (this.grid.length !== this.gridSize) this.grid = new Array(this.gridSize).fill(null);
    this.computeCraftResult();
    this.el.screenContainer.classList.remove("hidden");
    this.renderContainer();
    Game.input.pointerLocked = false;
    document.exitPointerLock && document.exitPointerLock();
  },

  closeContainer() {
    if (!this.containerType) return;
    // return grid items to player (drop if full)
    for (let i = 0; i < this.grid.length; i++) {
      const s = this.grid[i];
      if (s) {
        const left = Player.addItem(s.id, s.count);
        if (left > 0) {
          const p = Game.player.pos;
          Ents.spawnPickup(s.id, left, p.x, p.y + 1, p.z);
        }
        this.grid[i] = null;
      }
    }
    if (this.cursor) {
      // creative cursor items are deleted; survival items dropped
      const left = Player.addItem(this.cursor.id, this.cursor.count);
      if (left > 0) {
        const p = Game.player.pos;
        Ents.spawnPickup(this.cursor.id, left, p.x, p.y + 1, p.z);
      }
      this.cursor = null;
    }
    this.containerType = null;
    this.furnaceBE = null;
    this.el.screenContainer.classList.add("hidden");
    this.el.cursorItem.classList.add("hidden");
    this.hideTooltip();
    this.markDirty();
    if (Game.state === "game" && !Player.dead) Game.requestPointerLock();
  },

  /* slot refs */
  getStack(ref) {
    if (ref === "out") return this.craftResult;
    if (ref.startsWith("grid:")) return this.grid[parseInt(ref.slice(5))];
    if (ref.startsWith("inv:")) return Player.inventory[9 + parseInt(ref.slice(4))];
    if (ref.startsWith("hb:")) return Player.inventory[parseInt(ref.slice(3))];
    if (ref === "furn:in") return this.furnaceBE ? this.furnaceBE.input : null;
    if (ref === "furn:fuel") return this.furnaceBE ? this.furnaceBE.fuel : null;
    if (ref === "furn:out") return this.furnaceBE ? this.furnaceBE.output : null;
    if (ref.startsWith("cre:")) return this._creativeStack(parseInt(ref.slice(4)));
    return null;
  },
  setStack(ref, v) {
    if (ref === "out") return; // handled specially
    if (ref.startsWith("grid:")) { this.grid[parseInt(ref.slice(5))] = v; this.computeCraftResult(); return; }
    if (ref.startsWith("inv:")) { Player.inventory[9 + parseInt(ref.slice(4))] = v; return; }
    if (ref.startsWith("hb:")) { Player.inventory[parseInt(ref.slice(3))] = v; return; }
    if (!this.furnaceBE) return;
    if (ref === "furn:in") this.furnaceBE.input = v;
    if (ref === "furn:fuel") this.furnaceBE.fuel = v;
    if (ref === "furn:out") this.furnaceBE.output = v;
  },

  _creativeStack(id) {
    const it = Blocks.items[id];
    const st = { id, count: it && it.tool ? 1 : 64 };
    if (it && it.tool) st.dur = it.tool.durability;
    return st;
  },

  creativeItems() {
    const list = [];
    for (let id = 1; id < 100; id++) {
      if (id === B.AIR || id === B.WATER) continue;
      list.push(id);
    }
    list.push(I.STICK, I.COAL, I.CHARCOAL, I.APPLE, I.RAW_BEEF, I.COOKED_BEEF, I.RAW_PORK, I.COOKED_PORK, I.IRON_INGOT, I.GOLD_INGOT, I.DIAMOND);
    for (const t of TOOL_IDS) list.push(t.id);
    return list;
  },

  computeCraftResult() {
    this.craftResult = null;
    if (!this.gridSize) return;
    // Crafting.match expects plain ids (0 = empty), not stack objects
    const ids = this.grid.map(s => (s ? s.id : 0));
    const m = Crafting.match(ids, Math.sqrt(this.gridSize));
    if (m) this.craftResult = { id: m.out.id, count: m.out.count };
  },

  slotClick(ref, right, shift) {
    AudioSys.play("click");
    if (ref === "out") {
      if (!this.craftResult) return;
      const res = this.craftResult;
      if (Player.mode === "creative") {
        if (!this.cursor) this.cursor = { id: res.id, count: res.count };
        else if (this.cursor.id === res.id) this.cursor.count += res.count;
      } else {
        if (!this.cursor) this.cursor = { id: res.id, count: res.count };
        else if (this.cursor.id === res.id && this.cursor.count < Blocks.stackSize(res.id)) {
          this.cursor.count += res.count;
        } else return;
        // consume ingredients
        for (let i = 0; i < this.grid.length; i++) {
          const s = this.grid[i];
          if (s) { s.count--; if (s.count <= 0) this.grid[i] = null; }
        }
        this.computeCraftResult();
      }
      this.markDirty(); this.renderContainer();
      return;
    }
    if (ref.startsWith("cre:")) {
      const id = parseInt(ref.slice(4));
      if (right) {
        if (!this.cursor) this.cursor = this._creativeStack(id);
        else if (this.cursor.id === id && this.cursor.count < 64) this.cursor.count++;
      } else {
        this.cursor = this._creativeStack(id);
      }
      this.markDirty(); this.renderContainer();
      return;
    }

    const stack = this.getStack(ref);
    const maxS = stack ? Blocks.stackSize(stack.id) : 64;

    if (shift && stack) {
      // quick move to inventory
      const s = { ...stack };
      this.setStack(ref, null);
      const left = Player.addItem(s.id, s.count);
      if (left > 0) s.count = left; else s.count = 0;
      if (s.count > 0) { this.setStack(ref, s); }
      this.computeCraftResult();
      this.markDirty(); this.renderContainer();
      return;
    }

    if (!right) {
      if (!this.cursor) {
        if (stack) { this.cursor = stack; this.setStack(ref, null); }
      } else {
        if (!stack) { this.setStack(ref, this.cursor); this.cursor = null; }
        else if (stack.id === this.cursor.id && Blocks.stackSize(stack.id) > 1) {
          const add = Math.min(Blocks.stackSize(stack.id) - stack.count, this.cursor.count);
          stack.count += add; this.cursor.count -= add;
          if (this.cursor.count <= 0) this.cursor = null;
        } else {
          // swap
          const tmp = stack;
          this.setStack(ref, this.cursor);
          this.cursor = tmp;
        }
      }
    } else {
      if (!this.cursor) {
        if (stack && stack.count > 1 || (stack && Blocks.stackSize(stack.id) === 1 && false)) {
          const take = Math.ceil(stack.count / 2);
          this.cursor = { ...stack, count: take };
          stack.count -= take;
          if (stack.count <= 0) this.setStack(ref, null);
        } else if (stack) {
          this.cursor = stack; this.setStack(ref, null);
        }
      } else {
        if (!stack) {
          this.setStack(ref, { ...this.cursor, count: 1 });
          this.cursor.count--;
          if (this.cursor.count <= 0) this.cursor = null;
        } else if (stack.id === this.cursor.id && stack.count < Blocks.stackSize(stack.id)) {
          stack.count++; this.cursor.count--;
          if (this.cursor.count <= 0) this.cursor = null;
        }
      }
    }
    this.computeCraftResult();
    this.markDirty();
    this.renderContainer();
  },

  slotEl(ref, stack, extraClass) {
    const d = document.createElement("div");
    d.className = "slot" + (extraClass ? " " + extraClass : "");
    d.dataset.ref = ref;
    d.innerHTML = this.stackHTML(stack);
    return d;
  },

  renderContainer() {
    if (!this.containerType) return;
    const area = this.el.containerArea;
    area.innerHTML = "";
    const title = this.el.containerTitle;

    if (this.containerType === "creative") {
      title.textContent = "Creative Inventory";
      const grid = document.createElement("div");
      grid.id = "creative-grid";
      grid.className = "inv-grid";
      for (const id of this.creativeItems()) {
        grid.appendChild(this.slotEl("cre:" + id, { id, count: 1 }));
      }
      area.appendChild(grid);
      const hint = document.createElement("div");
      hint.className = "hint";
      hint.style.marginTop = "8px";
      hint.style.color = "#555";
      hint.textContent = "Click: take stack · Right-click: take one · Close to discard";
      area.appendChild(hint);
    }
    else if (this.containerType === "furnace") {
      title.textContent = "Furnace";
      const be = this.furnaceBE;
      const row = document.createElement("div");
      row.className = "craft-row";
      const col = document.createElement("div");
      col.style.display = "flex"; col.style.flexDirection = "column"; col.style.alignItems = "center";
      col.appendChild(this.slotEl("furn:in", be.input));
      const flame = document.createElement("div");
      flame.className = "flame";
      const ff = document.createElement("div");
      ff.className = "fill"; ff.id = "furnace-flame";
      const pct = be.burnMax > 0 ? be.burn / be.burnMax : 0;
      ff.style.height = (pct * 100) + "%";
      flame.appendChild(ff);
      col.appendChild(flame);
      col.appendChild(this.slotEl("furn:fuel", be.fuel));
      row.appendChild(col);
      const arrow = document.createElement("div");
      arrow.className = "arrow";
      const af = document.createElement("div");
      af.className = "fill"; af.id = "furnace-arrow";
      af.style.transform = "scaleX(" + (be.cook / Smelting.SMELT_TIME) + ")";
      arrow.appendChild(af);
      row.appendChild(arrow);
      row.appendChild(this.slotEl("furn:out", be.output));
      area.appendChild(row);

      // player inventory below, like Minecraft
      this.appendPlayerInventory(area);
    }
    else {
      // inventory or crafting table
      title.textContent = this.containerType === "crafting" ? "Crafting Table" : "Crafting";
      const row = document.createElement("div");
      row.className = "craft-row";
      const grid = document.createElement("div");
      grid.className = "grid";
      const n = this.gridSize === 9 ? 3 : 2;
      grid.style.gridTemplateColumns = "repeat(" + n + ", 44px)";
      for (let i = 0; i < this.gridSize; i++) grid.appendChild(this.slotEl("grid:" + i, this.grid[i]));
      row.appendChild(grid);
      const arrow = document.createElement("div");
      arrow.className = "arrow";
      row.appendChild(arrow);
      row.appendChild(this.slotEl("out", this.craftResult));
      area.appendChild(row);

      this.appendPlayerInventory(area);
    }

    // cursor item
    if (this.cursor) {
      this.el.cursorItem.innerHTML = this.stackHTML(this.cursor);
      this.el.cursorItem.classList.remove("hidden");
    } else this.el.cursorItem.classList.add("hidden");
  },

  /* player inventory + hotbar rows (shared by inventory / crafting / furnace screens) */
  appendPlayerInventory(area) {
    const inv = document.createElement("div");
    inv.className = "inv-grid";
    for (let i = 9; i < 36; i++) inv.appendChild(this.slotEl("inv:" + i, Player.inventory[i]));
    area.appendChild(inv);
    const sep = document.createElement("div"); sep.className = "sep"; area.appendChild(sep);
    const hb = document.createElement("div");
    hb.className = "inv-grid";
    for (let i = 0; i < 9; i++) {
      const el = this.slotEl("hb:" + i, Player.inventory[i]);
      if (i === Player.selected) el.classList.add("selected");
      hb.appendChild(el);
    }
    area.appendChild(hb);
  },

  updateFurnaceProgress() {
    if (this.containerType !== "furnace" || !this.furnaceBE) return;
    const be = this.furnaceBE;
    const f = document.getElementById("furnace-flame");
    const a = document.getElementById("furnace-arrow");
    if (f) f.style.height = (be.burnMax > 0 ? (be.burn / be.burnMax) * 100 : 0) + "%";
    if (a) a.style.transform = "scaleX(" + (be.cook / Smelting.SMELT_TIME) + ")";
  }
};