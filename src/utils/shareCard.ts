import qrcode from 'qrcode-generator';

/* "I'm now a vendor on ECLAT CONNECT" share card, drawn on a canvas so the vendor can post it on
   WhatsApp status, Instagram or Facebook. Their own shop picture comes in by itself; the scan code
   opens their shop. Design approved from docs/designs/joined-card.html. */

export const SHARE_SITE = 'eclatconnect.com';

export type CardRole = 'vendor' | 'artisan';
export type CardTheme = 'royal' | 'lime' | 'charcoal';
export type CardSize = 'post' | 'status';

export const CARD_SIZES: Record<CardSize, { w: number; h: number; label: string }> = {
  post: { w: 1080, h: 1350, label: 'Post' },
  status: { w: 1080, h: 1920, label: 'Status' },
};

const ROLES: Record<CardRole, { word: string; article: string; pill: string; cta: string }> = {
  vendor: { word: 'vendor', article: 'a', pill: 'APPROVED VENDOR', cta: 'Chat me, order from me in the app' },
  artisan: { word: 'artisan', article: 'an', pill: 'APPROVED ARTISAN', cta: 'Chat me, book me in the app' },
};

/** Catchy lines; {what} becomes what they do */
export const CARD_LINES: Record<CardRole, string[]> = {
  vendor: ['Your plug for {what}!', 'Oya, come and patronise me!', "Find me. Chat me. Let's do business.", 'Good things, fair prices, close to you.'],
  artisan: ['Your plug for {what}!', 'Skilled hands, sharp work.', "Find me. Chat me. Let's get it done.", 'Oya, book me now!'],
};

export const CARD_THEMES: Record<CardTheme, { label: string; bg: string; bg2: string; ink: string; soft: string; accent: string; accentInk: string; logo: 'light' | 'dark' }> = {
  royal: { label: 'Purple', bg: '#4c016a', bg2: '#5e0b80', ink: '#ffffff', soft: 'rgba(255,255,255,0.82)', accent: '#baf80f', accentInk: '#4c016a', logo: 'light' },
  lime: { label: 'Lime', bg: '#baf80f', bg2: '#c9fb42', ink: '#2c003f', soft: 'rgba(44,0,63,0.78)', accent: '#4c016a', accentInk: '#ffffff', logo: 'dark' },
  charcoal: { label: 'Black', bg: '#1e1d1b', bg2: '#2a2826', ink: '#ffffff', soft: 'rgba(255,255,255,0.8)', accent: '#baf80f', accentInk: '#1e1d1b', logo: 'light' },
};

export interface CardData {
  role: CardRole;
  name: string;
  what: string;
  area: string;
  line: string;
  theme: CardTheme;
  verified: boolean;
  /** The address the scan code opens */
  shopUrl: string;
  photo: HTMLImageElement | null;
  brandLight: HTMLImageElement | null;
  brandDark: HTMLImageElement | null;
}

export const lineText = (line: string, what: string): string => line.replace('{what}', (what.trim() || 'good work').toLowerCase());

export const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => Array.from(w)[0] || '')
    .join('')
    .toUpperCase() || 'E';

const round = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

/** Shrinks the font until the text fits */
const fit = (g: CanvasRenderingContext2D, text: string, max: number, size: number, weight: number, family = 'Montserrat') => {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${family}, Arial, sans-serif`;
    s -= 2;
  } while (g.measureText(text).width > max && s > 20);
};

const tick = (g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) => {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = s * 0.2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x, y + s * 0.5);
  g.lineTo(x + s * 0.38, y + s * 0.85);
  g.lineTo(x + s, y + s * 0.1);
  g.stroke();
  g.restore();
};

const drawQr = (g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) => {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const q = 2;
  const cell = size / (n + q * 2);
  g.fillStyle = '#ffffff';
  round(g, x, y, size, size, 18);
  g.fill();
  g.fillStyle = '#1e1d1b';
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(x + (c + q) * cell, y + (r + q) * cell, Math.ceil(cell), Math.ceil(cell));
};

export const drawShareCard = (canvas: HTMLCanvasElement, d: CardData) => {
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  const tall = H > 1500;
  const t = CARD_THEMES[d.theme];
  const R0 = ROLES[d.role];
  const name = d.name.trim() || 'My shop';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';

  // Background and brand circles
  g.fillStyle = t.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = t.bg2;
  g.beginPath();
  g.arc(W * 0.92, H * 0.12, W * 0.42, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(W * 0.04, H * 0.9, W * 0.32, 0, Math.PI * 2);
  g.fill();

  // Brand row
  const top = tall ? 130 : 66;
  const mark = t.logo === 'light' ? d.brandLight : d.brandDark;
  if (mark && mark.naturalWidth) g.drawImage(mark, 80, top - 8, 88, (88 * mark.naturalHeight) / mark.naturalWidth);
  g.fillStyle = t.ink;
  g.font = '900 38px Montserrat, Arial, sans-serif';
  g.fillText('ECLAT', 184, top + 32);
  g.font = '700 28px Montserrat, Arial, sans-serif';
  g.fillText('CONNECT', 184, top + 68);

  // Role pill
  const pillY = top + (tall ? 190 : 118);
  g.font = '800 30px Montserrat, Arial, sans-serif';
  const pw = g.measureText(R0.pill).width + 110;
  g.fillStyle = t.accent;
  round(g, 80, pillY, pw, 64, 32);
  g.fill();
  tick(g, 108, pillY + 20, 26, t.accentInk);
  g.fillStyle = t.accentInk;
  g.fillText(R0.pill, 150, pillY + 43);

  // Headline
  const hY = pillY + (tall ? 180 : 140);
  const big = tall ? 92 : 80;
  const gap = tall ? 100 : 86;
  g.fillStyle = t.ink;
  g.font = `900 ${big}px Montserrat, Arial, sans-serif`;
  g.fillText(`I'm now ${R0.article}`, 80, hY);
  g.fillText(`${R0.word} on`, 80, hY + gap);
  g.fillStyle = t.accent;
  g.font = `700 ${tall ? 118 : 100}px Caveat, cursive`;
  g.fillText('ECLAT CONNECT!', 80, hY + gap * 2 + (tall ? 14 : 10));

  // Swoosh
  const R = tall ? 200 : 120;
  const cx = W / 2;
  const cy = hY + gap * 2 + (tall ? 300 : 200);
  g.strokeStyle = t.accent;
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-40, cy + R * 0.35);
  g.quadraticCurveTo(W * 0.5, cy - R * 0.55, W + 40, cy - R * 0.1);
  g.stroke();

  // Picture or logo
  g.save();
  g.fillStyle = t.accent;
  g.beginPath();
  g.arc(cx, cy, R + 14, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(cx, cy, R - 8, 0, Math.PI * 2);
  g.clip();
  if (d.photo && d.photo.naturalWidth) {
    const img = d.photo;
    const s = Math.max((2 * R) / img.naturalWidth, (2 * R) / img.naturalHeight);
    g.drawImage(img, cx - (img.naturalWidth * s) / 2, cy - (img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
  } else {
    g.fillStyle = '#f1e7f6';
    g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    g.fillStyle = '#4c016a';
    g.font = `900 ${R * 0.8}px Montserrat, Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(initialsOf(name), cx, cy + 6);
  }
  g.restore();
  if (d.verified) {
    const bx = cx + R * 0.72;
    const by = cy + R * 0.72;
    const br = tall ? 46 : 36;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(bx, by, br + 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1d9bf0';
    g.beginPath();
    g.arc(bx, by, br, 0, Math.PI * 2);
    g.fill();
    tick(g, bx - br * 0.45, by - br * 0.4, br * 0.9, '#ffffff');
  }

  // Name, details, catchy line
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const nY = cy + R + (tall ? 105 : 78);
  g.fillStyle = t.ink;
  fit(g, name, W - 160, tall ? 76 : 62, 900);
  g.fillText(name, cx, nY);
  g.fillStyle = t.soft;
  const details = [d.what.trim(), d.area.trim()].filter(Boolean).join('  ·  ');
  fit(g, details, W - 160, tall ? 36 : 30, 600);
  g.fillText(details, cx, nY + (tall ? 56 : 46));
  const quote = `“${lineText(d.line, d.what)}”`;
  g.fillStyle = t.accent;
  fit(g, quote, W - 160, tall ? 78 : 64, 700, 'Caveat');
  g.fillText(quote, cx, nY + (tall ? 142 : 112));

  // Bottom card: scan code and call to action
  const bH = tall ? 300 : 230;
  const bY = H - bH - (tall ? 110 : 46);
  g.fillStyle = '#ffffff';
  round(g, 60, bY, W - 120, bH, 36);
  g.fill();
  const qs = bH - 50;
  drawQr(g, d.shopUrl, 85, bY + 25, qs);
  const tx = 85 + qs + 36;
  const tw = W - 60 - 36 - tx;
  g.textAlign = 'left';
  g.fillStyle = '#4c016a';
  fit(g, 'Scan to see my shop', tw, tall ? 50 : 44, 900);
  g.fillText('Scan to see my shop', tx, bY + (tall ? 92 : 72));
  g.fillStyle = '#5b5862';
  fit(g, R0.cta, tw, tall ? 32 : 28, 600);
  g.fillText(R0.cta, tx, bY + (tall ? 146 : 118));
  g.font = `800 ${tall ? 30 : 27}px Montserrat, Arial, sans-serif`;
  const lw = Math.min(tw, g.measureText(SHARE_SITE).width + 48);
  g.fillStyle = '#baf80f';
  round(g, tx, bY + (tall ? 186 : 146), lw, tall ? 64 : 54, 27);
  g.fill();
  g.fillStyle = '#4c016a';
  fit(g, SHARE_SITE, lw - 40, tall ? 30 : 27, 800);
  g.fillText(SHARE_SITE, tx + 22, bY + (tall ? 228 : 182));
};

/** The caption copied with the card; the join link carries their invite code when they have one */
export const shareCaption = (role: CardRole, name: string, what: string, line: string, joinUrl: string): string => {
  const R0 = ROLES[role];
  return `I'm now ${R0.article} ${R0.word} on ECLAT CONNECT! ${name}${what ? `, ${what}` : ''}.

${lineText(line, what)} Find me, see my prices and chat with me right in the app.

Got a business or a skill around LAUTECH or Ogbomoso? List it free too:
${joinUrl}`;
};
