# VoxelCraft

A Minecraft-**inspired** voxel sandbox that runs entirely in a web browser.
No installation, no server, no build step — every texture, sound and piece of terrain is generated in code at runtime. No original Minecraft assets are used, and this is not affiliated with, endorsed by or licensed from Mojang Studios or Microsoft.

> This is a tribute-style sandbox built from scratch. It is not affiliated with or endorsed by Mojang or Microsoft, and it ships no original game assets or code.

---

## Quick start

**Windows (recommended).** Double-click `Launch.bat`.

It starts a tiny local web server on port 8000 (via Python 3 on your PATH) and opens the game in your default browser. Requires Python 3 (https://www.python.org/downloads/) on PATH.

**Any platform / other modes.** Serve this folder with any static file server, e.g.

```
python -m http.server 8000
```

then open http://localhost:8000/

**Sharing.** The game is a static site — drop the folder on any static host (GitHub Pages, Netlify, Cloudflare Pages, …) and share the resulting URL. Nothing to install on the player's side; a modern desktop browser is all that's needed.

### Requirements

- Windows 11 (or any desktop) with a modern browser (Chrome/Edge/Firefox).
- Python 3 on PATH **only** for the provided launcher / helper (not needed if you host it elsewhere).

---

## Playing

| Key | Action |
| --- | --- |
| `W A S D` / arrows | Move |
| `Mouse` | Look |
| `Space` | Jump |
| `Shift` | Sprint |
| `Left click` | Place block |
| `Right click` | Break block |
| `1`–`9` or mouse wheel | Select hotbar slot |
| `F` | Fullscreen |
| `M` | Mute / unmute |
| `R` | Respawn after death |

HUD: hearts (left), hotbar (center bottom), FPS (top right), a green highlight box on the block you're looking at.

### What's in the world

- Infinite-ish procedurally generated world (random seed each page load — refresh for a new world)
- Day/night cycle (~10 minutes), sun/moon sky shader, stars at night, drifting clouds
- Ocean at y = 28; grass/dirt/stone/cobble/gravel/sand terrain; trees (log + leaves); flowers; glass; snow caps
- Ore veins (coal, iron, gold); bedrock floor (unbreakable)
- Hearts + regen, fall damage, void death, respawn screen, low-hp heartbeat vignette
- Water swimming
- Placed blocks: click-to-place, hold-to-break with per-block animations
- Procedural sound effects (hit, place, break, swim, hurt, hurt at high damage)

---

## Choices & why

- **Vanilla JS + three.js (ES modules), zero build step.** No bundler, no `npm install` needed at runtime. The `three.module.js` + `three.core.js` files are vendored in `vendor/` (three v0.187.0) so the game runs from any static host as-is. `package.json` only declares the dependency for reference — nothing needs to be compiled or installed to play.
- **All assets generated at runtime** (procedural texture atlas, hotbar icons, sounds via WebAudio). Result: no original-game assets, no copyrighted content, no asset pipeline.
- **Per-chunk storage (16×128×16) with face-culled meshing**, a radius-4 render set with hysteresis, and simple `Uint8Array` block storage. Fast and small; no need for a complex world-management system at this scale.
- **Analytic capsule collision + simple physics** (gravity, jump, sprint, swim, fall damage) instead of a rigid-body engine. Everything is hand-rolled, ~transparent, and dependency-free.
- **Day/night cycle + sky shader** injected as three.js uniforms — cheap and looks right.
- **No persistence, no networking.** World regenerates every page load (random seed from `Date.now()`). This is a deliberate scope cut: a fresh game every visit, nothing to keep in sync.

---

## Verification

The game was verified in a headless browser (Playwright + Chromium) via the fallback game-runner mode (works without pointer-lock support):

- Start overlay renders (logo, title, controls, disclaimer, PLAY button); game starts on Play
- Movement (WASD), jump, sprint
- Placement (block appears in the world + highlight box) and breaking (hole dug, walls/bottom render)
- Fall damage (y ≈ 54 → 43, hearts 20 → 5, low-hp vignette appears) and regen (hearts 5 → 11, vignette removed)
- Void death (hearts 0 → death overlay after 350 ms) and respawn (hearts 20, low-hp cleared, fresh attempt)
- Day scene (sky, clouds, trees, hotbar, hearts, FPS), night scene (stars visible), dusk/twilight
- FPS counter and hotbar icons render; no console errors beyond the expected pointer-lock warning

A screenshot can be captured in-browser (e.g. DevTools device toolbar → screenshot) to confirm the current render.

`window.__voxelcraft` is exposed on `window` as a small debug hook for automated testing (exposes the player/world/spawn/hearts and a `sunTime` setter for testing day/night). It is harmless, undocumented for everyday use, and can be removed or left as-is.

---

## What's missing / not done

- **No multiplayer, no server, no accounts, no hosted instance.** Static hosting only.
- **No inventory, crafting, survival/progression loop, or creative mode.** Hotbar is fixed to a small palette.
- **No mobs, no redstone, no more blocks.** Only breakable terrain + 9 hotbar block types.
- **No persistence.** Refresh = new world (random seed). Built/placed blocks are lost on reload.
- **No touch / mobile controls.** Desktop-first (mouse + keyboard).
- **Fall damage tuning is approximate** — it is a simple formula, not a physics-accurate simulation.
- **Pointer lock is optional** — in browsers where it's unavailable (e.g. headless, some OSes), the game runs in a fallback mode without cursor lock. Mouse-look is then limited (look direction can still be driven programmatically).
- **Audio is procedural blips**, not a soundtrack. No music.
- **Performance is fine for small-to-medium views** (radius-4 render set), but there are no occlusion culling / instancing optimizations — very large homes or extreme view distances are not supported.

---

## Disclaimer

VoxelCraft is an independent, original sandbox game. It is **not** affiliated with, endorsed by, or connected to Mojang Studios or Microsoft. No original Minecraft textures, sounds, models or code are included — every visual and audio asset in this project is generated procedurally at runtime.
