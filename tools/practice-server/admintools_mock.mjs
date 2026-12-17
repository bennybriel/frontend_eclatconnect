// Local preview only: practice versions of the admin tools' endpoints.
const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};
const readJson = req => new Promise(r => { let raw = ''; req.on('data', c => (raw += c)); req.on('end', () => { try { r(JSON.parse(raw || '{}')); } catch { r({}); } }); });

const TEMPLATES = [
  { event_key: 'AUTH_VERIFY_EMAIL', name: 'Confirm your email', subject: 'Confirm your ECLAT CONNECT email', description: 'Sent when a vendor or artisan signs up' },
  { event_key: 'AUTH_PASSWORD_RESET', name: 'Password reset code', subject: 'Your ECLAT CONNECT password reset code', description: 'Sent from Forgot password' },
  { event_key: 'PROVIDER_APPROVED', name: 'Shop approved', subject: 'Your shop is live on ECLAT CONNECT', description: 'Sent when an admin approves a shop' },
];

export const adminToolsMockPlugin = {
  name: 'mock-admin-tools',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const p = (req.url || '').split('?')[0];
      const m = req.method;
      let mm;
      if ((mm = p.match(/^\/api\/admin\/moderate\/([^/]+)\/([^/]+)$/)) && m === 'PATCH') {
        const b = await readJson(req);
        console.log('[admin-tools] moderate', mm[1], mm[2], JSON.stringify(b));
        return send(res, 200, { ok: true, table: mm[1], id: mm[2], status: b.status });
      }
      if ((mm = p.match(/^\/api\/admin\/users\/([^/]+)\/activate$/)) && m === 'POST') {
        console.log('[admin-tools] activate user', mm[1]);
        return send(res, 200, { message: 'Account activated. They can sign in now.' });
      }
      if (p === '/api/admin/providers/run-deadline-check' && m === 'POST') {
        console.log('[admin-tools] run deadline check');
        return send(res, 200, { reminders_sent: 3, final_warnings: 1, suspended: 0 });
      }
      if (p === '/api/admin/whatsapp/stats') return send(res, 200, { inbound: 128, outbound: 342, lead_click: 57 });
      if (p === '/api/admin/email-templates') return send(res, 200, TEMPLATES);
      if ((mm = p.match(/^\/api\/admin\/email-templates\/([^/]+)\/preview$/))) {
        const t = TEMPLATES.find(x => x.event_key === mm[1]);
        return send(res, 200, { subject: t?.subject, html: `<!doctype html><html><body style="font-family:Arial;background:#f3fed6;padding:30px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px"><h1 style="color:#4c016a">${t?.name}</h1><p>Hello Tunde,</p><p>This is the practice preview of <b>${t?.event_key}</b>.</p><p style="background:#4c016a;color:#baf80f;padding:12px 16px;border-radius:10px;display:inline-block">Open ECLAT CONNECT</p></div></body></html>` });
      }
      // Changing an email (17 Dec 2026): read, save, back to the original
      if ((mm = p.match(/^\/api\/admin\/email-templates\/([^/]+)$/))) {
        globalThis.__tpl = globalThis.__tpl || {};
        const t = TEMPLATES.find(x => x.event_key === mm[1]);
        if (!t) return send(res, 404, { message: 'No such email' });
        const base = { subject: t.subject, html: `<!doctype html><html><body style="font-family:Arial;padding:30px"><h1 style="color:#4C016A">${t.name}</h1><p>Hello {{name}},</p><p>This is the built-in email.</p></body></html>` };
        if (m === 'GET') { const c = globalThis.__tpl[mm[1]]; return send(res, 200, { event_key: mm[1], ...(c || base), customized: Boolean(c) }); }
        if (m === 'PUT') { const b = await readJson(req); console.log('[admin-tools] save email', mm[1], JSON.stringify(b).slice(0, 120)); globalThis.__tpl[mm[1]] = { subject: b.subject, html: b.html }; return send(res, 200, { ok: true }); }
        if (m === 'DELETE') { console.log('[admin-tools] reset email', mm[1]); delete globalThis.__tpl[mm[1]]; return send(res, 200, { ok: true }); }
      }
      // Hide a person from the public (17 Dec 2026)
      if ((mm = p.match(/^\/api\/admin\/users\/([^/]+)\/public$/)) && m === 'PATCH') {
        const b = await readJson(req);
        globalThis.__hiddenUsers = globalThis.__hiddenUsers || new Set();
        if (b.hidden || b.public_hidden) globalThis.__hiddenUsers.add(mm[1]); else globalThis.__hiddenUsers.delete(mm[1]);
        console.log('[admin-tools] public hidden', mm[1], JSON.stringify(b));
        return send(res, 200, { ok: true, public_hidden: globalThis.__hiddenUsers.has(mm[1]) });
      }
      // Reading one person back after hiding them (only the fields the app checks)
      if ((mm = p.match(/^\/api\/admin\/users\/([^/]+)$/)) && m === 'GET' && globalThis.__hiddenUsers) {
        return send(res, 200, { id: mm[1], role: 'VENDOR', roles: ['VENDOR'], public_hidden: globalThis.__hiddenUsers.has(mm[1]) });
      }
      // Vendor insights and taps (17 Dec 2026)
      if ((mm = p.match(/^\/api\/me\/providers\/([^/]+)\/insights$/)) && m === 'GET') {
        const d = Number(new URL(req.url, 'http://x').searchParams.get('days') || 30);
        const k = d / 30;
        globalThis.__taps = globalThis.__taps || { CHAT: 0, CALL: 0 };
        return send(res, 200, { days: d, profile_views: Math.round(84 * k), listing_views: Math.round(131 * k), chat_taps: Math.round(9 * k) + globalThis.__taps.CHAT, call_taps: Math.round(3 * k) + globalThis.__taps.CALL, whatsapp_taps: 0, total_views_all_time: 402 });
      }
      if ((mm = p.match(/^\/api\/public\/providers\/([^/]+)\/tap$/)) && m === 'POST') {
        const b = await readJson(req);
        globalThis.__taps = globalThis.__taps || { CHAT: 0, CALL: 0 };
        globalThis.__taps[b.type] = (globalThis.__taps[b.type] || 0) + 1;
        console.log('[admin-tools] tap', mm[1], JSON.stringify(b));
        return send(res, 200, { ok: true });
      }
      if ((mm = p.match(/^\/api\/admin\/email-templates\/([^/]+)\/send-test$/)) && m === 'POST') {
        const b = await readJson(req);
        console.log('[admin-tools] send test', mm[1], JSON.stringify(b));
        return send(res, 200, { message: `Test email sent to ${b.to_email}.` });
      }
      next();
    });
  },
};
