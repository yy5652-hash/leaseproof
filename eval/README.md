# Leaseproof evaluation

**Result (2026-11-27, production model chain: Google Gemini free tier):** 60 synthetic leases (30 England, 30 New York City), 301 planted unlawful clauses, 1,079 lawful clauses. The same 60 leases as the 2026-11-22 run.

| Metric | Result |
|---|---|
| Planted unlawful clauses found (on the right line) | 289 / 301 |
| Found with the exact rule named in the label | 289 / 301 |
| Lawful clauses flagged as unlawful or unfair | 0 / 1,079 |
| Lawful clauses marked "ask about this" | 0 / 1,079 |
| Quotes not found in the lease (discarded) | 0 of 289 model findings |
| Median time per lease, Gemini Flash | 25 s |

The server tries Gemini Flash models first and moves to Gemini Flash-Lite when a model's free daily quota is used up. By model: Gemini Flash (3.5 / 3.8 / latest) 119 / 119 on 23 leases; Gemini 3.1 Flash-Lite 25 / 25 on 7 leases; Gemini 3.5 Flash-Lite 145 / 157 on 30 leases. Merged per-lease results: `eval/out/results-gemini-merged.json`.

Earlier run (2026-11-22, Claude Opus 5.5): 301 / 301 found, 0 / 1,079 flagged, 0 invented quotes, median 8 s (`eval/out/results-seed*.json`).

## How it is measured
1. `eval/clause-bank.json` holds 155 original clause wordings for 46 clause types (24 England, 22 NYC), each labelled clean or with the rule it breaks. It was written by a different model (OpenAI GPT via Codex) from the rule list, so the checker is not grading its own test, and each label was then reviewed against the statute.
2. `app/eval/run-eval.ts` assembles leases with random rents and a random mix of clean and unlawful clauses (two seeds, 7 and 11), runs the exact production pipeline (in-browser redaction, model extraction, code-computed caps, word-for-word quote verification), and matches each finding to the line it quotes.
3. Raw leases and per-lease results: `eval/out/leases-seed*.json`, `eval/out/results-gemini-*.json` (Gemini) and `eval/out/results-seed*.json` (Claude).

Reproduce: `cd app && npx tsx --env-file=../.env eval/run-eval.ts --n 15 --seed 7`
