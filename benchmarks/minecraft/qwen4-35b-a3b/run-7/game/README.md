# Voxelcraft

A Minecraft-like voxel sandbox that runs entirely in the browser — no installs, no build
step, no downloads at runtime. Every texture, sound, mesh and icon is generated in code.

## How to launch

**Option 1 — double-click (easiest).**
Double-click `index.html`. That's it. The game works straight from the file system
(`file://`), fully offline.

**Option 2 — local web server (optional).**
If you prefer `http://localhost`, from this folder run:

```
python -m http.server 8000
```

then open <http://localhost:8000>.

**Option 3 — host it.**
The whole game is plain static files (`index.html`, `css/`, `js/`). Upload the folder to
any static host (GitHub Pages, Netlify, etc.) and share the link.

**Requirements:** any modern browser with WebGL (Chrome, Edge, Firefox). Mouse + keyboard.

## Controls

| Input | Action |
|---|---|
| `W A S D` | Move |
| Mouse | Look |
| `Space` | Jump / swim up / fly up |
| `Shift` | Sneak / fly down |
| Double-tap `W` | Sprint |
| Left click (hold) | Mine block |
| Right click | Place block |
| Middle click | Pick block |
| `1`–`9` / scroll wheel | Select hotbar slot |
| `E` | Inventory |
| `F` | Toggle fly |
| `M` | Mute |
| `F1` | Hide HUD |
| `F3` | Debug info |
| `Esc` | Pause (releases mouse) |

The world autosaves to your browser's `localStorage` every 15 seconds and whenever you
leave the page. The main menu offers **Continue saved world** or **New world** (with an
optional text/numeric seed).

## What's in the game

- **Infinite procedural world** — seeded Perlin noise (fBm octaves) builds rolling
  hills, beaches, sand, snow-capped mountains, 3D-noise caves, oak trees, tall grass,
  poppies and dandelions. World is 64 blocks tall and streams chunks (16×64×16) around
  you as you move.
- **17 block types** — grass, dirt, stone, sand, water, oak log, leaves, planks,
  cobblestone, bedrock (unbreakable), glass, snow, tall grass, poppy, dandelion, gravel.
- **Mining & building** — hold-to-mine with per-block hardness, 10-stage crack overlay,
  break particles, placement preview via selection box, pick-block, creative inventory.
- **Water** — seas/lakes at sea level, swimming with buoyancy, underwater fog + overlay,
  splash sounds. (Static water — it does not flow.)
- **Day/night cycle** — 8-minute days: moving sun & moon sprites, stars, drifting
  clouds, sky/fog colour transitions, light level changes.
- **Player** — walking, sprinting, jumping, sneaking, head-bob, fall damage, health
  hearts, death & respawn screen, creative flight (`F`).
- **Sound** — all synthesized live with WebAudio (no audio files): digging, placing,
  breaking, footsteps per material, splashes, UI clicks.
- **Held-item viewmodel** — the selected block is rendered in a separate depth-cleared
  pass so it never clips into walls, with swing animation.
- **Saves** — only the *diff* from the generated world is stored (block edits), plus
  player position, hotbar, time of day and seed. Tiny saves, instant reload.

## Technical choices & why

- **Three.js r128 vendored locally** (`js/three.min.js`, MIT license) as a classic
  `<script>` tag instead of an npm/ES-module setup: the game must run by double-clicking
  a file with zero tooling, and ES modules / `fetch()` are blocked by CORS on `file://`.
  Classic scripts + a local UMD bundle are the only combination that works everywhere.
- **Classic scripts with global namespaces** (`Noise`, `B`, `Tex`, `World`, `Mesher`,
  `Snd`, `HUD`, …) for the same `file://` reason. Load order in `index.html` is the
  dependency order.
- **100% procedural assets.** A 256×256 canvas texture atlas (sixteen 16×16-pixel tiles,
  nearest-filtered for the crispy pixel look) is drawn at startup with seeded randomness,
  so every world gets slightly different texture noise. Hotbar icons are isometric
  projections rendered from the same atlas data. Sounds are oscillator/noise-buffer
  synthesis. Nothing is downloaded, and nothing is taken from the original Minecraft.
- **Custom chunk mesher** (`js/mesher.js`) — per-face culling against opaque neighbours,
  baked per-face shading in vertex colours (no dynamic shadows needed), four materials:
  opaque, transparent water, glass, and cross-quads for plants. One draw call per
  material per chunk.
- **Two-pass rendering** — the world is drawn first, then the depth buffer is cleared and
  the held block is drawn with its own camera, the classic first-person viewmodel trick.
- **Atlas UVs assume `flipY = false`** — tiles are laid out top-down in the canvas and
  the mesher maps them accordingly (this bit me once: with the default `flipY = true`
  every terrain fragment sampled an empty atlas tile and `alphaTest` discarded it).
- **Performance** — chunk meshing is spread over frames during generation/streaming,
  frustum culling is on, and the whole scene runs comfortably above 100 FPS on a laptop
  iGPU at render distance 5.

## File structure

```
index.html        page shell, HUD, menus
css/style.css     UI styling
js/three.min.js   Three.js r128 (MIT, vendored)
js/noise.js       seeded Perlin noise + fBm
js/blocks.js      block registry (ids, tiles, hardness, sounds)
js/textures.js    procedural atlas / water / crack / cloud / sun / moon canvases + iso icons
js/world.js       chunk storage, terrain generation, block edit diffing
js/mesher.js      chunk geometry builder (culling, UVs, shading)
js/sounds.js      WebAudio synthesis
js/particles.js   particle pool
js/player.js      movement, physics, swimming, fall damage
js/main.js        boot, game loop, streaming, interaction, UI, saves
```

## Compared to Minecraft

**Done:** infinite seeded terrain with caves/trees/flowers/beaches/snowy mountains,
mine & place with hardness and crack stages, water & swimming, day/night with sun, moon,
stars and clouds, health/fall damage/respawn, hotbar + creative inventory, pick-block,
flight, sprint, sneak, head-bob, synthesized sound effects, particles, autosave/load via
localStorage, seed input, pause menu, debug HUD.

**Not done (or simplified):**

- No mobs, no combat, no hunger.
- No crafting, smelting, tools or items — it's creative-style: every block is available
  from the inventory instantly.
- Water is static: no flowing, no source blocks, no lava at all.
- No redstone, chests, furnaces, doors, farming, or any interactive blocks.
- No structures (villages, temples, …), no biomes beyond the noise-driven sand/snow
  variation.
- No shadows or smooth lighting — face shading is baked per-vertex like early Minecraft.
- No music, only synthesized sound effects.
- No multiplayer, no world export/import (saves live in one browser's localStorage).
- World height is 64 blocks (not 384); render distance is fixed at 5 chunks.
- Glass/plant face-culling has minor simplifications vs. the original.

## Credits

- [Three.js](https://threejs.org) r128 — MIT License, vendored unmodified in `js/`.
- Everything else (code, textures, sounds, icons) was written/generated for this project;
  no assets from Minecraft or any other game are used.