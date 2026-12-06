/**
 * watermarkImage.ts
 * Single-Source-of-Truth (SSOT) client-side canvas watermarking pipeline.
 *
 * Implements offscreen HTML5 canvas drawing:
 * - Bottom-Right: Brand 3 Viewfinder Bracket Mark (`SARWAR // FX`)
 * - Exports blob directly with `[ActualHFName]_SARWARFX.[ext]` filename convention.
 */

import { getMediaUrl } from './imageUrlResolver';
import { safeEncodeUrl } from './mediaTypeDetector';

/**
 * Draws the Brand 3 Viewfinder Bracket Mark (`SARWAR // FX`)
 * at the bottom-right corner of the canvas.
 */
function drawStreamingSiteWatermark(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number
): void {
  const fontSize = Math.max(15, Math.min(Math.round(canvasWidth * 0.022), 44));
  const padX = Math.round(fontSize * 0.75);
  const padY = Math.round(fontSize * 0.48);
  const marginX = Math.round(canvasWidth * 0.032);
  const marginY = Math.round(canvasHeight * 0.032);

  ctx.save();
  ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(fontSize * 0.12)}px`;
  }
  const w1 = ctx.measureText('SARWAR').width;
  const wSlash = ctx.measureText('//').width;
  const w2 = ctx.measureText('FX').width;
  const sp = Math.round(fontSize * 0.2);
  const boxWidth = Math.ceil(padX * 2 + w1 + wSlash + w2 + sp * 2);
  const boxHeight = Math.ceil(fontSize + padY * 2);
  const x = canvasWidth - marginX - boxWidth;
  const y = canvasHeight - marginY - boxHeight;

  ctx.fillStyle = 'rgba(5, 8, 14, 0.66)';
  ctx.fillRect(x, y, boxWidth, boxHeight);

  // Corner brackets
  const cl = Math.round(boxHeight * 0.28);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.5, fontSize * 0.08);
  ctx.beginPath();
  ctx.moveTo(x, y + cl); ctx.lineTo(x, y); ctx.lineTo(x + cl, y);
  ctx.moveTo(x + boxWidth - cl, y); ctx.lineTo(x + boxWidth, y); ctx.lineTo(x + boxWidth, y + cl);
  ctx.moveTo(x, y + boxHeight - cl); ctx.lineTo(x, y + boxHeight); ctx.lineTo(x + cl, y + boxHeight);
  ctx.moveTo(x + boxWidth - cl, y + boxHeight); ctx.lineTo(x + boxWidth, y + boxHeight); ctx.lineTo(x + boxWidth, y + boxHeight - cl);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const ty = y + boxHeight / 2;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('SARWAR', x + padX, ty);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('//', x + padX + w1 + sp, ty);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('FX', x + padX + w1 + wSlash + sp * 2, ty);
  ctx.restore();
}

export function formatPhotoDownloadFilename(rawName?: string, ext = 'jpg'): string {
  let base = (rawName || 'photo').trim();
  base = base.split('?')[0].split('#')[0];
  base = base.split('/').pop() || base;

  // Strip image extensions and any already-appended suffix
  base = base.replace(/\.(jpg|jpeg|png|webp|avif|gif|bmp|tiff|heic)$/i, '');
  base = base.replace(/_(streaming-site\.pages\.dev|sarwarfx)$/i, '');

  try {
    base = decodeURIComponent(base);
  } catch {
    /* leave as is */
  }

  base = base.replace(/[/\\:*?"<>|]+/g, '_').trim();
  base = base.replace(/\s+/g, '_');
  base = base.replace(/_+/g, '_').replace(/^_|_$/g, '') || 'photo';

  const cleanExt = (ext.replace(/^\./, '') || 'jpg').toLowerCase();
  return `${base}_SARWARFX.${cleanExt}`;
}

/**
 * Universal client-side image watermarking and download trigger.
 * Accepts an HTMLImageElement, direct image URL string, or Blob.
 */
export async function applyWatermarkAndDownload(
  source: HTMLImageElement | string | Blob,
  originalFilename?: string
): Promise<void> {
  let imageElement: HTMLImageElement;
  let objectUrlToRevoke: string | null = null;

  if (source instanceof HTMLImageElement) {
    imageElement = source;
  } else {
    imageElement = new Image();
    imageElement.crossOrigin = 'anonymous';
    const rawUrl = typeof source === 'string' ? getMediaUrl(source) : URL.createObjectURL(source);
    const srcUrl = typeof source === 'string' ? safeEncodeUrl(rawUrl) : rawUrl;
    if (typeof source !== 'string') {
      objectUrlToRevoke = srcUrl;
    }
    imageElement.src = srcUrl;
    await new Promise<void>((resolve, reject) => {
      if (imageElement.complete && imageElement.naturalWidth) {
        resolve();
      } else {
        imageElement.onload = () => resolve();
        imageElement.onerror = () => reject(new Error('Failed to load image for watermarking'));
      }
    });
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = imageElement.naturalWidth || imageElement.width;
    canvas.height = imageElement.naturalHeight || imageElement.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context');

    // 1. Draw base high-res photo
    ctx.drawImage(imageElement, 0, 0);

    // 2. Stamp white streaming-site.pages.dev watermark on light black background
    drawStreamingSiteWatermark(ctx, canvas.width, canvas.height);

    // 3. Export formatted filename (prefer actual HF filename from URL if source is a URL)
    const hfSourceName = typeof source === 'string' && !source.startsWith('blob:') && !source.startsWith('data:') ? source : originalFilename;
    const targetFilename = formatPhotoDownloadFilename(hfSourceName || originalFilename, 'jpg');

    await new Promise<void>((resolve) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve();
            return;
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = targetFilename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 30_000);
          resolve();
        },
        'image/jpeg',
        0.95
      );
    });
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}

/**
 * Compatibility helper returning a Blob with watermarked composite.
 */
export async function applyImageWatermark(
  source: string | Blob,
  _mimeType?: string
): Promise<Blob> {
  let imageSrc: string;
  let objectUrlToRevoke: string | null = null;

  if (typeof source === 'string') {
    imageSrc = safeEncodeUrl(getMediaUrl(source));
  } else {
    imageSrc = URL.createObjectURL(source);
    objectUrlToRevoke = imageSrc;
  }

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageSrc;
    await new Promise<void>((resolve, reject) => {
      if (img.complete && img.naturalWidth) {
        resolve();
      } else {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image'));
      }
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to create canvas context');

    // 1. Draw base photo
    ctx.drawImage(img, 0, 0);

    // 2. Stamp white streaming-site.pages.dev watermark on light black background
    drawStreamingSiteWatermark(ctx, canvas.width, canvas.height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas export produced null'));
        },
        'image/jpeg',
        0.95
      );
    });
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}
