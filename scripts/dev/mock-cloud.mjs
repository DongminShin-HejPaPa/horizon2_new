// Local stand-in for server/google-apps-script/Code.gs with the same request/response shapes.
// Run: node scripts/dev/mock-cloud.mjs  →  VITE_CLOUD_URL=http://localhost:8787 npm run dev
import { createServer } from 'node:http';

const NAME_RE = /^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ ·._-]{2,16}$/;
const rows = new Map(); // key -> { name, rev, updated, created, data }
const port = Number(process.env.PORT || 8787);

function handle(req) {
  const name = String(req.name || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!NAME_RE.test(name)) return { error: 'bad_name' };
  const key = name.toLowerCase();
  const row = rows.get(key);
  const now = new Date().toISOString();
  if (req.op === 'check') return { ok: true, exists: !!row };
  if (req.op === 'load') return row ? { ok: true, name: row.name, rev: row.rev, updated: row.updated, data: row.data } : { error: 'notfound' };
  if (req.op === 'register') {
    if (row) return { error: 'taken' };
    rows.set(key, { name, rev: 0, updated: now, created: now, data: '' });
    return { ok: true, rev: 0 };
  }
  if (req.op === 'save') {
    const data = String(req.data || '');
    if (!/^(g1|j1):/.test(data)) return { error: 'bad_data' };
    if (data.length > 48000) return { error: 'too_big' };
    if (!row) { rows.set(key, { name, rev: 1, updated: now, created: now, data }); return { ok: true, rev: 1 }; }
    if (!req.force && req.base !== undefined && Number(req.base) !== row.rev && row.data) return { error: 'conflict', rev: row.rev, updated: row.updated, data: row.data };
    row.rev += 1; row.updated = now; row.data = data;
    return { ok: true, rev: row.rev };
  }
  return { error: 'bad_op' };
}

createServer((rq, rs) => {
  const send = (o) => { rs.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); rs.end(JSON.stringify(o)); };
  if (rq.method === 'GET') return send(rq.url.startsWith('/_rows') ? Object.fromEntries([...rows].map(([k, v]) => [k, { ...v, data: v.data.slice(0, 12) + '…', size: v.data.length }])) : { ok: true, service: 'horizon-cloud' });
  if (rq.method === 'OPTIONS') { rs.writeHead(405); return rs.end(); } // Apps Script cannot answer preflights either
  let body = '';
  rq.on('data', (c) => (body += c));
  rq.on('end', () => {
    let out;
    try { out = handle(JSON.parse(body)); } catch { out = { error: 'bad_request' }; }
    setTimeout(() => send(out), 250); // Apps Script is not instant
  });
}).listen(port, () => console.log(`mock cloud on http://localhost:${port}`));
