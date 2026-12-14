// Link previews for shared links (WhatsApp, Facebook, X, Telegram, ...), built from live data.
// nginx sends only link-preview robots here (see $og_page in nginx.conf); people get the app as before.
//   /requests?open=<id>   "Someone in Aroje needs: White T shirt"
//   /pre-owned?open=<id>  "For sale in Under G: Milo, N7,000"
//   /shop/<id>            "Ruby Beauty Studio, a Fashion & Beauty shop in Stadium Road"
//   /listing/<id>         "Baggy jeans, N20,000 from F&A wEARS"
//   /join?ref=<code>      "You are invited to ECLAT CONNECT"
// Anything missing or failing falls back to the normal page, so a preview never breaks a link.

const SITE = 'https://frontend.eclatconnect.com';
const BRAND = 'ECLAT CONNECT';

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clip(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1).replace(/[\s,.;:]+\S*$/, '') + '…' : s;
}

function naira(v) {
  const n = Number(v);
  if (!isFinite(n) || n <= 0) return '';
  return '₦' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// A full sentence from free text: trimmed, shortened, ending with a full stop
function sentence(s, n) {
  s = clip(s, n);
  return s ? (/[.!?…]$/.test(s) ? s : s + '.') + ' ' : '';
}

// The item's own photo when WhatsApp can show it (it skips pictures over about 600 KB);
// otherwise the branded picture for this kind of link (public/og/*.jpg)
async function photo(r, item, fallback) {
  const poster = { url: SITE + '/og/' + fallback + '.jpg', own: false };
  const raw = String(item.image_url || (item.images || '').split(',')[0] || '').trim();
  const m = raw.match(/^\/api\/public\/media\/([A-Za-z0-9-]+)$/);
  if (!m) return poster;
  try {
    const res = await r.subrequest('/__ogmedia/' + m[1], { method: 'HEAD' });
    const size = Number(res.headersOut['Content-Length'] || 0);
    if (res.status !== 200 || !size || size > 580000) return poster;
  } catch (e) {
    return poster;
  }
  return { url: SITE + raw, own: true };
}

function page(p) {
  const img = p.image;
  return (
    '<!doctype html><html lang="en-NG"><head><meta charset="utf-8">' +
    '<title>' + esc(p.title) + '</title>' +
    '<meta name="description" content="' + esc(p.description) + '">' +
    '<link rel="canonical" href="' + esc(p.url) + '">' +
    '<meta property="og:site_name" content="' + BRAND + '">' +
    '<meta property="og:locale" content="en_NG">' +
    '<meta property="og:type" content="' + (p.type || 'website') + '">' +
    '<meta property="og:title" content="' + esc(p.title) + '">' +
    '<meta property="og:description" content="' + esc(p.description) + '">' +
    '<meta property="og:url" content="' + esc(p.url) + '">' +
    '<meta property="og:image" content="' + esc(img.url) + '">' +
    '<meta property="og:image:secure_url" content="' + esc(img.url) + '">' +
    (img.own ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">') +
    '<meta property="og:image:alt" content="' + esc(p.title) + '">' +
    '<meta name="twitter:card" content="summary_large_image">' +
    '<meta name="twitter:title" content="' + esc(p.title) + '">' +
    '<meta name="twitter:description" content="' + esc(p.description) + '">' +
    '<meta name="twitter:image" content="' + esc(img.url) + '">' +
    '</head><body><h1>' + esc(p.title) + '</h1><p>' + esc(p.description) + '</p>' +
    '<p><a href="' + esc(p.url) + '">Open on ' + BRAND + '</a></p></body></html>'
  );
}

async function getJson(r, path) {
  const res = await r.subrequest('/__ogapi/' + path, { method: 'GET' });
  if (res.status !== 200) return null;
  try {
    return JSON.parse(res.responseText);
  } catch (e) {
    return null;
  }
}

const where = item => {
  const area = clip(item.location_area || item.provider_location || item.location || '', 40);
  return area && area.toLowerCase() !== 'ogbomoso' ? area : 'Ogbomoso';
};

async function forRequest(r, id, section) {
  const list = await getJson(r, 'requests');
  const items = Array.isArray(list) ? list : (list && (list.items || list.data)) || [];
  const it = items.find(x => String(x.id) === id);
  if (!it) return null;
  const url = SITE + '/' + section + '?open=' + encodeURIComponent(id);
  const title = clip(it.title, 70);
  const cat = it.category || it.custom_category || '';
  if (it.request_type === 'PREOWNED_SALE') {
    const price = naira(it.budget);
    return {
      url,
      title: 'For sale in ' + where(it) + ': ' + title + (price ? ', ' + price : ''),
      description: clip(
        sentence(it.condition, 40) + 'Pre-owned item on ' + BRAND + ': tap to see the photos and chat with the seller. ' + sentence(it.description, 90),
        200
      ),
      image: await photo(r, it, 'sale'),
    };
  }
  const budget = naira(it.budget);
  const kind = it.request_type === 'SERVICE' ? 'is looking for' : 'needs';
  return {
    url,
    title: 'Someone in ' + where(it) + ' ' + kind + ': ' + title,
    description: clip(
      [budget ? 'Budget ' + budget : '', cat, where(it)].filter(Boolean).join(' · ') +
        '. Sellers and artisans around LAUTECH and Ogbomoso: tap to send a quote on ' + BRAND + '.',
      200
    ),
    image: await photo(r, it, 'request'),
  };
}

async function forShop(r, id) {
  const s = await getJson(r, 'providers/' + encodeURIComponent(id));
  if (!s || !s.id) return null;
  const artisan = s.type === 'PROFESSIONAL';
  const cat = s.category || s.custom_category || '';
  const what = artisan ? (cat ? cat + ' artisan' : 'Artisan') : cat ? cat + ' shop' : 'Local shop';
  return {
    url: SITE + '/shop/' + encodeURIComponent(id),
    type: 'profile',
    title: clip(s.name, 60) + ' on ' + BRAND,
    description: clip(
      what + ' in ' + where(s) + (s.landmark ? ' (' + clip(s.landmark, 40) + ')' : '') + '. ' +
        (artisan ? 'See their past work and chat with them in the app. ' : 'See their products and prices, and chat with them in the app. ') +
        sentence(s.description, 90),
      200
    ),
    image: await photo(r, s, artisan ? 'artisan' : 'shop'),
  };
}

async function forListing(r, id) {
  const l = await getJson(r, 'listings/' + encodeURIComponent(id));
  if (!l || !l.id) return null;
  const price = naira(l.price);
  const service = l.kind === 'SERVICE';
  return {
    url: SITE + '/listing/' + encodeURIComponent(id),
    type: service ? 'website' : 'product',
    title: clip(l.name || l.title, 60) + (price ? ', ' + price : ''),
    description: clip(
      (l.provider_name ? (service ? 'Offered by ' : 'From ') + l.provider_name + ' in ' + where(l) + '. ' : '') +
        'On ' + BRAND + ': see the photos and chat with the ' + (service ? 'provider' : 'seller') + ' in the app. ' +
        sentence(l.description, 90),
      200
    ),
    image: await photo(r, l, 'listing'),
  };
}

function forInvite(code) {
  return {
    url: SITE + '/join?ref=' + encodeURIComponent(code),
    title: 'You are invited to join ' + BRAND,
    description:
      'The marketplace for LAUTECH and Ogbomoso: find shops, artisans and deals near you, post what you need and get quotes, or sell your own. Free to join.',
    image: { url: SITE + '/og/invite.jpg', own: false },
  };
}

async function preview(r) {
  // The address as the visitor asked for it (nginx rewrote it to /__og)
  const raw = r.variables.request_uri || '/';
  const q = raw.indexOf('?');
  const path = (q < 0 ? raw : raw.slice(0, q)).replace(/\/+$/, '') || '/';
  const args = {};
  (q < 0 ? '' : raw.slice(q + 1)).split('&').forEach(kv => {
    const i = kv.indexOf('=');
    if (i > 0) {
      try {
        args[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      } catch (e) {
        /* ignore a broken value */
      }
    }
  });
  const safeId = v => (/^[A-Za-z0-9-]{1,64}$/.test(v || '') ? v : '');

  let p = null;
  try {
    let m;
    if ((m = path.match(/^\/shop\/([^/]+)$/i))) p = safeId(m[1]) && (await forShop(r, m[1]));
    else if ((m = path.match(/^\/listing\/([^/]+)$/i))) p = safeId(m[1]) && (await forListing(r, m[1]));
    else if (path === '/requests' || path === '/pre-owned') {
      const id = safeId(args.open);
      if (id) p = await forRequest(r, id, path.slice(1));
    } else if (path === '/join') {
      const code = String(args.ref || args.referral || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      if (code) p = forInvite(code);
    }
  } catch (e) {
    p = null;
  }

  if (!p) {
    // Not found or not ready: the normal page (with the site's own preview)
    r.internalRedirect('/__og_fallback' + path);
    return;
  }
  r.headersOut['Content-Type'] = 'text/html; charset=utf-8';
  r.headersOut['Cache-Control'] = 'public, max-age=300';
  r.return(200, page(p));
}

export default { preview };
