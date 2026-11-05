# MineClone — a playable Minecraft clone in the browser

A voxel-based Minecraft-like game that runs entirely in the browser. No
downloads, no build step, no server-side code. You open one page and play.

- **Tech:** plain JavaScript (ES5-style classes via prototype objects, shared
  global scope across a few `<script>` tags) + Three.js r160 (UMD build vendored
  in `vendor/three.min.js`). No npm, no bundler, no modules — just script tags.
- **World:** custom procedural generation (value-noise + fractal Brownian motion,
  seeded by URL param `?seed=N`).
- **Rendering:** custom voxel meshing (one `BufferGeometry` per block type per
  chunk, face-culled quads) with `MeshLambertMaterial`; water and glass are
  transparent.
- **Assets:** everything is procedural. Block textures are drawn on `<canvas>`
  (grass top/side, dirt, stone, sand, bedrock, log, leaves, planks, cobble,
  glass, snow, water). Sounds are synthesized with the WebAudio API. No files
  from the original game are used.

## How to launch

The game is static — just serve the folder and open it.

**Easiest (Windows):** double-click `index.html` — it works directly from disk
(`file://`) because there are no ES modules / fetch calls.

**Or with a local server** (recommended if you want `?seed=` sharing or clean
URLs):

```powershell
cd <game folder>
python -m http.server 8123
```

Then open <http://127.0.0.1:8123/?seed=42>

To share a world with someone: send them the link
`http://your-host/?seed=12345` and they get the same terrain.

**Check it works:** open the page, click the screen ("Click to play"), you
should see the 3D world, the crosshair and the hotbar. WASD to move, mouse to
look, Space to jump.

## Controls

| Input | Action |
|---|---|
| Mouse | Look (pointer lock) |
| WASD | Move |
| Space | Jump (double-tap = fly) |
| Shift or F | Fly / descend |
| Ctrl | Sprint |
| Left click | Break block |
| Right click | Place block |
| Wheel / 1-9 | Select hotbar slot |
| M | Mute sounds |

## What's implemented vs. Minecraft

### Done

- Voxel world (16³ chunks, heights ~30–98, sea level 64, snow-capped peaks,
  random trees, bedrock floor, sand under sea level, water table placeholder).
- Custom seeded terrain (value noise + fBm).
- Block types: grass, dirt, stone, sand, bedrock, log, leaves, planks,
  cobblestone, glass, snow, water.
- Creative mode: infinite blocks, fly toggle (double-tap Space / Shift / F).
- First-person controls: AABB player physics (gravity, jump, sprint, collision
  with voxel grid).
- Day/night cycle with sky/fog/lighting fade.
- Procedural textures + procedural sounds (break/place/jump/land, mutable via
  M).
- Hotbar HUD with canvas-drawn block icons, selection sync (wheel + keys).
- Chunk rebuild + render-distance culling.

### Missing / known limitations (compared to the real game)

- No survival mode (health, inventory, crafting, mining progression).
- No mobs, no player persistence, no multiplayer.
- World is regenerated per `?seed=`; changes are not saved anywhere.
- Terrain is low-poly conceptually: no caves, no biome variety beyond height /
  sand / snow / trees, no animated foliage.
- Water is a flat semi-transparent plane; no swimming/lava.
- Fog is a simple distance fog; no clouds.
- No hitboxes/full physics realism (axis-separated movement is simplified).
- No pause menu / settings screens.

## Design choices & why

- **Vanilla JS + vendored Three.js:** zero build step, works from `file://` and
  any static host; keeps the game instantly shareable ("open this link").
- **Custom noise instead of importing anything:** keeps the project dependency-free.
- **Prototype-style JS:** no TypeScript/bundler; easy to read and modify.
- **One mesh per block type per chunk:** simple, fast enough for this scale.
- **Creative-first:** the goal was "playable clone", so infinite blocks keep it
  fun without survival bookkeeping.

## Project layout

```
index.html      Game shell (HUD, canvas, overlays, script includes)
style.css       HUD / overlay / hotbar styling
js/blocks.js    Block ids, hotbar, names, debug colors
js/noise.js     Seeded value noise, fBm, terrain height
js/textures.js  Procedural canvas textures (+ hotbar texture atlas)
js/world.js     World storage, terrain gen, chunk meshing
js/game.js      Renderer, input, physics, day/night, game loop
vendor/three.min.js   Vendored Three.js r160 (UMD, no CDN)
```

## License / credits

Three.js is (c) three.js authors, MIT licensed (vendored build).
MineClone code is original, written for this project.
