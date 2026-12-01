import { calculateSavings, getFilenameWithoutExt } from '../../utils/formatters';

export type ImageCompressionFormat = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/avif';

export interface ImageCompressionOptions {
  format: ImageCompressionFormat;
  quality: number; // 0.1..0.98
  targetKb?: number;
  pngColors?: number; // 64 | 128 | 256
}

export interface ImageCompressionResult {
  blob: Blob;
  filename: string;
  mimeType: ImageCompressionFormat;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  savedPercent: number;
  isSmaller: boolean;
}

export function getExtensionForMime(mime: ImageCompressionFormat): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/avif':
      return 'avif';
    case 'image/webp':
    default:
      return 'webp';
  }
}

async function decodeFileToCanvas(file: File): Promise<{
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
}> {
  if (typeof createImageBitmap === 'function' && file.type !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        bitmap.close();
        throw new Error('Canvas 2D context unavailable');
      }
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return { canvas, ctx, width: canvas.width, height: canvas.height };
    } catch {
      // Fall through to HTMLImageElement fallback below
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode this image file. Please try JPG, PNG, WebP, GIF, or SVG.'));
      img.src = url;
    });
    const width = Math.max(1, img.naturalWidth || 1200);
    const height = Math.max(1, img.naturalHeight || 800);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, width, height);
    return { canvas, ctx, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

async function encodeWithFallback(
  canvas: HTMLCanvasElement,
  desiredFormat: ImageCompressionFormat,
  quality: number
): Promise<{ blob: Blob; actualFormat: ImageCompressionFormat }> {
  const attempt = await canvasToBlob(canvas, desiredFormat, quality);
  if (attempt && (attempt.type === desiredFormat || desiredFormat === 'image/png')) {
    return { blob: attempt, actualFormat: desiredFormat };
  }

  // Some browsers (e.g., Safari/older Chromium) fall back silently to PNG when AVIF is unsupported
  if (desiredFormat !== 'image/webp') {
    const webpAttempt = await canvasToBlob(canvas, 'image/webp', quality);
    if (webpAttempt && webpAttempt.type === 'image/webp') {
      return { blob: webpAttempt, actualFormat: 'image/webp' };
    }
  }

  const jpegAttempt = await canvasToBlob(canvas, 'image/jpeg', quality);
  if (jpegAttempt) {
    return { blob: jpegAttempt, actualFormat: 'image/jpeg' };
  }

  const pngAttempt = await canvasToBlob(canvas, 'image/png');
  if (pngAttempt) {
    return { blob: pngAttempt, actualFormat: 'image/png' };
  }

  throw new Error('Browser image encoder failed for this file.');
}

/**
 * Compresses an image client-side using Canvas / quantized PNG or binary-searched target KB sizing.
 */
export async function compressImageFile(
  file: File,
  options: ImageCompressionOptions
): Promise<ImageCompressionResult> {
  if (file.size > 80 * 1024 * 1024) {
    throw new Error('Image exceeds the 80 MB browser compression limit.');
  }

  const { canvas, ctx, width, height } = await decodeFileToCanvas(file);
  const clampedQuality = Math.min(0.98, Math.max(0.1, options.quality));

  // JPEG does not support alpha transparency; fill transparent pixels with clean white
  if (options.format === 'image/jpeg') {
    const opaqueCanvas = document.createElement('canvas');
    opaqueCanvas.width = width;
    opaqueCanvas.height = height;
    const oCtx = opaqueCanvas.getContext('2d');
    if (oCtx) {
      oCtx.fillStyle = '#FFFFFF';
      oCtx.fillRect(0, 0, width, height);
      oCtx.drawImage(canvas, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(opaqueCanvas, 0, 0);
    }
  }

  let outputBlob: Blob;
  let actualFormat: ImageCompressionFormat = options.format;

  if (options.format === 'image/png') {
    const colors = options.pngColors || 128;
    if (colors < 256) {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;
      const factor = Math.max(2, Math.round(256 / colors));
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.min(255, Math.round(data[i] / factor) * factor);
        data[i + 1] = Math.min(255, Math.round(data[i + 1] / factor) * factor);
        data[i + 2] = Math.min(255, Math.round(data[i + 2] / factor) * factor);
        if (data[i + 3] < 16) data[i + 3] = 0;
      }
      ctx.putImageData(imgData, 0, 0);
    }
    const pngRes = await encodeWithFallback(canvas, 'image/png', 1);
    outputBlob = pngRes.blob;
    actualFormat = pngRes.actualFormat;
  } else if (options.targetKb && options.targetKb > 0) {
    const targetBytes = options.targetKb * 1024;
    let lowQ = 0.1;
    let highQ = 0.96;
    let bestBlob: Blob | null = null;
    let bestFormat: ImageCompressionFormat = options.format;

    for (let iter = 0; iter < 5; iter++) {
      const midQ = (lowQ + highQ) / 2;
      const encoded = await encodeWithFallback(canvas, options.format, midQ);
      bestBlob = encoded.blob;
      bestFormat = encoded.actualFormat;
      if (encoded.blob.size > targetBytes) {
        highQ = midQ;
      } else {
        lowQ = midQ;
      }
    }

    if (!bestBlob) {
      throw new Error('Could not encode image to target file size.');
    }
    outputBlob = bestBlob;
    actualFormat = bestFormat;
  } else {
    const encoded = await encodeWithFallback(canvas, options.format, clampedQuality);
    outputBlob = encoded.blob;
    actualFormat = encoded.actualFormat;
  }

  const savings = calculateSavings(file.size, outputBlob.size);
  const ext = getExtensionForMime(actualFormat);
  const baseName = getFilenameWithoutExt(file.name) || 'image';

  return {
    blob: outputBlob,
    filename: `${baseName}-compressed.${ext}`,
    mimeType: actualFormat,
    width,
    height,
    originalSize: file.size,
    compressedSize: outputBlob.size,
    savedBytes: savings.bytes,
    savedPercent: savings.percent,
    isSmaller: savings.isSaved,
  };
}

/**
 * Generates a high-detail 1200x800 studio PNG image so "Try Demo" demonstrates real size reduction immediately.
 */
export async function createDemoSampleImageFile(): Promise<File> {
  const width = 1200;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    // 1x1 valid PNG fallback
    const fallbackBytes = Uint8Array.from([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6,
      0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 207, 192, 80, 15,
      0, 3, 135, 1, 128, 179, 28, 74, 232, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    return new File([fallbackBytes], 'zailo-sample-photo.png', { type: 'image/png' });
  }

  // Smooth multi-stop studio sky + horizon gradient (compresses heavily from lossless PNG to WebP/JPEG)
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.45, '#1d4ed8');
  bg.addColorStop(0.8, '#0ea5e9');
  bg.addColorStop(1, '#bae6fd');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Add subtle radial bokeh highlights and layered scenic shapes for realistic photo entropy
  const glow1 = ctx.createRadialGradient(280, 240, 20, 280, 240, 280);
  glow1.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  glow1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(920, 480, 30, 920, 480, 340);
  glow2.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
  glow2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Subtle fine noise grain so PNG is naturally heavier (~350-550 KB) like a real camera export
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const wave = ((i * 2654435761) >>> 24) & 7;
    d[i] = Math.min(255, Math.max(0, d[i] + wave - 3));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + wave - 3));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + wave - 3));
  }
  ctx.putImageData(imgData, 0, 0);

  // Foreground geometric studio emblem card
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(120, 520, 960, 180, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
  ctx.fillText('ZAILO GRAPH SAMPLE STUDIO PHOTO', 170, 595);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '26px system-ui, -apple-system, sans-serif';
  ctx.fillText('1200 × 800 px  •  Ideal for testing fast lossless & lossy web compression', 170, 648);

  const pngBlob = await canvasToBlob(canvas, 'image/png');
  if (!pngBlob) {
    throw new Error('Could not generate sample demo image.');
  }
  return new File([pngBlob], 'zailo-sample-photo.png', { type: 'image/png' });
}
