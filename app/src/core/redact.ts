// In-browser redaction: personal identifiers are replaced before any text leaves the device.
// Money amounts, dates and durations are kept because the checks need them.

export interface Redaction { kind: string; count: number }
export interface RedactResult { text: string; redactions: Redaction[] }

const PATTERNS: [string, RegExp, string][] = [
  ['email', /[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[EMAIL]'],
  ['iban', /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/g, '[ACCOUNT]'],
  ['sort-code', /\b\d{2}-\d{2}-\d{2}\b/g, '[SORT-CODE]'],
  ['account', /\b(?:account|acct)\s*(?:no\.?|number|#)?\s*[:.]?\s*\d{6,12}\b/gi, '[ACCOUNT]'],
  ['phone', /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,5})[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g, '[PHONE]'],
  ['uk-postcode', /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/g, '[POSTCODE]'],
  ['us-zip', /\b(?:NY|NJ|CA|MA|PA|CT|IL|TX|DC|WA)\s+\d{5}(?:-\d{4})?\b/g, '[ZIP]'],
  ['us-ssn', /\b\d{3}-\d{2}-\d{4}\b/g, '[SSN]'],
  ['street', /\b\d{1,5}[A-Z]?\s+(?:(?:[A-Z][a-z]+|\d{1,3}(?:st|nd|rd|th))\s){1,4}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Place|Pl|Drive|Dr|Court|Ct|Boulevard|Blvd|Way|Terrace|Gardens|Square|Sq)\b\.?/g, '[ADDRESS]'],
];

// "Tenant: Jane Smith", "Landlord(s): Acme Lettings Ltd", "between John Doe ("the Tenant")"
// Labels include "Tenant name:", "Landlord's full name -", "Name of Tenant:"; names may be any script (José García, 张伟).
const NAMED_PARTY = /((?:\b(?:Tenant|Landlord|Lessee|Lessor|Guarantor|Agent|Occupant)\(?s?\)?(?:['’]s)?(?:\s+(?:full\s+)?name)?|\bName\s+of\s+(?:the\s+)?(?:Tenant|Landlord|Guarantor|Agent)s?)\s*[:\-–]\s*)((?:\p{Lu}(?:[\p{L}'’-]+|\.)(?:[ \t]+\p{Lu}(?:[\p{L}'’-]+|\.)){0,4})|\p{Script=Han}{2,4})/gu;
const DEFINED_PARTY = /(?<![\p{L}])(\p{Lu}\p{Ll}+(?:[ \t]+\p{Lu}\p{Ll}+){1,3})(\s*\(\s*["“]?(?:the\s+)?["“]?(?:Tenant|Landlord|Guarantor)s?["”]?\s*\))/gu;

export function redact(input: string): RedactResult {
  const counts = new Map<string, number>();
  const bump = (k: string, n = 1) => counts.set(k, (counts.get(k) ?? 0) + n);
  let text = input;
  text = text.replace(NAMED_PARTY, (_m, label: string) => { bump('name'); return `${label}[NAME]`; });
  text = text.replace(DEFINED_PARTY, (_m, _n, tail: string) => { bump('name'); return `[NAME]${tail}`; });
  for (const [kind, re, token] of PATTERNS) {
    text = text.replace(re, (m) => {
      // keep money amounts like "1,250.00" that the phone regex could catch
      if (kind === 'phone' && /[£$€]|\d,\d{3}/.test(m)) return m;
      if (kind === 'phone' && m.replace(/\D/g, '').length < 9) return m;
      bump(kind);
      return token;
    });
  }
  return { text, redactions: [...counts].map(([kind, count]) => ({ kind, count })) };
}
