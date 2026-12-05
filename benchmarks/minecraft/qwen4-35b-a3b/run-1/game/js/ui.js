// DOM-based UI: crosshair, hotbar, inventory, menus, health/air, debug overlay.

import { BLOCKS, placeableBlocks } from './blocks.js';
import { drawBlockIcon } from './textures.js';
import { audio } from './audio.js';

export class UI {
  constructor(player) {
    this.player = player;
    this.el = {
      crosshair: document.getElementById('crosshair'),
      hotbar: document.getElementById('hotbar'),
      hearts: document.getElementById('hearts'),
      bubbles: document.getElementById('bubbles'),
      debug: document.getElementById('debug'),
      inventory: document.getElementById('inventory'),
      inventoryGrid: document.getElementById('inventory-grid'),
      menu: document.getElementById('menu'),
      death: document.getElementById('death'),
      waterTint: document.getElementById('water-tint'),
      hurtFlash: document.getElementById('hurt-flash'),
    };
    this.slots = [];
    this.debugOn = false;
    this.buildHotbar();
    this.buildInventory();
  }

  buildHotbar() {
    const hb = this.el.hotbar;
    for (let i = 0; i < 9; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const cv = document.createElement('canvas');
      cv.width = 40; cv.height = 40;
      slot.appendChild(cv);
      hb.appendChild(slot);
      this.slots.push({ el: slot, cv });
    }
    this.renderHotbar();
  }

  renderHotbar() {
    for (let i = 0; i < 9; i++) {
      const s = this.slots[i];
      const id = this.player.hotbar[i];
      const ctx = s.cv.getContext('2d');
      ctx.clearRect(0, 0, 40, 40);
      if (id && BLOCKS[id]) {
        drawBlockIcon(ctx, 2, 4, 36, BLOCKS[id].top, BLOCKS[id].side);
      }
      s.el.classList.toggle('selected', i === this.player.hotbarSlot);
    }
  }

  buildInventory() {
    const grid = this.el.inventoryGrid;
    grid.innerHTML = '';
    for (const b of placeableBlocks()) {
      const item = document.createElement('div');
      item.className = 'inv-item';
      item.title = b.name;
      const cv = document.createElement('canvas');
      cv.width = 48; cv.height = 48;
      const ctx = cv.getContext('2d');
      drawBlockIcon(ctx, 2, 4, 44, b.top, b.side);
      item.appendChild(cv);
      const label = document.createElement('span');
      label.textContent = b.name;
      item.appendChild(label);
      item.addEventListener('click', () => {
        this.player.hotbar[this.player.hotbarSlot] = b.id;
        this.renderHotbar();
        audio.click();
        this.closeInventory();
      });
      grid.appendChild(item);
    }
  }

  toggleInventory() {
    const showing = this.el.inventory.classList.toggle('hidden') === false;
    if (showing) document.exitPointerLock();
    else this.requestLock();
  }

  closeInventory() {
    this.el.inventory.classList.add('hidden');
    this.requestLock();
  }

  requestLock() {
    const canvas = document.getElementById('game');
    if (canvas && this.onRequestLock) this.onRequestLock();
  }

  showMenu() {
    this.el.menu.classList.remove('hidden');
    document.exitPointerLock();
  }
  hideMenu() { this.el.menu.classList.add('hidden'); }

  showDeath() {
    this.el.death.classList.remove('hidden');
    document.exitPointerLock();
  }
  hideDeath() { this.el.death.classList.add('hidden'); }

  updateVitals(day, headInWater, underwater) {
    // hearts
    const hp = Math.ceil(this.player.health / 2);
    let heartsHtml = '';
    for (let i = 0; i < 10; i++) {
      heartsHtml += i < hp ? '♥' : '<span class="empty">♡</span>';
    }
    this.el.hearts.innerHTML = heartsHtml;
    // bubbles
    if (headInWater && this.player.air < 300) {
      const bubbles = Math.ceil(this.player.air / 30);
      let b = '';
      for (let i = 0; i < 10; i++) b += i < bubbles ? '•' : '';
      this.el.bubbles.textContent = b;
      this.el.bubbles.style.visibility = 'visible';
    } else {
      this.el.bubbles.style.visibility = 'hidden';
    }
    this.el.waterTint.style.opacity = underwater ? '0.45' : '0';
  }

  hurtFlash() {
    const f = this.el.hurtFlash;
    f.style.opacity = '0.5';
    setTimeout(() => { f.style.opacity = '0'; }, 150);
  }

  toggleDebug() {
    this.debugOn = !this.debugOn;
    this.el.debug.classList.toggle('hidden', !this.debugOn);
  }

  updateDebug(info) {
    if (!this.debugOn) return;
    this.el.debug.textContent = info;
  }
}