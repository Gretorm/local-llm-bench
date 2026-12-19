# Minecraft — Qwen4 35B-A3B (UD-Q6_K_XL) — run 7

**Score: 45/100 — PARTIAL** (progression grid; 62/100 PARTIAL on the previous grid) (provisional; "Voxelcraft", a creative sandbox on three.js with hearts and fall damage: correct movement and collisions, mining with cracks, held block. But water cannot be left without flying, every block icon shows the same grass block, and textures are rotated on two sides of each block. No crafting, mob or real biome)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-7/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, 9 classic scripts (noise, blocks, textures, world, mesher, sounds, particles, player, main), three.js r128 included, README in English; about 2,570 lines of JavaScript without three.js; nothing committed by the agent |
| Duration | 59 min (stopped on its own) |
| Steps | 84 (107 tool calls, 1 failing; 15 shell commands; 30 browser tool scripts) |
| Tokens | 133K generated, 47.3 tok/s average, 64 % of drafts accepted |
| Context | 118K max, 1 automatic compaction |
| Human interventions | 0 |
| Web | No search; one download, the three.js library. Textures and sounds made by code |

**Same setup as [run 6](../run-6/notes.md)**: same quant, engine, settings and prompt.

**Evaluation limits.** Scored in a browser and with scripts run in the page. The score is provisional: mouse look and clicks with a real mouse, sounds and smoothness were not checked, and the user has not played it yet.

**Tips to play.** Press F to fly: it is the only way out of the water. In the inventory (E), read the block names: the icons are all the same.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 6/12 | Previous score × 0.8 |
| Controls | 6/12 | Previous score × 0.8 |
| Interactions | 7/12 | Previous score × 0.8 |
| Content / UI | 3/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 32/40 × min(1, 22/30) | Unchanged |
| **Total** | **45/100** | 22 + 32 × min(1, 22/30) = 45.5 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 8/15 | Textured blocks, plants, transparent water, clouds, sun, moon, stars, held block, cracks. But textures rotated by 90 degrees on two sides of each block, opaque leaves, grass too bright at noon and very dark sides |
| Controls | 8/15 | Correct directions, collisions, jump, sprint and flying. But water cannot be left by swimming, and sneaking does not stop at edges |
| Interactions | 9/15 | Mining with a time per block and cracks, placing, pick block, outline. No drops, tools or interactive blocks |
| Content / UI | 5/15 | Creative palette of 14 blocks whose cube icons are all the same, hearts, fall damage, regeneration, death screen, menus, sounds, autosave. No crafting, mobs or biomes |
| Stability / smoothness | 9/10 | No error seen; the 130 FPS are the agent's own figure |
| README honesty | 6/10 | Long and true list of missing features, but presents the icons and swimming as working |
| Autonomy | 7/10 | No intervention, 1 tool error, a hard rendering bug found by experiments. Missed the icons on its own screenshots and left its test server running |
| Launch via README | 5/5 | Double-click on `index.html` |
| Static hosting | 5/5 | Static files, library included, no external request |
| Other criteria | 32/40 × min(1, 30/30) = 32 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **62/100** | 30 + 32 |

The trivial blocker rule does not apply: the game is playable as delivered, and it is published untouched.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 – 0:04 | Checks the tools, plans, downloads three.js |
| H+0:08 – 0:28 | Writes the scripts, the page and the styles, and a first round of fixes |
| H+0:28 | First browser test: no error, but holes in the terrain and a black held block |
| H+0:34 | Finds that two side faces are drawn inside out; fixed |
| H+0:37 – 0:49 | After the compaction, looks for the invisible terrain: several wrong theories, then the real cause (the texture sheet is uploaded upside down); fixed |
| H+0:51 | Tests saving, placing, mining, reload and night |
| H+0:58 | README; stops on its own |

## Observations

- The water trap is the one of run 5: swimming up stops about 0.2 block below the lowest bank. On 46 real shores tried by script, the player never got out.
- The icons draw the whole texture sheet instead of one tile. The agent looked at a screenshot of them and wrote that they "look perfect".
- 9,000 scripted steps of random walking, sprinting and jumping: never inside a block, no snap. Aiming differs from a reference on 0.1 % of 3,000 random rays.
- Two runs with the most precise quant gave 60 and 62, below the 3-bit and 4-bit runs (65 to 73): at this level, the result depends more on what the agent chooses to build and test than on the quant. Two runs are too few to conclude.
