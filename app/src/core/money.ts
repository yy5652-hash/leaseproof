// Deterministic extraction of rent and deposit figures. Numeric caps are checked
// in code, not by the model, so the arithmetic shown to the user is always right.

export type Currency = 'GBP' | 'USD';
export interface Amount { value: number; currency: Currency; quote: string }
export interface Rent extends Amount { perMonth: number; perWeek: number; annual: number }

const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, 'one and a half': 1.5, 'one and one half': 1.5, 'half a': 0.5, 'half of one': 0.5 };
// Whole numeric token, grouped (1,300) or not (1300); never a numeric prefix of a longer number.
// Also "£1.300" (dot as thousands separator) and "1,300 GBP" / "2,450 USD" with the code after the figure.
const MONEY_RE = /(?:([£$])\s?((?:\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+(?!\d)|\d+)(?:\.\d{1,2})?)(?![\d,]*\d)|((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s?(GBP|USD|pounds|dollars)\b)/i;
interface MoneyHit { 0: string; sym: string; num: string; index: number }
function matchMoney(s: string): MoneyHit | null {
  const m = s.match(MONEY_RE);
  if (!m) return null;
  const sym = m[1] ?? (/^(GBP|pounds)$/i.test(m[4]) ? '£' : '$');
  return { 0: m[0], sym, num: m[2] ?? m[3], index: m.index ?? 0 };
}
function toNumber(s: string) {
  if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, '')); // 1.300 = one thousand three hundred
  return parseFloat(s.replace(/,/g, ''));
}
function cur(sym: string): Currency { return sym === '£' ? 'GBP' : 'USD'; }
const MONTHLY = /per\s+(calendar\s+)?month|a\s+month|\bmonthly\b|\bpcm\b|p\.c\.m\.|\/\s?mo(nth)?\b|\bp\/m\b|(each|every)\s+(calendar\s+)?month/;
const FOUR_WEEKLY = /every\s+(four|4)\s+weeks|\b(four|4)[- ]weekly\b/;
const WEEKLY = /per\s+week|a\s+week|\bweekly\b|\bpw\b|p\.w\.|(each|every)\s+week\b/;
const ANNUAL = /per\s+(annum|year)|\bannual(ly)?\b|\byearly\b|p\.a\.|(a|each|every)\s+year\b/;

/** Sentences (roughly) so each figure carries its own quote. */
export function sentences(text: string): string[] {
  return text.split(/\n+/).map(l => l.replace(/^\s*(?:\d{1,2}(?:\.\d{1,2})*\.?|\(\w{1,3}\))\s+/, '')).join('\n').split(/\n|(?<=[.;])\s+(?=[A-Z(\d])/).map(s => s.trim()).filter(Boolean);
}

export function findRent(text: string): Rent | null {
  for (const s of sentences(text)) {
    if (!/\brent\b/i.test(s) || /deposit|late|fee|interest/i.test(s)) continue;
    const m = matchMoney(s);
    if (!m) continue;
    const value = toNumber(m.num);
    // the period may follow the figure ("£1,300 per month", "$2,450/mo") or come before it ("The monthly rent is £1,300")
    const l = s.toLowerCase();
    const after = l.slice(m.index + m[0].length, m.index + m[0].length + 60);
    const before = l.slice(Math.max(0, m.index - 40), m.index);
    const near = after + ' | ' + before;
    let perMonth: number;
    if (FOUR_WEEKLY.test(near)) perMonth = (value * 13) / 12;
    else if (WEEKLY.test(after) || /\bweekly\s+rent\b/.test(before)) perMonth = (value * 52) / 12;
    else if (ANNUAL.test(after) || /\b(annual|yearly)\s+rent\b/.test(before)) perMonth = value / 12;
    else if (MONTHLY.test(after) || /\bmonthly\s+rent\b|\brent\s+per\s+month\b/.test(before) || MONTHLY.test(l)) perMonth = value;
    else continue;
    const annual = perMonth * 12;
    return { value, currency: cur(m.sym), quote: s, perMonth, annual, perWeek: annual / 52 };
  }
  return null;
}

export interface DepositFigure { amount: number; currency: Currency; quote: string; kind: 'deposit' | 'holding' }

/** Finds deposit amounts stated in money or as "N weeks'/months' rent". */
export function findDeposits(text: string, rent: Rent | null): DepositFigure[] {
  const out: DepositFigure[] = [];
  for (const s of sentences(text)) {
    if (!/deposit/i.test(s)) continue;
    // sentences only about returning or deducting from the deposit carry no deposit amount; protection wording does not hide one
    if (/\b(returned?|refunded?|repaid|repay|deduct\w*)\b/i.test(s) && !/(shall|must|will)\s+pay|\bis\b|\bequals?\b|required|\bof\s+[£$]/i.test(s)) continue;
    const kind = /holding/i.test(s) ? 'holding' : 'deposit';
    // "N weeks'/months' rent" wins over money figures, which may be thresholds ("if annual rent is below £50,000")
    const w = s.toLowerCase().match(/(?<![\d.])(\d+(?:\.\d+)?|one and (?:a|one) half|half a|half of one|one|two|three|four|five|six|seven|eight|nine|ten)\b(?:\s*\(\d+(?:\.\d+)?\))?\s+(week|month)s?['’]?\s+(?:of\s+)?rent/);
    const m = matchMoney(s.replace(/(annual|yearly)\s+rent\s+(is\s+)?(below|under|above|over|of|at least|exceeds?)\s+[£$]\s?[\d,]+(\.\d{2})?/gi, ''));
    if (!w && m) { out.push({ amount: toNumber(m.num), currency: cur(m.sym), quote: s, kind }); continue; }
    if (w && rent) {
      const n = NUM_WORDS[w[1]] ?? parseFloat(w[1]);
      const amount = w[2] === 'week' ? n * rent.perWeek : n * rent.perMonth;
      out.push({ amount: Math.round(amount * 100) / 100, currency: rent.currency, quote: s, kind });
    }
  }
  return out;
}

/** England: weekly rent = annual rent / 52 (gov.uk Tenant Fees Act guidance). */
export function weeksOfRent(amount: number, rent: Rent) { return amount / rent.perWeek; }
