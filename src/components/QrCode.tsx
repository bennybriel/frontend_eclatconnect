import React, { useMemo, useState } from 'react';
import { Download, QrCode as QrIcon, Share2 } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { Pop } from './PopShell';
import '../styles/qr.css';

/* Scan-to-open QR codes, like the pay codes in OPay or Alipay: another person points their phone
   camera at the screen (or a printed copy at a stall) and the shop, listing or invite link opens.
   - The code uses high error correction (H, 30%), so the ECLAT CONNECT emblem in the middle does
     not stop it scanning.
   - "Save image" makes a PNG card (title, code, "Scan with your phone camera") to print or post on
     a WhatsApp status. "Share" sends that image where the phone allows it. */

const ROYAL = '#4C016A';
const LOGO = '/icon-192.png';

const matrix = (text: string): boolean[][] => {
  const qr = qrcode(0, 'H');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
};

/* The logo sits on a white square in the middle; modules behind it are left out */
const logoBox = (n: number) => {
  const size = Math.round(n * 0.22);
  const start = Math.floor((n - size) / 2);
  return { start, end: start + size };
};

const QrSvg: React.FC<{ text: string; label: string }> = ({ text, label }) => {
  const cells = useMemo(() => matrix(text), [text]);
  const n = cells.length;
  const m = 2; // quiet zone, in modules (the card's white padding adds the rest)
  const { start, end } = logoBox(n);
  const rects: string[] = [];
  cells.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark && !(r >= start && r < end && c >= start && c < end)) rects.push(`M${c + m} ${r + m}h1v1h-1z`);
    }),
  );
  const pad = 0.6;
  return (
    <svg className="qr-svg" viewBox={`0 0 ${n + m * 2} ${n + m * 2}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill="#fff" />
      <path d={rects.join('')} fill={ROYAL} />
      <rect x={start + m - pad} y={start + m - pad} width={end - start + pad * 2} height={end - start + pad * 2} rx="1.4" fill="#fff" />
      <image href={LOGO} x={start + m} y={start + m} width={end - start} height={end - start} />
    </svg>
  );
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** A printable PNG card: title, code with emblem, and how to scan it */
const makeCard = async (text: string, title: string): Promise<Blob | null> => {
  const cells = matrix(text);
  const n = cells.length;
  const cell = Math.max(8, Math.floor(720 / n));
  const code = n * cell;
  const W = code + 160;
  const H = code + 330;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = ROYAL;
  g.fillRect(0, 0, W, 14);
  g.textAlign = 'center';
  g.fillStyle = '#1E1D1B';
  g.font = '800 44px Montserrat, Arial, sans-serif';
  const shortTitle = title.length > 30 ? `${title.slice(0, 29)}…` : title;
  g.fillText(shortTitle, W / 2, 92);
  const x0 = 80;
  const y0 = 130;
  const { start, end } = logoBox(n);
  g.fillStyle = ROYAL;
  cells.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark && !(r >= start && r < end && c >= start && c < end)) g.fillRect(x0 + c * cell, y0 + r * cell, cell, cell);
    }),
  );
  const logo = await loadImage(LOGO);
  if (logo) {
    const s = (end - start) * cell;
    g.fillStyle = '#fff';
    g.fillRect(x0 + start * cell - 6, y0 + start * cell - 6, s + 12, s + 12);
    g.drawImage(logo, x0 + start * cell, y0 + start * cell, s, s);
  }
  g.fillStyle = '#4a4946';
  g.font = '600 30px Montserrat, Arial, sans-serif';
  g.fillText('Scan with your phone camera', W / 2, y0 + code + 70);
  g.fillStyle = ROYAL;
  g.font = '800 30px Montserrat, Arial, sans-serif';
  g.fillText('ECLAT CONNECT', W / 2, y0 + code + 130);
  return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
};

const fileName = (title: string) => `${title.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'eclat-connect'}-qr.png`;

interface Props {
  /** The address the code opens */
  url: string;
  /** What it opens, e.g. the shop's name */
  title: string;
  /** One line under the title */
  sub?: string;
  onClose: () => void;
  onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const QrDialog: React.FC<Props> = ({ url, title, sub, onClose, onToast }) => {
  const [busy, setBusy] = useState(false);
  const canShareFiles = typeof navigator !== 'undefined' && 'canShare' in navigator;

  const save = async () => {
    setBusy(true);
    try {
      const blob = await makeCard(url, title);
      if (!blob) throw new Error('no image');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName(title);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      onToast?.('QR code saved. Print it or post it on your status.', 'success');
    } catch {
      onToast?.('Could not make the image on this device.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    setBusy(true);
    try {
      const blob = await makeCard(url, title);
      const file = blob ? new File([blob], fileName(title), { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text: `${title} on ECLAT CONNECT: ${url}` });
      } else if (navigator.share) {
        await navigator.share({ title, text: `${title} on ECLAT CONNECT`, url });
      } else {
        await save();
      }
    } catch {
      // the person closed the share sheet
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pop
      icon={<QrIcon size={20} />}
      title="Scan to open"
      sub={sub || 'Point another phone’s camera at this code.'}
      onClose={onClose}
      width={420}
      footer={
        <div className="qr-actions">
          <button type="button" className="qr-btn" onClick={save} disabled={busy}>
            <Download size={16} aria-hidden="true" /> Save image
          </button>
          {(canShareFiles || 'share' in navigator) && (
            <button type="button" className="qr-btn is-primary" onClick={share} disabled={busy}>
              <Share2 size={16} aria-hidden="true" /> Share
            </button>
          )}
        </div>
      }
    >
      <div className="qr-card">
        <p className="qr-title">{title}</p>
        <QrSvg text={url} label={`QR code for ${title}`} />
        <p className="qr-hint">Scan with your phone camera</p>
        <p className="qr-url">{url.replace(/^https?:\/\//, '')}</p>
      </div>
    </Pop>
  );
};

/** A small "QR code" button that opens the dialog */
export const QrButton: React.FC<Omit<Props, 'onClose'> & { className?: string; label?: string }> = ({ className, label = 'QR code', ...rest }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <QrIcon size={16} aria-hidden="true" /> {label}
      </button>
      {open && <QrDialog {...rest} onClose={() => setOpen(false)} />}
    </>
  );
};
