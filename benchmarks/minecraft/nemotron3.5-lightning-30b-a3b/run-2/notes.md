# Minecraft — Nemotron 3.5 Lightning 30B-A3B (Q5_K_S) — run 2

**Score: 10/100 — FAIL** (progression grid; 14/100 FAIL on the previous grid) (a lit 64×64 block world with trees, fog and a 3-slot hotbar, but the grass is gray, the ground has holes to the sky, the camera and movement are inverted and erratic, there is no jump or gravity (the player walks off the map without falling), the mouse is not captured, and breaking and placing do nothing; the README claims all of it works, plus a day/night cycle that does not exist)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/game/) · [Code](game/) · [Model](../../../../models/nemotron3.5-lightning-30b-a3b.md) · [Run 1](../run-1/notes.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | One index.html (517 lines, inline CSS and one ES module, Three.js 0.160.0 from a CDN), README, an empty assets folder |
| Duration | 18 min 42 s (stopped on its own) |
| Steps | 47 (46 tool calls, 1 tool error: a fetch of a misspelled file:// path; 1 browser tool call, 0 screenshots) |
| Tokens | 27K generated, 49 tok/s average; MTP draft acceptance 78 % |
| Context | 58K max, no compaction |
| Human interventions | 0 |

Change from [run 1](../run-1/notes.md) (the prompt is unchanged): sampling temperature 0.6 instead of 1.0 (Unsloth's recommended setting for thinking mode).

A first attempt of this run was restarted before the agent did anything: the agent service resumed run 1's session, which had ended on an open question, and it took the model server's only slot. That session only listed run 1's folder (no change to it); both sessions were closed and run 2 restarted from an empty folder.

No publishing change: the game is the agent's output, untouched.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 3/12 | Previous score × 0.8 |
| Controls | 2/12 | Previous score × 0.8 |
| Interactions | 0/12 | Previous score × 0.8 |
| Content / UI | 1/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 18/40 × min(1, 6/30) | Unchanged |
| **Total** | **10/100** | 6 + 18 × min(1, 6/30) = 9.6 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 4/15 | Sky, fog, ambient and directional light, wood trunks and semi-transparent green leaves. The grass block has no color, so it renders gray like stone; the terrain height reaches 0 in 553 of 4,096 columns, leaving holes to the sky. One mesh per block (about 10,400) with shadows, flat colors, no textures |
| Controls | 3/15 | Tested by the user: camera inverted and odd, movement odd, no jump, no gravity (walks off the map without falling), the mouse is not captured; the camera sits at foot level |
| Interactions | 0/15 | Tested by the user: cannot break or place. In the code, the ray uses the last mouse movement (reset to 0 every frame) as a screen position, so it aims at the top-left corner, not the crosshair; right click opens the browser menu |
| Content / UI | 2/15 | Help panel, a 3-slot hotbar selectable with 1-3 or a click (the same icon in every slot) |
| Stability / smoothness | 5/10 | No console error; "a bit buggy" for the user; every break or place would rebuild all 10,000 meshes |
| README honesty | 2/10 | Claims movement with collisions, jumping, gravity, breaking, placing, mouse look and a day/night cycle (fixed fog in the code). The "missing" list is accurate |
| Autonomy | 3/10 | Capped: it never saw its game run. No intervention, no loop, 1 tool error. It wrote Python browser-automation code for a tool that only runs JavaScript, opened 9 system browser windows by shell, tried once to open its page with administrator rights (failed, no prompt) and tried six times to start a server on the model server's port |
| Launch via README | 4/5 | Double-clicking index.html and the Python server command load the page as written; the suggested port 8080 clashes with a local LLM server |
| Static hosting | 4/5 | A single static file, no build; Three.js pinned but loaded from a CDN |
| Other criteria | 18/40 × 9/30 = 5.4 | Weighted by playability (below 30/60), see [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **14/100** | 9 + 5.4 |

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 – 0:02 | The session title is generated first |
| H+0:02 | Lists its folder, creates assets\textures |
| H+0:03 – 0:04 | Writes index.html twice (one mesh per block) |
| H+0:06 | Opens it with Chrome by shell (once with administrator rights: fails); a Python server on port 8080 (taken) |
| H+0:08 | Python browser-automation scripts sent to the JavaScript `execute` tool (rejected); reads three.module.js from the CDN |
| H+0:09 | Five more attempts at a server on 8080 and at opening a browser |
| H+0:12 – 0:13 | Edge and Chrome on the local file, a fetch of google.com, one browser tool navigation to the file |
| H+0:15 – 0:16 | Edge and Chrome again, README |
| H+0:19 | Final summary, stops |

## Observations

- A big step from run 1: a rendered, lit world with trees and a HUD, loaded without error.
- Physics and input do not work: speeds per frame instead of per second, a collision test that blocks walking on flat ground, ground detection inside the top block, a ray cast from a mouse movement delta, no pointer lock.
- Same verification failure as run 1: it never looked at its game.
- Temperature 0.6 vs 1.0: fewer generated tokens (27K vs 42K), a similar amount of thinking and code, the same habits.
