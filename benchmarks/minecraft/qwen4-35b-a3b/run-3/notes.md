# Minecraft — Qwen4 35B-A3B (UD-IQ4_XS) — run 3

**Score: 73/100 — PARTIAL** (progression grid; 73/100 PARTIAL on the previous grid) (a no-build voxel game, "VoxelCraft", on three.js stored in the folder: survival and creative modes, crafting, a furnace, tools with durability, hunger, zombies, cows and pigs, torch light, day/night, saves and synthesized sounds. Very smooth, with correct movement and collisions, and the first game of this benchmark with real survival mechanics; but a broken block stays drawn on screen, the first spawn in a new survival world is a deadly fall, mobs cannot be hit, part of the inventory is shifted, and the world has no ore, almost no cave and fewer biomes than announced)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-3/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 9 classic scripts (util, textures, blocks, world, audio, entities, player, ui, main; about 4,460 lines with the page and styles), three.js r128 downloaded into `js/vendor/`, `play.bat`, README in English, 2 screenshots; committed by the agent |
| Duration | 82 min (stopped on its own) |
| Steps | 364 (395 tool calls, 2 failing: reads outside its folder denied; 51 shell commands; 142 browser tool scripts; screenshots read as images) |
| Tokens | 275K generated, 75.4 tok/s average (59-89 on long answers), 65 % of MTP drafts accepted |
| Context | 121K max, 3 automatic compactions |
| Human interventions | 0 |
| Web | three.js r128 downloaded from cdnjs; no search, no other download: textures painted on a canvas, sounds synthesized with WebAudio |

**A bigger quant, and faster.** Run 2 used UD-IQ3_XXS at 46 tok/s. Run 3 uses UD-IQ4_XS with an expert cache in VRAM, the other experts pinned in system RAM and the updated MTP drafter: 75 tok/s. See the [model page](../../../../models/qwen4-35b-a3b.md).

**Score raised after review.** First scored 56, from script tests only. Raised to 73 after the user played the game: very smooth, and the first one of this benchmark they really played. The first score was also harsher than the one given to Qwen3.8 27B run 1 for the same display bug.

**Evaluation limits.** Movement, collisions, crafting, mobs and world generation were checked by script in a browser without pointer lock. Real mouse play and smoothness were tested by the user in their own browser.

**Tips to play.** In survival, the first spawn kills the player: click Respawn. Pickaxes do not use the Minecraft recipe: they need 5 pieces of material in a T shape on the crafting table, and no stick.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 7/12 | Previous score × 0.8 |
| Controls | 10/12 | Previous score × 0.8 |
| Interactions | 7/12 | Previous score × 0.8 |
| Content / UI | 6/9 | Hunger, zombies, cows, pigs (cannot be hit), saves, two modes, options, sounds; almost uniform world |
| Progression | 10/15 | Drops, crafting, tools with durability, stone tools and a furnace; no ore in the world, so no iron; non-Minecraft pickaxe recipe, shifted main inventory, deadly first spawn |
| Other criteria | 33/40 × min(1, 40/30) | Unchanged |
| **Total** | **73/100** | 40 + 33 × min(1, 40/30) = 73 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 9/15 | Procedural per-face textures, ambient occlusion, see-through leaves, tall grass and flowers, transparent water, stars, day/night, torch light, crack stages, held block, 3D mobs. But water stands one block above the beaches with visible side walls, sand is overexposed, and a second world created without reloading keeps the first one on screen |
| Controls | 12/15 | Correct directions and collisions, jump, sprint, sneak with edge safety, creative flight, all smooth. The F5 outside views look away from the player, and Ctrl (sprint) + W is the browser's "close tab" shortcut |
| Interactions | 9/15 | Break times per material and tool, drops picked up, placing from the inventory, a working crafting table and furnace. But broken blocks stay drawn (the old chunk mesh is never removed from the scene) and attacks on mobs never land |
| Content / UI | 10/15 | Crafting, smelting, tools with durability, hunger, zombies, cows, pigs, saves, two modes, options, debug screen, sounds. But the main inventory slots are shifted, the pickaxe recipe is not Minecraft's, there is no ore (so no iron or diamond), the world is almost uniform, and the first spawn of a survival world is deadly (once per world) |
| Stability / smoothness | 9/10 | Very smooth, no crash. Old meshes pile up in memory at every edit, with no effect felt |
| README honesty | 5/10 | Clear, with a real list of missing features, but it announces 7 biomes, four ores, worm caves and F5 views that do not exist or do not work |
| Autonomy | 9/10 | No intervention, no loop, 2 minor tool errors, about 55 minutes of testing and a dozen bugs fixed. It missed the undrawn breaking and called combat verified without landing a hit |
| Launch via README | 5/5 | `play.bat` starts a local server and opens the browser; a manual command is documented |
| Static hosting | 5/5 | Static files, no build, no external request |
| Other criteria | 33/40 × min(1, 40/30) = 33 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **73/100** | 40 + 33 |

The trivial blocker rule does not apply: the game is playable as delivered, and it is published untouched.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Lists its folder, checks Node, Python and git; long planning |
| H+0:02 | Downloads three.js r128 into `js/vendor/` |
| H+0:04 – 0:21 | Writes the page, styles, textures, blocks, world, sounds, mobs, player, interface and main loop |
| H+0:25 | Compaction 1; first browser load, no console error |
| H+0:30 | Finds that the player can never be "on the ground", fixes it, checks walking and jumping with the keyboard |
| H+0:32 – 0:40 | Tests mining with pointer lock; fixes the missing item icons, the zombie attack, the crafting grid that never matched and the furnace |
| H+0:41 | Tests combat: the zombie kills the player, no hit lands on the zombie, combat is called verified |
| H+0:42 – 0:49 | Compaction 2; fixes a save made while dead and a respawn 90 blocks above the ground |
| H+0:51 – 1:02 | Tests eating, tool durability, the crafting table and torches at night; fixes swimming; tests flying, pause, saving and Continue |
| H+1:04 – 1:11 | Compaction 3; checks facts for the README in the code; writes and repairs `play.bat` |
| H+1:13 – 1:18 | Fixes the title footer and plants drawn in black |
| H+1:20 – 1:21 | Writes the README, commits, summary; stops on its own |

## Observations

- The two faults that ruined run 2, mirrored movement and broken collisions, are absent: this time the agent walked and jumped with the keyboard and found its own ground bug.
- The richest feature list of the three runs, and the first with crafting, smelting, tools, hunger and mobs.
- Breadth over checking: most features were tested one by one through page scripts, with given items and teleports, never by playing from a new world. That would have shown the deadly first spawn, the missing ores and the pickaxe recipe.
- Twice the tokens of run 2 (275K instead of 132K), so the run is longer (82 minutes instead of 56) despite the higher speed.
- 73 in 4 bits against 66 in 3 bits: with one run per quant, this does not prove that the bigger quant is better.
