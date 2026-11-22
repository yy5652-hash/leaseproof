# Task: write a clause bank for evaluating a lease checker

Goal: write `eval/clause-bank.json`, a bank of realistic residential-lease clauses used to assemble synthetic test leases for England and New York City. A checker will be scored on whether it flags the violating clauses and stays quiet on the clean ones, so the labels must be legally correct.

Rules the checker knows are listed in `eval/rules-brief.txt` (id | jurisdiction | title | rule | citation). Assume tenancies start on or after 1 May 2026 (England) and are non-rent-stabilized NYC apartments.

## Output schema (JSON)
{
  "england": { "slots": [ Slot, ... ] },
  "nyc": { "slots": [ Slot, ... ] }
}
Slot = {
  "slot": "deposit",                // short id, unique per jurisdiction
  "heading": "Deposit",             // clause heading used in the lease
  "variants": [
    { "text": "...", "violates": [] },                                  // clean variant
    { "text": "...", "violates": ["eng-tfa-deposit-cap"], "note": "why" } // violating variant
  ]
}

## Requirements
- England: at least 14 slots; NYC: at least 12 slots. Cover parties/premises, term, rent, rent increases, deposit, deposit protection/return, fees, late payment, keys, repairs/condition, pets, ending the tenancy, landlord access, liability, legal costs, utilities, subletting, quiet enjoyment. Some slots (e.g. utilities, quiet enjoyment, subletting, landlord access with notice) should only have clean variants: they test false positives.
- Each slot: 2–4 clean variants and, where a rule applies, 1–3 violating variants. Every violating variant must clearly break the rule named in `violates` (use only ids from rules-brief.txt). Clean variants must not break any listed rule (e.g. England deposit at or below 5 weeks' rent when rent is under £50,000/yr; NYC deposit at or below one month; NYC late fee only after 5 days and at most $50 or 5%).
- Rent and money must be self-consistent within a variant. Put the monthly rent in the rent slot as a placeholder `{RENT}` (England: £, NYC: $) and express deposits either as a placeholder like `{DEPOSIT_5W}` / `{DEPOSIT_6W}` / `{DEPOSIT_1M}` / `{DEPOSIT_2M}` or in weeks/months of rent words ("five weeks' rent"). Fixed fees can be literal amounts.
- Vary wording: formal UK letting-agent style, US form-lease style, plain-English student-housing style. One or two sentences per variant. No real company or person names; use placeholders like [LANDLORD] only if needed.
- Do not copy text from copyrighted lease forms; write original wording.

## Acceptance
- `python3 -c "import json;d=json.load(open('eval/clause-bank.json'));print(len(d['england']['slots']),len(d['nyc']['slots']))"` prints at least `14 12`.
- Every id in any `violates` list exists in eval/rules-brief.txt.
- Do not modify any file outside eval/.
