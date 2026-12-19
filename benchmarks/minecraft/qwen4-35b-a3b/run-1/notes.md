# Minecraft — Qwen4 35B-A3B (UD-IQ2_XS) — run 1

**Score: 35/100 — FAIL** (progression grid; 50/100 PARTIAL on the previous grid) (a no-dependency voxel game, "VoxelCraft", with its own WebGL2 renderer: procedurally textured terrain with biomes, trees, lakes, beaches, flowers, clouds, a day/night cycle, health and air bubbles, drowning and fall damage, a held block and synthesized sounds; but some block faces are offset or missing, collisions randomly snap the player back, breaking a block freezes the world until the page is reloaded, the hotbar and inventory icons render wrong, the game crashes at random while walking and no mob was seen. The fastest run on this setup so far: 43 minutes at 86 tokens per second)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-1/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 14 ES modules (main, renderer, world, textures, player, mobs, mesher, blocks, math, ui, audio, noise…; about 3,800 lines with the page and server), a no-cache Python server (`server.py`), `start.bat`, a Node smoke test and a boot screenshot in `test/`, README; not committed by the agent |
| Duration | 43 min (stopped on its own) |
| Steps | 192 (212 tool calls, 4 failing: 3 edit mismatches and 1 read outside its folder denied; 36 shell commands; 32 browser tool scripts, 5 screenshots) |
| Tokens | 185K generated, 85.9 tok/s average (82-89 during the run) |
| Context | 117K max, 2 automatic compactions |
| Human interventions | 0 |
| Web | 1 search (a probe of the search tool), no page fetched, nothing downloaded: textures drawn on a canvas, sounds synthesized with WebAudio |

**Quant chosen for speed.** UD-IQ2_XS without the MTP drafter, the experts of 2 layers in system RAM: 91 tok/s at a 20K-token context, about 1.9× faster than UD-IQ3_XXS on this GPU. Its quality cost is unknown; run 2 uses UD-IQ3_XXS.

**Evaluation limits.** The title screen, loading and rendering were checked in a browser without pointer lock. Movement, collisions, breaking and placing, the hotbar and stability were tested by the user in their own browser.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 6/12 | Previous score × 0.8 |
| Controls | 6/12 | Previous score × 0.8 |
| Interactions | 3/12 | Previous score × 0.8 |
| Content / UI | 4/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 25/40 × min(1, 19/30) | Unchanged |
| **Total** | **35/100** | 19 + 25 × min(1, 19/30) = 34.8 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 8/15 | 16×16 procedural texture atlas, grass with side textures, trees with cut-out leaves, blended water, sand beaches, flowers and tall grass, clouds, sun, day/night, fog, glowing glowstone, held block. But some block faces are offset or not drawn, the hotbar and inventory block icons render wrong, and the player spawns inside a tree |
| Controls | 8/15 | WASD and mouse look, jumping, sprinting, sneaking, flying, swimming; water and drowning feel right (user). Collisions randomly snap the player back |
| Interactions | 4/15 | Breaking a block freezes the world until the page is reloaded, so mining and building cannot be played; placing, hotbar selection, per-block hardness and a crack overlay exist in the code but cannot be used after the freeze |
| Content / UI | 7/15 | Title menu with seed and volume, pause, hearts, air bubbles, drowning and fall damage, death screen, creative inventory palette, procedural sounds, autosave of edits. No crafting, no hunger; passive mobs (cows, sheep, pigs) are coded but none was seen |
| Stability / smoothness | 2/10 | Random crashes while walking, and the freeze on every block break |
| README honesty | 5/10 | A long and honest list of missing features (crafting, hostile mobs, flowing water, light engine…), but it claims mining, mobs and a verified, playable game |
| Autonomy | 9/10 | No intervention, no loop, few tool errors; ran its game in the browser tool, found and fixed a blank renderer and world-generation bugs with its own smoke test. It never played with the mouse, so the freeze and the collision bug went unnoticed |
| Launch via README | 4/5 | `start.bat` starts its server and the browser as written; it needs Python on the PATH (documented, with an `npx serve` alternative) |
| Static hosting | 5/5 | Plain static files, ES modules, no dependency, no build |
| Other criteria | 25/40 × min(1, 27/30) = 22.5 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **50/100** | 27 + 22.5 = 49.5, rounded |

The trivial blocker rule does not apply: the game runs as delivered, and the freeze is not a two-line fix.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Lists its folder; plans plain JavaScript and WebGL2 without any dependency |
| H+0:00 – 0:17 | Writes the noise, textures, blocks, world, mesher, math, renderer, audio, player, mobs, UI and main modules, the page, the styles and `start.bat` |
| H+0:17 | First browser load: a wrong "WebGL2 required" message; imports the modules one by one in the page and finds a textures error |
| H+0:20 | First compaction |
| H+0:21 – 0:26 | Writes a Node smoke test and fixes world generation until water, trees and ores appear; tunes the terrain height |
| H+0:27 – 0:35 | Clicks Play in the browser tool: 119 chunks loaded but nothing drawn; checks the vertex stride, shaders and frustum math in the page and fixes the renderer; replaces Python's server with its own no-cache server |
| H+0:35 | Second compaction |
| H+0:37 – 0:41 | Removes its debug hook; the smoke test passes; browser boot with no console error and a screenshot of the terrain; rewrites and tests `start.bat` |
| H+0:42 – 0:43 | Deletes its temporary files, writes the README, closes the browser, summary |

## Observations

- The fastest agent on this setup so far: a complete 14-module game in 17 minutes and the whole run in 43 minutes, without any intervention.
- Real self-testing: a Node test of the world generator and the mesher, browser boots with console checks and a screenshot, a blank screen traced down to the vertex layout and the frustum math.
- No dependency at all (own renderer, matrix math, noise and sounds) and an honest list of missing features.
- It never played its game: breaking, placing and walking around need pointer lock, so the freeze, the collision bug and the crashes went unnoticed, and the README still calls the game verified.
- Long thinking kept in the context: two compactions in 43 minutes, the second in the middle of the renderer debugging.
