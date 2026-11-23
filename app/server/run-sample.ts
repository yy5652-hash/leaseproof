// Usage: npx tsx --env-file=../.env server/run-sample.ts fixtures/london-sample.txt
import { readFileSync } from 'node:fs';
import { redact } from '../src/core/redact';
import { analyze, type LibraryRule } from './analyze';
import { activeExtract } from './extract';

const file = process.argv[2] ?? 'fixtures/london-sample.txt';
const rules: LibraryRule[] = JSON.parse(readFileSync('src/rules.json', 'utf8'));
const { text, redactions } = redact(readFileSync(file, 'utf8'));
const t0 = Date.now();
const report = await analyze([{ page: 1, text }], rules, activeExtract);
console.log(JSON.stringify({ seconds: (Date.now() - t0) / 1000, redactions, ...report }, null, 1));
