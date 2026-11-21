// HUD: crosshair, hearts, hotbar, overlays.
export function initHud(icons) {
  const $ = (sel) => document.querySelector(sel);
  const hotbarEl = $('#hotbar');
  const heartsEl = $('#hearts');
  const hintEl = $('#hint');
  const startEl = $('#start-overlay');
  const deathEl = $('#death-overlay');
  const vignetteEl = $('#vignette');
  const fpsEl = $('#fps-counter');

  const slots = [];
  const keys = Object.keys(icons);
  for (let i = 0; i < keys.length; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot' + (i === 0 ? ' selected' : '');
    slot.innerHTML = `<img src="${icons[keys[i]]}" alt="${keys[i]}" draggable="false"><span class="slot-key">${i + 1}</span>`;
    hotbarEl.appendChild(slot);
    slots.push(slot);
  }

  // build hearts (10 hearts = 20 halves)
  const heartEls = [];
  for (let i = 0; i < 10; i++) {
    const h = document.createElement('span');
    h.className = 'heart';
    h.innerHTML = '<svg viewBox="0 0 16 16" width="100%" height="100%"><path d="M8 14.3C2.8 10.9.5 7.8.5 4.9.5 2.7 2.3 1 4.5 1c1.9 0 3.1 1.1 3.5 2.2C8.4 2.1 9.6 1 11.5 1 13.7 1 15.5 2.7 15.5 4.9c0 2.9-2.3 6-7.5 9.4z" fill="#e3352b" stroke="#000" stroke-width="1.4"/></svg>';
    heartsEl.appendChild(h);
    heartEls.push(h);
  }

  let selected = 0;
  function renderSelection() {
    slots.forEach((s, i) => s.classList.toggle('selected', i === selected));
  }

  return {
    keys,
    setSelected(i) {
      selected = i;
      renderSelection();
    },
    selectedIndex() { return selected; },
    showStart() { startEl.style.display = 'flex'; },
    hideStart() { startEl.style.display = 'none'; },
    showDeath() { deathEl.style.display = 'flex'; },
    hideDeath() { deathEl.style.display = 'none'; },
    setHearts(halves) {
      const h = Math.max(0, Math.min(20, halves));
      heartEls.forEach((el, i) => {
        const full = h >= (i * 2 + 2);
        const half = h === (i * 2 + 1);
        el.style.opacity = full ? '1' : (half ? '0.55' : '0.25');
        el.style.filter = full ? '' : 'grayscale(0.9) brightness(0.6)';
      });
    },
    setHint(text) { hintEl.textContent = text || ''; hintEl.style.display = text ? 'block' : 'none'; },
    flashDamage() {
      vignetteEl.style.opacity = '0.85';
      setTimeout(() => { vignetteEl.style.opacity = '0'; }, 130);
    },
    setFps(fps) { fpsEl.textContent = `${fps} FPS`; },
    components: { startEl, deathEl, vignetteEl },
  };
}
