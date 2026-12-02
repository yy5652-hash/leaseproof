# Leaseproof

**Read your lease before you sign it.** Leaseproof is for students renting in England or New York City. Paste or upload a lease and it checks it against 28 tenancy rules, marks each clause that breaks one, quotes the clause word for word, links the statute, and drafts an email to the landlord asking for the fix.

**Live demo (no sign-in):** https://leaseproof.43-160-214-187.sslip.io
Click **Sample London lease** for an instant stored result, or paste or drop your own lease for a live check (about 30 seconds).
**Demo video (2:13):** https://youtu.be/Lz-eIIKHdM0

![Leaseproof cover](docs/cover.png)

## Tested on 60 synthetic leases

| Metric | Result |
|---|---|
| Unlawful clauses found | **289 of 301** |
| Lawful clauses wrongly flagged | **0 of 1,079** |
| Quotes not found in the lease | **0** |
| Median model time per lease (Gemini Flash) | 25 s |

The test leases were assembled from 155 clause wordings written by a different AI model (OpenAI GPT, via Codex) and checked against the statutes, so the checker is not grading its own test. Method, raw leases and per-lease results: [eval/README.md](eval/README.md).

## The problem

International students sign leases in their first week in a new country, in a second language, with no idea which clauses are even legal. Many English leases still carry clauses the law no longer allows: deposits above five weeks' rent and renewal fees (banned by the Tenant Fees Act 2019), and since the Renters' Rights Act took effect on 1 May 2026, fixed terms that cannot be ended and blanket pet bans. In New York City, deposits above one month, broker fees and late fees above $50 are capped too. The money at stake is real (£780 in the sample lease) and the free help (Shelter, NYC 311) only helps if you know to ask.

## How it works

![Result page](docs/result.png)

1. **Paste, upload or drop a PDF.** The PDF is read in the browser (pdf.js).
2. **Personal details are removed in the browser.** Names (including labelled and non-English names), emails, phone numbers, addresses, postcodes and account numbers are replaced before the text is sent, and the checking screen shows what was removed ([app/src/core/redact.ts](app/src/core/redact.ts)).
3. **Google Gemini reads the lease against 28 rules written from the statutes** for England (Tenant Fees Act 2019, Renters' Rights Act 2025, Housing Act 2004) and New York City (HSTPA 2019, GOL §7-108, RPL §238-a, FARE Act). Each rule carries its citation and a link to the statute ([app/src/rules.json](app/src/rules.json)).
4. **Every quote is checked word for word** against the lease. A finding whose quote is not in the file is thrown away, so every finding points to a real line of the lease ([app/src/core/text.ts](app/src/core/text.ts), [app/server/analyze.ts](app/server/analyze.ts)).
5. **Deposit caps are calculated in code from the rent**, and the finding shows the rent and the cap it used (deposit and holding-deposit caps, [app/src/core/money.ts](app/src/core/money.ts)).
6. **Leases from elsewhere are not forced into the rules.** A lease that names neither England nor New York City (for example a Scottish private residential tenancy) gets an out-of-scope notice instead of English findings.
7. **The result reads like the lease itself:** each flagged clause is highlighted in place, colour-coded by severity, beside a panel with the verdict, the money at stake and one card per finding. Click a highlight to open its card; click "Show in lease" to jump back.
8. **One click copies an email** to the landlord or agent listing each clause, the rule and the fix.

It works in English and Chinese, on a laptop or a phone.

![Phone](docs/phone.png)

## AI implementation

| Part | What it does |
|---|---|
| Google Gemini (free tier, Google AI Studio API) | Reads the redacted lease and returns findings as JSON against a fixed schema (rule id, verbatim quote, explanation). Flash models first, Flash-Lite when a model's daily quota is used up ([app/server/extract.ts](app/server/extract.ts)). |
| Deterministic code | Redaction, clause segmentation, quote verification, rent parsing and deposit caps. A quote that is not in the lease never reaches the user. |
| Rule base | 28 rules written and checked against the statutes, each with citation, link and Chinese title. |

**Responsible use:** personal details are removed before the model sees the text; every finding is traceable to a quoted line and a statute; the page explains the rules it checks and points to free help (Shelter in England, 311 in New York) rather than giving legal advice.

## Run it locally

```bash
cd app
npm install
echo "GEMINI_API_KEY=your-key" > ../.env
npx vitest run          # unit tests
npm run build           # front end into dist/
npx tsx --env-file=../.env server/server.ts   # app and API on http://localhost:8787
```

Evaluation: `cd app && npx tsx --env-file=../.env eval/run-eval.ts --n 15 --seed 7`.

## Credits

- Colours from Katsushika Hokusai, *Under the Wave off Kanagawa* (c. 1830–32), The Metropolitan Museum of Art, public domain.
- Demo film: built in Remotion with video-shotcraft shot recipes; original score made for the film; sound effects from Mixkit (free licence); narration voiced with Microsoft VibeVoice (MIT).
- Fonts: Public Sans and Newsreader (SIL Open Font License).

## AI tools used to build this

Built with help from **Claude Code** (Anthropic, Claude Opus 5.5) for design, coding, testing and the demo film, and **OpenAI Codex** (GPT) for writing the evaluation clause bank. The product itself uses **Google Gemini** as described above.
