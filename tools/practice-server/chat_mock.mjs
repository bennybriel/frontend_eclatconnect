// Local preview only: a practice messaging backend (in memory) to test the chat screens.
const now = Date.now();
const iso = ms => new Date(ms).toISOString();
const ME = process.env.MOCK_ROLE === 'CUSTOMER' || process.env.MOCK_ACCOUNT === '1' ? 'c1' : 'v1';

const people = {
  c1: { user_id: 'c1', name: 'Tolu Adeyemi', role: 'CUSTOMER' },
  v1: { user_id: 'v1', name: 'Gadget Corner', role: 'VENDOR', provider_id: 'pv3', verified: true, image_url: null },
  a2: { user_id: 'a2', name: 'Tunde Electricals', role: 'ARTISAN', provider_id: 'ar2', verified: true, online: true },
  c3: { user_id: 'c3', name: 'Kemi Bello', role: 'CUSTOMER', last_seen_at: iso(now - 40 * 60000) },
};

let seq = 100;
const convs = [];
const msgs = {};
function conv(id, buyer, seller, about, lines) {
  convs.push({ id, buyer, seller, about, created_at: iso(now - 3 * 86400000), muted: false, archived: false, blocked: false });
  msgs[id] = lines.map(([who, body, minsAgo, extra], i) => ({
    id: `${id}m${i}`, conversation_id: id, sender_id: who, kind: extra?.files ? 'IMAGE' : 'TEXT', body, files: extra?.files || [],
    created_at: iso(now - minsAgo * 60000), status: 'READ', read_by_me: who === ME || minsAgo > 30,
  }));
}
conv('k1', 'c1', 'v1', { type: 'LISTING', id: 'li1', title: 'iPhone 12 charger and cable', price: 6500, status: 'AVAILABLE' }, [
  ['c1', 'Hello, is this still available?', 1500],
  ['v1', 'Yes it is. Original Apple charger, 3 months warranty.', 1490],
  ['c1', 'Can you do 6,000? I can pick it up at Under G.', 1480],
  ['v1', 'Okay, 6,000 is fine. I am at the shop until 7pm.', 12],
  ['c1', 'Abeg add me on WhatsApp 0803 123 4567 or my IG @tolu_gadgets', 6],
  ['c1', 'Bank details\nBank: OPay\nAccount number: 8031234567\nAccount name: Tolu Adeyemi', 5],
]);
conv('k2', 'c1', 'a2', { type: 'QUOTE', id: 'q7', title: 'Fix my generator at Peace Lodge', price: 8000, status: 'OPEN' }, [
  ['a2', 'Good afternoon. I saw your request. I can come today by 4pm.', 200],
  ['c1', 'What will it cost to check it?', 190],
  ['a2', 'N8,000 for the repair if it is the carburettor. Checking is free.', 3],
]);
conv('k3', 'c3', 'v1', { type: 'LISTING', id: 'li4', title: 'Power bank 20,000mAh', price: 14000, status: 'AVAILABLE' }, [
  ['c3', 'Do you deliver to Adenike?', 60 * 26],
  ['v1', 'Yes, delivery is N500 within Ogbomoso.', 60 * 25],
]);

const deals = { k1: 'THEY_CONFIRMED', k2: 'NONE', k3: 'CONFIRMED' };
const mine = c => c.buyer === ME || c.seller === ME;
function view(c) {
  const otherId = c.buyer === ME ? c.seller : c.buyer;
  const list = msgs[c.id];
  const last = list[list.length - 1];
  return {
    id: c.id, about: c.about, other: people[otherId], my_role: c.buyer === ME ? 'BUYER' : 'SELLER',
    last_message: last ? { body: last.body, kind: last.kind, sender_id: last.sender_id, created_at: last.created_at } : null,
    unread_count: list.filter(m => m.sender_id !== ME && !m.read_by_me).length,
    muted: c.muted, archived: c.archived, blocked: c.blocked, created_at: c.created_at, last_message_at: last?.created_at || c.created_at,
    ...(process.env.MOCK_PTS ? { deal: { status: deals[c.id] || 'NONE', points: 200 } } : {}),
  };
}
const out = m => ({ ...m, status: m.sender_id === ME ? m.status : undefined });
const body = req => new Promise(r => { let s = ''; req.on('data', c => (s += c)); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });

export const chatMockPlugin = {
  name: 'chat-mock',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url || '/', 'http://x');
      const p = url.pathname;
      if (!(p.startsWith('/api/conversations') || p.startsWith('/api/chat-reports') || /^\/api\/users\/[^/]+\/block$/.test(p))) return next();
      const send = (b, code = 200) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); };
      if (!req.headers.authorization) return send({ message: 'Not signed in' }, 401);
      const mineList = convs.filter(mine);
      if (p === '/api/conversations/unread-count') return send({ count: mineList.filter(c => !c.muted && !c.archived).reduce((n, c) => n + view(c).unread_count, 0) });
      if (p === '/api/conversations' && req.method === 'GET') {
        const tab = url.searchParams.get('tab') || 'all';
        const q = (url.searchParams.get('q') || '').toLowerCase();
        let list = mineList.map(view);
        list = list.filter(c => (tab === 'archived' ? c.archived : !c.archived));
        if (tab === 'unread') list = list.filter(c => c.unread_count > 0);
        if (tab === 'buying') list = list.filter(c => c.my_role === 'BUYER');
        if (tab === 'selling') list = list.filter(c => c.my_role === 'SELLER');
        if (q) list = list.filter(c => (c.other.name + ' ' + c.about.title).toLowerCase().includes(q));
        list.sort((a, b) => new Date(b.last_message_at) - new Date(a.last_message_at));
        return send({ items: list, next_cursor: null });
      }
      if (p === '/api/conversations' && req.method === 'POST') {
        const b = await body(req);
        let c = convs.find(x => x.about.id === b.about_id && mine(x));
        if (!c) {
          const id = `k${++seq}`;
          c = { id, buyer: ME, seller: 'a2', about: { type: b.about_type, id: b.about_id, title: 'Item from the marketplace' }, created_at: iso(Date.now()), muted: false, archived: false, blocked: false };
          convs.push(c); msgs[id] = [];
        }
        return send(view(c));
      }
      const dm = p.match(/^\/api\/conversations\/([^/]+)\/deal\/(confirm|undo)$/);
      if (dm && req.method === 'POST') {
        const cur = deals[dm[1]] || 'NONE';
        deals[dm[1]] = dm[2] === 'undo' ? 'NONE' : cur === 'THEY_CONFIRMED' ? 'CONFIRMED' : 'I_CONFIRMED';
        console.log('[deal]', dm[1], dm[2], '->', deals[dm[1]]);
        return send({ deal: { status: deals[dm[1]], points: 200 } });
      }
      const m = p.match(/^\/api\/conversations\/([^/]+)(\/messages|\/read)?$/);
      const c = m && convs.find(x => x.id === m[1] && mine(x));
      if (m && !c) return send({ message: 'Not found' }, 404);
      if (m && !m[2] && req.method === 'GET') return send(view(c));
      if (m && !m[2] && req.method === 'PATCH') { Object.assign(c, await body(req)); return send(view(c)); }
      if (m && m[2] === '/read') { msgs[c.id].forEach(x => { if (x.sender_id !== ME) x.read_by_me = true; }); return send({}); }
      if (m && m[2] === '/messages' && req.method === 'GET') {
        const list = msgs[c.id];
        const after = url.searchParams.get('after');
        if (after) { const i = list.findIndex(x => x.id === after); return send({ items: list.slice(i + 1).map(out).reverse(), next_cursor: null }); }
        return send({ items: list.map(out).reverse(), next_cursor: null });
      }
      if (m && m[2] === '/messages' && req.method === 'POST') {
        const b = await body(req);
        const msg = { id: `${c.id}m${++seq}`, conversation_id: c.id, sender_id: ME, kind: b.files?.length ? 'IMAGE' : 'TEXT', body: b.body || '', files: b.files || [], created_at: iso(Date.now()), status: 'SENT', client_id: b.client_id, read_by_me: true };
        msgs[c.id].push(msg);
        // the other person reads it, then replies
        setTimeout(() => { msg.status = 'READ'; }, 2500);
        setTimeout(() => {
          const other = c.buyer === ME ? c.seller : c.buyer;
          msgs[c.id].push({ id: `${c.id}m${++seq}`, conversation_id: c.id, sender_id: other, kind: 'TEXT', body: 'Thanks, noted. I will get back to you shortly.', files: [], created_at: iso(Date.now()), status: 'SENT', read_by_me: false });
        }, 5000);
        return send(out(msg));
      }
      if (/\/block$/.test(p)) { const uid = p.split('/')[3]; convs.forEach(x => { if (x.buyer === uid || x.seller === uid) x.blocked = req.method === 'POST'; }); return send({}); }
      if (p === '/api/chat-reports') { await body(req); return send({ id: 'r1', status: 'OPEN' }); }
      return send({ message: 'Not found' }, 404);
    });
  },
};
