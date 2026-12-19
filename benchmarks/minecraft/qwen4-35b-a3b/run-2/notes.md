# Minecraft — Qwen4 35B-A3B (UD-IQ3_XXS) — run 2

**Score: 53/100 — PARTIAL** (progression grid; 66/100 PARTIAL on the previous grid) (a no-build voxel game, "WebCraft", on three.js stored in the folder: an infinite chunked world with 6 biomes, caves, lava and ores, ambient occlusion, transparent water, a sky with sun, moon, stars and clouds, a day/night cycle, progressive mining with crack stages, placing, pick block, a creative inventory, health and air, saves with Continue, an options menu, a debug screen and synthesized sounds. Very smooth and fast to load, breaking and placing work perfectly; but the movement keys go in the wrong direction depending on where the player looks, collisions sometimes throw the player through the world, and standing on the ground keeps snapping the player one block up)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-2/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 9 classic scripts (noise, textures, blocks, world, audio, player, raycast, ui, main; about 3,500 lines with the page), three.js r160 downloaded into `js/vendor/`, `launch.bat`, README in French; committed by the agent |
| Duration | 56 min (stopped on its own) |
| Steps | 120 (134 tool calls, 1 failing: a read outside its folder denied; 21 shell commands; 47 browser tool scripts; screenshots read as images) |
| Tokens | 132K generated, 45.8 tok/s average (44-48 during the run) |
| Context | 116K max, 1 automatic compaction |
| Human interventions | 0 |
| Web | three.js r160 downloaded from unpkg; no search, no other download: textures painted on a canvas, sounds synthesized with WebAudio |

**Quant chosen for quality.** Run 1 used UD-IQ2_XS for speed; run 2 uses UD-IQ3_XXS (Unsloth KLD 0.076 instead of 0.162) without the MTP drafter, the experts of 12 layers in system RAM: 49 tok/s at a 20K-token context, with a target of about 50.

**Score lowered after review.** First scored 69 with Controls 5/15 and README 6/10. Lowered to 66: the three movement defects together make walking around barely usable, below the 5-point anchor, and the README claims those features were tested.

**Evaluation limits.** The title screen, world loading and rendering were checked in a browser without pointer lock. Movement, collisions, breaking and placing, and smoothness were tested by the user in their own browser.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 9/12 | Previous score × 0.8 |
| Controls | 2/12 | Previous score × 0.8 |
| Interactions | 9/12 | Previous score × 0.8 |
| Content / UI | 5/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 33/40 × min(1, 25/30) | Unchanged |
| **Total** | **53/100** | 25 + 33 × min(1, 25/30) = 52.5 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 11/15 | Procedural per-face textures (grass, ores, logs, sand, snow, glass, lava, torches, flowers), ambient occlusion and face shading, transparent water, a sky dome with sun, a cratered moon, stars, dawn and dusk colors and drifting clouds, day/night lighting, fog, view bobbing, crack stages, particles; correct hotbar icons, no rendering bug seen. Leaves are opaque, torches give no light, no held item |
| Controls | 3/15 | Sprinting, sneaking with edge safety, double-tap flying and swimming exist, but the movement keys go in the wrong direction depending on the camera's yaw (the input vector is rotated the mirrored way in `player.js`), collisions sometimes throw the player through thousands of blocks, and standing on the ground keeps snapping the player one block up |
| Interactions | 11/15 | Breaking and placing work perfectly: hold-to-mine with a hardness per block, crack stages, particles and sounds; pick block; hotbar 1-9 and wheel; the creative inventory loads a block into the hotbar. No drops, infinite blocks, no tools, no interactive blocks |
| Content / UI | 8/15 | Title screen with a seed, Continue, a pause menu with options (render distance, field of view, sensitivity, sound, clouds), creative inventory (26 blocks), hearts, air bubbles, drowning, fall and lava damage, death and respawn, autosave every 30 s, debug screen, 6 biomes and caves, sounds per material. No mobs, no crafting, no hunger |
| Stability / smoothness | 9/10 | Very smooth and fast to load, no crash, no console error; the collision glitches are counted in Controls |
| README honesty | 5/10 | Accurate structure and an honest list of missing features (mobs, crafting, hunger, flowing water, transparent leaves), but it claims working collisions and real tests of walking, jumping and flying |
| Autonomy | 9/10 | No intervention, no loop, one tool error; long browser testing (screenshots read as images, mouse events, a `file://` test), fixed chunk seams, committed its work. It missed the movement and collision bugs |
| Launch via README | 5/5 | `launch.bat` or a double-click on `index.html` loads the game (classic scripts, three.js in the folder); a local server is also documented |
| Static hosting | 5/5 | Static files, no build, no external request |
| Other criteria | 33/40 × min(1, 33/30) = 33 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **66/100** | 33 + 33 |

The trivial blocker rule does not apply: the game is playable as delivered. The mirrored movement is a two-line fix, but it does not block play, and the collision bugs are not trivial.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Lists its folder, checks Node, Python and npx; checks three.js on unpkg |
| H+0:01 | Downloads three.js r160 into `js/vendor/`; chooses classic scripts so the game also runs from `file://` |
| H+0:01 – 0:16 | Writes the noise, procedural texture atlas, block registry and world (chunks, biomes, caves, ores, mesher) |
| H+0:16 – 0:30 | Writes the player physics, raycast, sounds, interface, main loop, page and styles |
| H+0:30 | First browser load: fixes console errors; the world loads; reads its screenshots as images |
| H+0:36 | Compaction |
| H+0:38 – 0:43 | Checks fog, chunk streaming and an ocean view; fixes seams between chunks |
| H+0:44 – 0:49 | Tests breaking, placing, the inventory and options with page scripts and mouse events |
| H+0:50 – 0:52 | Screenshots at night, underwater and of the moon; tests the game from `file://` |
| H+0:54 – 0:56 | Writes the README and `launch.bat`, checks the syntax of every script, stops its test server, deletes its screenshots, commits, summary |

## Observations

- The higher-quality quant fixed run 1's worst problems: breaking a block no longer freezes the world, the hotbar icons are correct, and the game does not crash. The world is also much richer: caves, 6 biomes, ores, lava, moon and stars.
- Very complete for 56 minutes: saves with Continue, an options menu, a debug screen, sounds per material, progressive mining.
- Real visual testing: screenshots read as images, checks at night and underwater, mouse events for mining and placing, a test of the double-click launch.
- Its tests set the game state through page scripts and never walked around with the keyboard, so the mirrored movement and the collision bugs went unnoticed, and the README calls them tested.
- Still no mobs and no crafting.
- Half the speed of run 1 (46 instead of 86 tok/s), but fewer tokens (132K instead of 185K) and one compaction instead of two: 56 minutes instead of 43.
