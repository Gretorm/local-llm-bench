# Minecraft — Qwen4 35B-A3B (GSQ-RCO-IQ3_XXS, Strata) — run 4

**Score: 69/100 — PARTIAL** (progression grid; 66/100 PARTIAL on the previous grid) (a voxel game, "WebCraft", with its own WebGL renderer and no library at all: mining with tools and durability, a good inventory and crafting system, hunger, ores, large caves, 6 biomes, day/night, saves and synthesized sounds. Movement and collisions are correct; but the mouse is inverted up/down, animals and zombies are invisible, the plants show the whole texture sheet, and the ground around the start point is not drawn)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-4/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 12 classic scripts (util, textures, blocks, world, mesher, renderer, audio, physics, entities, player, ui, main), `server.js`, `start.bat`, a Node test file (120 checks), README in English; about 6,000 lines in all; nothing committed by the agent |
| Duration | 55 min (stopped on its own) |
| Steps | 193 (253 tool calls, 3 failing; 31 shell commands; 55 browser tool scripts; screenshots read as images) |
| Tokens | 314K generated, 121.3 tok/s average, 75 % of drafts accepted |
| Context | 117K max, 4 automatic compactions |
| Human interventions | 0 |
| Web | No search, no download, no library: textures painted on a canvas, sounds synthesized with WebAudio |

**A new engine, much faster.** Run 3 used llama.cpp with UD-IQ4_XS at 75 tok/s. Run 4 uses [Strata](https://github.com/Niko1221/Strata) with the GSQ-RCO-IQ3_XXS quant from ISTA-DASLab: 121 tok/s. See the [model page](../../../../models/qwen4-35b-a3b.md).

**Two earlier attempts are not scored**, because of the test setup and not of the model: the first was interrupted after 8 minutes, and in the second the agent tool resumed the interrupted session in the same folder, so two agents overwrote each other's files. The run published here started again from an empty folder.

**Evaluation limits.** Movement, collisions, mining, crafting, mobs, saves and world generation were checked by script in a browser without pointer lock. The user then played the game with a real mouse and confirmed the score, the inverted mouse, the invisible mobs and the broken plant textures. The undrawn start area, the holes at chunk borders and the lost buildings come from the script tests only.

**Tips to play.** Move the mouse down to look up. If you can see through the ground at the start, break a block there: that part of the terrain appears. At night, zombies can kill you without being seen.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 6/12 | Previous score × 0.8 |
| Controls | 6/12 | Previous score × 0.8 |
| Interactions | 9/12 | Previous score × 0.8 |
| Content / UI | 6/9 | Hunger, ores, caves, biomes, saves, sounds, debug screen; mobs invisible |
| Progression | 10/15 | Log, planks, crafting table, sticks and a wooden pickaxe crafted by playing; stone needs a pickaxe, four tool tiers, ores; no furnace, so no iron ingot |
| Other criteria | 32/40 × min(1, 37/30) | Unchanged |
| **Total** | **69/100** | 37 + 32 × min(1, 37/30) = 69 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 7/15 | Procedural per-face textures, ambient occlusion, transparent water, trees, stars, day/night. But the mobs are all drawn at the center of the world instead of their own place, the start area is not drawn, the back of grass and flowers shows the whole texture sheet, blocks broken at a chunk border leave see-through holes, and textures are blurry from close |
| Controls | 7/15 | Correct directions and collisions, jump, sprint, sneak with edge safety, swimming. But the mouse is inverted up/down, with no option to change it |
| Interactions | 11/15 | Break times per material and tool, drops picked up, placing from the inventory, a working crafting table. No chest, furnace or door |
| Content / UI | 9/15 | Inventory and crafting that work well, four tool tiers, hunger, coal, iron and diamond, caves, 6 biomes, saves, sounds, debug screen. But mobs exist without being visible, there is no smelting, and what is built near the start is missing after a reload |
| Stability / smoothness | 8/10 | No crash, no console error |
| README honesty | 6/10 | Clear, with a real list of missing features, but the mobs, the saves and the zombies that "burn away at dawn" do not work as described |
| Autonomy | 8/10 | No intervention, no loop, 3 minor tool errors, about 30 minutes of testing. It missed the inverted mouse, the invisible mobs and the hole at the start point, although it looked at screenshots |
| Launch via README | 5/5 | `start.bat` uses Node, else Python, else opens the page directly |
| Static hosting | 5/5 | Static files, no build, no external request; also works by opening `index.html` |
| Other criteria | 32/40 × min(1, 34/30) = 32 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **66/100** | 34 + 32 |

The trivial blocker rule does not apply: the game is playable as delivered, and it is published untouched.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Checks its folder and the available tools; long planning |
| H+0:03 – 0:14 | Writes the textures, blocks, world, mesher, WebGL renderer, sounds, physics, mobs, player and interface |
| H+0:15 | Compaction 1; reads its modules again to check that they fit together |
| H+0:17 – 0:22 | Writes the main loop, the page and the styles; compaction 2 |
| H+0:23 – 0:37 | Writes `server.js`, `start.bat` and a test file run in Node; fixes the game and the tests; compaction 3 |
| H+0:37 – 0:50 | Plays in the browser tool: fixes the hotbar slots of the inventory and a music bug; a zombie kills its idle player; compaction 4 |
| H+0:51 – 0:55 | Checks block placing, writes the README, summary; stops on its own |

## Observations

- The only Qwen4 run with run 1 that wrote its own renderer instead of using three.js. Both have display faults that a library would have avoided.
- Four of the main defects come from a few lines each: a sign for the mouse, a matrix reset for the mobs, chunks never queued for drawing, texture coordinates not converted for the back of the plants.
- The 120 automatic checks cover the logic (world, physics, crafting, saves), and that part is solid. Nothing checked what appears on screen.
- The agent saw that a zombie had killed its player, and called the mobs working without noticing that none was visible.
- More tokens than run 3 (314K instead of 275K) in two thirds of the time.
- 66 here against 73 for run 3: with one run per setup, this does not tell whether the quant or chance makes the difference.
