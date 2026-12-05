/* ============================================================
 * ui.js — all DOM/HUD code: hotbar, inventory, menus, hearts,
 * debug panel, loading screen and persistent options.
 * ============================================================ */
'use strict';

const $ = (id) => document.getElementById(id);

/* ---------- persistent options ---------- */
const Options = {
  data: {
    renderDistance: 5,   // chunks
    fov: 75,
    sensitivity: 100,    // percent
    sound: true,
    clouds: true,
  },

  load() {
    try {
      const raw = localStorage.getItem('webcraft-options');
      if (raw) Object.assign(this.data, JSON.parse(raw));
    } catch (e) { /* storage unavailable */ }
    AudioSys.setMuted(!this.data.sound);
  },

  save() {
    try { localStorage.setItem('webcraft-options', JSON.stringify(this.data)); }
    catch (e) { /* ignore */ }
  },
};

/* ---------- UI ---------- */
const UI = {
  hotbar: [
    BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.COBBLESTONE, BLOCK.PLANKS,
    BLOCK.OAK_LOG, BLOCK.GLASS, BLOCK.TORCH, BLOCK.GLOWSTONE,
  ],
  selectedSlot: 0,
  debugVisible: false,

  init() {
    this.buildHearts();
    this.buildAir();
    this.buildHotbar($('hotbar'), true);
    this.buildHotbar($('inventory-hotbar'), false);
    this.buildInventory();
    this.bindOptions();

    $('btn-respawn').addEventListener('click', () => { AudioSys.click(); Game.respawn(); });
    $('btn-play').addEventListener('click', () => { AudioSys.init(); AudioSys.click(); Game.startNewWorld(); });
    $('btn-continue').addEventListener('click', () => { AudioSys.init(); AudioSys.click(); Game.continueWorld(); });
    $('btn-resume').addEventListener('click', () => { AudioSys.click(); Game.togglePause(); });
    $('btn-save-quit').addEventListener('click', () => { AudioSys.click(); Game.saveAndQuit(); });
    $('btn-save-world').addEventListener('click', () => { AudioSys.click(); Game.saveWorld(); this.toast('World saved'); });
  },

  /* ---------- hearts & air ---------- */
  buildHearts() {
    const el = $('hearts');
    el.innerHTML = '';
    for (let i = 0; i < 10; i++) {
      const heart = document.createElement('div');
      heart.className = 'heart';
      const bg = document.createElement('span');
      bg.className = 'heart-bg'; bg.textContent = '♥';
      const fg = document.createElement('span');
      fg.className = 'heart-fg'; fg.textContent = '♥';
      heart.appendChild(bg); heart.appendChild(fg);
      el.appendChild(heart);
    }
  },

  updateHearts(hp) {
    const hearts = $('hearts').children;
    for (let i = 0; i < hearts.length; i++) {
      const v = hp - i * 2; // 2 hp per heart
      const fg = hearts[i].querySelector('.heart-fg');
      fg.style.width = v >= 2 ? '100%' : v >= 1 ? '50%' : '0%';
    }
  },

  buildAir() {
    const el = $('air-bubbles');
    el.innerHTML = '';
    for (let i = 0; i < 10; i++) {
      const b = document.createElement('div');
      b.className = 'bubble';
      el.appendChild(b);
    }
  },

  updateAir(air, underwater) {
    const el = $('air-bubbles');
    el.classList.toggle('hidden', !underwater || air >= 10);
    if (el.classList.contains('hidden')) return;
    const bubbles = el.children;
    const full = Math.ceil((air / 10) * 10);
    for (let i = 0; i < bubbles.length; i++) {
      bubbles[i].style.opacity = i < full ? '1' : '0.15';
    }
  },

  /* ---------- hotbar ---------- */
  buildHotbar(container, interactive) {
    container.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.dataset.index = i;
      const icon = document.createElement('canvas');
      icon.className = 'slot-icon';
      slot.appendChild(icon);
      container.appendChild(slot);
      if (interactive) {
        slot.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          this.selectedSlot = i;
          this.renderHotbar();
          AudioSys.click();
        });
      } else {
        slot.addEventListener('click', () => {
          this.selectedSlot = i;
          this.renderHotbar();
          AudioSys.click();
        });
      }
    }
    this.renderHotbar();
  },

  renderHotbar() {
    for (const id of ['hotbar', 'inventory-hotbar']) {
      const container = $(id);
      if (!container) continue;
      const slots = container.children;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        slot.classList.toggle('selected', i === this.selectedSlot);
        const icon = slot.querySelector('canvas');
        const blockId = this.hotbar[i];
        if (blockId) drawBlockIcon(icon, blockId, 40);
        else icon.getContext('2d').clearRect(0, 0, icon.width, icon.height);
      }
    }
  },

  /* ---------- creative inventory ---------- */
  buildInventory() {
    const grid = $('inventory-grid');
    grid.innerHTML = '';
    for (const blockId of INVENTORY_BLOCKS) {
      const cell = document.createElement('div');
      cell.className = 'inv-cell';
      cell.title = BLOCKS[blockId].name;
      const icon = document.createElement('canvas');
      icon.width = 40; icon.height = 40;
      drawBlockIcon(icon, blockId, 40);
      const label = document.createElement('span');
      label.textContent = BLOCKS[blockId].name;
      cell.appendChild(icon);
      cell.appendChild(label);
      cell.addEventListener('click', () => {
        this.hotbar[this.selectedSlot] = blockId;
        this.renderHotbar();
        AudioSys.click();
      });
      grid.appendChild(cell);
    }
  },

  /* ---------- options panel ---------- */
  bindOptions() {
    const d = this.data = Options.data;
    const rd = $('opt-render-distance'), fov = $('opt-fov'), sens = $('opt-sensitivity');
    const sound = $('opt-sound'), clouds = $('opt-clouds');
    rd.value = d.renderDistance; $('opt-render-distance-val').textContent = d.renderDistance;
    fov.value = d.fov; $('opt-fov-val').textContent = d.fov;
    sens.value = d.sensitivity; $('opt-sensitivity-val').textContent = d.sensitivity;
    sound.checked = d.sound; clouds.checked = d.clouds;

    rd.addEventListener('input', () => {
      d.renderDistance = +rd.value;
      $('opt-render-distance-val').textContent = rd.value;
      Options.save();
    });
    fov.addEventListener('input', () => {
      d.fov = +fov.value;
      $('opt-fov-val').textContent = fov.value;
      Options.save();
      if (Game.camera) Game.applyOptions();
    });
    sens.addEventListener('input', () => {
      d.sensitivity = +sens.value;
      $('opt-sensitivity-val').textContent = sens.value;
      Options.save();
    });
    sound.addEventListener('change', () => {
      d.sound = sound.checked;
      AudioSys.setMuted(!d.sound);
      Options.save();
    });
    clouds.addEventListener('change', () => {
      d.clouds = clouds.checked;
      Options.save();
      if (Game.cloudMesh) Game.cloudMesh.visible = d.clouds;
    });
  },

  /* ---------- screens ---------- */
  /* Show exactly one overlay screen (or null for none). The HUD is
   * visible whenever no full-screen menu is up. */
  showScreen(id) {
    const screens = ['title-screen', 'loading-screen', 'pause-screen', 'inventory-screen', 'death-screen'];
    for (const s of screens) $(s).classList.toggle('hidden', s !== id);
    const fullscreen = id === 'title-screen' || id === 'loading-screen';
    $('hud').classList.toggle('hidden', fullscreen);
  },

  hideScreens() {
    for (const s of ['title-screen', 'loading-screen', 'pause-screen', 'inventory-screen', 'death-screen']) {
      $(s).classList.add('hidden');
    }
    $('hud').classList.remove('hidden');
  },

  showTitle() {
    this.showScreen('title-screen');
    if (SaveSystem.hasSave()) $('btn-continue').classList.remove('hidden');
  },

  /* ---------- loading ---------- */
  setLoading(progress, text) {
    $('loading-fill').style.width = Math.round(progress * 100) + '%';
    if (text !== undefined) $('loading-text').textContent = text;
  },

  /* ---------- debug ---------- */
  setDebug(visible) {
    this.debugVisible = visible;
    $('debug-panel').classList.toggle('hidden', !visible);
  },

  setDebugText(html) {
    if (this.debugVisible) $('debug-panel').innerHTML = html;
  },

  /* ---------- effects ---------- */
  damageFlash() {
    const el = $('damage-flash');
    el.classList.remove('flash');
    // force reflow to restart the animation
    void el.offsetWidth;
    el.classList.add('flash');
  },

  waterTint(on) {
    $('water-tint').classList.toggle('on', on);
  },

  toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  },
};