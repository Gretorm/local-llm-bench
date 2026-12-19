# Nemotron 3.5 Lightning 30B-A3B

| | |
|---|---|
| Weights | `NVIDIA-Nemotron-3.5-Lightning-30B-A3B-Q5_K_S.gguf` (24.76 GB), [bartowski/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-GGUF](https://huggingface.co/bartowski/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-GGUF) (imatrix quant, MTP layer included) |
| Base | [nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16) (OpenMDW-1.1). Hybrid Mamba-2 + Mixture-of-Experts + attention: 52 layers (23 Mamba-2, 23 MoE, 6 attention), about 31.6B parameters, about 3B active (6 of 128 experts + 1 shared); native context up to 1M; one multi-token prediction (MTP) layer. Text only. The publisher reports 70.1 on SWE-bench Verified and 44.4 on Terminal-Bench 2.1 |
| Engine | llama.cpp b11642, Vulkan build |
| Memory | 14.6 GB of VRAM, the experts of 12 of the 24 MoE layers in system RAM |

## Server settings

```
-ngl 99 --n-cpu-moe 28 -fa on -c 131072 -np 1 -ctk q8_0 -ctv q8_0
--spec-type draft-mtp --spec-draft-n-max 2 -ctkd q8_0 -ctvd q8_0
--temp 1.0 --top-p 0.95 --top-k 0 --min-p 0.0 --reasoning-budget 8192
--ctx-checkpoints 16 --cache-ram 4096
```

- Run 1: these settings (the model card's sampling).
- Run 2: `--temp 0.6` (Unsloth's recommended setting for thinking mode).
- `--n-cpu-moe 28` keeps the experts of the first 28 layers in RAM; layers alternate Mamba and MoE, so that is 12 expert layers.
- Only the 6 attention layers (and the MTP layer) have a KV cache: 0.48 GB at 131K tokens with an 8-bit cache.
- Thinking is on (the chat template's default). Speculative decoding with the built-in MTP head.

## Quant choice

The hidden size (2688) and expert size (1856) are not multiples of 256, so k-quants and i-quants cannot be used for most tensors and llama.cpp falls back to the legacy formats: every "Q2" to "Q4" file is about 19-20 GB with Q4_0 experts, and the bigger names use Q5_0, Q5_1 or Q8_0 experts. No quant fits in 16 GB.

| Config | Experts in RAM | VRAM | tok/s (temperature 0, short → 20K) | tok/s at temperature 1.0, 20K | Prompt tok/s at 20K |
|---|---|---|---|---|---|
| **Q5_K_S (Q5_1 experts) + MTP** | **12 of 24 layers** | **14.6 GB** | **50 → 55** | **47-52** | **505** |
| Q5_K_S + MTP | 13 layers | 13.7 GB | 45 → 49 | — | 471 |
| Q4_0 + MTP | 8 layers | 14.9 GB | 65 → 75 | 67 | 869 |
| Q4_0 + MTP | 9 layers | 14.2 GB | 70 → 71 | — | 812 |

Q5_K_S is the most precise quant that keeps a usable speed (above 30 tok/s with 20K tokens of context) at the benchmark's settings.

## Runs

| Benchmark | Run | Score | Notes |
|---|---|---|---|
| Minecraft | 1 | 0/100 FAIL (progression grid; was 0) | [notes](../benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-1/notes.md) |
| Minecraft | 2 | 10/100 FAIL (progression grid; was 14) | [notes](../benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/notes.md) |

Both runs produce a single small HTML file and never check it: the agent ignores its browser tool, opens the system's browsers by shell commands it cannot see, and reports a playable game. Run 2 draws a world, but its movement, camera and block interactions do not work.
