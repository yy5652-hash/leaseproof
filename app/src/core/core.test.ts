import { describe, it, expect } from 'vitest';
import { segment, verifyQuote, normalize } from './text';
import { redact } from './redact';

const pages = [
  { page: 1, text: 'ASSURED TENANCY AGREEMENT\n1. Parties\nTenant: Jane Smith\n2. Rent\n2.1 The rent is £1,300 per calendar month payable in advance.' },
  { page: 2, text: '3. Deposit\n3.1 A deposit equal to six (6) weeks’ rent shall be paid on signing.\n4. Fees\n4.1 The Tenant shall pay a renewal fee of £180 upon any exten-\nsion of this Agreement.' },
];

describe('segment', () => {
  it('splits top-level numbered clauses and keeps sub-clauses inside', () => {
    const ids = segment(pages).map(c => c.id);
    expect(ids).toEqual(['0', '1', '2', '3', '4']);
    expect(segment(pages).find(c => c.id === '3')!.page).toBe(2);
  });
});

describe('verifyQuote', () => {
  it('matches across curly quotes and hyphenated line breaks', () => {
    const r = verifyQuote('"The Tenant shall pay a renewal fee of £180 upon any extension of this Agreement."', pages);
    expect(r).toMatchObject({ found: true, page: 2, clauseId: '4' });
    expect(verifyQuote("A deposit equal to six (6) weeks' rent shall be paid…", pages).found).toBe(true);
  });
  it('rejects invented or altered quotes', () => {
    expect(verifyQuote('The Tenant shall pay a renewal fee of £200', pages).found).toBe(false);
    expect(verifyQuote('renewal', pages).found).toBe(false);
  });
  it('normalises whitespace and case', () => {
    expect(normalize('A  B\nC')).toBe('a b c');
  });
});

describe('redact', () => {
  it('removes names, email, phone, postcode, sort code but keeps money', () => {
    const r = redact('Tenant: Jane Smith, jane.smith@uni.ac.uk, 07700 900123, flat at 12 Baker Street London NW1 6XE. Sort code 20-00-00. Rent £1,300.00 per month.');
    expect(r.text).not.toMatch(/Jane|jane\.smith|07700|NW1 6XE|20-00-00|Baker/);
    expect(r.text).toContain('£1,300.00');
    expect(r.redactions.map(x => x.kind).sort()).toEqual(['email', 'name', 'phone', 'sort-code', 'street', 'uk-postcode'].sort());
  });
  it('redacts US addresses with ordinal streets and ZIP codes', () => {
    const r = redact('Apartment 5B at 340 East 12th Street, New York, NY 10003. Rent $2,400.00 per month.');
    expect(r.text).not.toMatch(/340 East|10003/);
    expect(r.text).toContain('$2,400.00');
  });
  it('redacts defined parties', () => {
    expect(redact('between Acme Lettings ("the Landlord") and').text).toContain('[NAME] ("the Landlord")');
  });
});

describe('name redaction formats (judge review 12-02)', () => {
  it('removes labelled and non-English names', () => {
    const r = redact('Tenant name: Priya Patel. Landlord name: James Brown.\nTenant: 张伟\nTenant: José García').text;
    for (const n of ['Priya', 'Patel', 'James', 'Brown', '张伟', 'José', 'García']) expect(r).not.toContain(n);
    expect(r).toContain('Landlord name: [NAME]');
  });
});

describe('more redaction formats (review round 2)', () => {
  it.each([
    ['TENANT: JANE SMITH', 'TENANT: [NAME]'], ['Tenant 1: Jane Smith', 'Tenant 1: [NAME]'], ['Signed: Jane Smith', 'Signed: [NAME]'],
    ['The Tenant is Jane Smith.', 'The Tenant is [NAME].'], ['Tenant\nJane Smith', 'Tenant\n[NAME]'], ['Tenant: Jane van der Berg', 'Tenant: [NAME]'],
    ['Flat 2, 7 Mill Close, London', 'Flat 2, [ADDRESS], London'], ['New York, New York 10118', 'New York, New York [ZIP]'],
    ['1. Tenant\nThe Tenant shall pay the rent.', '1. Tenant\nThe Tenant shall pay the rent.'],
  ])('%s', (input, out) => expect(redact(input as string).text).toBe(out));
  it('rejects quotes too short to identify a clause', () => {
    expect(verifyQuote('the tenant shall pay', pages).found).toBe(false);
  });
});
