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
  ['us-zip', /(?<=\b(?:[A-Z]{2}|New York|New Jersey)[,\s]+)\d{5}(?:-\d{4})?\b/g, '[ZIP]'],
  ['dob', /\b(?:DOB|D\.O\.B\.?|[Dd]ate of [Bb]irth|[Bb]orn(?: on)?)\s*[:\-]?\s*(?:\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2}\s+[A-Z][a-z]+\s+\d{4}|[A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/g, '[DATE-OF-BIRTH]'],
  ['us-ssn', /\b\d{3}-\d{2}-\d{4}\b/g, '[SSN]'],
  ['street', /\b\d{1,5}[A-Z]?\s+(?:(?:[A-Z][a-z]+|\d{1,3}(?:st|nd|rd|th))\s){1,4}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Place|Pl|Drive|Dr|Court|Ct|Boulevard|Blvd|Way|Terrace|Gardens|Square|Sq|Close|Crescent|Mews|Grove|Row|Hill|Park|Rise|Walk|Parade|Green|View|Mansions|Yard)\b\.?/g, '[ADDRESS]'],
];

// "Tenant: Jane Smith", "Landlord(s): Acme Lettings Ltd", "between John Doe ("the Tenant")"
// Case-insensitive label words without the i flag (the flag would let lowercase words pass as names).
const ci = (w: string) => w.replace(/[a-z]/g, c => `[${c.toUpperCase()}${c}]`);
const ROLE = `(?:${['tenant', 'landlord', 'lessee', 'lessor', 'guarantor', 'agent', 'occupant', 'resident'].map(ci).join('|')})`;
// One name word: capitalised or all caps, any script (José, GARCÍA, O'Neil, J.); lowercase particles in between (van der, de la).
const WORD = `\\p{Lu}(?:[\\p{L}'’-]+|\\.)`;
const NAME = `(?:${WORD}(?:[ \\t]+(?:(?:van|von|der|den|de|da|di|del|la|le|bin|al)[ \\t]+)*${WORD}){0,4}|\\p{Script=Han}{2,4})`;
// "Tenant name:", "TENANT:", "Tenant 1:", "Landlord's full name -", "Name of Tenant:", "Signed:", "Name:"
const LABEL = `(?:\\b${ROLE}(?:\\s*\\(s\\))?s?(?:\\s*\\d{1,2})?(?:['’]s)?(?:\\s+(?:${ci('full')}\\s+)?${ci('name')})?|\\b${ci('name')}\\s+${ci('of')}\\s+(?:${ci('the')}\\s+)?${ROLE}s?|\\b(?:${ci('signed')}(?:\\s+${ci('by')})?|${ci('signature')}|${ci('print')}\\s+${ci('name')}|${ci('full')}\\s+${ci('name')}|${ci('name')}))`;
// label then ": name" on the same line, or the label alone on its line with the name alone on the next line (PDF forms)
const NAMED_PARTY = new RegExp(`(${LABEL}(?:\\s*[:\\-–]\\s*|[ \\t]*\\n[ \\t]*(?=${NAME}[ \\t]*(?:\\n|$))))(${NAME})`, 'gu');
const ROLE_IS = new RegExp(`(\\b(?:[Tt]he\\s+)?${ROLE}\\s+is\\s+)(${NAME})(?=[ \\t]*[,.;\\n(]|$)`, 'gu');
const DEFINED_PARTY = /(?<![\p{L}])(\p{Lu}\p{Ll}+(?:[ \t]+(?:(?:van|von|der|den|de|da|di|del|la|le)[ \t]+)*\p{Lu}\p{Ll}+){1,3})(\s*\(\s*["“]?(?:the\s+)?["“]?(?:Tenant|Landlord|Guarantor)s?["”]?\s*\))/gu;

export function redact(input: string): RedactResult {
  const counts = new Map<string, number>();
  const bump = (k: string, n = 1) => counts.set(k, (counts.get(k) ?? 0) + n);
  let text = input;
  text = text.replace(NAMED_PARTY, (_m, label: string) => { bump('name'); return `${label}[NAME]`; });
  text = text.replace(ROLE_IS, (_m, label: string) => { bump('name'); return `${label}[NAME]`; });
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
