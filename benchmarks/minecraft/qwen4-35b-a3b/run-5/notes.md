# Minecraft — Qwen4 35B-A3B (GSQ-RCO-IQ3_XXS, Strata) — run 5

**Score: 50/100 — PARTIAL** (progression grid; 65/100 PARTIAL on the previous grid) (a creative sandbox, "MineJS", built on three.js in 20 minutes: 27 blocks, flying, day/night, caves, ores, sounds and saves, with clean rendering and correct movement. But a player who enters water cannot get out without flying, only one of the 4 announced biomes exists, the aimed block is sometimes the wrong one, and there is no survival, crafting or mob)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-5/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, 7 classic scripts (noise, textures, blocks, world, player, audio, main), three.js r128 included, README in English; about 2,270 lines without three.js; nothing committed by the agent |
| Duration | 20 min (stopped on its own) |
| Steps | 78 (88 tool calls, none failing; 10 shell commands; 31 browser tool scripts; screenshots read as images) |
| Tokens | 112K generated, 121.5 tok/s average, 76 % of drafts accepted |
| Context | 112K max, 1 automatic compaction |
| Human interventions | 0 |
| Web | No search; one download, the three.js library. Textures drawn on a canvas, sounds synthesized with WebAudio |

**Same setup as [run 4](../run-4/notes.md)**: same quant, engine, settings and prompt. An earlier start of this run was stopped by the user and is not scored.

**Evaluation limits.** This run was not tested in a browser by the evaluator. The score comes from the game's own scripts run outside the browser (world, movement, collisions, water, block targeting, saved changes), from the code and from the agent's screenshots; the user confirmed it. Smoothness, sounds and menus were not checked separately.

**Tips to play.** Press F to fly: it is the simple way out of the water.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 8/12 | Previous score × 0.8 |
| Controls | 6/12 | Previous score × 0.8 |
| Interactions | 6/12 | Previous score × 0.8 |
| Content / UI | 4/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 33/40 × min(1, 24/30) | Unchanged |
| **Total** | **50/100** | 24 + 33 × min(1, 24/30) = 50.4 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 10/15 | Clean per-face textures, ambient occlusion, trees, flowers, transparent water, fog, stars, night. But a single landscape, and no clouds, held item, torch light or crack animation |
| Controls | 8/15 | Correct directions, mouse, collisions, jump, sprint and flying. But water cannot be left by swimming, and sneaking does not stop at edges |
| Interactions | 8/15 | Breaking with a time per block, placing, pick block, block outline. But about 6 % of the time the selected block is not the aimed one, cut trees and flowers come back when the area is loaded again, and there are no drops, tools or interactive blocks |
| Content / UI | 6/15 | Creative palette of 27 blocks, hotbar, menus, debug screen, sounds, autosave. No survival, crafting or mobs |
| Stability / smoothness | 8/10 | No console error in the agent's last test, light world creation; the 130 FPS are the agent's own figure |
| README honesty | 7/10 | Clear controls and a long, true list of missing features, but announces 4 biomes when only one exists, and swimming without its trap |
| Autonomy | 8/10 | No intervention, no tool error, real bugs found and fixed by testing. It saw its player stuck in water twice without looking further, and stopped early with a small game |
| Launch via README | 5/5 | Double-click on `index.html` |
| Static hosting | 5/5 | Static files, library included, no build, no external request |
| Other criteria | 33/40 × min(1, 32/30) = 33 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **65/100** | 32 + 33 |

The trivial blocker rule does not apply: the game is playable as delivered, and it is published untouched.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Checks the tools, plans, downloads three.js |
| H+0:02 – 0:08 | Writes the noise, textures, blocks, world, player, sounds, main loop and page |
| H+0:09 – 0:11 | First browser test: no terrain, loading never ends; fixed |
| H+0:12 – 0:15 | The player cannot move; fixed. Tests walking, breaking, placing, inventory, flying, night, saves, direct opening of the file |
| H+0:15 – 0:17 | Finds that jumping can never work; fixed and checked again after the compaction |
| H+0:18 – 0:19 | Tests walking, sprinting and sneaking speeds; the player keeps ending up in water |
| H+0:20 | README, summary; stops on its own |

## Observations

- The same setup gave 66 in run 4 with a very different game: run 4 tried much more (tools, crafting, hunger, mobs) with display faults everywhere; run 5 does little, but most of it works.
- A third of run 4's tokens (112K instead of 314K) for about the same score.
- The water trap: swimming up stops about 0.1 block below the lowest bank. On 30 shores tried by script, the player never got out.
- The missing biomes come from one wrong constant in the 2D noise: the values never reach the limits for desert, snow or forest. The agent did not look for the other biomes, and its README announces them.
- Testing by playing paid off: jumping, moving and loading were all broken in the first version, and all three were fixed.
