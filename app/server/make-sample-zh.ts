// One-off: regenerate only the Chinese sample report with the active model.
import { readFileSync, writeFileSync } from 'node:fs';
import { redact } from '../src/core/redact';
import { analyze, type LibraryRule } from './analyze';
import { activeExtract } from './extract';
const rules: LibraryRule[] = JSON.parse(readFileSync('src/rules.json', 'utf8'));
const text = redact(readFileSync('fixtures/london-sample.txt', 'utf8')).text;
const r = await analyze([{ page: 1, text }], rules, activeExtract, 'zh');
writeFileSync('src/sample-report.zh.json', JSON.stringify(r, null, 1));
console.log(r.model, r.stats, r.findings.map(f => `${f.severity} ${f.rule_id}`).join(' | '));
