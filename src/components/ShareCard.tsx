import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, ImagePlus, Megaphone, Share2 } from 'lucide-react';
import { Pop } from './PopShell';
import { Provider } from '../types';
import { shopPath } from '../routing';
import { pointsApi } from '../points/api';
import {
  CARD_LINES,
  CARD_SIZES,
  CARD_THEMES,
  CardRole,
  CardSize,
  CardTheme,
  SHARE_SITE,
  drawShareCard,
  lineText,
  shareCaption,
} from '../utils/shareCard';
import '../styles/shareCard.css';

/* "Share my card" on an approved vendor's dashboard: their own picture, name, what they do and
   area are filled in from their shop; they pick a catchy line and a colour, then share it to
   WhatsApp or save it. Changing the picture here only changes the card, not the shop. */

type Toast = (msg: string, type?: 'info' | 'success' | 'error') => void;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>(resolve => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const fileName = (name: string, size: CardSize) =>
  `${name.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'my-shop'}-eclat-connect-${size}.png`;

const whatOf = (p: Provider) => (p.custom_category || p.category_name || p.category || '').trim();

export const ShareCardDialog: React.FC<{ provider: Provider; onClose: () => void; onToast: Toast }> = ({ provider, onClose, onToast }) => {
  const role: CardRole = provider.type === 'BUSINESS' ? 'vendor' : 'artisan';
  const [line, setLine] = useState(CARD_LINES[role][0]);
  const [theme, setTheme] = useState<CardTheme>('royal');
  const [size, setSize] = useState<CardSize>('post');
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [brand, setBrand] = useState<{ light: HTMLImageElement | null; dark: HTMLImageElement | null }>({ light: null, dark: null });
  const [code, setCode] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const name = provider.name || 'My shop';
  const what = whatOf(provider);
  const area = (provider.location_area || '').trim();
  const shopUrl = `https://${SHARE_SITE}${shopPath(provider.id)}`;
  const joinUrl = `https://${SHARE_SITE}/list-your-business${code ? `?ref=${encodeURIComponent(code)}` : ''}`;
  const caption = shareCaption(role, name, what, line, joinUrl);

  // Their shop picture, the brand marks, the fonts and their invite code
  useEffect(() => {
    let live = true;
    Promise.all([
      loadImage(provider.image_url || ''),
      loadImage('/logo-light.png'),
      loadImage('/logo-transparent.png'),
      document.fonts?.load ? Promise.all([document.fonts.load('900 40px Montserrat'), document.fonts.load('700 40px Caveat')]).catch(() => null) : null,
    ]).then(([shop, light, dark]) => {
      if (!live) return;
      setPhoto(shop);
      setBrand({ light, dark });
      setReady(true);
    });
    pointsApi
      .me()
      .then(me => live && setCode(me?.invite_code || ''))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [provider.image_url]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !ready) return;
    c.width = CARD_SIZES[size].w;
    c.height = CARD_SIZES[size].h;
    drawShareCard(c, {
      role,
      name,
      what,
      area,
      line,
      theme,
      verified: !!provider.verified,
      shopUrl,
      photo,
      brandLight: brand.light,
      brandDark: brand.dark,
    });
  }, [ready, size, line, theme, photo, brand, name, what, area, role, shopUrl, provider.verified]);

  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) return onToast('Please choose a picture.', 'error');
    const url = URL.createObjectURL(f);
    loadImage(url).then(img => {
      if (img) setPhoto(img);
      else onToast('Could not open that picture. Try another one.', 'error');
    });
  };

  const toBlob = () =>
    new Promise<Blob | null>(resolve => {
      const c = canvas.current;
      if (!c) return resolve(null);
      try {
        c.toBlob(b => resolve(b), 'image/png');
      } catch {
        resolve(null);
      }
    });

  const copyCaption = async (quiet = false) => {
    try {
      await navigator.clipboard.writeText(caption);
      if (!quiet) onToast('Caption copied. Paste it with your card.', 'success');
      return true;
    } catch {
      if (!quiet) onToast('Could not copy on this device. Press and hold the caption to copy it.', 'error');
      return false;
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const blob = await toBlob();
      if (!blob) throw new Error('no image');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName(name, size);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      const copied = await copyCaption(true);
      onToast(copied ? 'Card saved and caption copied. Post it on your status.' : 'Card saved. Post it on your status.', 'success');
    } catch {
      onToast('Could not make the picture on this device.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    setBusy(true);
    try {
      const blob = await toBlob();
      const file = blob ? new File([blob], fileName(name, size), { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        // WhatsApp often drops the text that comes with a picture, so the caption is copied too
        await copyCaption(true);
        await navigator.share({ files: [file], text: caption });
      } else {
        await save();
      }
    } catch {
      // the share sheet was closed
    } finally {
      setBusy(false);
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  return (
    <Pop
      icon={<Megaphone size={20} />}
      title="Share my card"
      sub="Tell your customers you are on ECLAT CONNECT. Post it on your WhatsApp status, Instagram or Facebook."
      onClose={onClose}
      width={760}
      footer={
        <div className="sc-actions">
          <button type="button" className="sc-btn" onClick={save} disabled={busy || !ready}>
            <Download size={16} aria-hidden="true" /> Save picture
          </button>
          {canShare && (
            <button type="button" className="sc-btn is-primary" onClick={share} disabled={busy || !ready}>
              <Share2 size={16} aria-hidden="true" /> Share
            </button>
          )}
        </div>
      }
    >
      <div className="sc-wrap">
        <div className={`sc-preview is-${size}`}>
          <canvas ref={canvas} aria-label={`Your card: I'm now ${role === 'vendor' ? 'a vendor' : 'an artisan'} on ECLAT CONNECT, ${name}`} role="img" />
          {!ready && <span className="sc-loading">Making your card…</span>}
        </div>

        <div className="sc-controls">
          <div className="sc-group">
            <span className="sc-label">Picture</span>
            <p className="sc-note">{provider.image_url ? 'We used your shop picture.' : 'Your shop has no picture yet, so we show your initials.'}</p>
            <button type="button" className="sc-chip" onClick={() => picker.current?.click()}>
              <ImagePlus size={15} aria-hidden="true" /> Change picture
            </button>
            <input ref={picker} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </div>

          <div className="sc-group" role="radiogroup" aria-label="Catchy line">
            <span className="sc-label">Catchy line</span>
            <div className="sc-lines">
              {CARD_LINES[role].map(l => (
                <button key={l} type="button" role="radio" aria-checked={line === l} className={`sc-line${line === l ? ' is-on' : ''}`} onClick={() => setLine(l)}>
                  {lineText(l, what)}
                </button>
              ))}
            </div>
          </div>

          <div className="sc-group" role="radiogroup" aria-label="Colour">
            <span className="sc-label">Colour</span>
            <div className="sc-row">
              {(Object.keys(CARD_THEMES) as CardTheme[]).map(k => (
                <button key={k} type="button" role="radio" aria-checked={theme === k} className={`sc-chip${theme === k ? ' is-on' : ''}`} onClick={() => setTheme(k)}>
                  <span className="sc-dot" style={{ background: CARD_THEMES[k].bg }} aria-hidden="true" /> {CARD_THEMES[k].label}
                </button>
              ))}
            </div>
          </div>

          <div className="sc-group" role="radiogroup" aria-label="Size">
            <span className="sc-label">Size</span>
            <div className="sc-row">
              <button type="button" role="radio" aria-checked={size === 'post'} className={`sc-chip${size === 'post' ? ' is-on' : ''}`} onClick={() => setSize('post')}>
                Post
              </button>
              <button type="button" role="radio" aria-checked={size === 'status'} className={`sc-chip${size === 'status' ? ' is-on' : ''}`} onClick={() => setSize('status')}>
                Status
              </button>
            </div>
          </div>

          <div className="sc-group">
            <span className="sc-label">Caption</span>
            <p className="sc-caption">{caption}</p>
            <button type="button" className="sc-chip" onClick={() => copyCaption()}>
              <Copy size={15} aria-hidden="true" /> Copy caption
            </button>
            {code && <p className="sc-note">When someone lists their business from your link, you earn Connect Points.</p>}
          </div>
        </div>
      </div>
    </Pop>
  );
};

/** The dashboard card that opens it */
export const ShareCardPromo: React.FC<{ provider: Provider; onToast: Toast }> = ({ provider, onToast }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <section className="vd-card sc-promo" aria-label="Share my card">
        <span className="sc-promo-icon" aria-hidden="true">
          <Megaphone size={22} />
        </span>
        <div className="sc-promo-text">
          <h2>Tell your customers you are on ECLAT CONNECT</h2>
          <p>Get a card with your picture and a scan code to your shop. Post it on your WhatsApp status so customers can find you here.</p>
        </div>
        <button type="button" className="vd-btn vd-btn-royal sc-promo-btn" onClick={() => setOpen(true)}>
          <Share2 size={16} aria-hidden="true" /> Share my card
        </button>
      </section>
      {open && <ShareCardDialog provider={provider} onClose={() => setOpen(false)} onToast={onToast} />}
    </>
  );
};
