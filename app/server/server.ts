// Leaseproof HTTP server: serves the built site and POST /api/analyze.
// The browser redacts personal details before sending; the server never sees the PDF.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { analyze, type LibraryRule } from './analyze';
import { activeExtract } from './extract';

const PORT = Number(process.env.PORT ?? 8787);
const DIST = process.env.DIST ?? join(process.cwd(), 'dist');
const CACHE = process.env.CACHE_DIR ?? join(process.cwd(), '.cache');
const MAX_CHARS = 80_000;
const PER_HOUR = Number(process.env.RATE_PER_HOUR ?? 20);
const rules: LibraryRule[] = JSON.parse(readFileSync(process.env.RULES ?? join(process.cwd(), 'src/rules.json'), 'utf8'));
mkdirSync(CACHE, { recursive: true });

const DAILY_CAP = Number(process.env.DAILY_CAP ?? 300);
let day = new Date().toISOString().slice(0, 10), dayCount = 0;
function overDailyCap() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCount = 0; }
  return ++dayCount > DAILY_CAP;
}
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter(t => now - t < 3_600_000);
  if (list.length >= PER_HOUR) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list); return false;
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.mjs': 'text/javascript', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };

function send(res: ServerResponse, status: number, body: string | Buffer, type = 'application/json') {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
  res.end(body);
}

async function readBody(req: IncomingMessage, limit: number): Promise<string> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('too-large'); chunks.push(c as Buffer); }
  return Buffer.concat(chunks).toString('utf8');
}

async function handleAnalyze(req: IncomingMessage, res: ServerResponse) {
  const ip = (req.headers['x-real-ip'] as string | undefined) ?? req.socket.remoteAddress ?? '?';
  let body: { pages?: { page: number; text: string }[]; lang?: string };
  try { body = JSON.parse(await readBody(req, MAX_CHARS * 2)); }
  catch (e) { return send(res, (e as Error).message === 'too-large' ? 413 : 400, JSON.stringify({ error: (e as Error).message === 'too-large' ? 'too-large' : 'bad-request' })); }
  const pages = (body.pages ?? []).filter(p => typeof p?.text === 'string' && Number.isInteger(p.page)).slice(0, 60);
  const chars = pages.reduce((n, p) => n + p.text.length, 0);
  if (!pages.length || chars < 200) return send(res, 422, JSON.stringify({ error: 'too-short' }));
  if (chars > MAX_CHARS) return send(res, 413, JSON.stringify({ error: 'too-large' }));
  const lang = body.lang === 'zh' ? 'zh' : 'en';
  const key = createHash('sha256').update(lang + '\n' + JSON.stringify(pages)).digest('hex');
  const file = join(CACHE, key + '.json');
  if (existsSync(file)) return send(res, 200, readFileSync(file));
  if (limited(ip)) return send(res, 429, JSON.stringify({ error: 'rate-limited' }));
  if (overDailyCap()) return send(res, 503, JSON.stringify({ error: 'model-unavailable' }));
  try {
    const t0 = Date.now();
    const report = await analyze(pages, rules, activeExtract, lang);
    const out = JSON.stringify({ ...report, seconds: (Date.now() - t0) / 1000 });
    if (!report.refused) writeFileSync(file, out);
    send(res, 200, out);
  } catch (e) {
    console.error('analyze failed', (e as Error).message);
    send(res, 502, JSON.stringify({ error: 'model-unavailable' }));
  }
}

function serveStatic(req: IncomingMessage, url: string, res: ServerResponse) {
  const path = normalize(decodeURIComponent(url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, path);
  if (!file.startsWith(DIST)) return send(res, 403, 'forbidden', 'text/plain');
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  if (!existsSync(file)) return send(res, 404, 'not found', 'text/plain');
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const headers: Record<string, string> = { 'content-type': type, 'cache-control': file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' };
  let body = readFileSync(file);
  if (/text|javascript|json|svg/.test(type) && /gzip/.test(String(req.headers['accept-encoding'] ?? ''))) { body = gzipSync(body); headers['content-encoding'] = 'gzip'; headers.vary = 'accept-encoding'; }
  res.writeHead(200, headers);
  res.end(body);
}

createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/api/health') return send(res, 200, JSON.stringify({ ok: true, rules: rules.length }));
  if (req.method === 'POST' && req.url === '/api/analyze') { void handleAnalyze(req, res); return; }
  if (req.method === 'GET') return serveStatic(req, req.url ?? '/', res);
  send(res, 405, 'method not allowed', 'text/plain');
}).listen(PORT, () => console.log(`leaseproof on :${PORT}`));
