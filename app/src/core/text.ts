// Text utilities shared by segmentation, redaction and quote verification.

export interface Page { page: number; text: string }

/** Normalise text so that a quote copied by a model matches the source despite
 *  curly quotes, dashes, ligatures, line breaks and hyphenation at line ends. */
export function normalize(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[‘’‚′`]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/(\w)-\s*\n\s*(\w)/g, '$1$2') // hyphenated line break
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface Clause { id: string; heading: string; text: string; page: number; start: number; end: number }

const CLAUSE_START = /^\s*((?:\d{1,2}\.){1,3}\d{0,2}|\(\w{1,3}\)|[A-Z]\.|Clause\s+\d+)\s+/;

/** Split pages into numbered clauses. Text before the first number becomes clause "0".
 *  start/end are offsets in the joined document (pages joined with "\n"). */
export function segment(pages: Page[]): Clause[] {
  const clauses: Clause[] = [];
  let offset = 0;
  let cur: Clause | null = null;
  for (const p of pages) {
    for (const line of p.text.split('\n')) {
      const m = line.match(CLAUSE_START);
      const isTopLevel = m && (/^\d{1,2}\.?$/.test(m[1]) || /^Clause/.test(m[1]));
      if (isTopLevel || !cur) {
        if (cur) clauses.push(cur);
        const id = isTopLevel ? m![1].replace(/^Clause\s+/, '').replace(/\.$/, '') : '0';
        cur = { id, heading: line.trim().slice(0, 80), text: '', page: p.page, start: offset, end: offset };
      }
      cur.text += (cur.text ? '\n' : '') + line;
      offset += line.length + 1;
      cur.end = offset;
    }
  }
  if (cur) clauses.push(cur);
  return clauses.filter(c => c.text.trim().length > 0);
}

export interface QuoteMatch { found: boolean; page?: number; clauseId?: string; score: number }

/** Check that `quote` appears verbatim (after normalisation) in the document.
 *  A trailing ellipsis in the quote is allowed: the prefix must match. */
export function verifyQuote(quote: string, pages: Page[], clauses: Clause[] = segment(pages)): QuoteMatch {
  const q = normalize(quote).replace(/^"|"$/g, '').replace(/(\.\.\.|…)\s*$/, '').trim();
  // too short to pin a clause down ("the tenant shall pay" is in every lease)
  if (q.length < 30 || q.split(/\s+/).length < 6) return { found: false, score: 0 };
  for (const c of clauses) {
    if (normalize(c.text).includes(q)) return { found: true, page: c.page, clauseId: c.id, score: 1 };
  }
  // quote may straddle a page/clause boundary
  // a quote may run over a page break inside one clause, but not across clause numbers
  const whole = normalize(pages.map(p => p.text).join('\n'));
  if (whole.includes(q) && !/(^|\s)\d{1,2}(\.\d{1,2})*\.?\s+\S/.test(q.slice(3))) {
    const c = clauses.find(cl => normalize(cl.text).includes(q.slice(0, 24)));
    if (c) return { found: true, page: c.page, clauseId: c.id, score: 1 };
  }
  return { found: false, score: 0 };
}
