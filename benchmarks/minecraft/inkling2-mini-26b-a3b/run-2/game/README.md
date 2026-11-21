# Cluster Craft — Voxel Survival

A Minecraft-like voxel survival clone, playable entirely in the browser.
No install, no build step, no account — open a page and start building.
All art, audio, and world generation are procedural; **no original Minecraft**
content is used or copied.

## Quick start (Windows 11)

### Just open it
Double-click `index.html`. It runs over `file://` in any modern browser
(Chrome, Edge, Firefox, Safari) with no local server and no install.

### Or serve it locally (recommended)
```powershell
# from this folder, any static server works — for example Python:
python -m http.server 8080
```
Then open `http://127.0.0.1:8080/index.html`.

### Host it (shareable link)
Any static host works — GitHub Pages, Netlify, Cloudflare Pages, Vercel,
S3, GitHub raw, etc. Upload the whole folder (including `vendor/three.min.js`)
and serve it with any static file server. The game is fully static, so the
host only needs to serve files — no backend.

> **Note:** Opening over `file://` works, but some browsers are stricter about
> canvas/audio autoplay policies — a local server is the most reliable path,
> and it's needed for any absolute-path uploads or Service Worker-based
> offline setups.

## How to play

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| `Mouse` | Look **(click the screen to capture the pointer)** |
| `Space` | Jump |
| `Left-click` (hold) | Break a block — a progress ring fills as you hold |
| `Right-click` (hold) | Place the selected block in front of you |
| `1`–`9` / mouse wheel | Select hotbar slot |
| `E` / `I` | Full inventory overlay (click a block to load it into the current slot) |
| `P` / `ESC` | Pause menu (resume / new world / quit to title) |
| `F` | Toggle flying (fly mode) |
| `Shift` | Sprint (hold) |

The world is endless-feel but bounded: a 768×768-block world with a bedrock
floor and perimeter pillars. It auto-saves (player position, edits, time of
day) every 10 seconds and on quit; the next session re-opens where you left off.

## What's done

### World
- Procedurally generated 768×48×768 block world (48×48 chunks of 16×16, 48 blocks high)
- Deterministic seed-based generation (hash2 → value noise → fbm), with biome-like
  layers (sand flats near sea level, mossy stone hills), trees with trunks and
  leaf canopies, bedrock floor and perimeter pillars
- Sea level at y=10 with seeded water fill
- Spawn column is searched outward from the world center for a clear headroom spot
- Save/load via `localStorage` (`clustercraft_save_v1`): seed, world edits
  (only player-changed blocks), player position/yaw, and time of day
- "New world" from the title screen or pause menu regenerates the world

### Rendering
- Three.js r160, vendored (`vendor/three.min.js`) — plain `<script>` tags, no ES modules
- Per-chunk merged `BufferGeometry` with opaque/transparent buckets
- Face culling (hidden faces between opaque solids skipped)
- Procedural 16×16 atlas (32px cells, 8 cols × 3 rows) drawn via 2D canvas —
  17 texture families (grass, dirt, stone, cobblestone, brick, sand, gravel,
  log, leaves (alpha-cutout), planks, glass, water, bedrock, wool, ice, sandstone, mossy stone)
- Sky dome shader (gradient + sun disc), stars at night, drifting procedural clouds
- ~4-minute day/night cycle (24-hour clock), fog, hemisphere + directional light
- HUD: clock, FPS counter, coordinates, fly toggle button
- ~130+ fps on a typical Windows 11 PC with modern browser (verified 133–144 fps)

### Gameplay
- First-person physics (feet-based AABB, 0.3 half-width, 1.8 height) with axis-separated collision revert
- Gravity, jumping, sprinting, water float/jump, fly mode (ascend/descend)
- Break/place with hold-to-break (0.32 s) and hold-to-place (0.32 s cadence)
- Creative-style infinite placement; bedrock can't be broken (toast + shake + hurt sound)
- Hotbar (9 slots, pinnable 16 block types) + full inventory overlay (E)
- Particles (break/place burst) via `THREE.Points`
- Procedural Web-Audio sound effects (no audio files): break, place, hit, hurt, toggle
- Reach limit of 48 blocks (raycast must hit a block within that distance)

### Controls
- Full mouse+keyboard with pointer lock (desktop)
- Touch controls (left stick for move, right half for look, jump/break/place/fly/pause buttons)
- Title screen → playing → paused state machine with quit-to-title

## What's missing / intentionally not in

Compared to a full Minecraft build, **Cluster Craft deliberately omits**:

- **No mobs** — no hostile animals, no passive animals, no spawners
- **No combat / health / death** — no health bars, no mob attacks, no fall damage
- **No crafting system** — no recipes, no furnace, no survival mechanics
- **No redstone / mechanics** — no buttons, levers, pistons, comparators
- **No chests / inventories-as-containers** — no item storage, no loot
- **No block placement physics** — blocks float freely (no gravity, no collapse)
- **No multiplayer** — single player, `localStorage` save
- **No custom world formats** — only the built-in seeded generator
- **No GOTY-style day/night lighting fidelity** — stylized, not photorealistic
- **No optimized renderer** — naive (correct) mesher, not greedy (good enough at this scale)

These are out of scope for a first playable build, not forgotten features.

## Architecture

All assets are procedural. All code is plain ES5-compatible JavaScript (no
build step, no modules) loaded via `<script>` tags in `index.html`.

```
index.html          Shell: HUD, title/pause/inventory overlays, touch controls
css/style.css      Full-screen retro-pixel HUD, overlays, touch media query
vendor/three.min.js Three.js r160 (vendored — do not replace with a different version)
js/
  config.js         Block definitions (id → name, solidity, texture family), palette
  textures.js       Canvas atlas generator + per-icon canvas helpers
  world.js          Generation (seeded noise), save/load, spawn search, edit tracking
  mesher.js         Naive per-chunk geometry builder with face culling (opaque + transparent buckets)
  raycast.js       DDA voxel raycast for break/place targeting
  renderer.js      Chunk streaming, materials, lights, fog, sky hooks
  sky.js           Gradient shader dome, sun disc, stars, clouds, day cycle
  player.js        First-person physics, collisions, water, flying
  input.js         Keyboard/mouse/pointer-lock + touch controls
  inventory.js     Hotbar (9) + full overlay (E), both saved to localStorage
  particles.js      THREE.Points burst system (break/place)
  audio.js          Procedural Web-Audio SFX (break/place/hit/hurt/toggle)
  game.js           State machine, main loop, HUD, save loop, interactions
```

### Key choices

- **Vanilla JS + vendored Three.js** instead of a framework/build system:
  the game must run over `file://` and from any static host with zero install.
  ES modules + a bundler would require a build step and a dev server.
  The `?v=8` query strings on `<link>`/`<script>` URLs bust caches on updates
  (bump the number on each deploy).
- **Procedural textures via `canvas`** — no image assets, no atlas downloads,
  no licensing concerns, one small local file set. Grass/leaves use `alphaTest`
  cutouts; glass/water/ice use a transparent material with `depthWrite:false`.
- **Naive chunk mesher** (one quad per face per block, ~6 verts per quad with
  face-culling) instead of a greedy mesh. At this scale (48 chunks of 16×16,
  48 high, local radius of ~6 chunks) it stays well under the frame budget, and
  it's simpler to reason about correctness — which is the whole point of the demo.
- **Single `Uint8Array` for the world** (~14 MB for 768×48×768) instead of
  per-block objects. Generation is a single deterministic pass.
- **Deterministic seeded generation** (hash2 → valueNoise2 → fbm2) — same seed
  → same world, so saves and the world generator agree on the served layout.
- **`localStorage` persistence** of `{seed, edits, player, time}` — edits are
  stored only for player-modified cells (sparse), the world itself is regenerated
  deterministically from the seed on load, then edits are re-applied.
- **Axis-separated collision** (move X → revert, move Y → revert, move Z → revert)
  — simple and robust at 1/60 s timesteps; no solver needed.
- **Canvas-generated hotbar icons** (`TextureFactory.getCellCanvas`) — icons
  match in-game blocks exactly, no separate sprite files.

### Known quirks (accepted)
- The shader dome + directional light are stylized, not photorealistic
- Naive mesher rebuilds both chunks on every edit (rebuildChunkAt rebuilds the
  edited chunk and its 8 neighbours); fine at this scale, but a greedy mesher
  + per-chunk regen would be the next step if the world got much bigger
- Hotbar keys `1`–`9` select slots; there's no scroll-wheel → jump-to-slot
  picker beyond a ±1 cycle per wheel tick
- Particles are a fixed 400-point pool — many simultaneous breaks can recycle old particles
- The 10:00 spawn-time default means a fresh world starts in the morning, not noon —
  this is deliberate (morning light is prettier than noon)

## File organization / repo

```
.
├── index.html
├── README.md
├── css/style.css
├── vendor/three.min.js
└── js/
    ├── audio.js
    ├── config.js
    ├── game.js
    ├── input.js
    ├── inventory.js
    ├── mesher.js
    ├── particles.js
    ├── player.js
    ├── raycast.js
    ├── renderer.js
    ├── sky.js
    ├── textures.js
    └── world.js
```

## License

All code in this project is original to this repository. (Three.js is
vendored from its upstream project and retains its MIT license.)
