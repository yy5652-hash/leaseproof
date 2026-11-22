import { describe, it, expect } from 'vitest';
import { analyze, type LibraryRule } from './analyze';

const lib: LibraryRule[] = [
  { id: 'eng-tfa-deposit-cap', jurisdiction: 'england', title: 'Deposit above the legal cap', rule: 'cap', citation: 'TFA 2019 Sch.1 para 2' },
  { id: 'eng-tfa-prohibited-payment', jurisdiction: 'england', title: 'Banned fee', rule: 'banned', citation: 'TFA 2019 s.1' },
];
const pages = [{ page: 1, text: '1. Rent\n1.1 The Rent is £1,300 per calendar month.\n2. Deposit\n2.1 A deposit equal to six (6) weeks\' rent shall be paid on signing.\n3. Fees\n3.1 The Tenant shall pay a renewal fee of £180 upon any extension of this Agreement.' }];

describe('analyze', () => {
  it('computes deposit excess in code and drops invented quotes', async () => {
    const fake = async () => ({ refused: false, usage: {}, data: { jurisdiction: 'england' as const, findings: [
      { rule_id: 'eng-tfa-prohibited-payment', quote: 'The Tenant shall pay a renewal fee of £180 upon any extension of this Agreement.', severity: 'illegal' as const, explanation: 'x', amount: 180 },
      { rule_id: 'eng-tfa-prohibited-payment', quote: 'The Tenant shall pay a cleaning fee of £250.', severity: 'illegal' as const, explanation: 'invented', amount: 250 },
      { rule_id: 'eng-tfa-deposit-cap', quote: "A deposit equal to six (6) weeks' rent shall be paid on signing.", severity: 'illegal' as const, explanation: 'dup', amount: null },
    ] } });
    const r = await analyze(pages, lib, fake);
    expect(r.stats).toEqual({ proposed: 3, verified: 1, dropped: 1, computed: 1 });
    const dep = r.findings.find(f => f.rule_id === 'eng-tfa-deposit-cap')!;
    expect(dep.origin).toBe('computed');
    expect(dep.amount).toBeCloseTo(300, 0);
    expect(dep.clause).toBe('2');
    expect(r.findings.find(f => f.origin === 'model')!.clause).toBe('3');
  });
});
