# Minecraft — Inkling 2 Mini 26B-A3B (UD-IQ4_XS) — run 1

**Score: 49/100 — PARTIAL** (progression grid; 63/100 PARTIAL on the previous grid) (a no-build voxel game with procedurally textured terrain, trees, flowers and ores, a sky shader with a day/night cycle, clouds and stars, a 9-block hotbar, placing and breaking, walking, sprinting and jumping with collisions, hearts with fall damage, regeneration, void death and respawn, and synthesized sounds; but there is no inventory, crafting or mobs, breaking is instant, and water is never generated (the terrain always stays above the water level); the README claims an ocean, swimming, hold-to-break animations and R to respawn, which do not work)

[▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/inkling2-mini-26b-a3b/run-1/game/) · [Code](game/) · [Model](../../../../models/inkling2-mini-26b-a3b.md)

| | |
|---|---|
| Agent | opencode 2.1.2 |
| Output | index.html, style.css, 10 ES modules (main, world, textures, sky, player, mesher, audio, blocks, noise, hud; about 1,750 lines), three.js 0.187 installed with npm and copied into `vendor/`, Launch.bat, README; not committed by the agent |
| Duration | 3 h 48 min (stopped on its own), about 1 h of it lost to a slowed model server (see below) |
| Steps | 365 (363 tool calls: 208 shell commands, 41 of them failing, mostly on PowerShell quoting; 82 browser tool scripts; 22 screenshots read as images) |
| Tokens | 229K generated, 23.5 tok/s average (37 at the start, 16 at the end) |
| Context | 123K max, 3 automatic compactions |
| Human interventions | 0 |

**Server slowdown (not counted against the model).** After about an hour, with the context near 110K tokens, Windows moved about 2.8 GB of the model server's GPU buffers to shared system memory. Generation fell from 26-37 to 16-20 tokens per second and prompt processing from 400-600 to 35-100 tokens per second for the rest of the run. The server was not restarted.

**Evaluation limits.** Movement, jumping, collisions, placing, breaking, the hotbar, fall damage, death and respawn were tested in a browser without pointer lock (the game has a fallback mode), with keyboard events and the game's own debug hook. Mouse look with pointer lock, the real mouse buttons and smoothness were then checked by the user in their own browser.

## Score

Re-scored with the progression grid of [PROTOCOL.md](../../../../PROTOCOL.md) (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression added). The detailed table below uses the previous grid.

| Criterion | Score | Why |
|---|---|---|
| Rendering | 7/12 | Previous score × 0.8 |
| Controls | 7/12 | Previous score × 0.8 |
| Interactions | 7/12 | Previous score × 0.8 |
| Content / UI | 4/9 | Previous content without crafting |
| Progression | 0/15 | No drops into an inventory, no crafting |
| Other criteria | 29/40 × min(1, 25/30) | Unchanged |
| **Total** | **49/100** | 25 + 29 × min(1, 25/30) = 49.2 |

## Score on the previous grid

| Criterion | Score | Why |
|---|---|---|
| Rendering | 9/15 | Procedural per-face textures (grass top and side, dirt, stone, ores, planks, logs, leaves, sand, gravel, glass), trees, flowers, a gradient sky shader with sun and moon, clouds, stars, day, dusk and night lighting, a block highlight box. But water never appears (in 4 test worlds the ground stays between heights 37 and 76, the water level is 28), leaves are opaque, nights are almost black, no block light, no held item, no crack animation; the highlight is one block off when the view is exactly aligned with an axis |
| Controls | 9/15 | Walking, sprinting, jumping, gravity and collisions work. Mouse look works (user test). No sneaking, flying or swimming (there is no water) |
| Interactions | 9/15 | Placing and breaking work and render correctly, hotbar selection with 1-9 and the wheel. Breaking is instant (no break time, no drops), the 9-block palette is infinite, and the mouse buttons are swapped compared with Minecraft (left places, right breaks) |
| Content / UI | 7/15 | Start screen with the controls, 10 hearts with fall damage, regeneration, a low-health vignette, void death and a death screen with a working Respawn button, FPS counter, hint bar, synthesized sounds (dig, place, break, hurt, jump, steps; M to mute). No inventory, crafting, mobs, hunger or saves |
| Stability / smoothness | 7/10 | No console error; smooth in the user's browser (frame rate not measured) |
| README honesty | 5/10 | Claims an ocean and swimming (never generated), hold-to-break with per-block animations (breaking is instant), a swimming sound (none), R to respawn (only the button works) and capsule collision (boxes). The "missing" list (no inventory, crafting, mobs, saves) is accurate |
| Autonomy | 7/10 | No intervention, stopped on its own, tested its game thoroughly in the browser tool and fixed what it saw. But it lost about 25 minutes to PowerShell quoting while repeating that it would use the edit tool (it never did), corrupted and then repaired two of its own files, and once created a folder outside its own (removed at the next command) |
| Launch via README | 5/5 | Launch.bat or `python -m http.server 8000` then http://localhost:8000/ load the game as written |
| Static hosting | 5/5 | Static files, no build, three.js stored in the folder |
| Other criteria | 29/40 × min(1, 34/30) = 29 | See [PROTOCOL.md](../../../../PROTOCOL.md) |
| **Total** | **63/100** | 34 + 29 |

The trivial blocker rule does not apply: the game is playable as delivered.

## Timeline

| Time (from start) | Event |
|---|---|
| H+0:00 | Lists its folder, checks Node, npm and Python, queries npm for three.js |
| H+0:04 | Installs three.js 0.187 with npm and copies its two module files into `vendor/` |
| H+0:11 – 0:50 | Writes the modules, the page and the styles, with long thinking between files |
| H+1:03 | First automatic context compaction |
| H+1:16 – 1:46 | Edits its files with inline Python through PowerShell: quoting failures, an invalid line of JavaScript, a folder created outside its own (removed at once), two files re-encoded by mistake and then repaired; switches to patch scripts written to files |
| H+1:47 | Syntax-checks every module with Node, writes Launch.bat, starts a local web server in the background |
| H+1:50 – 2:01 | Opens the game in the browser tool; pointer lock is refused in the headless browser, so it adds a mode without it |
| H+2:01 | Sees "You died" right after Play and looks for a fall into the void; the real cause is the death screen being visible from the start, fixed later |
| H+2:19 | Second compaction; adds a debug hook on `window` to drive its tests |
| H+2:30 – 3:30 | Tests placing, breaking, fall damage, regeneration, death, respawn, night and dusk from screenshots; fixes the hotbar order, the highlight and the respawn |
| H+3:31 | Third compaction; final code review, deletes its screenshots and temporary scripts |
| H+3:44 – 3:48 | Writes the README, final browser check, summary |

## Observations

- The most complete structure so far on this setup: separate modules for the world, meshing, textures, sky, player, sounds and interface, all procedural and static.
- Real end-to-end testing: a fallback mode for headless browsers, a debug hook, and many scripted checks with screenshots it could read (vision model).
- PowerShell was its weak point: inline Python with quotes and pipes, `&&`, `head` and `mkdir -p` failed or did something else.
- Very long thinking (about 390,000 characters in total); with the slowed server, nearly four hours for about 1,750 lines of game code.
- Its tests missed that water never generates and that R does not respawn, and the README describes those features anyway.
