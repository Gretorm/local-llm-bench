# Groot 19B-A3B

| | |
|---|---|
| Weights | `Groot-19B-A3B-261023.i1-Q4_K_M.gguf` (11.66 GB, runs 1-2) and `Groot-19B-A3B-261023.i1-Q6_K.gguf` (15.62 GB, run 3), [mradermacher/Groot-19B-A3B-261023-i1-GGUF](https://huggingface.co/mradermacher/Groot-19B-A3B-261023-i1-GGUF) (imatrix quants, MTP head included); vision projector `mmproj-Groot-19B-A3B-261023-BF16.gguf` (0.90 GB) from the publisher's [GGUF repo](https://huggingface.co/GrootTeam/Groot-19B-A3B-261023-GGUF) |
| Base | [GrootTeam/Groot-19B-A3B-261023](https://huggingface.co/GrootTeam/Groot-19B-A3B-261023) (Apache-2.0), derived from Qwen3.6-35B-A3B: 128 experts per layer instead of 256, post-trained on less than 0.1B tokens. Mixture-of-Experts, 19B parameters, about 3B active (8 of 128 experts + 1 shared), 40 layers of which 30 linear-attention (Gated DeltaNet) and 10 full-attention; native context 262144; one multi-token prediction (MTP) layer; vision encoder. The publisher reports higher scores than Qwen3.6-35B-A3B on 12 of 16 benchmarks, with shorter answers |
| Engine | llama.cpp b11642, Vulkan build |
| Memory | i1-Q4_K_M: 13.6 GB of VRAM, everything on the GPU. i1-Q6_K: 14.5 GB, the experts of 10 layers in system RAM. Vision projector on the CPU |

## Server settings

```
-ngl 99 -fa on -c 131072 -np 1 -ctk q8_0 -ctv q8_0
--spec-type draft-mtp --spec-draft-n-max 2 -ctkd q8_0 -ctvd q8_0
--mmproj mmproj-Groot-19B-A3B-261023-BF16.gguf --no-mmproj-offload
--temp 1.0 --top-p 0.95 --top-k 20 --min-p 0.0 --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 4096
```

- Run 1: these settings, the same as its base model's run (sampling from the model's `generation_config.json`).
- Run 2: `--temp 0.6 --presence-penalty 0.0` (the card's setting for precise web coding).
- Run 3: as run 2 with the i1-Q6_K file and `--n-cpu-moe 10`.
- Only the 10 full-attention layers have a KV cache: 1.36 GB at 131K tokens with an 8-bit cache.
- Thinking is on (the chat template's default). The vision projector runs on the CPU, so the agent receives browser screenshots as images.
- Speculative decoding with the built-in MTP head: 175 vs 147 tok/s at temperature 0, the same speed at temperature 1.0.

## Quant choice

| Config | Experts in RAM | VRAM | tok/s (temperature 0, short → 20K) | tok/s at temperature 1.0, 20K | Prompt tok/s at 20K |
|---|---|---|---|---|---|
| **i1-Q4_K_M + MTP** | **none** | **13.6 GB** | **156 → 176** | **155-164 (140-157 with a WebGL game running in the browser)** | **3,174** |
| i1-Q4_K_M, no MTP | none | 13.1 GB | 165 → 147 | 146-147 (with the WebGL game) | 3,810 |
| i1-Q6_K + MTP | 11 layers | 14.2 GB | 69 → 62 | 58-60 | 1,045 |
| i1-Q6_K + MTP | 8 layers | 15.1 GB | 79 → 67 | 53-71 | 1,259 |

i1-Q4_K_M is the biggest quant that fits entirely in VRAM with the benchmark's context, with room left for the browser the agent drives. i1-Q6_K (run 3) was tried to see whether a more precise quant would avoid the model's three.js mistakes: it did not, at less than half the speed.

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 2/100 FAIL (progression grid; was 2) | [notes](../benchmarks/minecraft/groot-19b-a3b/run-1/notes.md) |
| Minecraft | 2 | 0/100 FAIL (progression grid; was 0) | [notes](../benchmarks/minecraft/groot-19b-a3b/run-2/notes.md) |
| Minecraft | 3 | 2/100 FAIL (progression grid; was 2) | [notes](../benchmarks/minecraft/groot-19b-a3b/run-3/notes.md) |

All three runs fail the same way: a small plan (200-700 lines), three.js calls that do not exist or draw nothing, and a check that stops at "no console error". In every run it opened its own game with the browser tool, but it never took a screenshot.
