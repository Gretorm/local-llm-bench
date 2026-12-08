# VoxelCraft

A Minecraft-style voxel sandbox that runs entirely in the browser. It is 100% original:
every texture, item icon and sound is **generated procedurally at runtime** — there are no
image, audio or model files at all, and nothing is taken from the real Minecraft.

The whole game is a handful of static files: no build step, no dependencies to install,
no network calls. Host the folder anywhere and players just open a link.

![Gameplay](docs/screenshot-forest.png)

![Title screen](docs/screenshot-title.png)

---

## How to launch (Windows 11)

1. **Double-click `play.bat`.**
   It serves the folder at `http://localhost:8091/` and opens your browser automatically.
   - Requires Python 3 (already installed on this PC; the script tries `python`, then `py`).
   - Keep the console window open while you play — closing it stops the server.
   - If a server is already running on port 8091, the script just re-opens the browser.
2. In the browser, click **New World** (pick a seed and Survival/Creative) or **Continue**
   to resume your save.
3. Click the game screen once to capture the mouse. **Esc** releases the mouse and opens
   the pause menu.

Manual alternative: run `python -m http.server 8091` in this folder, then open
`http://localhost:8091/`.

**Share it online:** upload this folder to any static host (GitHub Pages, Netlify Drop,
itch.io, …). It is pure static files — no server-side code, no configuration.

---

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` | Move |
| Mouse | Look around |
| `Space` | Jump — double-tap in Creative to toggle flying |
| `Left Ctrl` (or double-`W`) | Sprint |
| `Shift` | Sneak |
| Left click (hold) | Mine block / attack |
| Right click | Place block, use crafting table / furnace, hold to eat |
| Middle click | Pick block (creative inventory of the targeted block) |
| `1`–`9` / mouse wheel | Select hotbar slot |
| `E` | Inventory (Creative: full item catalog) |
| `Q` / `Ctrl+Q` | Drop held item / drop one |
| `F3` | Debug overlay (position, time, FPS…) |
| `F5` | Cycle camera: first person → behind → front |
| `M` | Mute / unmute |
| `Esc` | Close open window, release mouse (→ pause menu) |

---

## What's in the game

- **World** — endless chunked terrain (16×128×16 chunks streamed around the player),
  7 biomes (plains, forest, desert, mountains, snowy, ocean, beach), oak trees, cacti,
  poppies, dandelions, tall grass, coal/iron/gold/diamond ore veins, worm caves,
  bedrock floor, sea level at y=34. Fully deterministic from the seed.
- **Survival** — health, hunger, breath (drowning), fall damage, a 10-minute day/night
  cycle with sunrise/sunset and stars, death screen with cause of death and respawn.
  Zombies spawn at night in the open, chase and attack you, and burn away in daylight;
  cows and pigs roam the grass and drop food.
- **Creative** — flying, instant block breaking, and a catalog of every block/item.
- **Blocks & items** — 27 block types, 11 items, and 16 tools
  (wood/stone/iron/diamond × pickaxe/axe/sword/shovel) with durability, mining tiers and
  correct drops (stone drops cobble, grass drops dirt, leaves sometimes drop apples/sticks…).
- **Crafting** — 2×2 grid in the inventory, 3×3 at a placed crafting table; shaped and
  shapeless recipes (planks, sticks, tools, torches, furnace, table, stone bricks).
- **Smelting** — furnace with fuel (coal, charcoal, planks, sticks…): sand→glass,
  cobble→stone, iron/gold ore→ingots, raw meat→cooked meat, logs→charcoal.
- **Light** — torches and lit furnaces glow; light and ambient occlusion are baked per
  vertex into the chunk meshes.
- **Saves** — stored in the browser's localStorage. The world regenerates from the seed,
  so only your block edits, furnace contents, player state and time are saved (a few KB).
  Settings persist too.
- **UI** — hotbar, inventory, crafting, furnace, creative catalog, pause menu, options
  (render distance, music, sound effects, view bobbing), F3 debug overlay, death screen.
- **Audio** — every sound is synthesized with the WebAudio API: block break/place,
  footsteps, mob calls, eating, plus a gentle procedural ambient music loop.

---

## Design choices

- **Zero binary assets.** Textures are painted pixel-by-pixel into a canvas atlas at
  startup (`js/textures.js`), item/HUD icons are drawn the same way, and all audio is
  oscillator/noise synthesis (`js/audio.js`). This keeps the repo tiny, avoids any
  licensing issues, and guarantees nothing resembles Minecraft's actual assets.
- **Three.js r128 vendored locally** (`js/vendor/three.min.js`) and loaded with classic
  `<script>` tags — no ES modules, no bundler, no CDN. The game therefore works from any
  static file server, online or offline.
- **Custom chunk mesher** (`js/world.js`): hidden faces are culled against neighbors,
  light + ambient occlusion are baked into vertex colors, opaque and water geometry are
  built into separate buffers, and a chunk's mesh is only rebuilt when it changes.
- **DOM-based UI** layered over the WebGL canvas: crisp text, easy styling, no 3D UI cost.
- **Diff-based saves:** only edited blocks are persisted, so "Continue" rebuilds the exact
  same world from the seed in milliseconds.

---

## Done vs. missing (compared to Minecraft)

**Done:** the full core loop works end to end — explore, mine, craft, smelt, build,
eat, survive the night, die and respawn, save and continue — in both Survival and
Creative, with mobs, lighting, water/swimming and a day/night cycle.

**Missing or simplified:**

- No redstone, pistons, rails, minecarts or boats.
- No enchanting, brewing, potions, XP or levels.
- One dimension only: no Nether/End, no portals, no villages or generated structures.
- Three mob types (zombie, cow, pig); no breeding, and mob AI is a simple chase/wander
  rather than full pathfinding.
- No chests or barrels — the only containers are the crafting table and furnace.
- No farming, saplings or food growth; leaves drop apples/sticks instead of saplings.
- No weather; snow exists as terrain but there is no snowfall or ice.
- Hunger is simplified (no saturation model) and there are no status effects.
- Single-player only; saves live in one browser's localStorage, so they do not travel
  between browsers, devices, or ports.
- Sound and music are synthesized approximations, not recordings.

---

## Project layout

```
index.html              page + all screens (title, HUD, containers, pause, death)
play.bat                Windows launcher (serves the folder, opens the browser)
css/style.css           all UI styling
js/util.js              math, noise, seeded RNG helpers
js/textures.js          procedural texture atlas + item/HUD icons
js/blocks.js            block & item registry, crafting recipes, smelting
js/world.js             terrain generation, chunks, mesher, lighting, saves
js/audio.js             WebAudio synthesis (SFX + ambient music)
js/entities.js          mobs, dropped items, particles
js/player.js            physics, inventory, survival stats, camera
js/ui.js                screens, slots, container logic
js/main.js              game loop, input, save/load, sky, day/night
js/vendor/three.min.js  Three.js r128 (vendored)
```

## Troubleshooting

- **"Can't reach this page"** — the server isn't running. Start `play.bat` again, or run
  `python -m http.server 8091` in this folder and watch for errors.
- **No sound** — browsers require a user gesture before playing audio: click the page
  once, and check `M` and the Options menu.
- **Save seems gone** — saves are per browser *and* per origin (port included). Always
  play through `play.bat` (port 8091) in the same browser to see your world.