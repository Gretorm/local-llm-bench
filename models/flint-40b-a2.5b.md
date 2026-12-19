# Flint 40B-A2.5B

| | |
|---|---|
| Weights | `flint-UD-Q4_K_XL.gguf` (25.05 GB), [unsloth/flint-GGUF](https://huggingface.co/unsloth/flint-GGUF) |
| Base | [RecursiveSI/flint](https://huggingface.co/RecursiveSI/flint) (Apache-2.0), built for local coding agents. Mixture-of-Experts: 49 layers (2 dense, 47 MoE with 256 experts, 6 active + 1 shared), 39.8B parameters, about 2.5B active; 14 full-attention layers and 35 sliding-window layers (window 513); context 262K. Text only, thinking always on. The publisher reports 74.2 on SWE-bench Verified and 54.9 on Terminal-Bench 2.1 |
| Engine | llama.cpp b12128, Vulkan build |
| Memory | 13.7 GB of VRAM, the experts of 26 of the 47 MoE layers in system RAM |

## Server settings

```
-ngl 99 --n-cpu-moe 28 -fa on -c 131072 -np 1 -ctk q8_0 -ctv q8_0
--temp 1.0 --top-p 0.95 --top-k 20 --min-p 0.0 --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 4096
```

- Sampling from the model card.
- `--n-cpu-moe 28` keeps the experts of the first 28 layers in RAM; layers 0-1 are dense, so that is 26 expert layers (about 0.54 GB each).
- Only the 14 full-attention layers keep a full KV cache: about 1.95 GB at 131K tokens with an 8-bit cache.
- The server runs behind a small proxy that replaces images with a text note: the agent harness sends images even to text-only models, and the server rejects them (see run 1).

## Quant choice

The KV cache is small, so about 10.5 GB of VRAM is left for the weights; every quant above about 14.5 GB keeps part of the experts in RAM, and with about 2.5B active parameters the CPU part stays fast. UD-Q4_K_XL, the biggest Unsloth quant below Q5, keeps a usable speed:

| Config | Experts in RAM | VRAM | tok/s (temperature 0, short → 20K) | tok/s at temperature 1.0 | Prompt tok/s at 20K |
|---|---|---|---|---|---|
| **UD-Q4_K_XL** | **26 of 47 layers** | **13.7 GB** | **39-41 → 40** | **40** | **377** |
| UD-Q4_K_XL | 24 layers | 13.7 GB + 1.2 GB spilled | 42 → 34 | 33 | 367 |
| UD-Q4_K_XL + DFlash drafter, 16 tokens | 26 layers | 14.6 GB | 30 → 27 | 28-29 | — |
| UD-Q4_K_XL + DFlash drafter, 3 tokens | 26 layers | 14.5 GB | 45 → 41 | 39-41 | — |

Flint has no multi-token prediction head. A third-party DFlash drafter ([incoai/Flint-DFlash2-GGUF](https://huggingface.co/incoai/Flint-DFlash2-GGUF)) was tested and not used: with half of the experts in RAM, checking the drafted tokens costs more CPU work than it saves.

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 20/100 FAIL (progression grid; was 28) | [notes](../benchmarks/minecraft/flint-40b-a2.5b/run-1/notes.md) |

Run 1 produces a well-organized, no-build game and checks it in the browser, but misses that the player spawns stuck in a terrain cliff and that only a few chunks are ever drawn. Two interventions for a web server started in the foreground; one harness failure (an image sent to a text-only model) fixed with a proxy.
