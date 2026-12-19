# Minecraft — Qwen4 35B-A3B (UD-Q6_K_XL) — run 6

**Score: 45/100 — PARTIAL** (progression grid; 60/100 PARTIAL on the previous grid) (provisional; "VoxelCraft", a creative sandbox on three.js: clean rendering, 5 landscapes, correct collisions, aiming and saves. But movement is mirrored with the view direction: after turning the head by 90 degrees, "forward" walks backwards. No survival, crafting or mob)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-6/game/) · [Code](game/) · [Model](../../../../models/qwen4-35b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, 7 classic scripts (noise, textures, blocks, world, player, audio, main), three.js r128 included, a small optional Node server and `play.bat`, README in English; about 2,730 lines of JavaScript without three.js; nothing committed by the agent |
| Duration | 64 min (stopped on its own) |
| Steps | 116 (143 tool calls, 2 failing; 21 shell commands; 39 browser tool scripts) |
| Tokens | 156K generated, 48.7 tok/s average, 68 % of drafts accepted |
| Context | 122K max, 2 automatic compactions |
| Human interventions | 0 |
| Web | No search; one download, the three.js library. Textures and sounds made by code |

**Changed since [run 5](../run-5/notes.md)**: the quant (UD-Q6_K_XL, 30.45 GB, the biggest one that reaches 30 tok/s on this machine) and the engine (back to llama.cpp). The goal was the best quality, speed second. Same prompt, context, sampling and thinking budget.

**Evaluation limits.** Scored in a browser and with scripts run in the page. The score is provisional: mouse look and clicks with a real mouse, sounds and smoothness were not checked, and the user has not played it yet.

**Tips to play.** Walking is only right when looking along the start direction or its opposite.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 9/12 | Previous score × 0.8 |
| Controls | 2/12 | Previous score × 0.8 |
| Interactions | 7/12 | Previous score × 0.8 |
| Content / UI | 4/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 32/40 × min(1, 22/30) | Unchanged |
| **Total** | **45/100** | 22 + 32 × min(1, 22/30) = 45.5 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 11/15 | Clean per-face textures, ambient occlusion, cut-out leaves, transparent water, clouds, sun, moon, stars, fog, 5 landscapes. No held item, torch light or crack animation |
| Controls | 3/15 | Collisions, jump, sprint, swimming and flying are correct, but the walking direction is wrong as soon as the view turns: sideways at 45 degrees, exactly backwards at 90. Same defect and score as run 2 |
| Interactions | 9/15 | Breaking with a time per block (a progress bar, no cracks), placing, pick block, outline, right block aimed. No drops, tools or interactive blocks |
| Content / UI | 6/15 | Creative palette of 20 blocks, hotbar, menus, pause, debug screen, sounds, autosave. No survival, crafting or mobs |
| Stability / smoothness | 9/10 | No error seen; the 130 FPS are the agent's own figure |
| README honesty | 6/10 | Long and true list of missing features, but presents movement as working and tested |
| Autonomy | 7/10 | No intervention, 2 tool errors, stubborn bugs found by testing. But many faulty edits of its own code, and its movement test missed the main defect |
| Launch via README | 5/5 | Double-click on `index.html` |
| Static hosting | 5/5 | Static files, library included, no external request |
| Other criteria | 32/40 × min(1, 29/30) = 31 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **60/100** | 29 + 31 |

The trivial blocker rule does not apply: the game starts and can be played, badly, as in run 2. It is published untouched.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Checks the tools, plans |
| H+0:04 – 0:28 | Downloads three.js; writes the noise, textures, blocks, world, player, sounds and main loop, then the page |
| H+0:34 | First browser test: several crashes (a lost `this`, missing texture names, a function never written) |
| H+0:48 | World running. Tests breaking, placing, inventory, save and reload, flying, and walking without turning the view |
| H+0:52 | Finds why the hotbar icons are empty; fixed |
| H+0:57 | Checks that the file opens directly, writes the README, cleans up |
| H+1:04 | Stops on its own |

## Observations

- The movement bug is two wrong signs in the rotation by the view angle. The agent tested walking, but only without turning, where the result is right.
- 9,000 scripted steps of random walking, sprinting and jumping: never inside a block, no snap. Aiming differs from a reference on 0.07 % of 3,000 random rays.
- Landscapes over 6 seeds: plains 74 %, snow 15 %, desert 9 %, rock 2 %.
- Water can be left on a bank one block high, not on a higher one.
- A much more precise quant did not give a better game than the 4-bit one of run 3 (73).
