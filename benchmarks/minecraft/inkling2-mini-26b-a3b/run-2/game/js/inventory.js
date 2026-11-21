// ------------------------------------------------------------------
// Inventory: hotbar (9 slots) + full inventory grid.
// State persisted to localStorage. All icons drawn from the shared
// atlas so they match the in-game blocks exactly.
// ------------------------------------------------------------------
const Inventory = (function () {
  const SLOTS = 9;
  const SAVE_KEY = 'clustercraft_inv_v1';
  const PLACEABLE = HOTBAR_BLOCKS.slice(); // all placeable ids (16)

  let slots = PLACEABLE.slice(0, SLOTS);
  let selected = 0;
  let fullOpen = false;

  const hotbarEl = () => document.getElementById('hotbar');
  const gridEl = () => document.getElementById('inventory-grid');

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ slots: slots, selected: selected }));
    } catch (e) { /* ignore */ }
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.slots) && d.slots.length === SLOTS &&
          d.slots.every(id => PLACEABLE.includes(id))) {
        slots = d.slots.slice();
        selected = Math.max(0, Math.min(SLOTS - 1, d.selected | 0));
      }
    } catch (e) { /* ignore */ }
  }

  function blockName(id) {
    const def = BLOCK_DEFS.find(b => b.id === id);
    return def ? def.name : 'Unknown';
  }

  function renderHotbar() {
    const el = hotbarEl();
    if (!el) return;
    el.innerHTML = '';
    for (let i = 0; i < SLOTS; i++) {
      const id = slots[i];
      const slot = document.createElement('div');
      slot.className = 'slot' + (i === selected ? ' active' : '');
      slot.dataset.index = String(i);

      const cv = TextureFactory.getCellCanvas(id, 'top');
      if (cv) {
        cv.className = 'slot-icon';
        slot.appendChild(cv);
      }
      const key = document.createElement('span');
      key.className = 'slot-key';
      key.textContent = String(i + 1);
      slot.appendChild(key);

      slot.addEventListener('click', () => { selectSlot(i); });
      el.appendChild(slot);
    }
  }

  function renderGrid() {
    const el = gridEl();
    if (!el) return;
    el.innerHTML = '';
    PLACEABLE.forEach(id => {
      const cell = document.createElement('button');
      cell.className = 'inventory-cell';
      cell.title = blockName(id);
      const cv = TextureFactory.getCellCanvas(id, 'top');
      if (cv) {
        cv.className = 'inventory-icon';
        cell.appendChild(cv);
      }
      const label = document.createElement('span');
      label.className = 'inventory-label';
      label.textContent = blockName(id);
      cell.appendChild(label);
      cell.addEventListener('click', () => { setSelectedBlock(id); });
      el.appendChild(cell);
    });
  }

  function selectSlot(i) {
    if (i < 0 || i >= SLOTS) return;
    if (i === selected) return;
    selected = i;
    save();
    renderHotbar();
    AudioSys.playClick && AudioSys.playClick();
  }

  function setSelectedBlock(id) {
    if (!PLACEABLE.includes(id)) return;
    slots[selected] = id;
    save();
    renderHotbar();
    renderGrid();
    AudioSys.playToggle && AudioSys.playToggle();
  }

  function selectSlotByIndex(i) {
    selectSlot(i);
  }

  function getSelectedBlock() {
    return slots[selected];
  }

  function getSelectedSlot() {
    return selected;
  }

  function isFullOpen() {
    return fullOpen;
  }

  function setFullOpen(open) {
    fullOpen = open;
    const el = document.getElementById('inventory-overlay');
    if (el) el.classList.toggle('open', open);
    if (open) renderGrid();
  }

  function toggleFullOpen() {
    setFullOpen(!fullOpen);
  }

  load();

  return {
    renderHotbar,
    renderGrid,
    selectSlot,
    selectSlotByIndex,
    getSelectedBlock,
    getSelectedSlot,
    isFullOpen,
    setFullOpen,
    toggleFullOpen,
    setSelectedBlock,
    blockName,
  };
})();
