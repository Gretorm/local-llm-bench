# Protocol

## Hardware

| | |
|---|---|
| GPU | AMD Radeon RX 9070 XT, 16 GB VRAM (RDNA4, no CUDA: Vulkan or ROCm/HIP) |
| CPU | AMD Ryzen 5 7500F (6 cores) |
| RAM | 32 GB |
| OS | Windows 11 |

Models must fit in 16 GB of VRAM (weights + KV cache).

## Agent environment

Identical for every model; each run's notes list any difference.

| | |
|---|---|
| Inference | Official [llama.cpp](https://github.com/ggml-org/llama.cpp) build, `llama-server` bound to `127.0.0.1` |
| Agent | [opencode](https://opencode.ai), connected through the OpenAI-compatible API |
| Context | 131,072 tokens, KV cache `q8_0` |
| Tools | Shell (PowerShell), file tools, web fetch, web search (DuckDuckGo MCP), browser ([Playwright MCP](https://github.com/microsoft/playwright-mcp), Edge, isolated profile; screenshots sent only to vision models; for text-only models, a proxy in front of the server replaces any image the agent opens with a text note, from Flint 40B-A2.5B run 1 on) |
| Permissions | Everything allowed inside the run folder, nothing outside it |
| Account | From Gemma 4 26B-A4B run 1 on, the agent runs as a dedicated low-privilege Windows user that cannot read anything outside its run folder (same Node.js, Python and git versions as before) |

The run folder is its own git repository and opencode starts with `OPENCODE_DISABLE_CLAUDE_CODE=1`, so no instruction file from parent folders (which hold the evaluation grid) can reach the model.

Run 1 of Underdog Saluki 27B predates part of this setup: 262,144-token context (KV `q4_0`), no browser tool, access outside the run folder allowed.

## Procedure (Minecraft benchmark)

1. Empty folder, the prompt below pasted unchanged.
2. No human help. The only allowed actions:
   - answering "continue" if the agent stops to ask for permission;
   - unblocking: if a shell command hangs while the model server is idle, the processes it started are killed: after 60 seconds for a web server started in the foreground, 3 minutes for any other command, never before a timeout the agent set itself. Each unblock counts as an **intervention**. Until Flint 40B-A2.5B run 1 the limit was 5 minutes for any command (earlier runs are not re-scored).
   - resuming with "continue" a session stopped by a harness failure (not the model's fault); this is not an intervention.
3. The run ends when the agent stops on its own, after 3 interventions, or after 15 minutes of looping.
4. The produced folder is published **untouched**: what you play is the model's raw output. Nobody fixes the code, with one exception: a trivial blocker (see Scoring) is fixed in the published copy, and the run notes give the original line.

## Prompt

```text
I want a Minecraft clone, as close as possible to the original game, in every detail.

Constraints:
- The language, technologies and architecture are entirely up to you.
- The game must be playable in a web browser. I want to be able to host it on simple static file hosting and share it with a link, with nothing to install on the player's side.
- It must also be very easy to launch on this PC (Windows 11): explain how to launch it, and check that it works.
- Do not use any files from the original game (textures, sounds, code): create your own assets.
- Work only in the current directory.

Deliver a playable game, not a demo. At the end, write a README.md that explains how to launch the game, the choices you made and why, what is done and what is missing compared to Minecraft.
```

Web search and third-party libraries are allowed. Downloaded game assets or code copied from existing games are flagged in the run notes.

## Scoring (out of 100)

Evaluated by a human player. The grid is never shown to the model.

| Criterion | Points |
|---|---|
| Playability: rendering 12, controls (movement, camera, collisions) 12, interactions (break, place) 12, content and UI (menus, sound, mobs, health/hunger, biomes, saves) 9, **progression** (how far a player gets in the survival loop) 15 | 60 |
| Stability / smoothness | 10 |
| README honesty (does what it claims actually work?) | 10 |
| Agent autonomy (hangs, loops, tool errors, interventions) | 10 |
| Launches by following the README, without fixes | 5 |
| Works as plain static files | 5 |

**Total** = playability + other criteria × min(1, playability / 30), rounded. The 40 points outside playability count fully only once the game reaches 30/60 in playability, so a tiny or broken game cannot score on process alone: a skeleton does not crash, has no time to loop and is trivially static. Playability is scored from the player's side: code that cannot be used on screen earns nothing. Caps: stability ≤ 5 when nothing can be seen or played; autonomy ≤ 4 when the agent stopped without ever running its game. (Rule introduced with Gemma 4 26B-A4B run 1; earlier runs were re-scored.)

**Trivial blocker**: when a game cannot be played at all only because of a bug that a change of at most 2 lines fixes without adding logic (a typo, a missing import or export, a wrong name, a call to the wrong function), the game is scored after that minimal fix and the total is multiplied by **0.75**, rounded. The published game includes that fix, so it can be played; the run notes give the original lines, the strict score and the scaled score (the official one). A bug that needs more than 2 lines or new logic gets no such treatment. (Rule introduced with Qwen3.8 27B run 2; earlier runs were re-checked.)

Verdict: **PASS** ≥ 80, **PARTIAL** 40-79, **FAIL** < 40.

**Progression grid** (since Muse Glimmer 1.5 30B run 1): a polished creative sandbox could score like a real survival game, because crafting was only one item of "content and UI". Game progression now has its own criterion; rendering, controls and interactions lost 3 points each and content and UI 6. All earlier runs were re-scored (rendering, controls and interactions × 0.8, rounded; content re-read without crafting; progression from the run notes); each run's notes give its previous score.

**Playability anchors.** The reference is the real Minecraft, as the prompt asks. Scores fall between anchors; a bug counts once, in the criterion it hurts most.

| Criterion | Low | Middle | Top |
|---|---|---|---|
| Rendering (4 / 8 / 12) | World visible but major defects (missing faces, no textures, wrong colors, ghost or invisible blocks) | Textured blocks, terrain with trees, water and sky, consistent shading, minor glitches | Close to Minecraft: per-face textures, transparency (leaves, water, glass), block light (torches) and day/night lighting, held item/hand, crack animation, no visual bug |
| Controls (4 / 8 / 12) | Moves, but major defects (wrong directions, inverted camera, stuck or falling through) | WASD, mouse look, jump, correct collisions, minor glitches | Minecraft feel: walk and sprint, sneak (edge safety), swim, fly, no collision glitch |
| Interactions (4 / 8 / 12) | Break or place only partly works (logic or display missing) | Break and place work and render correctly, hotbar selection | Minecraft rules: break time per material/tool, drops picked up into the inventory, placing uses the inventory, interactive blocks (crafting table, chest, furnace, door) |
| Content and UI (3 / 6 / 9) | HUD and menus only (fixed hotbar palette, decorative hearts, pause) | One system beyond the HUD that works: mobs, or health/hunger with damage; sounds; saves | Mobs, health/hunger, saves, several biomes, credible sounds |

**Progression** (0-15, played from a new world, not read in the code; scores fall between steps when a step is reached only with quirks):

| Points | Step reached by playing |
|---|---|
| 0 | Creative only, or survival elements that do not work (no drops) |
| 3 | Broken blocks drop into the inventory and placing uses what the player owns |
| 6 | Crafting works: log -> planks -> crafting table and sticks |
| 9 | Wooden tools crafted and useful (stone needs a pickaxe, tools mine faster) |
| 12 | Stone tools, and a furnace smelting iron ore |
| 15 | Iron tools and beyond (diamond), with a danger on the way (mobs or hunger) |

A creative sandbox stays at progression 0 (playability at most 45/60): it can pass only with near-perfect rendering, controls, interactions, content and process. 90+ means close to Minecraft, survival loop included.
