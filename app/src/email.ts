// Deterministic email draft from verified findings (no model call, always English).
export interface EmailFinding { title: string; quote: string; clause?: string; citation: string; severity: string; amount: number | null }

export function draftEmail(findings: EmailFinding[], currency: string): string {
  const sym = currency === 'USD' ? '$' : '£';
  const asks = findings.filter(f => f.severity !== 'check');
  const questions = findings.filter(f => f.severity === 'check');
  const lines = [
    'Subject: Questions about the tenancy agreement before I sign',
    '',
    'Hello,',
    '',
    'Thank you for sending the tenancy agreement. Before I sign, I would like the following clauses corrected:',
    '',
    ...asks.map((f, i) => `${i + 1}. Clause ${f.clause ?? '?'}: "${f.quote}"\n   ${f.title} (${f.citation}).${f.amount ? ` Amount concerned: ${sym}${f.amount.toLocaleString('en-GB')}.` : ''}`),
  ];
  if (questions.length) {
    lines.push('', 'I would also be grateful if you could confirm:', '', ...questions.map(f => `- Clause ${f.clause ?? '?'}: ${f.title}.`));
  }
  lines.push('', 'Could you send an updated agreement reflecting these changes? I am happy to discuss any of them.', '', 'Kind regards,', '[Your name]');
  return lines.join('\n');
}
