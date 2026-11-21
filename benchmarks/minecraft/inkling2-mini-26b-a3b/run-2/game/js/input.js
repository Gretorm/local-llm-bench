// ------------------------------------------------------------------
// Keyboard, mouse and touch input. Keyboard + mouse are the primary
// path on desktop; touch controls render minimal joysticks.
// ------------------------------------------------------------------
const Input = (() => {
  const keys = {};
  const mouse = { left: false, right: false, middle: false, wheel: 0 };
  let yaw = 0, pitch = 0;
  let locked = false;

  const touchTouches = new Map(); // id -> { type:'move', startX, startY, dx, dy }
  let touchMove = { x: 0, y: 0 };   // joystick vector (normalized -1..1)
  let touchLook = { dx: 0, dy: 0 }; // accumulated look delta (px)
  let touchBreak = false;
  let touchPlace = false;

  function init(canvas) {
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.code.startsWith('Digit')) {
        const n = parseInt(e.code.slice(5), 10);
        if (n >= 1 && n <= 9) {
          const ev = new CustomEvent('hotbar', { detail: n - 1 });
          window.dispatchEvent(ev);
        }
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    window.addEventListener('wheel', (e) => {
      mouse.wheel += e.deltaY;
    }, { passive: true });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) mouse.left = true;
      if (e.button === 1) mouse.middle = true;
      if (e.button === 2) mouse.right = true;
      e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouse.left = false;
      if (e.button === 1) mouse.middle = false;
      if (e.button === 2) mouse.right = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('mousemove', (e) => {
      if (locked) {
        yaw -= e.movementX * 0.0024;
        pitch -= e.movementY * 0.0024;
        const lim = Math.PI / 2 - 0.01;
        pitch = Math.max(-lim, Math.min(lim, pitch));
      }
    });
  }

  // ---- touch controls ----
  function initTouch(container, canvas) {
    const moveZone = container.querySelector('#touch-move');
    const lookZone = container.querySelector('#touch-look');
    if (!moveZone || !lookZone) return;

    function handleTouchStart(e, type) {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (type === 'move' && touchTouches.get(t.identifier)?.type !== 'move') {
          touchTouches.set(t.identifier, { type: 'move', startX: t.clientX, startY: t.clientY });
          // move joystick visual
          const stick = moveZone.querySelector('.knob');
          if (stick) stick.style.transform = `translate(0px, 0px)`;
        } else if (type === 'look') {
          touchTouches.set(t.identifier, { type: 'look', startX: t.clientX, startY: t.clientY });
        }
      }
    }
    function handleTouchMove(e, type) {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const rec = touchTouches.get(t.identifier);
        if (!rec) continue;
        if (rec.type === 'move') {
          const dx = t.clientX - rec.startX;
          const dy = t.clientY - rec.startY;
          const max = 48;
          const len = Math.sqrt(dx * dx + dy * dy);
          const clamped = Math.min(max, len);
          const nx = len > 0 ? dx / len : 0, ny = len > 0 ? dy / len : 0;
          touchMove.x = (nx * clamped) / max;
          touchMove.y = (ny * clamped) / max;
          const stick = moveZone.querySelector('.knob');
          if (stick) stick.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
        } else if (rec.type === 'look') {
          touchLook.dx += t.clientX - rec.startX;
          touchLook.dy += t.clientY - rec.startY;
          touchTouches.set(t.identifier, { type: 'look', startX: t.clientX, startY: t.clientY });
        }
      }
    }
    function handleTouchEnd(e) {
      for (const t of e.changedTouches) {
        const rec = touchTouches.get(t.identifier);
        if (rec && rec.type === 'move') {
          touchMove.x = 0; touchMove.y = 0;
          const stick = moveZone.querySelector('.knob');
          if (stick) stick.style.transform = 'translate(0px, 0px)';
        }
        touchTouches.delete(t.identifier);
      }
      if (touchTouches.size === 0) {
        touchMove.x = 0; touchMove.y = 0;
      }
    }

    moveZone.addEventListener('touchstart', (e) => handleTouchStart(e, 'move'), { passive: false });
    moveZone.addEventListener('touchmove', (e) => handleTouchMove(e, 'move'), { passive: false });
    moveZone.addEventListener('touchend', handleTouchEnd, { passive: false });
    moveZone.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    lookZone.addEventListener('touchstart', (e) => handleTouchStart(e, 'look'), { passive: false });
    lookZone.addEventListener('touchmove', (e) => handleTouchMove(e, 'look'), { passive: false });
    lookZone.addEventListener('touchend', handleTouchEnd, { passive: false });
    lookZone.addEventListener('touchcancel', handleTouchEnd, { passive: false });
  }

  function setLocked(v) { locked = v; }
  function isLocked() { return locked; }

  function getKeys() { return keys; }
  function getMouse() { return mouse; }
  function getLookDelta() {
    const dx = touchLook.dx, dy = touchLook.dy;
    touchLook.dx = 0; touchLook.dy = 0;
    return { dx, dy };
  }
  function getYaw() { return yaw; }
  function setYawPitch(y, p) { }
  function consumeWheel() { const w = mouse.wheel; mouse.wheel = 0; return w; }
  function getTouchMove() { return touchMove; }
  function getTouchLook() { return touchLook; }
  function setTouchLook(dx, dy) {
    touchLook.dx += dx; touchLook.dy += dy;
  }
  function setTouchBreak(v) { touchBreak = v; }
  function isTouchBreak() { return touchBreak; }
  function setTouchPlace(v) { touchPlace = v; }
  function isTouchPlace() { return touchPlace; }

  function initVirtualButtons(container) {
    const breakBtn = container.querySelector('#touch-break');
    const placeBtn = container.querySelector('#touch-place');
    const jumpBtn = container.querySelector('#touch-jump');
    const flyBtn = container.querySelector('#touch-fly');
    if (breakBtn) {
      breakBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setTouchBreak(true); }, { passive: false });
      breakBtn.addEventListener('touchend', (e) => { e.preventDefault(); setTouchBreak(false); }, { passive: false });
      breakBtn.addEventListener('touchcancel', (e) => { e.preventDefault(); setTouchBreak(false); }, { passive: false });
    }
    if (placeBtn) {
      placeBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setTouchPlace(true); }, { passive: false });
      placeBtn.addEventListener('touchend', (e) => { e.preventDefault(); setTouchPlace(false); }, { passive: false });
      placeBtn.addEventListener('touchcancel', (e) => { e.preventDefault(); setTouchPlace(false); }, { passive: false });
    }
    if (jumpBtn) {
      jumpBtn.addEventListener('touchstart', (e) => { e.preventDefault(); keys['Space'] = true; }, { passive: false });
      jumpBtn.addEventListener('touchend', (e) => { e.preventDefault(); keys['Space'] = false; }, { passive: false });
      jumpBtn.addEventListener('touchcancel', (e) => { e.preventDefault(); keys['Space'] = false; }, { passive: false });
    }
    if (flyBtn) {
      flyBtn.addEventListener('touchstart', (e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('toggle-fly')); }, { passive: false });
    }
  }

  return {
    init, initTouch, initVirtualButtons, setLocked, isLocked,
    getKeys, getMouse, getYaw, getPitch: () => pitch,
    setYaw: (y) => { yaw = y; }, setPitch: (p) => { pitch = p; },
    consumeWheel, getTouchMove, getTouchLook, setTouchLook, getLookDelta,
    setTouchBreak, isTouchBreak, setTouchPlace, isTouchPlace,
  };
})();
