# Local LLM Bench

Open-weight LLMs running **locally on a single consumer GPU** (AMD RX 9070 XT, 16 GB), used as autonomous coding agents. Each model gets the same prompt, no human help, and every game it produces is playable in the browser.

**Leaderboard with play links: https://gretorm.github.io/local-llm-bench/**

Protocol, prompt and scoring: [PROTOCOL.md](PROTOCOL.md)

## Minecraft clone

Models ranked by their best run; click a model to see all its runs.

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/qwen4-35b-a3b.md">Qwen4 35B-A3B</a></b> UD-IQ4_XS — <b>73/100</b> PARTIAL (best of 7 runs: run 3) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-3/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-3/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-3/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-1/game/) | **35/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-1/game) | UD-IQ2_XS | 0 h 43 | 131K (KV q8_0) | 85.9 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-2/game/) | **53/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-2/game) | UD-IQ3_XXS | 0 h 56 | 131K (KV q8_0) | 45.8 |
| 3 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-3/game/) | **73/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-3/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-3/game) | UD-IQ4_XS | 1 h 22 | 131K (KV q8_0) | 75.4 |
| 4 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-4/game/) | **69/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-4/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-4/game) | GSQ-RCO-IQ3_XXS | 0 h 55 | 131K (KV int8) | 121.3 |
| 5 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-5/game/) | **50/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-5/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-5/game) | GSQ-RCO-IQ3_XXS | 0 h 20 | 131K (KV int8) | 121.5 |
| 6 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-6/game/) | **45/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-6/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-6/game) | UD-Q6_K_XL | 1 h 04 | 131K (KV q8_0) | 48.7 |
| 7 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen4-35b-a3b/run-7/game/) | **45/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen4-35b-a3b/run-7/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen4-35b-a3b/run-7/game) | UD-Q6_K_XL | 0 h 59 | 131K (KV q8_0) | 47.3 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/muse-glimmer-1.5-30b.md">Muse Glimmer 1.5 30B</a></b> UD-Q3_K_XL — <b>60/100</b> PARTIAL (best of 1 run: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/game/) | **60/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/muse-glimmer-1.5-30b/run-1/game) | UD-Q3_K_XL | 0 h 32 | 131K (KV q8_0) | 37.1 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/qwen3.8-27b.md">Qwen3.8 27B</a></b> UD-IQ3_XXS — <b>56/100</b> PARTIAL (best of 2 runs: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen3.8-27b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen3.8-27b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen3.8-27b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen3.8-27b/run-1/game/) | **56/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen3.8-27b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen3.8-27b/run-1/game) | UD-IQ3_XXS | 3 h 27 | 131K (KV q8_0) | 18.2 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/qwen3.8-27b/run-2/game/) | **39/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/qwen3.8-27b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/qwen3.8-27b/run-2/game) | UD-IQ3_XXS | 3 h 38 | 131K (KV q8_0) | 23.5 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/inkling2-mini-26b-a3b.md">Inkling 2 Mini 26B-A3B</a></b> UD-IQ3_XXS — <b>55/100</b> PARTIAL (best of 2 runs: run 2) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/inkling2-mini-26b-a3b/run-1/game/) | **49/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/inkling2-mini-26b-a3b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/inkling2-mini-26b-a3b/run-1/game) | UD-IQ4_XS | 3 h 48 | 131K (KV q8_0) | 23.5 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/game/) | **55/100** PARTIAL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/inkling2-mini-26b-a3b/run-2/game) | UD-IQ3_XXS | 2 h 17 | 131K (KV q8_0) | 37.4 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/flint-40b-a2.5b.md">Flint 40B-A2.5B</a></b> UD-Q4_K_XL — <b>20/100</b> FAIL (best of 1 run: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/flint-40b-a2.5b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/flint-40b-a2.5b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/flint-40b-a2.5b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/flint-40b-a2.5b/run-1/game/) | **20/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/flint-40b-a2.5b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/flint-40b-a2.5b/run-1/game) | UD-Q4_K_XL | 1 h 04 | 131K (KV q8_0) | 38.6 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/underdog-saluki-27b.md">Underdog Saluki 27B</a></b> IQ2 mix — <b>15/100</b> FAIL (best of 2 runs: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/underdog-saluki-27b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/underdog-saluki-27b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/underdog-saluki-27b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/underdog-saluki-27b/run-1/game/) | **15/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/underdog-saluki-27b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/underdog-saluki-27b/run-1/game) | IQ2 mix | 2 h 45 | 262K (KV q4_0) | 41.6 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/underdog-saluki-27b/run-2/game/) | **0/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/underdog-saluki-27b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/underdog-saluki-27b/run-2/game) | IQ2 mix | 1 h 07 | 131K (KV q8_0) | 48.8 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/gemma4-26b-a4b.md">Gemma 4 26B-A4B</a></b> UD-Q4_K_M — <b>13/100</b> FAIL (best of 2 runs: run 2) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/gemma4-26b-a4b/run-2/play/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/gemma4-26b-a4b/run-2/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/gemma4-26b-a4b/run-2/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/gemma4-26b-a4b/run-1/game/) | **10/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/gemma4-26b-a4b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/gemma4-26b-a4b/run-1/game) | UD-Q4_K_M | 0 h 13 | 131K (KV q8_0) | 31.8 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/gemma4-26b-a4b/run-2/play/) | **13/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/gemma4-26b-a4b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/gemma4-26b-a4b/run-2/game) | UD-Q4_K_M | 0 h 13 | 131K (KV q8_0) | 58.4 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/muse-glimmer-30b.md">Muse Glimmer 30B</a></b> UD-IQ3_M — <b>10/100</b> FAIL (best of 1 run: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/muse-glimmer-30b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/muse-glimmer-30b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/muse-glimmer-30b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/muse-glimmer-30b/run-1/game/) | **10/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/muse-glimmer-30b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/muse-glimmer-30b/run-1/game) | UD-IQ3_M | 0 h 11 | 131K (KV q8_0) | 35 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/nemotron3.5-lightning-30b-a3b.md">Nemotron 3.5 Lightning 30B-A3B</a></b> Q5_K_S — <b>10/100</b> FAIL (best of 2 runs: run 2) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-1/game/) | **0/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-1/game) | Q5_K_S | 0 h 20 | 131K (KV q8_0) | 53.0 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/game/) | **10/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/nemotron3.5-lightning-30b-a3b/run-2/game) | Q5_K_S | 0 h 19 | 131K (KV q8_0) | 48.8 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/groot-19b-a3b.md">Groot 19B-A3B</a></b> i1-Q4_K_M — <b>2/100</b> FAIL (best of 3 runs: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/groot-19b-a3b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/groot-19b-a3b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-1/game/) | **2/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/groot-19b-a3b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/groot-19b-a3b/run-1/game) | i1-Q4_K_M | 0 h 04 | 131K (KV q8_0) | 147.3 |
| 2 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-2/game/) | **0/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/groot-19b-a3b/run-2/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/groot-19b-a3b/run-2/game) | i1-Q4_K_M | 0 h 03 | 131K (KV q8_0) | 159.1 |
| 3 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/groot-19b-a3b/run-3/game/) | **2/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/groot-19b-a3b/run-3/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/groot-19b-a3b/run-3/game) | i1-Q6_K | 0 h 12 | 131K (KV q8_0) | 68.6 |

</details>

<details><summary><b><a href="https://github.com/Gretorm/local-llm-bench/blob/main/models/minicpm-v4.7-35b-a3b.md">MiniCPM-V 4.7 35B-A3B</a></b> Q4_K_M — <b>2/100</b> FAIL (best of 1 run: run 1) · <a href="https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/minicpm-v4.7-35b-a3b/run-1/game/">▶ Play</a> · <a href="https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/minicpm-v4.7-35b-a3b/run-1/notes.md">Notes</a> · <a href="https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/minicpm-v4.7-35b-a3b/run-1/game">Code</a></summary>

| Run | Play | Score | Notes | Code | Quant | Run time | Context window | tok/s |
|---|---|---|---|---|---|---|---|---|
| 1 | [▶ Play](https://gretorm.github.io/local-llm-bench/benchmarks/minecraft/minicpm-v4.7-35b-a3b/run-1/game/) | **2/100** FAIL | [Notes](https://github.com/Gretorm/local-llm-bench/blob/main/benchmarks/minecraft/minicpm-v4.7-35b-a3b/run-1/notes.md) | [Code](https://github.com/Gretorm/local-llm-bench/tree/main/benchmarks/minecraft/minicpm-v4.7-35b-a3b/run-1/game) | Q4_K_M | 0 h 08 | 131K (KV q8_0) | 42 |

</details>
