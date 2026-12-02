import { describe, it, expect } from 'vitest';
import { findRent, findDeposits, weeksOfRent } from './money';

const doc = `2.1 The Rent is £1,300 per calendar month payable in advance on the 1st of each month.
3.1 A deposit equal to six (6) weeks' rent shall be paid on signing.
3.2 The Landlord will protect the deposit in a government approved scheme.
5.1 A holding deposit of £400 is payable to reserve the property.`;

describe('money', () => {
  it('finds monthly rent and converts to weekly', () => {
    const r = findRent(doc)!;
    expect(r.perMonth).toBe(1300);
    expect(r.perWeek).toBeCloseTo(300, 0);
  });
  it('resolves "six (6) weeks rent" and money deposits; ignores protection sentence', () => {
    const r = findRent(doc)!;
    const d = findDeposits(doc, r);
    expect(d.map(x => x.kind)).toEqual(['deposit', 'holding']);
    expect(weeksOfRent(d[0].amount, r)).toBeCloseTo(6, 5);
    expect(weeksOfRent(d[1].amount, r)).toBeCloseTo(1.33, 2);
  });
  it('ignores rent thresholds inside a deposit sentence', () => {
    const r = findRent('The Rent is £1,300 per calendar month.')!;
    const d = findDeposits("The refundable deposit is five weeks' rent if annual rent is below £50,000, or six weeks' rent if annual rent is £50,000 or more.", r);
    expect(weeksOfRent(d[0].amount, r)).toBeCloseTo(5, 5);
  });
  it('handles weekly rent and dollar amounts', () => {
    expect(findRent('The rent is £350 per week.')!.perMonth).toBeCloseTo(1516.67, 2);
    expect(findRent('Monthly rent: $2,450.00 per month.')!.currency).toBe('USD');
  });
});

describe('rent figures without a thousands separator (judge review 12-02)', () => {
  it('reads £1300 and £1,300 the same way', () => {
    expect(findRent('The Rent is £1300 per calendar month.')?.perMonth).toBe(1300);
    expect(findRent('The Rent is £1,300 per calendar month.')?.perMonth).toBe(1300);
    expect(findRent('Rent of $2450.50 per month.')?.perMonth).toBe(2450.5);
  });
  it('a five-week deposit on £1300 a month is within the cap', () => {
    const t = 'The Rent is £1300 per calendar month.\nThe Tenant shall pay a deposit of £1500.';
    const rent = findRent(t)!;
    const [d] = findDeposits(t, rent);
    expect(d.amount).toBe(1500);
    expect(d.amount / rent.perWeek).toBeLessThanOrEqual(5.01);
  });
});
