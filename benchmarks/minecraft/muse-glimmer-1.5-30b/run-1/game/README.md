# BlockCraft — a Minecraft-inspired voxel sandbox

A playable, browser-based Minecraft clone. It runs entirely from static files:
no build step, no server code, no downloads and no installation for the player.
All textures are generated procedurally at runtime and all sounds are synthesised
with WebAudio — **no assets (textures, sounds or code) from the original game are used**.

## How to launch it

### On this PC (Windows 11) — easiest way

1. Double-click **`launch.bat`**.
2. It starts a local web server (`python -m http.server`) and opens
   `http://localhost:8000/` in your browser.
3. Click **Play World**. Keep the small console window open while playing;
   close it to stop the server.

Prerequisite: Python 3 (`python --version` should work). If Python is missing,
install it from <https://www.python.org> and double-click `launch.bat` again.

Equivalent manual command (from this folder):

```powershell
python -m http.server 8000
# then open http://localhost:8000/ in your browser
```

### Hosting it for others

Upload `index.html`, `style.css`, `game.js` and `launch.bat` to any static host
(GitHub Pages, Netlify, Vercel, S3, nginx, …) and share the link. The game
works over `http://` and `https://` — it only needs the three files, which it
loads relative to the page. Worlds are stored per-browser in `localStorage`,
so each player gets their own saved world.

## Controls

| Action | Keys |
|---|---|
| Move | `W A S D` |
| Look | Mouse (click the game to lock the pointer; drag also works) |
| Jump / swim up / fly up | `Space` |
| Sprint | `Ctrl` or double-tap `W` |
| Sneak (slow) | `Shift` (fly down while flying) |
| Break block | Left click (hold to repeat) |
| Place block | Right click (hold to repeat) |
| Pick targeted block | Middle click |
| Hotbar | `1`–`9` or mouse wheel |
| Creative inventory | `E` |
| Fly on/off | `F` |
| Debug overlay (FPS, XYZ, seed…) | `F3` |
| Pause | `Esc` |

Touch devices get a basic joystick, look-drag, and Jump / Fly / Break / Place buttons.

## What is implemented

- **Infinite procedurally generated voxel world** — 16×64×16 chunks, value-noise
  terrain with hills, mountains, lakes/oceans, beaches, deserts, snowy areas,
  trees, flowers, cacti, pumpkins, and underground ores (coal, iron, gold,
  diamond, lapis, redstone). Deterministic from a world seed you can type in.
- **First-person player physics** — gravity, jumping, AABB-vs-voxel collision,
  sprinting, sneaking, swimming, and creative flight.
- **Block breaking & placing** — DDA voxel raycasting, block highlight outline,
  hold-to-repeat, middle-click block picking, break particles and sounds.
- **35+ block types** — grass, dirt, stone, cobblestone, planks (oak/birch/spruce),
  logs, leaves, sand, gravel, bedrock, glass, bricks, stone bricks, sandstone,
  snow, TNT (explodes when broken), glowstone, obsidian, pumpkin, melon, cactus,
  clay, mossy cobblestone, ores, and cross-shaped plants (rose, dandelion, tall grass).
- **Creative inventory & hotbar** — 9 hotbar slots plus a full creative inventory.
- **Day/night cycle** with a moving sun and moon, sky/fog colour changes,
  drifting clouds, and distance fog.
- **Rendering** — hand-written WebGL 1.0 (no libraries): per-chunk geometry with
  hidden-face culling, three draw passes (opaque / cutout / transparent water),
  per-face directional shading, and a 256×256 procedural texture atlas
  (16×16-pixel textures, generated in code).
- **Persistence** — seed, position, hotbar, time of day and every block edit are
  saved automatically (and from the pause menu) to `localStorage`.
- **Synthesised sound effects** — break, place, footsteps, explosions and UI
  clicks, generated with WebAudio. No audio files.
- **Settings** — render distance (4–10 chunks), field of view, sound volume,
  day/night cycle and clouds toggles.

## Choices made and why

- **Vanilla JavaScript + raw WebGL, zero dependencies.** This makes the game
  work from any static host, including `file://`-adjacent setups and offline
  after first load, with nothing to build or install. Using a CDN-hosted
  engine (e.g. Three.js) was rejected: it would break offline/static hosting
  and add a supply-chain dependency for no benefit at this scale.
- **WebGL 1.0 instead of WebGL 2** for the widest browser support, using
  `Uint16` indices (chunk vertex counts stay well below 65 536).
- **Procedural textures & sounds.** Drawing every 16×16 texture from pixel
  rules in code keeps the game fully original and a single self-contained
  download; it also makes hotbar/inventory icons trivial (crop the atlas).
- **Chunked meshing with hidden-face culling** instead of drawing one cube per
  block — this is what makes a 13×13-chunk world run smoothly.
- **Creative mode only.** It is the mode that demonstrates building best and
  avoids fake "survival" systems (health, hunger, crafting) that would be
  shallow. Hearts/hunger bars are shown for flavour but do not deplete.
- **localStorage saves, not files.** Static hosting has no backend; edits are
  stored as a sparse diff over the seeded terrain, so saves stay small and
  loading a world is just regeneration + replaying the diff.

## What is missing compared to Minecraft

- **No multiplayer, mobs, or AI** — single-player only.
- **No survival mode**: no health damage, hunger depletion, respawning, or
  difficulty. No crafting, smelting, enchanting, redstone, or item drops.
- **No block states**: doors, stairs, slabs, fences, chests, beds, torches,
  ladders, rails, buttons and levers are not implemented (every block is a
  full cube or a cross-plant).
- **No biomes beyond terrain tinting**, no caves (surface terrain only, ores
  are scattered in stone), no structures/villages, no nether/end, no
  achievements, no minimap.
- **Water is visual, not simulated** (no flow/spread), leaves are opaque,
  and there is no per-block light propagation — lighting is face shading plus
  a global day/night factor.
- **Trees near chunk borders are clipped** (chunks are generated
  independently), and chunk generation while walking is incremental rather
  than perfectly seamless.
- **Touch controls are minimal** (joystick + buttons), not a full mobile UI.

## Project layout

| File | Contents |
|---|---|
| `index.html` | Page structure: canvas, HUD, title/pause/settings/inventory screens |
| `style.css` | Minecraft-style UI, hotbar, menus |
| `game.js` | Everything else: textures, world generation, meshing, physics, input, save/load |
| `launch.bat` | One-click Windows launcher (local server + browser) |
| `README.md` | This file |

## Verified

Tested locally on Windows 11 with Python 3.12 + a headless Chromium (Playwright):
world generation (169 chunks at render distance 6), terrain/spawn on grass,
break/place round-trip, movement, fly toggle, TNT explosion, inventory open/close,
and save → reload persistence all pass with a clean console.
