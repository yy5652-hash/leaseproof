// Extract text from a PDF in the browser, rebuilding lines from glyph positions.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Page } from './core/text';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function pdfToPages(file: File): Promise<Page[]> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: Page[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    const lines: { y: number; parts: { x: number; s: string }[] }[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str) continue;
      const [x, y] = [item.transform[4], item.transform[5]];
      let line = lines.find(l => Math.abs(l.y - y) < 3);
      if (!line) { line = { y, parts: [] }; lines.push(line); }
      line.parts.push({ x, s: item.str });
    }
    lines.sort((a, b) => b.y - a.y);
    const text = lines.map(l => l.parts.sort((a, b) => a.x - b.x).map(p => p.s).join(' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    pages.push({ page: i, text });
  }
  return pages;
}
