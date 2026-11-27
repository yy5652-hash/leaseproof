// Regenerates the bundled sample reports (shown instantly for "Try a sample lease").
import { readFileSync, writeFileSync } from 'node:fs';
import { redact } from '../src/core/redact';
import { analyze, type LibraryRule } from './analyze';
import { activeExtract } from './extract';
const rules: LibraryRule[] = JSON.parse(readFileSync('src/rules.json', 'utf8'));
const text = redact(readFileSync('fixtures/london-sample.txt', 'utf8')).text;
for (const lang of ['en', 'zh'] as const) {
  const r = await analyze([{ page: 1, text }], rules, activeExtract, lang);
  writeFileSync(`src/sample-report.${lang}.json`, JSON.stringify(r, null, 1));
  console.log(lang, r.stats, r.findings.length);
}
