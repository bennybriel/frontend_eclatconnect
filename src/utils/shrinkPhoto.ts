/**
 * Shrink a photo in the browser before it is uploaded.
 * Phone cameras give 3 to 12 MB photos; a card shows them a few hundred pixels wide.
 * Longest side 1600 px, JPEG at 82% quality: usually 150 to 400 KB, sharp on any phone.
 * If anything goes wrong the original file is used, so an upload never fails because of this.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.82;
/** Files this small are sent as they are: no decoding at all, so a logo never touches memory */
const LEAVE_ALONE = 1.5 * 1024 * 1024;
/** Read big photos at this width: phones decode them smaller, so they use far less memory */
const DECODE_WIDTH = 1280;

/** Photos this big are refused before shrinking (a 50 MB file is not a photo) */
export const MAX_PICK_BYTES = 25 * 1024 * 1024;
/** What the server accepts */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

async function decode(file: File): Promise<{ w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    // Phone photos carry their rotation in EXIF; from-image keeps them upright.
    // resizeWidth lets the phone decode a 12-megapixel photo straight to about 1 megapixel,
    // instead of holding the full 48 MB picture in memory (that crashed low-memory phones).
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: DECODE_WIDTH, resizeQuality: 'high' } as ImageBitmapOptions);
    return { w: bmp.width, h: bmp.height, draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h), close: () => bmp.close() };
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return { w: img.naturalWidth, h: img.naturalHeight, draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h), close: () => URL.revokeObjectURL(url) };
}

export async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  // Logos and photos already small enough go as they are
  if (file.size <= LEAVE_ALONE) return file;
  // Phones with little memory: only shrink what the server would refuse (over 5 MB)
  const memory = (navigator as any).deviceMemory as number | undefined;
  if (memory && memory <= 2 && file.size <= MAX_UPLOAD_BYTES) return file;
  try {
    const src = await decode(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(src.w, src.h));
    const w = Math.max(1, Math.round(src.w * scale));
    const h = Math.max(1, Math.round(src.h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      src.close();
      return file;
    }
    // A white background, so a logo with a see-through background does not turn black
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    src.draw(ctx, w, h);
    src.close();
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', QUALITY));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.(png|webp|jpe?g)$/i, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}
