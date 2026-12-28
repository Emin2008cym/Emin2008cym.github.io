import { createServer } from 'node:http';
import { createReadStream, mkdirSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = process.env.GUESTBOOK_DATA || resolve(root, '.site-data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, 'guestbook.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);
const list = db.prepare('SELECT id, topic, name, body FROM comments ORDER BY id DESC LIMIT 200');
const insert = db.prepare('INSERT INTO comments (topic, name, body, created_at) VALUES (?, ?, ?, ?)');
const remove = db.prepare('DELETE FROM comments WHERE id = ?');
const adminSecret = process.env.GUESTBOOK_ADMIN_SECRET || '';
const publicOrigin = process.env.GUESTBOOK_ORIGIN || '';
const topics = new Set(['cat', 'liang', 'campus', 'hackathon', 'first-site', 'shop', 'life', 'about', 'guestbook',
  'technology', 'sports', 'entertainment', 'ps-color', 'fish', 'tangyuan', 'badminton', 'fitness', 'photography', 'karting']);
const cooldowns = new Map();
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg'
};

function reply(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(status === 204 ? undefined : JSON.stringify(body));
}

function authorized(authorization = '') {
  if (!adminSecret || !authorization.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(authorization.slice(7));
  const expected = Buffer.from(adminSecret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function readComment(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) throw new Error('body too large');
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  return { topic: data?.topic, name: data?.name, body: data?.body };
}

async function serveComments(request, response, pathname) {
  const origin = request.headers.origin;
  if (publicOrigin && origin === publicOrigin) {
    response.setHeader('Access-Control-Allow-Origin', publicOrigin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  }
  if (request.method === 'OPTIONS') return reply(response, 204);
  if (request.method === 'GET' && pathname === '/api/comments') return reply(response, 200, list.all());
  if (origin && origin !== publicOrigin && origin !== `http://${request.headers.host}`) {
    return reply(response, 403, { error: 'origin' });
  }
  const itemId = /^\/api\/comments\/([1-9][0-9]{0,14})$/.exec(pathname);
  if (request.method === 'DELETE' && itemId) {
    if (!authorized(request.headers.authorization)) return reply(response, 403, { error: 'authorization' });
    remove.run(Number(itemId[1]));
    return reply(response, 204);
  }
  if (request.method === 'POST' && pathname === '/api/comments') {
    if (request.headers['content-type']?.split(';')[0] !== 'application/json') return reply(response, 415, { error: 'content type' });
    const now = Date.now();
    const client = request.socket.remoteAddress;
    for (const [key, deadline] of cooldowns) if (deadline <= now) cooldowns.delete(key);
    if (cooldowns.has(client)) return reply(response, 429, { error: 'rate limit' });
    let data;
    try {
      data = await readComment(request);
    } catch {
      return reply(response, 400, { error: 'invalid payload' });
    }
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const body = typeof data.body === 'string' ? data.body.trim() : '';
    if (!topics.has(data.topic) || !name || !body || name.length > 24 || body.length > 500) {
      return reply(response, 400, { error: 'invalid comment' });
    }
    cooldowns.set(client, now + 8000);
    const { lastInsertRowid } = insert.run(data.topic, name, body, now);
    return reply(response, 201, { id: Number(lastInsertRowid) });
  }
  return reply(response, 404, { error: 'route' });
}

function serveFile(request, response, pathname) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return reply(response, 405, { error: 'method' });
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/campus' || pathname === '/campus/') pathname = '/campus/index.html';
  if (!/^\/(?:index\.html|site\.(?:js|css)|roam\.js|campus\/index\.html|assets\/(?:(?:sprites|gallery|scenes)\/)?[\w.-]+)$/.test(pathname)) {
    return reply(response, 404, { error: 'file' });
  }
  const file = resolve(root, '.' + pathname);
  const type = types[extname(file)];
  const stat = file.startsWith(resolve(root) + sep) && type && statSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile()) return reply(response, 404, { error: 'file' });

  const headers = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' };
  const requestedRange = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
  const start = requestedRange ? Number(requestedRange[1]) : 0;
  const end = requestedRange?.[2] ? Math.min(stat.size - 1, Number(requestedRange[2])) : stat.size - 1;
  if (start > end) {
    response.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
    return response.end();
  }
  headers['Content-Length'] = end - start + 1;
  if (requestedRange) headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
  response.writeHead(requestedRange ? 206 : 200, headers);
  if (request.method === 'HEAD') return response.end();
  createReadStream(file, { start, end }).on('error', () => response.destroy()).pipe(response);
}

createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname.startsWith('/api/')) await serveComments(request, response, pathname);
    else serveFile(request, response, pathname);
  } catch {
    if (!response.headersSent) reply(response, 500, { error: 'server' });
    else response.destroy();
  }
}).listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1', () => {
  console.log('个人网页服务已启动。');
});
