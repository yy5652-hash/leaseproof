// Deterministic extraction of rent and deposit figures. Numeric caps are checked
// in code, not by the model, so the arithmetic shown to the user is always right.

export type Currency = 'GBP' | 'USD';
export interface Amount { value: number; currency: Currency; quote: string }
export interface Rent extends Amount { perMonth: number; perWeek: number; annual: number }

const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// Whole numeric token, grouped (1,300) or not (1300); never a numeric prefix of a longer number.
const MONEY = /([£$])\s?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?![\d,]*\d)/;

function toNumber(s: string) { return parseFloat(s.replace(/,/g, '')); }
function cur(sym: string): Currency { return sym === '£' ? 'GBP' : 'USD'; }

/** Sentences (roughly) so each figure carries its own quote. */
export function sentences(text: string): string[] {
  return text.split(/\n+/).map(l => l.replace(/^\s*(?:\d{1,2}(?:\.\d{1,2})*\.?|\(\w{1,3}\))\s+/, '')).join('\n').split(/\n|(?<=[.;])\s+(?=[A-Z(\d])/).map(s => s.trim()).filter(Boolean);
}

export function findRent(text: string): Rent | null {
  for (const s of sentences(text)) {
    if (!/\brent\b/i.test(s) || /deposit|late|fee|interest/i.test(s)) continue;
    const m = s.match(MONEY);
    if (!m) continue;
    const value = toNumber(m[2]);
    const after = s.slice(s.indexOf(m[0]) + m[0].length, s.indexOf(m[0]) + m[0].length + 60).toLowerCase();
    let perMonth: number;
    if (/per\s+week|a\s+week|weekly|pw\b|p\.w\./.test(after)) perMonth = (value * 52) / 12;
    else if (/per\s+(annum|year)|annual|p\.a\./.test(after)) perMonth = value / 12;
    else if (/per\s+(calendar\s+)?month|a\s+month|monthly|pcm|p\.c\.m\./.test(after)) perMonth = value;
    else continue;
    const annual = perMonth * 12;
    return { value, currency: cur(m[1]), quote: s, perMonth, annual, perWeek: annual / 52 };
  }
  return null;
}

export interface DepositFigure { amount: number; currency: Currency; quote: string; kind: 'deposit' | 'holding' }

/** Finds deposit amounts stated in money or as "N weeks'/months' rent". */
export function findDeposits(text: string, rent: Rent | null): DepositFigure[] {
  const out: DepositFigure[] = [];
  for (const s of sentences(text)) {
    if (!/deposit/i.test(s)) continue;
    if (/\b(returned?|refunded?|repaid|repay|protect\w*|scheme|deduct\w*)\b/i.test(s) && !/(shall|must|will)\s+pay|\bis\b|\bequals?\b|required/i.test(s)) continue;
    const kind = /holding/i.test(s) ? 'holding' : 'deposit';
    // "N weeks'/months' rent" wins over money figures, which may be thresholds ("if annual rent is below £50,000")
    const w = s.toLowerCase().match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b(?:\s*\(\d+\))?\s+(week|month)s?['’]?\s+rent/);
    const m = s.replace(/(annual|yearly)\s+rent\s+(is\s+)?(below|under|above|over|of|at least|exceeds?)\s+[£$]\s?[\d,]+(\.\d{2})?/gi, '').match(MONEY);
    if (!w && m) { out.push({ amount: toNumber(m[2]), currency: cur(m[1]), quote: s, kind }); continue; }
    if (w && rent) {
      const n = NUM_WORDS[w[1]] ?? parseInt(w[1], 10);
      const amount = w[2] === 'week' ? n * rent.perWeek : n * rent.perMonth;
      out.push({ amount: Math.round(amount * 100) / 100, currency: rent.currency, quote: s, kind });
    }
  }
  return out;
}

/** England: weekly rent = annual rent / 52 (gov.uk Tenant Fees Act guidance). */
export function weeksOfRent(amount: number, rent: Rent) { return amount / rent.perWeek; }
