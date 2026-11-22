# Leaseproof evaluation

**Result (2026-11-22):** 60 synthetic leases (30 England, 30 New York City), 301 planted unlawful clauses, 1,079 lawful clauses.

| Metric | Result |
|---|---|
| Planted unlawful clauses found (on the right line) | 301 / 301 |
| Found with the exact rule named in the label | 301 / 301 |
| Lawful clauses flagged as unlawful or unfair | 0 / 1,079 |
| Lawful clauses marked "ask about this" | 0 / 1,079 |
| Quotes not found in the lease (discarded) | 0 of 301 model findings |
| Median time per lease | 8 s |

## How it is measured
1. `eval/clause-bank.json` holds 155 original clause wordings for 46 clause types (24 England, 22 NYC), each labelled clean or with the rule it breaks. It was written by a different model (OpenAI GPT via Codex) from the rule list, so the checker is not grading its own test, and each label was then reviewed against the statute.
2. `app/eval/run-eval.ts` assembles leases with random rents and a random mix of clean and unlawful clauses (two seeds, 7 and 11), runs the exact production pipeline (in-browser redaction, Claude extraction, code-computed caps, word-for-word quote verification), and matches each finding to the line it quotes.
3. Raw leases and per-lease results: `eval/out/leases-seed*.json`, `eval/out/results-seed*.json`.

Reproduce: `cd app && npx tsx --env-file=../.env eval/run-eval.ts --n 15 --seed 7`
