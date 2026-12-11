/* The ECLAT CONNECT chat background (added 11 December): a soft repeating pattern behind every
   chat, like a messaging app's wallpaper, with the emblem, the name and the tagline
   "Within your reach".
   It is drawn here on a canvas, once per visit, from the logo the app already has and the brand
   fonts the page already loads (Montserrat and Caveat), so it costs no extra download and stays
   sharp on every screen. The pattern is pale enough that messages stay easy to read. */

export const WALL_TILE = 260; // size of one tile on screen, in CSS pixels
const INK = '#4C016A'; // brand royal, drawn faintly
const BASE = '#F6F3F8'; // the chat's light background

let made: Promise<string | null> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Wait for the brand fonts (at most 2.5 seconds), so the tile is not drawn in a stand-in font */
async function fontsReady() {
  const fonts = (document as any).fonts;
  if (!fonts?.load) return;
  const wait = Promise.all([fonts.load('800 13px Montserrat'), fonts.load('700 22px Caveat')]).catch(() => undefined);
  await Promise.race([wait, new Promise(r => setTimeout(r, 2500))]);
}

/** The emblem in one flat colour, for a quiet watermark */
function tinted(img: HTMLImageElement, size: number, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const ratio = img.naturalWidth / img.naturalHeight || 1;
  c.width = Math.round(size * ratio * scale);
  c.height = Math.round(size * scale);
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = INK;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

async function draw(): Promise<string | null> {
  try {
    const [logo] = await Promise.all([loadImage('/logo-transparent.png?v=20261123b'), fontsReady()]);
    const scale = Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));
    const T = WALL_TILE;
    const c = document.createElement('canvas');
    c.width = T * scale;
    c.height = T * scale;
    const g = c.getContext('2d');
    if (!g) return null;
    g.scale(scale, scale);
    g.fillStyle = BASE;
    g.fillRect(0, 0, T, T);

    const emblem = tinted(logo, 40, scale);
    const small = tinted(logo, 24, scale);
    const put = (x: number, y: number, angle: number, alpha: number, fn: () => void) => {
      g.save();
      g.translate(x, y);
      g.rotate((angle * Math.PI) / 180);
      g.globalAlpha = alpha;
      fn();
      g.restore();
    };
    const img = (cv: HTMLCanvasElement) => () => g.drawImage(cv, -cv.width / scale / 2, -cv.height / scale / 2, cv.width / scale, cv.height / scale);
    const text = (t: string, font: string, spacing = 0) => () => {
      g.font = font;
      g.fillStyle = INK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      try {
        (g as any).letterSpacing = `${spacing}px`;
      } catch {
        // older browsers: no letter spacing
      }
      g.fillText(t, 0, 0);
    };

    // Each element sits so that the tile repeats without a seam (nothing crosses an edge)
    put(52, 48, -14, 0.085, img(emblem));
    put(170, 40, 0, 0.075, text('ECLAT CONNECT', '800 12px Montserrat, system-ui, sans-serif', 1.5));
    put(150, 112, -6, 0.1, text('Within your reach', '700 22px Caveat, cursive'));
    put(206, 178, 12, 0.08, img(emblem));
    put(62, 162, 0, 0.075, text('ECLAT CONNECT', '800 12px Montserrat, system-ui, sans-serif', 1.5));
    put(80, 222, -8, 0.1, text('Within your reach', '700 20px Caveat, cursive'));
    put(118, 70, 18, 0.06, img(small));
    put(232, 104, -20, 0.06, img(small));
    put(18, 112, 10, 0.06, img(small));
    put(170, 236, -12, 0.06, img(small));
    // A few small dots, the way chat wallpapers fill the gaps
    g.fillStyle = INK;
    [
      [100, 18], [236, 18], [20, 206], [130, 150], [210, 140], [26, 76], [240, 232], [128, 196],
    ].forEach(([x, y]) => {
      g.globalAlpha = 0.07;
      g.beginPath();
      g.arc(x, y, 2.2, 0, Math.PI * 2);
      g.fill();
    });
    g.globalAlpha = 1;

    const blob: Blob | null = await new Promise(r => c.toBlob(b => r(b), 'image/png'));
    return blob ? URL.createObjectURL(blob) : c.toDataURL('image/png');
  } catch {
    return null; // the plain background stays
  }
}

/** The background picture's address, made once per visit; null if it could not be drawn */
export function chatWallpaper(): Promise<string | null> {
  if (!made) made = draw();
  return made;
}
