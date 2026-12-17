// MessGap Pool server: zero dependencies, rooms held in memory.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const INDEX = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
const IDS = new Set(['vb','cb','cp','pr','er','bg','md','fr','co','ff','ch','bw']);
const DEMO = { Aarav: { cb: 1, co: 1 }, Meera: { pr: 1, ff: 1, ch: 2 }, Rohan: { md: 1, bw: 1 } };
const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();
const tok = () => crypto.randomBytes(12).toString('hex');
const newCode = () => { let c; do { c = Array.from({ length: 5 }, () => CH[crypto.randomInt(32)]).join(''); } while (rooms.has(c)); return c; };
const okName = n => typeof n === 'string' && n.trim().length > 0 && n.trim().length <= 20 && !/__proto__/.test(n);
const pub = r => ({ code: r.code, creator: r.creator, pickup: r.pickup, status: r.status, members: r.members, v: r.v });

function make(creator) {
  const r = { code: newCode(), creator, pickup: 'gate', status: 'open', members: Object.create(null), tokens: Object.create(null), v: 1, t: Date.now() };
  const token = tok();
  r.members[creator] = { items: {}, ok: false };
  r.tokens[creator] = token;
  rooms.set(r.code, r);
  return { r, token };
}

function act(r, name, b) {
  const m = r.members[name], host = r.creator === name;
  if (!m) return 'You are not in this room.';
  if (r.status !== 'open') return 'This order has already been placed.';
  switch (b.type) {
    case 'add': if (m.ok || !IDS.has(b.id)) return 'Cannot add that item.'; if ((m.items[b.id] || 0) < 20) m.items[b.id] = (m.items[b.id] || 0) + 1; break;
    case 'sub': if (m.ok || !IDS.has(b.id) || !m.items[b.id]) return 'Cannot remove that item.'; if (--m.items[b.id] < 1) delete m.items[b.id]; break;
    case 'confirm': if (!Object.keys(m.items).length) return 'Add an item first.'; m.ok = true; break;
    case 'edit': m.ok = false; break;
    case 'pickup': if (!host || !['gate', 'room'].includes(b.v)) return 'Only the host can change pickup.'; r.pickup = b.v; break;
    case 'kick': if (!host || b.n === r.creator || !r.members[b.n]) return 'Cannot remove that member.'; delete r.members[b.n]; delete r.tokens[b.n]; break;
    case 'demo': if (!host) return 'Only the host can add demo friends.'; for (const n in DEMO) if (!r.members[n]) { r.members[n] = { items: { ...DEMO[n] }, ok: true }; r.tokens[n] = tok(); } break;
    case 'place': { const ms = Object.values(r.members); if (!host || ms.length < 2 || !ms.every(x => x.ok)) return 'Everyone must be ready first.'; r.status = 'placed'; break; }
    default: return 'Unknown action.';
  }
  r.v++; r.t = Date.now(); return null;
}

const send = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = req => new Promise(ok => { let s = ''; req.on('data', d => { s += d; if (s.length > 10000) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { ok({}); } }); });

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(INDEX); }
    if (u.pathname === '/healthz') return send(res, 200, { ok: true });
    if (req.method === 'GET' && u.pathname === '/api/room') {
      const r = rooms.get((u.searchParams.get('code') || '').toUpperCase());
      if (!r) return send(res, 404, { error: 'Room not found.' });
      r.t = Date.now();
      return send(res, 200, +u.searchParams.get('v') === r.v ? { v: r.v, same: true } : { v: r.v, room: pub(r) });
    }
    if (req.method !== 'POST' || !u.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found.' });
    const b = await body(req);
    if (u.pathname === '/api/create') {
      if (!okName(b.name)) return send(res, 400, { error: 'Enter your name to start a room.' });
      if (rooms.size >= 1000) return send(res, 503, { error: 'Server is busy. Try again later.' });
      const n = b.name.trim(), { r, token } = make(n);
      return send(res, 200, { code: r.code, name: n, token });
    }
    if (u.pathname === '/api/quick') {
      if (rooms.size >= 1000) return send(res, 503, { error: 'Server is busy. Try again later.' });
      const { r, token } = make('Priya');
      for (const n in DEMO) { r.members[n] = { items: { ...DEMO[n] }, ok: true }; r.tokens[n] = tok(); }
      return send(res, 200, { code: r.code, name: 'Priya', token });
    }
    const r = rooms.get(String(b.code || '').toUpperCase());
    if (u.pathname === '/api/join') {
      if (!okName(b.name)) return send(res, 400, { error: 'Enter your name to join.' });
      if (!r) return send(res, 404, { error: 'No room found for that code. Check it with your host.' });
      const n = b.name.trim();
      if (r.members[n]) return r.tokens[n] === b.token ? send(res, 200, { code: r.code, name: n, token: b.token }) : send(res, 409, { error: 'That name is already taken in this room. Pick another.' });
      if (r.status !== 'open') return send(res, 409, { error: 'This room has already placed its order.' });
      if (Object.keys(r.members).length >= 12) return send(res, 409, { error: 'This room is full (12 members).' });
      const token = tok(); r.members[n] = { items: {}, ok: false }; r.tokens[n] = token; r.v++; r.t = Date.now();
      return send(res, 200, { code: r.code, name: n, token });
    }
    if (u.pathname === '/api/action') {
      if (!r || !b.name || r.tokens[b.name] !== b.token) return send(res, 403, { error: 'You are not signed in to this room.' });
      const e = act(r, b.name, b);
      return e ? send(res, 400, { error: e }) : send(res, 200, { ok: true });
    }
    send(res, 404, { error: 'Not found.' });
  } catch (e) { send(res, 500, { error: 'Server error.' }); }
}).listen(PORT, '0.0.0.0', () => console.log('MessGap Pool running on port ' + PORT));

setInterval(() => { for (const [c, r] of rooms) if (Date.now() - r.t > 24 * 3600e3) rooms.delete(c); }, 3600e3).unref();
