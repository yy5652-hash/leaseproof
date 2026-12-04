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

describe('scope (judge review 12-02)', () => {
  it('does not apply England rules to a Scottish lease just because rent is in pounds', async () => {
    const scot = [{ page: 1, text: 'PRIVATE RESIDENTIAL TENANCY AGREEMENT (Scotland)\n1.1 The Rent is £1,000 per calendar month.\n2.1 The Tenant shall pay a deposit of £1,500.' }];
    const fake = async () => ({ refused: false, usage: {}, data: { jurisdiction: 'other' as const, findings: [] } });
    const r = await analyze(scot, lib, fake);
    expect(r.jurisdiction).toBe('other');
    expect(r.findings).toEqual([]);
  });
  it('reads an ungrouped rent (£1300) and finds no excess on a £1500 deposit', async () => {
    const p = [{ page: 1, text: 'ASSURED TENANCY AGREEMENT (England)\n1.1 The Rent is £1300 per calendar month.\n2.1 The Tenant shall pay a deposit of £1500.' }];
    const fake = async () => ({ refused: false, usage: {}, data: { jurisdiction: 'england' as const, findings: [] } });
    const r = await analyze(p, lib, fake);
    expect(r.findings).toEqual([]);
    expect(r.rent?.perMonth).toBe(1300);
  });
});

describe('jurisdiction settling (review round 2)', () => {
  const none = (j: 'england' | 'nyc' | 'other') => async () => ({ refused: false, usage: {}, data: { jurisdiction: j, findings: [] } });
  const dep = '\n1.1 The Rent is £1,000 per calendar month.\n2.1 The Tenant shall pay a deposit of £1,500 on signing.';
  it('an English lease governed by the law of England and Wales stays English', async () => {
    const r = await analyze([{ page: 1, text: 'ASSURED TENANCY AGREEMENT under the Housing Act 1988. This agreement is governed by the law of England and Wales.' + dep }], lib, none('other'));
    expect(r.jurisdiction).toBe('england');
  });
  it('a lease that names Scotland overrides a model that says England', async () => {
    const r = await analyze([{ page: 1, text: 'PRIVATE RESIDENTIAL TENANCY, Edinburgh, Scotland.' + dep }], lib, none('england'));
    expect(r.jurisdiction).toBe('other');
  });
  it('New York State outside the city is not NYC', async () => {
    const r = await analyze([{ page: 1, text: 'RESIDENTIAL LEASE, Buffalo, New York 14201. The rent is $1,200 per month and the security deposit is $2,400.' }], lib, none('other'));
    expect(r.jurisdiction).toBe('other');
  });
});

describe('one deposit stated twice (review round 2)', () => {
  it('reports the cap breach once', async () => {
    const p = [{ page: 1, text: "ASSURED TENANCY AGREEMENT (England)\n1.1 The monthly rent is £1,300, payable on the 1st of each month.\n2.1 The deposit shall be 1.5 months' rent, payable on signing.\n2.2 The deposit of £1,950 will be protected in a government-approved scheme within 30 days." }];
    const r = await analyze(p, lib, async () => ({ refused: false, usage: {}, data: { jurisdiction: 'england' as const, findings: [] } }));
    expect(r.findings.filter(f => f.rule_id === 'eng-tfa-deposit-cap').map(f => f.amount)).toEqual([450]);
  });
});
