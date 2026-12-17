import { ambMockPlugin } from './amb_mock.mjs';
import { ptsMockPlugin } from './pts_mock.mjs';
import { adminToolsMockPlugin } from './admintools_mock.mjs';
import { callMockPlugin } from './call_mock.mjs';
import { fixMockPlugin } from './fix_mock.mjs';
import { chatMockPlugin } from './chat_mock.mjs';
import { videoMockPlugin } from './video_mock.mjs';
import { artisanMockPlugin } from './artisan_mock.mjs';
// The practice server: runs the app against made-up data, so changes can be tried safely.
// Never writes to the live server. Without MOCK it proxies /api to the live site (read-only
// browsing). See tools/practice-server/README.md for how to start it and the switches.

import { fileURLToPath } from 'node:url';
const PROJECT = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
const SP = PROJECT + '/node_modules/.practice';
const now = new Date().toISOString();
import { DEMO } from './demo-data.mjs';
const MOCK = {
  '/api/public/categories': [
    { id: 'c1', name: 'Electronics', target_type: 'PRODUCT' }, { id: 'c2', name: 'Electronics', target_type: 'BUSINESS' },
    { id: 'c3', name: 'Electrical', target_type: 'ARTISAN' }, { id: 'c4', name: 'Repairs', target_type: 'SERVICE' }, { id: 'c-fb', name: 'Fashion & Beauty' }, { id: 'c-cl', name: 'Cleaning' }, { id: 'c-oth', name: 'Others' },
  ],
  '/api/public/locations': [{ id: 'l1', area: 'Under G', landmark: 'Near LAUTECH Main Gate' }, { id: 'l2', area: 'Adenike', landmark: 'Bovas axis' }],
  '/api/public/providers': [
    { id: 'p1', type: 'PROFESSIONAL', name: 'MOCK Electrician (verified)', category_id: 'c3', category_name: 'Electrical', location_area: 'Under G', description: 'Mock provider for layout testing.', phone: '0000', status: 'APPROVED', active: true, verified: true, created_at: now },
    { id: 'p2', type: 'BUSINESS', name: 'MOCK Gadget Shop (not verified)', category_id: 'c2', category_name: 'Electronics', location_area: 'Adenike', description: 'Mock provider for layout testing.', phone: '0000', status: 'APPROVED', active: true, verified: false, created_at: now },
  ],
  '/api/public/listings': [
    { id: 'li1', provider_id: 'p2', provider_name: 'MOCK Gadget Shop', provider_verified: false, kind: 'PRODUCT', category_id: 'c1', category_name: 'Electronics', name: 'MOCK Power bank', description: 'Mock listing.', price: 15000, location_area: 'Adenike', status: 'ACTIVE', phone: '0000', created_at: now },
    { id: 'li2', provider_id: 'p2', provider_name: 'MOCK Gadget Shop', kind: 'SERVICE', category_id: 'c4', category_name: 'Repairs', name: 'MOCK Screen repair (price on request)', description: 'Mock listing.', price: null, location_area: 'Adenike', status: 'ACTIVE', phone: '0000', created_at: now },
  ],
  '/api/public/requests': [
    { id: 'r1', customer_id: 'u9', title: 'MOCK Need a plumber', description: 'Mock request.', request_type: 'SERVICE', category_id: 'c4', category_name: 'Repairs', budget: 5000, location_area: 'Under G', location: 'Under G', status: 'OPEN', response_count: 0, created_at: now, expires_at: now },
    { id: 'r2', customer_id: 'u8', title: 'MOCK Used fan for sale', description: 'Mock pre-owned.', request_type: 'PREOWNED_SALE', condition: 'Used - Good Condition', category_id: 'c1', category_name: 'Electronics', budget: 12000, location_area: 'Adenike', location: 'Adenike', customer_phone: '0000', status: 'OPEN', availability_status: 'AVAILABLE', created_at: now, expires_at: now },
  ],
};
const mockPlugin = {
  name: 'mock-public-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const path = (req.url || '').split('?')[0];
      if (path.startsWith('/api/')) {
        const url = new URL(req.url, 'http://x');
        let body = process.env.MOCK === 'demo' ? DEMO[path] : MOCK[path];
        if (body && path === '/api/public/listings' && url.searchParams.get('kind')) body = body.filter(l => l.kind === url.searchParams.get('kind'));
        if (body && path === '/api/public/requests' && url.searchParams.get('request_type')) body = body.filter(r => r.request_type === url.searchParams.get('request_type'));
        if (path.endsWith('/reviews')) body = [];
        // Local preview only: a vendor sign-up that needs email activation
        if (path === '/api/auth/register' && req.method === 'POST') body = process.env.MOCK_REGISTER === 'customer' ? { activation_required: false, token: 'local-preview-demo', user: { id: 'c1', name: 'Tolu Adeyemi', email: 'tolu@mock.local', role: 'CUSTOMER' } } : process.env.MOCK_REGISTER === 'vendor' ? { activation_required: false, token: 'local-preview-demo', user: { id: 'v1', name: 'Ayo Okunola', email: 'ayo@mock.local', phone: '08031234567', role: 'VENDOR' } } : process.env.MOCK_REGISTER === 'artisan' ? { activation_required: false, token: 'local-preview-demo', user: { id: 'v1', name: 'Tunde Bello', email: 'tunde@mock.local', phone: '08031234567', role: 'ARTISAN' } } : { activation_required: true, user: { id: 'n1', name: 'Demo Vendor', email: 'demo.vendor@example.com', role: 'VENDOR' } };
        // MOCK_EMPTY=1: a marketplace with no approved listings yet
        if (process.env.MOCK_EMPTY === '1' && ['/api/public/listings', '/api/public/requests', '/api/public/providers'].includes(path)) body = [];
        // Signed-in mock (local only): a vendor, optionally with an approved provider profile
        if (req.headers.authorization && (path === '/api/me' || path.startsWith('/api/me/'))) {
          const withProfile = process.env.MOCK_PROFILE === '1';
          if (path === '/api/me') body = process.env.MOCK_ROLE === 'CUSTOMER' ? { id: 'c1', name: 'Tolu Adeyemi', email: 'tolu@mock.local', phone: '08000000000', role: 'CUSTOMER' } : { id: 'v1', name: process.env.MOCK_ROLE === 'ARTISAN' ? 'Tunde Bello' : 'Ayo Okunola', email: 'vendor@mock.local', phone: '08031234567', role: process.env.MOCK_ROLE === 'ARTISAN' ? 'ARTISAN' : 'VENDOR' };
          else if (path === '/api/me/providers') body = withProfile ? [{ id: 'pv1', owner_id: 'v1', type: 'BUSINESS', name: 'MOCK My Repair Shop', category_id: 'c2', category_name: 'Repairs', location_area: 'Under G', description: 'x', phone: '0000', status: process.env.MOCK_STATUS || 'APPROVED', active: true, verified: false, created_at: now }] : [];
          else body = [];
        }
        // Local preview only: a signed-in demo vendor (or artisan with MOCK_ROLE=ARTISAN) with fictional data
        if (process.env.MOCK === 'demo' && process.env.MOCK_PROFILE === '1' && req.headers.authorization && path.startsWith('/api/me')) {
          const artisan = process.env.MOCK_ROLE === 'ARTISAN';
          const pid = artisan && process.env.MOCK_LIVEBUG !== '1' ? 'ar2' : 'pv3';
          const base = DEMO['/api/public/providers'].find(p => p.id === pid);
          const hrs = h => new Date(Date.now() - h * 3600e3).toISOString();
          if (path === '/api/me') body = { id: 'v1', name: artisan ? 'Tunde Bello' : 'Ayo Okunola', email: 'demo@mock.local', phone: '08000000000', role: artisan ? 'ARTISAN' : 'VENDOR' };
          else if (path === '/api/me/providers') body = [{ ...base, owner_id: 'v1', status: process.env.MOCK_STATUS || 'APPROVED', active: true, whatsapp: '08000000000', landmark: 'Near the main gate', location: base.location_area }];
          else if (path === '/api/me/listings') body = DEMO['/api/public/listings'].filter(l => artisan ? l.kind === 'SERVICE' : l.provider_id === pid).map(l => ({ ...l, provider_id: pid, status: 'ACTIVE' }));
          else if (path === '/api/me/requests') body = [
            { id: 'my1', customer_id: 'v1', title: artisan ? 'Need a used ladder (3 to 5 metres)' : 'Wholesale supplier for phone chargers', request_type: 'PRODUCT', category_name: 'Electronics', status: 'OPEN', response_count: 2, created_at: hrs(30) },
            { id: 'my2', customer_id: 'v1', title: 'Used standing fan, working', request_type: 'PREOWNED_SALE', budget: 12000, availability_status: 'AVAILABLE', status: 'OPEN', created_at: hrs(60) },
          ];
          else if (path === '/api/me/responses') body = [{ id: 'q1' }, { id: 'q2' }];
          else if (path === '/api/me/notifications') body = [
            { id: 'n1', recipient_id: 'v1', message: 'New quote on your request: "' + (artisan ? 'Need a used ladder' : 'Wholesale supplier for phone chargers') + '"', created_at: hrs(1), read_at: null },
            { id: 'n2', recipient_id: 'v1', message: 'Your profile was approved. Customers can now find you.', created_at: hrs(50), read_at: hrs(40) },
          ];
          else if (path === '/api/me/provider-reviews') body = [
            { id: 'rv1', provider_id: pid, customer_name: 'A customer', rating: 5, comment: 'Great service and quick delivery.', interaction_confirmed: true, status: 'PUBLISHED', created_at: hrs(3) },
            { id: 'rv2', provider_id: pid, customer_name: 'A student', rating: 4, comment: 'Good price, friendly.', interaction_confirmed: true, status: 'PUBLISHED', created_at: hrs(80) },
          ];
          else body = [];
        }
        // MOCK_ACCOUNT=1 (local only): a signed-in customer with fictional requests, quotes, saved items, reviews and notifications
        if (process.env.MOCK_ACCOUNT === '1' && req.headers.authorization && path.startsWith('/api/me')) {
          const hrs = h => new Date(Date.now() - h * 3600e3).toISOString();
          if (path === '/api/me') body = { id: 'c1', name: 'Tolu Adeyemi', email: 'tolu@mock.local', phone: '08000000000', role: 'CUSTOMER' };
          else if (path === '/api/me/providers') body = [];
          else if (path === '/api/me/requests') body = [
            { id: 'r1', customer_id: 'c1', title: 'Fix my generator at Peace Lodge', description: 'It starts and goes off after a few minutes. I need someone today or tomorrow.', request_type: 'SERVICE', category_name: 'Electrical', location_area: 'Adenike', location: 'Adenike', budget: 8000, private_address: 'Peace Lodge, room 14', status: 'OPEN', response_count: 3, created_at: hrs(5), expires_at: hrs(-100) },
            { id: 'r2', customer_id: 'c1', title: 'Rechargeable standing fan', description: 'A quality one that can last long. Delivery to Under G please.', request_type: 'PRODUCT', category_name: 'Electronics', location_area: 'Under G', location: 'Under G', budget: 20000, status: 'OPEN', response_count: 0, created_at: hrs(26), expires_at: hrs(-60) },
            { id: 'r3', customer_id: 'c1', title: 'HP laptop, Core i5, 8GB RAM', description: 'Used for two years, battery holds about 3 hours. Charger included.', request_type: 'PREOWNED_SALE', category_name: 'Electronics', location_area: 'Under G', location: 'Under G', budget: 185000, availability_status: 'AVAILABLE', status: 'OPEN', created_at: hrs(70), expires_at: hrs(-60) },
            { id: 'r4', customer_id: 'c1', title: 'Tailor for a native outfit', description: 'Agbada for my sister\'s wedding.', request_type: 'SERVICE', category_name: 'Tailoring', location_area: 'Takie', location: 'Takie', budget: 15000, status: 'CLOSED', response_count: 2, created_at: hrs(300), expires_at: hrs(100) },
          ];
          else if (path === '/api/me/responses') body = [
            { id: 'q1', request_id: 'r1', request_title: 'Fix my generator at Peace Lodge', provider_id: 'ar2', provider_name: 'Bright Spark Electricals', provider_phone: '08000000001', verified: true, message: 'I can come this evening by 5pm. It sounds like the carburettor, I will clean it and check the plug.', price: 6500, status: 'SENT', created_at: hrs(2) },
            { id: 'q2', request_id: 'r1', request_title: 'Fix my generator at Peace Lodge', provider_id: 'ar9', provider_name: 'Kola Generator Works', provider_phone: '08000000002', verified: false, message: 'Available tomorrow morning. Price includes small parts.', price: 9000, status: 'SENT', created_at: hrs(3) },
            { id: 'q3', request_id: 'r1', request_title: 'Fix my generator at Peace Lodge', provider_id: 'ar10', provider_name: 'Mr Fix It', provider_phone: '08000000003', verified: true, message: 'I will inspect first and tell you the exact cost.', status: 'SENT', created_at: hrs(4) },
            { id: 'q4', request_id: 'r4', request_title: 'Tailor for a native outfit', provider_id: 'ar1', provider_name: 'Adeola Stitches', provider_phone: '08000000004', verified: true, message: 'I can sew it in 4 days. Bring the fabric to Adenike or I come for measurement.', price: 14000, status: 'SENT', created_at: hrs(290) },
          ];
          else if (path === '/api/me/favorites') body = [
            { id: 'f1', user_id: 'c1', item_id: 'li1', item_title: 'Oraimo 20,000mAh power bank', item_type: 'PRODUCT', item_price: 18500, item_location: 'Adenike', provider_name: 'Gadget Corner', phone: '08000000005', created_at: hrs(10) },
            { id: 'f2', user_id: 'c1', item_id: 'li2', item_title: 'Knotless braids (medium)', item_type: 'SERVICE', item_price: 12000, item_location: 'Under G', provider_name: 'Braids by Temi', phone: '08000000006', created_at: hrs(30) },
            { id: 'f3', user_id: 'c1', item_id: 'li3', item_title: 'Used reading table and chair', item_type: 'PREOWNED_SALE', item_price: 15000, item_location: 'Aroje', provider_name: 'A student', phone: '08000000007', current_availability: 'RESERVED', created_at: hrs(80) },
          ];
          else if (path === '/api/me/reviews') body = [
            { id: 'rv1', provider_id: 'ar1', provider_name: 'Adeola Stitches', provider_type: 'PROFESSIONAL', category_name: 'Tailoring', customer_id: 'c1', rating: 5, comment: 'Neat work and delivered a day early. My sister loved it.', interaction_confirmed: true, status: 'PUBLISHED', created_at: hrs(200) },
            { id: 'rv2', provider_id: 'pv3', provider_name: 'Gadget Corner', provider_type: 'BUSINESS', category_name: 'Phones & gadgets', customer_id: 'c1', rating: 4, comment: 'Good price on the charger. Took a while to reply.', interaction_confirmed: true, status: 'PUBLISHED', created_at: hrs(500) },
          ];
          else if (path === '/api/me/notifications') body = [
            { id: 'n1', recipient_id: 'c1', message: 'Bright Spark Electricals sent a quote of N6,500 for "Fix my generator at Peace Lodge".', event_key: 'REQUEST_RESPONSE_CREATED', link_type: 'RESPONSE', channel: 'IN_APP', created_at: hrs(2), read_at: null },
            { id: 'n2', recipient_id: 'c1', message: 'Kola Generator Works sent a quote for "Fix my generator at Peace Lodge".', event_key: 'REQUEST_RESPONSE_CREATED', link_type: 'RESPONSE', channel: 'IN_APP', created_at: hrs(3), read_at: null },
            { id: 'n3', recipient_id: 'c1', message: 'Your request "Rechargeable standing fan" is live. Providers nearby can now see it.', event_key: 'REQUEST_CREATED', link_type: 'REQUEST', channel: 'IN_APP', created_at: hrs(26), read_at: hrs(20) },
            { id: 'n4', recipient_id: 'c1', message: 'Welcome to ECLAT CONNECT, Tolu! Post what you need and providers will come to you.', event_key: 'USER_WELCOME', channel: 'IN_APP', created_at: hrs(400), read_at: hrs(390) },
          ];
          else body = [];
          if (req.method !== 'GET' && path.startsWith('/api/me/')) body = {};
        }
        // MOCK_ADMIN=1 (local only): a signed-in admin with fictional admin data
        if (process.env.MOCK_ADMIN === '1' && req.headers.authorization && (path.startsWith('/api/me') || path.startsWith('/api/admin'))) {
          const d = n => new Date(Date.now() - n * 86400e3).toISOString();
          if (path === '/api/me') body = { id: 'a1', name: 'Bisi Adewale', email: 'admin@mock.local', role: 'ADMIN' };
          else if (path.startsWith('/api/me/')) body = [];
          else if (path === '/api/admin/overview') body = { users: 412, pending_providers: 4, approved_providers: 186, open_requests: 38, active_listings: 542, open_reports: 3 };
          else if (path === '/api/admin/providers') body = [
            { id: 'ap1', type: 'BUSINESS', name: 'Ogbomoso Tech Hub', category_name: 'Phones & gadgets', location_area: 'Under G', landmark: 'Opposite the main gate', description: 'Phone and laptop repairs, accessories and chargers. Open Monday to Saturday, 8am to 7pm. We fix screens, batteries and charging ports the same day, and sell original chargers with 3 months warranty.', phone: '08031111111', whatsapp: '08031111111', owner_name: 'Tunde Ajayi', owner_email: 'tunde@example.com', cac_number: 'BN3456789', cac_verified: false, cac_document_url: '/og-image.jpg', image_url: '/logo.png', views_count: 42, status: 'PENDING', verified: false, active: true, created_at: d(1) },
            { id: 'ap2', type: 'PROFESSIONAL', name: 'Adekunle Ibrahim', category_name: 'Electrical', location_area: 'LAUTECH Campus', description: 'Electrician: wiring, sockets, inverter installation.', phone: '08032222222', status: 'PENDING', verified: false, active: true, created_at: d(2) },
            { id: 'ap3', type: 'BUSINESS', name: 'Campus Bites', category_name: 'Food & drinks', location_area: 'Adenike', description: 'Rice, swallow and small chops. Delivery to hostels.', phone: '08033333333', status: 'MORE_INFO', verified: false, active: true, created_at: d(3) },
            { id: 'ap4', type: 'PROFESSIONAL', name: 'Mary Adebayo', category_name: 'Tailoring', location_area: 'Takie', description: 'Tailor and fashion designer. Native and corporate wear.', phone: '08034444444', status: 'PENDING', verified: false, active: true, created_at: d(4) },
            { id: 'ap5', type: 'BUSINESS', name: 'Golden Spoon Kitchen', category_name: 'Food & drinks', location_area: 'Under G', description: 'Hot jollof and fried rice every afternoon.', phone: '08035555555', status: 'APPROVED', verified: true, active: true, created_at: d(40) },
            { id: 'ap6', type: 'PROFESSIONAL', name: 'Bright Spark Electricals', category_name: 'Electrical', location_area: 'Under G', description: 'Fast call-outs around campus.', phone: '08036666666', status: 'APPROVED', verified: false, active: true, created_at: d(12) },
            { id: 'ap7', type: 'BUSINESS', name: 'Quick Loans Naija', category_name: 'Others', location_area: 'Aroje', description: 'Instant loans, pay small fee first.', phone: '08037777777', status: 'REJECTED', verified: false, active: false, created_at: d(20) },
          ];
          else if (path === '/api/admin/users') body = Array.from({ length: 14 }).map((_, i) => ({
            id: 'u' + i + 'abcdef12', name: ['Tolu Adeyemi', 'Ayo Okunola', 'Tunde Bello', 'Bisi Adewale', 'Kemi Ojo', 'Femi Lawal', 'Grace Eze', 'Sola Akin', 'Musa Bello', 'Ada Obi', 'Yemi Ade', 'Ife Olu', 'Dayo Ola', 'Zainab Sani'][i],
            email: 'user' + i + '@mock.local', phone: i % 3 ? '0803000000' + i : undefined,
            role: i === 3 ? 'ADMIN' : i === 1 ? 'VENDOR' : i === 2 ? 'ARTISAN' : 'CUSTOMER', activated: i % 5 !== 4, created_at: d(i * 2 + 0.5),
            ...(globalThis.__roleSet?.['u' + i + 'abcdef12'] ? { roles: [{ id: 'x', name: globalThis.__roleSet['u' + i + 'abcdef12'] }] } : {}),
            ...(globalThis.__susp?.['u' + i + 'abcdef12'] ? { status: 'SUSPENDED' } : {}),
          })).filter(u => !globalThis.__gone?.[u.id]);
          else if (path === '/api/admin/roles') body = [{ id: 'r1', name: 'CUSTOMER', user_category: 'Customer' }, { id: 'r2', name: 'VENDOR', user_category: 'Business' }, { id: 'r3', name: 'ARTISAN', user_category: 'Professional' }, { id: 'r4', name: 'ADMIN', user_category: 'Staff', permissions: ['providers.approve', 'users.manage'] }, { id: 'r5', name: 'MODERATOR', user_category: 'Staff', permissions: [] }];
          else if (path === '/api/admin/permissions') body = [{ id: 'p1', name: 'providers.approve', description: 'Approve providers' }];
          else if (path === '/api/admin/activity-logs') body = [
            { id: 'l1', actor_email: 'admin@mock.local', actor_role: 'ADMIN', action: 'PROVIDER_APPROVED', module: 'ADMIN', status: 'SUCCESS', details: 'Approved business: Golden Spoon Kitchen', ip_address: '102.89.1.10', created_at: d(0.2) },
            { id: 'l2', actor_email: 'admin@mock.local', actor_role: 'ADMIN', action: 'PROVIDER_MORE_INFO', module: 'ADMIN', status: 'SUCCESS', details: 'Asked Campus Bites for more information', ip_address: '102.89.1.10', created_at: d(0.5) },
            { id: 'l3', actor_email: 'tolu@mock.local', actor_role: 'CUSTOMER', action: 'LOGIN', module: 'AUTH', status: 'SUCCESS', details: 'Signed in', ip_address: '105.112.3.4', created_at: d(0.7) },
            { id: 'l4', actor_email: 'unknown@mock.local', action: 'LOGIN', module: 'AUTH', status: 'FAILED', details: 'Wrong password', ip_address: '41.58.9.9', created_at: d(0.9) },
            { id: 'l5', actor_email: 'admin@mock.local', actor_role: 'ADMIN', action: 'REPORT_RESOLVED', module: 'ADMIN', status: 'SUCCESS', details: 'Resolved report on a listing', ip_address: '102.89.1.10', created_at: d(1.5) },
            { id: 'l6', actor_email: 'admin@mock.local', actor_role: 'ADMIN', action: 'CATEGORY_UPDATED', module: 'ADMIN', status: 'SUCCESS', details: 'Updated category: Electronics', ip_address: '102.89.1.10', created_at: d(2.5) },
          ];
          else if (path === '/api/admin/whatsapp-logs') body = [];
          else if (path === '/api/admin/reports') body = [
            { id: 'rp1', target_type: 'listing', target_id: 'li1abcdef', reason: 'Misleading information or incorrect price: The price on WhatsApp was double what is listed.', reporter_email: 'tolu@mock.local', status: 'OPEN', created_at: d(0.3) },
            { id: 'rp2', target_type: 'provider', target_id: 'ap7abcdef', reason: 'Suspicious, fraud or non-existent business: Asked me to pay a fee before giving a loan.', reporter_email: 'kemi@mock.local', status: 'OPEN', created_at: d(1.2) },
            { id: 'rp3', target_type: 'listing', target_id: 'li9abcdef', reason: 'Duplicate or spam listing', reporter_email: 'femi@mock.local', status: 'OPEN', created_at: d(2.2) },
            { id: 'rp4', target_type: 'listing', target_id: 'li4abcdef', reason: 'Other: Wrong photo', reporter_email: 'grace@mock.local', status: 'RESOLVED', resolution: 'Investigated and resolved by platform administrator', created_at: d(6) },
          ];
          else if (req.method !== 'GET') body = {};
          else body = [];
        }
        if (path === '/api/providers' && req.method === 'POST') body = { id: 'new1', status: 'PENDING' };
        // Practice only (17 Dec): shop edits, moderation like the live server, Others shops, a finished request
        globalThis.__provEdits = globalThis.__provEdits || {};
        globalThis.__modLog = globalThis.__modLog || [];
        { const pm = path.match(/^\/api\/providers\/([^/]+)$/); if (pm && req.method === 'PATCH') { const chunks = []; for await (const c of req) chunks.push(c); const j = JSON.parse(Buffer.concat(chunks).toString() || '{}'); globalThis.__provEdits[pm[1]] = { ...(globalThis.__provEdits[pm[1]] || {}), ...j }; body = { id: pm[1], ...j }; } }
        { const mm = path.match(/^\/api\/admin\/moderate\/([^/]+)\/([^/]+)$/); if (mm && req.method === 'PATCH') { const chunks = []; for await (const c of req) chunks.push(c); const j = JSON.parse(Buffer.concat(chunks).toString() || '{}'); globalThis.__modLog.push(mm[1] + ':' + j.status); if (mm[1] === 'requests' && j.status === 'HIDDEN') { res.statusCode = 409; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ status: 409, error: 'A record with this information already exists or is linked to other data.' })); return; } body = { ok: true }; } }
        if (path === '/api/__modlog') body = globalThis.__modLog;
        if (/adminshop=1/.test(req.headers.cookie || '') && path === '/api/admin/providers' && Array.isArray(body)) body = [...body,
          { id: 'oth1', owner_id: 'u-lyd', type: 'BUSINESS', name: 'Lydia luxe', category_id: 'c-oth', category_name: 'Others', description: 'I sell roundnecks, shirts and fan in wholesales. Prices for t-shirt ranges from 3500.', phone: '08030000011', status: 'APPROVED', active: true, created_at: new Date().toISOString() },
          { id: 'oth2', owner_id: 'u-kem', type: 'PROFESSIONAL', name: 'General user', category_id: 'c-oth', category_name: 'Others', description: 'We produce and sell quality, affordable liquid soap for washing dishes and clothes.', phone: '08030000012', status: 'APPROVED', active: true, created_at: new Date().toISOString() },
          { id: 'mi1', owner_id: 'u-mi1', type: 'BUSINESS', name: 'Kyocera closet', category_name: 'Fashion', description: '', phone: '08030000013', status: 'MORE_INFO', more_info_reason: 'Please add your logo and a short description.', last_profile_fix_notified_at: new Date(Date.now() - 30 * 60000).toISOString(), active: true, created_at: new Date().toISOString() },
          { id: 'mi2', owner_id: 'u-mi2', type: 'BUSINESS', name: 'Sot Variety Store', category_name: 'Home & Lifestyle', description: '', phone: '08030000014', status: 'MORE_INFO', more_info_reason: 'Please add your logo.', last_profile_fix_notified_at: new Date(Date.now() - 3 * 3600000).toISOString(), active: true, created_at: new Date().toISOString() },
        ].map(x => globalThis.__provEdits[x.id] ? { ...x, ...globalThis.__provEdits[x.id], category_name: globalThis.__provEdits[x.id].category_id ? 'Edited category' : x.category_name } : x);
        if (path === '/api/public/requests' && Array.isArray(body) && !body.some(r => r.id === 'done1')) body = [...body, { id: 'done1', customer_id: 'u7', title: 'White T shirt, size L', request_type: 'PRODUCT', category_name: 'Fashion & Beauty', location_area: 'Under G', status: 'FULFILLED', response_count: 3, created_at: new Date(Date.now() - 3 * 864e5).toISOString(), updated_at: new Date(Date.now() - 864e5).toISOString() }];
        // Practice only: quotes the vendor sent, and spare shop copies an admin can delete
        if (path === '/api/me/sent-responses') body = [
          { id: 'q1', request_id: 'rq2', request_title: 'Cracked phone screen fix', price: 4500, message: 'I can come this afternoon with all the parts.', created_at: new Date().toISOString(), conversation_id: 'cv-q1', customer_replied: true, customer_name: 'Tolu Adeyemi' },
          { id: 'q2', request_id: 'rX', request_title: 'MOCK Fix my standing fan', price: 3000, message: '', created_at: new Date(Date.now() - 2 * 864e5).toISOString(), conversation_id: null, customer_replied: false, customer_name: 'Bayo' },
        ];
        globalThis.__delProv = globalThis.__delProv || new Set();
        { const dm = path.match(/^\/api\/admin\/providers\/([^/]+)$/); if (dm && req.method === 'DELETE') { globalThis.__delProv.add(dm[1]); body = { message: 'Deleted' }; } }
        if (/adminshop=1/.test(req.headers.cookie || '') && path === '/api/admin/providers' && Array.isArray(body)) body = [...body,
          { id: 'ash-c1', owner_id: 'a1', type: 'BUSINESS', name: 'Bisi Admin Store', category_name: 'Fashion', status: 'REJECTED', active: true, created_at: new Date(Date.now() - 5 * 864e5).toISOString() },
          { id: 'ash-c2', owner_id: 'a1', type: 'BUSINESS', name: 'Bisi Admin Store', category_name: 'Fashion', status: 'MORE_INFO', active: true, created_at: new Date(Date.now() - 4 * 864e5).toISOString() },
        ].filter(x => !globalThis.__delProv.has(x.id));
        // Practice only: the admin also runs a shop (turned on with the ?adminshop page flag cookie)
        if (/adminshop=1/.test(req.headers.cookie || '') && path === '/api/me/providers') body = [{ id: 'ash1', owner_id: 'a1', type: 'BUSINESS', name: 'Bisi Admin Store', category_name: 'Fashion', location_area: 'Under G', description: 'Practice shop owned by the admin', phone: '08030000001', whatsapp: '08030000001', status: 'APPROVED', active: false, inactive_reason: 'ADMIN', verified: false, created_at: new Date().toISOString() }];
        if (/adminshop=1/.test(req.headers.cookie || '') && path === '/api/admin/providers' && Array.isArray(body)) body = [...body, { id: 'ash1', owner_id: 'a1', type: 'BUSINESS', name: 'Bisi Admin Store', category_name: 'Fashion', location_area: 'Under G', description: 'Practice shop owned by the admin', phone: '08030000001', whatsapp: '08030000001', status: 'APPROVED', active: false, inactive_reason: 'ADMIN', verified: false, created_at: new Date().toISOString() }];
        if (/adminshop=1/.test(req.headers.cookie || '') && path === '/api/admin/users' && Array.isArray(body) && !body.some(u => u.id === 'a1')) body = [...body, { id: 'a1', name: 'Bisi Adewale', email: 'bisi@mock.local', role: 'ADMIN', roles: ['ADMIN'], enabled: true, activated: true, created_at: new Date().toISOString() }];
        if (process.env.MOCK_SPARSE === '1' && path === '/api/me/providers' && Array.isArray(body)) body = body.map(p => ({ ...p, category_id: null, category: null, category_name: null, whatsapp: null, landmark: null, image_url: null, location_area: null, location: 'Under G / LAUTECH, Ogbomoso' }));
        // MOCK_DRAFT=1 (local only): the signed-in provider is onboarding (DRAFT) with MOCK_DAYS left; =suspended: missed the deadline
        if (process.env.MOCK_DRAFT && req.headers.authorization && path === '/api/me/providers' && Array.isArray(body)) {
          const days = Number(process.env.MOCK_DAYS || 9);
          body = body.map(p => process.env.MOCK_DRAFT === 'suspended'
            ? { ...p, status: 'SUSPENDED', suspended_reason: 'INCOMPLETE_PROFILE' }
            : { ...p, status: 'DRAFT', deadline_at: new Date(Date.now() + days * 86400e3).toISOString(), days_left: days });
        }
        if (process.env.MOCK_DRAFT && req.headers.authorization && path === '/api/me' && body && !Array.isArray(body)) body = { ...body, activated: false };
        if (process.env.MOCK_DRAFT && req.headers.authorization && path === '/api/me/notifications') body = [
          { id: 'd1', recipient_id: 'v1', message: '7 days left: add your WhatsApp number, a landmark and a photo so your profile can be reviewed.', event_key: 'PROVIDER_PROFILE_REMINDER', link_type: 'PROVIDER', channel: 'IN_APP', created_at: new Date(Date.now() - 3 * 3600e3).toISOString(), read_at: null },
          { id: 'd2', recipient_id: 'v1', message: 'Please confirm your email. Your profile cannot be reviewed until you do.', event_key: 'AUTH_EMAIL_NOT_CONFIRMED', link_type: 'ACCOUNT', channel: 'IN_APP', created_at: new Date(Date.now() - 30 * 3600e3).toISOString(), read_at: null },
          { id: 'd3', recipient_id: 'v1', message: 'Welcome, Ayo. Finish your profile by 14 December so our team can review it.', event_key: 'PROVIDER_WELCOME', link_type: 'PROVIDER', channel: 'IN_APP', created_at: new Date(Date.now() - 5 * 86400e3).toISOString(), read_at: new Date().toISOString() },
        ];
        if (path === '/api/auth/resend-verification' && req.method === 'POST') body = { message: 'We sent a new confirmation link to demo@mock.local (mock).' };
        if (path.startsWith('/api/providers/') && req.method === 'PUT') body = {};
        { const m = /^\/api\/admin\/users\/([^/]+)\/roles$/.exec(path);
          if (m && req.method === 'PATCH') { const names = { r1: 'CUSTOMER', r2: 'VENDOR', r3: 'ARTISAN', r4: 'ADMIN', r5: 'MODERATOR' }; globalThis.__roleSet = globalThis.__roleSet || {};
            if (process.env.MOCK_ROLES !== 'ignore') { let raw = ''; for await (const c of req) raw += c; const b = JSON.parse(raw || '{}'); const id = (b.roles || [])[0]; globalThis.__roleSet[decodeURIComponent(m[1])] = names[id] || id; }
            body = { message: 'Roles updated' }; } }
        { const m = /^\/api\/admin\/users\/([^/]+)(\/(suspend|unsuspend))?$/.exec(path);
          if (m && process.env.MOCK_ACCOUNTS !== 'none') { globalThis.__susp = globalThis.__susp || {}; globalThis.__gone = globalThis.__gone || {}; const uid = decodeURIComponent(m[1]);
            if (m[3] === 'suspend' && req.method === 'POST') { globalThis.__susp[uid] = 1; body = { message: 'Suspended' }; }
            if (m[3] === 'unsuspend' && req.method === 'POST') { delete globalThis.__susp[uid]; body = { message: 'Reinstated' }; }
            if (!m[2] && req.method === 'DELETE') { globalThis.__gone[uid] = 1; body = { message: 'Deleted' }; } } }
        if (process.env.MOCK_ADMIN === '1' && req.headers.authorization) {
          const hh = h => new Date(Date.now() - h * 3600e3).toISOString();
          if (path === '/api/conversations/unread-count') body = { count: 3 };
          if (path === '/api/admin/points/deal-checks') body = [
            { id: 'dc1', conversation_id: 'cv-staged', about_title: 'iPhone 11, 64GB', points: 200, risk_score: 72, status: 'REVIEW', created_at: hh(1),
              reasons: ['Same device as the seller', 'Chat lasted 3 minutes'],
              evidence: { same_device: true, same_ip: true, referred_each_other: true, pair_deals_90d: 2, listing_price: 180000, listing_age_hours: 2, oldest_photo_minutes: 60 * 24 * 40, photo_reused: false, phones_verified: false },
              buyer: { name: 'Kunle A.', phone: '08031111111', joined_at: hh(30), amount: 180000, method: 'CASH', proof_urls: [], deals_30d: 4, strikes: 0 },
              seller: { name: 'Gadget Corner', phone: '08032222222', joined_at: hh(24 * 40), amount: 150000, method: 'CASH', proof_urls: [], deals_30d: 9, strikes: 1 } },
            { id: 'dc2', conversation_id: 'cv-real', about_title: 'Hostel wiring', points: 200, risk_score: 35, status: 'REVIEW', created_at: hh(3),
              reasons: ['Random check'],
              evidence: { same_device: false, same_ip: false, pair_deals_90d: 0, listing_price: 15000, listing_age_hours: 24 * 12, oldest_photo_minutes: 25, photo_reused: false, phones_verified: true },
              buyer: { name: 'Tolu A.', phone: '08033333333', joined_at: hh(24 * 90), amount: 15000, method: 'TRANSFER', proof_urls: [], deals_30d: 1, strikes: 0 },
              seller: { name: 'Bright Spark Electricals', phone: '08034444444', joined_at: hh(24 * 200), amount: 15000, method: 'TRANSFER', proof_urls: [], deals_30d: 3, strikes: 0 } },
          ];
          if (path === '/api/admin/points/redemptions') body = [{ id: 'rd1', status: 'PENDING', reward_title: 'Airtime ₦500', user_name: 'Tolu A.', user_phone: '08033333333', cost: 1000, created_at: hh(5) }];
          if (path === '/api/admin/points/sponsored') body = [];
          if (path === '/api/admin/conversations/cv-staged/messages') body = [
            { id: 'm1', sender_name: 'Kunle A.', body: 'hi', created_at: hh(1.08) },
            { id: 'm2', sender_name: 'Gadget Corner', body: 'ok confirm it', created_at: hh(1.05) },
          ];
          if (path === '/api/admin/conversations/cv-real/messages') body = [
            { id: 'r1', sender_name: 'Tolu A.', body: 'Good evening, do you do hostel wiring? My room sockets are not working', created_at: hh(30) },
            { id: 'r2', sender_name: 'Bright Spark Electricals', body: 'Yes. Which hostel? I can come tomorrow by 4pm', created_at: hh(29.5) },
            { id: 'r3', sender_name: 'Tolu A.', body: 'Adenike, near the stadium. How much?', created_at: hh(29) },
            { id: 'r4', sender_name: 'Bright Spark Electricals', body: '15k for two sockets including materials', created_at: hh(28.8) },
            { id: 'r5', sender_name: 'Tolu A.', body: 'Last price 12k?', created_at: hh(28) },
            { id: 'r6', sender_name: 'Bright Spark Electricals', body: 'Materials are costly now, 15k is the best', created_at: hh(27) },
            { id: 'r7', sender_name: 'Tolu A.', body: 'Ok come tomorrow, I will send the address', created_at: hh(26) },
            { id: 'r8', sender_name: 'Bright Spark Electricals', body: 'I am at the gate now', created_at: hh(5) },
            { id: 'r9', sender_name: 'Tolu A.', body: 'Done, thank you. I have sent the transfer', created_at: hh(3.2) },
          ];
        }
        if (path.startsWith('/api/admin/providers/') && path.endsWith('/reactivate') && req.method === 'POST') body = { status: 'DRAFT' };
        if (path.startsWith('/api/admin/providers/') && path.endsWith('/active') && req.method === 'PATCH') { const b = await new Promise(r => { let d=''; req.on('data', c => d += c); req.on('end', () => r(d)); }); const j = JSON.parse(b || '{}'); const pid = path.split('/')[4]; globalThis.__hidden = globalThis.__hidden || new Set(); if (j.active === false) globalThis.__hidden.add(pid); else globalThis.__hidden.delete(pid); body = { active: j.active !== false }; }
        if (path === '/api/admin/providers' && Array.isArray(body) && globalThis.__hidden) body = body.map(x => globalThis.__hidden.has(x.id) ? { ...x, active: false } : x);
        if (process.env.MOCK_ADMIN === '1' && path === '/api/admin/providers' && Array.isArray(body)) {
          const dd = n => new Date(Date.now() - n * 86400e3).toISOString();
          body = [
            ...body,
            { id: 'dr1', owner_id: 'u21', type: 'BUSINESS', name: 'Sweet Crumbs Bakery', category_name: 'Food', description: '', phone: '08031112222', status: 'DRAFT', active: true, verified: false, created_at: dd(12), deadline_at: new Date(Date.now() + 2 * 86400e3).toISOString(), days_left: 2 },
            { id: 'dr2', owner_id: 'u22', type: 'PROFESSIONAL', name: 'Kunle Tiles and Plumbing', category_name: 'Plumbing', description: 'Tiling, plumbing and bathroom fittings across Ogbomoso for 8 years.', phone: '08035556666', whatsapp: '08035556666', location_id: 'l1', location_area: 'Under G', status: 'DRAFT', active: true, verified: false, created_at: dd(3), deadline_at: new Date(Date.now() + 11 * 86400e3).toISOString(), days_left: 11 },
            { id: 'inj1', owner_id: 'u30', type: 'BUSINESS', name: 'demoadmin', category_name: 'Electronics', description: 'Phones, laptops and accessories with warranty.', phone: '08031230000', whatsapp: '08031230000', location_area: 'Takie Square', status: 'APPROVED', active: false, verified: false, created_at: dd(2) },
            { id: 'inj2', owner_id: 'u30', type: 'BUSINESS', name: 'demoadmin', category_name: 'Electronics', description: '', phone: '08031230000', status: 'PENDING', active: true, verified: false, created_at: dd(0) },
            { id: 'inj3', owner_id: 'u30', type: 'BUSINESS', name: 'demoadmin', category_name: 'Electronics', description: '', phone: '08031230000', status: 'PENDING', active: true, verified: false, created_at: dd(0.1) },
            { id: 'su1', owner_id: 'u23', type: 'BUSINESS', name: 'Mama Put Express', category_name: 'Food', description: '', phone: '08037778888', status: 'SUSPENDED', suspended_reason: 'INCOMPLETE_PROFILE', active: false, verified: false, created_at: dd(16) },
          ];
        }
        // Admin photo test: uploads work; PATCH of someone else's shop is refused unless MOCK_ADMIN_PHOTO=1
        if (process.env.MOCK_ADMIN === '1' && path === '/api/media/upload' && req.method === 'POST') body = { url: '/apple-touch-icon.png' };
        // Vendor community + quote chat tests
        if (path === '/api/points/me' && req.headers.authorization) { await new Promise(r => setTimeout(r, 1500)); body = { balance: 210, lifetime: 210, pending: 0, level: { key: 'NEWBIE', name: 'Newbie', level: 1, next_name: 'Explorer', progress: 42, points_to_next: 290, perks: [] }, streak: { days: 1, best: 1, checked_in_today: true, today_points: 5, next_bonus_day: 7, next_bonus_points: 50, protection_tokens: 0 }, today: { earned: 5, cap: 50 }, week: { earned: 10, cap: 250 }, month: { earned: 10, cap: 1000 }, campus: 'LAUTECH', league_rank: 2, invite_code: 'TEST1', value_note: '100 CP = N10' }; }
        globalThis.__wa = globalThis.__wa || [];
        if (path === '/api/admin/whatsapp/send' && req.method === 'POST') { const b = await new Promise(r => { let d=''; req.on('data', c => d += c); req.on('end', () => r(d)); }); const j = JSON.parse(b || '{}'); globalThis.__wa.unshift({ id: 'wa' + globalThis.__wa.length, phone: j.phone, content: j.message, status: 'SENT', created_at: new Date().toISOString() }); body = { status: 'SENT' }; }
        if (path === '/api/admin/whatsapp-logs' && req.method === 'GET') body = globalThis.__wa;
        if (path === '/api/responses' && req.method === 'POST') body = { id: 'resp-new-1', status: 'SUBMITTED' };
        if (path === '/api/conversations' && req.method === 'POST' && process.env.MOCK_QUOTE_CHAT === 'refuse') { res.statusCode = 400; res.setHeader('Content-Type','application/json'); res.end(JSON.stringify({ message: 'You cannot start a chat with yourself' })); return; }
        if (process.env.MOCK_ADMIN === '1' && /^\/api\/providers\/[^/]+$/.test(path) && req.method === 'PATCH') {
          if (process.env.MOCK_ADMIN_PHOTO === '1') body = { ok: true };
          else if (/adminedit=1/.test(req.headers.cookie || '')) { /* practice: the server allows admins now */ }
          else { res.statusCode = 403; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ message: 'You can only edit your own provider profile' })); return; }
        }
        // Follow-ups test: what the live server sends (missing_fields in plain words, owner, days left)
        if (process.env.MOCK_ADMIN === '1' && path === '/api/admin/providers' && Array.isArray(body)) {
          const miss = { ap3: ['WhatsApp number', 'Nearest landmark or address', 'Profile photo or business logo'], ap4: ['Profile photo or business logo'], dr1: ['Business or service description', 'WhatsApp number', 'Your area', 'Profile photo or business logo'], dr2: ['Profile photo or business logo'], su1: ['Business or service description', 'Profile photo or business logo'], ap6: ['Nearest landmark or address'] };
          const owners = { ap3: 'Bola Campus', ap4: 'Mary Adebayo', dr1: 'Funmi Ajayi', dr2: 'Kunle Oladipo', su1: 'Iya Bisi', ap6: 'Chidi Okafor' };
          body = body.map(p => ({ ...p, owner_name: owners[p.id] || p.owner_name, missing_fields: miss[p.id] || [], days_left: p.id === 'dr1' ? 2 : p.id === 'ap3' ? 9 : p.id === 'ap4' ? 13 : p.days_left }));
        }
        if (process.env.MOCK_WEAK === '1' && path === '/api/me/providers' && Array.isArray(body)) body = body.map(p => ({ ...p, name: 'Ayo Okunola', image_url: '', landmark: '', description: 'Welcome to my campus catalog on ECLAT CONNECT.' }));
        if (process.env.MOCK_INACTIVE === '1' && path === '/api/me/providers' && Array.isArray(body)) body = body.map(p => ({ ...p, active: false }));
        res.setHeader('Content-Type', 'application/json');
        if (body === undefined) { res.statusCode = 401; res.end(JSON.stringify({ message: 'Not signed in (mock)' })); return; }
        res.end(JSON.stringify(body)); return;
      }
      next();
    });
  },
};
// Without MOCK, /api goes to the live site: only reads pass, so this server can never change live data
const readOnlyLive = {
  name: 'read-only-live',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if ((req.url || '').startsWith('/api/') && req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ message: 'The practice server only reads from the live site. Use MOCK=demo to try changes.' }));
        return;
      }
      next();
    });
  },
};

export default ({
  root: PROJECT,
  cacheDir: SP + '/vite-cache',
  plugins: process.env.MOCK_VIDEO ? [process.env.MOCK_VIDEO === 'artisan' ? artisanMockPlugin : videoMockPlugin] : process.env.MOCK ? [...(process.env.MOCK_PTS ? [ptsMockPlugin] : []), ...(process.env.MOCK_AMB ? [ambMockPlugin] : []), adminToolsMockPlugin, ...(process.env.MOCK_CALLS ? [callMockPlugin] : []), fixMockPlugin, ...(process.env.MOCK_CHAT ? [chatMockPlugin] : []), mockPlugin] : [readOnlyLive],
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT || 5180),
    strictPort: true,
    proxy: (process.env.MOCK || process.env.MOCK_VIDEO) ? undefined : { '/api': { target: 'https://frontend.eclatconnect.com', changeOrigin: true, secure: true } },
  },
});
