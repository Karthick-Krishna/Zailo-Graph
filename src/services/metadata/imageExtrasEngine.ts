import { ImageMetadata } from '../../types/image';
import { parseImageMetadata } from '../../utils/exif';

const PNG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function pngCrc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = PNG_CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Sets authentic DPI resolution inside JPEG (JFIF APP0) or PNG (pHYs chunk) headers cleanly without re-encoding pixels.
 */
export async function changeImageDpi(file: File, targetDpi = 300): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const base = file.name.replace(/\.[^/.]+$/, '');

  // JPEG: Update or insert JFIF APP0 DPI fields (offset 13: units=1 [dots per inch], Xdensity, Ydensity)
  if (buf.length > 18 && buf[0] === 0xff && buf[1] === 0xd8) {
    const out = new Uint8Array(buf);
    if (out[2] === 0xff && out[3] === 0xe0 && out[6] === 0x4a && out[7] === 0x46 && out[8] === 0x49 && out[9] === 0x46) {
      out[13] = 1; // DPI units
      out[14] = (targetDpi >> 8) & 0xff;
      out[15] = targetDpi & 0xff;
      out[16] = (targetDpi >> 8) & 0xff;
      out[17] = targetDpi & 0xff;
      return { blob: new Blob([out], { type: 'image/jpeg' }), filename: `${base}_${targetDpi}dpi.jpg`, mimeType: 'image/jpeg' };
    }
    const jfif = new Uint8Array([
      0xff, 0xe0, 0x00, 0x10,
      0x4a, 0x46, 0x49, 0x46, 0x00,
      0x01, 0x01,
      0x01,
      (targetDpi >> 8) & 0xff, targetDpi & 0xff,
      (targetDpi >> 8) & 0xff, targetDpi & 0xff,
      0x00, 0x00,
    ]);
    const combined = new Uint8Array(2 + jfif.length + (buf.length - 2));
    combined.set(buf.subarray(0, 2), 0);
    combined.set(jfif, 2);
    combined.set(buf.subarray(2), 2 + jfif.length);
    return { blob: new Blob([combined], { type: 'image/jpeg' }), filename: `${base}_${targetDpi}dpi.jpg`, mimeType: 'image/jpeg' };
  }

  // PNG: Write lossless pHYs chunk (pixels per meter = round(dpi / 0.0254), unit = 1 meter)
  if (buf.length > 33 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const chunks: Uint8Array[] = [buf.subarray(0, 8)];
    let off = 8;
    let inserted = false;

    const ppm = Math.round(targetDpi / 0.0254);
    const physChunk = new Uint8Array(21);
    const pView = new DataView(physChunk.buffer);
    pView.setUint32(0, 9, false);
    physChunk.set([0x70, 0x48, 0x59, 0x73], 4); // 'pHYs'
    pView.setUint32(8, ppm, false);
    pView.setUint32(12, ppm, false);
    physChunk[16] = 1; // meter unit
    pView.setUint32(17, pngCrc32(physChunk.subarray(4, 17)), false);

    while (off + 12 <= buf.length) {
      const len = view.getUint32(off, false);
      const total = 12 + len;
      if (off + total > buf.length) break;
      const type = String.fromCharCode(buf[off + 4], buf[off + 5], buf[off + 6], buf[off + 7]);
      if (type !== 'pHYs') {
        chunks.push(buf.subarray(off, off + total));
        if (type === 'IHDR' && !inserted) {
          chunks.push(physChunk);
          inserted = true;
        }
      }
      off += total;
    }

    const totalLen = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of chunks) { out.set(c, pos); pos += c.length; }
    return { blob: new Blob([out], { type: 'image/png' }), filename: `${base}_${targetDpi}dpi.png`, mimeType: 'image/png' };
  }

  // Other raster format fallback -> JPEG with JFIF DPI
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close();
  const jpgBlob = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('Encode failed'))), 'image/jpeg', 0.95));
  return changeImageDpi(new File([jpgBlob], `${base}.jpg`, { type: 'image/jpeg' }), targetDpi);
}

/**
 * Standalone raster format conversion, resizing, border framing & real aspect ratio crop/padding.
 */
export async function convertImageRasterFormat(
  file: File,
  targetFormat: 'jpg' | 'png' | 'webp',
  opts: {
    quality?: number;
    width?: number;
    height?: number;
    borderPx?: number;
    borderColor?: string;
    aspectRatio?: string; // e.g. '16:9', '4:3', '1:1', '9:16', '4:5'
    aspectMode?: 'crop' | 'pad';
  } = {}
): Promise<{ blob: Blob; filename: string; mimeType: string; width: number; height: number }> {
  const mimeMap = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  const targetMime = mimeMap[targetFormat];
  const base = file.name.replace(/\.[^/.]+$/, '');

  let decodedSource: File | Blob = file;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.heic') || lowerName.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif') {
    const { convertHeicToRaster } = await import('../../utils/heic');
    decodedSource = await convertHeicToRaster(file, {
      toFormat: targetFormat === 'png' ? 'image/png' : 'image/jpeg',
      quality: opts.quality ?? 0.92,
    });
  }

  const imgUrl = URL.createObjectURL(decodedSource);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Browser could not decode "${file.name}". Convert TIFF/RAW files with supported formats first.`));
      el.src = imgUrl;
    });

    let natW = img.naturalWidth || 800;
    let natH = img.naturalHeight || 600;
    if ((lowerName.endsWith('.svg') || file.type === 'image/svg+xml') && !opts.width && !opts.height && natW < 1024) {
      const scale = 1024 / Math.max(1, natW);
      natW = 1024;
      natH = Math.max(1, Math.round(natH * scale));
    }
    let srcX = 0;
    let srcY = 0;
    let srcW = natW;
    let srcH = natH;
    let drawW = opts.width || natW;
    let drawH = opts.height || natH;

    // Preserve natural aspect ratio when only one dimension is specified
    if (opts.width && !opts.height) {
      drawH = Math.max(1, Math.round((natH * opts.width) / natW));
    } else if (opts.height && !opts.width) {
      drawW = Math.max(1, Math.round((natW * opts.height) / natH));
    }

    const border = opts.borderPx || 0;
    let canvasW = drawW + border * 2;
    let canvasH = drawH + border * 2;
    let dstX = border;
    let dstY = border;

    if (opts.aspectRatio && opts.aspectRatio.includes(':')) {
      const [rw, rh] = opts.aspectRatio.split(':').map(Number);
      if (rw > 0 && rh > 0) {
        const targetRatio = rw / rh;
        const srcRatio = natW / natH;
        if (opts.aspectMode === 'pad') {
          if (srcRatio > targetRatio) {
            canvasW = natW;
            canvasH = Math.round(natW / targetRatio);
            dstX = 0;
            dstY = Math.round((canvasH - natH) / 2);
          } else {
            canvasH = natH;
            canvasW = Math.round(natH * targetRatio);
            dstY = 0;
            dstX = Math.round((canvasW - natW) / 2);
          }
          drawW = natW;
          drawH = natH;
        } else {
          // Center crop to fill target ratio cleanly
          if (srcRatio > targetRatio) {
            srcW = Math.round(natH * targetRatio);
            srcX = Math.round((natW - srcW) / 2);
          } else {
            srcH = Math.round(natW / targetRatio);
            srcY = Math.round((natH - srcH) / 2);
          }
          canvasW = srcW + border * 2;
          canvasH = srcH + border * 2;
          drawW = srcW;
          drawH = srcH;
        }
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, canvasW);
    canvas.height = Math.max(1, canvasH);
    const ctx = canvas.getContext('2d')!;

    if (border > 0 || opts.aspectMode === 'pad') {
      ctx.fillStyle = opts.borderColor || '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (targetFormat === 'jpg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, srcX, srcY, srcW, srcH, dstX, dstY, drawW, drawH);

    const blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob(b => (b ? res(b) : rej(new Error('Canvas encode failed'))), targetMime, opts.quality ?? 0.9)
    );
    return {
      blob,
      filename: `${base}.${targetFormat}`,
      mimeType: targetMime,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

/**
 * Computes 64-bit difference hash (dHash) directly in canvas for perceptual duplicate detection
 */
export async function computePerceptualDHash(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 9;
    canvas.height = 8;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, 9, 8);
    const data = ctx.getImageData(0, 0, 9, 8).data;

    let bits = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const idxL = (y * 9 + x) * 4;
        const idxR = (y * 9 + x + 1) * 4;
        const lumL = 0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2];
        const lumR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
        bits += lumL > lumR ? '1' : '0';
      }
    }
    return bits;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function hammingDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) d++;
  }
  return d;
}

export async function findDuplicateImagesPerceptual(files: File[], maxDistance = 6): Promise<{
  totalImages: number;
  matches: Array<{ fileA: string; fileB: string; similarityPercent: number }>;
}> {
  const hashed: Array<{ name: string; hash: string }> = [];
  for (const f of files) {
    try {
      const hash = await computePerceptualDHash(f);
      hashed.push({ name: f.name, hash });
    } catch {
      // skip undecodable files
    }
  }
  const matches: Array<{ fileA: string; fileB: string; similarityPercent: number }> = [];
  for (let i = 0; i < hashed.length; i++) {
    for (let j = i + 1; j < hashed.length; j++) {
      const dist = hammingDistance(hashed[i].hash, hashed[j].hash);
      if (dist <= maxDistance) {
        matches.push({
          fileA: hashed[i].name,
          fileB: hashed[j].name,
          similarityPercent: Math.round(((64 - dist) / 64) * 100),
        });
      }
    }
  }
  return { totalImages: files.length, matches };
}

export async function inspectImageFullProfile(file: File): Promise<{
  filename: string;
  sizeBytes: number;
  mimeType: string;
  metadata: ImageMetadata;
}> {
  const metadata = await parseImageMetadata(file);
  return {
    filename: file.name,
    sizeBytes: file.size,
    mimeType: file.type || 'image/unknown',
    metadata,
  };
}
