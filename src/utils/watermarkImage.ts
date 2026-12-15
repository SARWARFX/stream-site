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
 * Draws the Option C Living Light-Sweep Mark (`SARWARFX` + cyan horizon line)
 * at the bottom-right corner of the canvas.
 */
function drawStreamingSiteWatermark(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number
): void {
  const fontSize = Math.max(15, Math.min(Math.round(canvasWidth * 0.022), 44));
  const marginX = Math.round(canvasWidth * 0.032);
  const marginY = Math.round(canvasHeight * 0.032);
  const lineGap = Math.max(4, Math.round(fontSize * 0.25));
  const lineHeight = Math.max(2, Math.round(fontSize * 0.1));

  ctx.save();
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(fontSize * 0.26)}px`;
  }

  const label = 'SARWARFX';
  const textWidth = ctx.measureText(label).width;
  const x = canvasWidth - marginX - textWidth;
  const textY = canvasHeight - marginY - lineGap - lineHeight - fontSize * 0.5;

  // Soft dark shadow for legibility over both bright and dark areas
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = Math.max(6, Math.round(fontSize * 0.45));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;

  const textGrad = ctx.createLinearGradient(x, 0, x + textWidth, 0);
  textGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  textGrad.addColorStop(0.45, '#ffffff');
  textGrad.addColorStop(0.62, '#38bdf8');
  textGrad.addColorStop(1, 'rgba(255, 255, 255, 0.88)');

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textGrad;
  ctx.fillText(label, x, textY);

  // Cyan horizon hairline beneath the wordmark
  const lineY = canvasHeight - marginY - lineHeight;
  const lineGrad = ctx.createLinearGradient(x, 0, x + textWidth, 0);
  lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  lineGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.92)');
  lineGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

  ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
  ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.25));
  ctx.fillStyle = lineGrad;
  ctx.fillRect(x, lineY, textWidth, lineHeight);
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
