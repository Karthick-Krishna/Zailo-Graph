import exifr from 'exifr';
import piexif from 'piexifjs';
import { ImageMetadata } from '../types/image';

/**
 * Parses EXIF, IPTC, XMP, ICC and GPS metadata safely across JPEG, PNG, WebP, TIFF, HEIC.
 */
export async function parseImageMetadata(file: Blob | File): Promise<ImageMetadata> {
  try {
    const [merged, structured] = await Promise.all([
      exifr.parse(file, {
        tiff: true,
        exif: true,
        xmp: true,
        icc: true,
        iptc: true,
        jfif: true,
        gps: true,
        ihdr: true,
      }).catch(() => null),
      exifr.parse(file, {
        tiff: true,
        exif: true,
        xmp: true,
        iptc: true,
        gps: true,
        mergeOutput: false,
      }).catch(() => null),
    ]);

    const raw = merged || {};
    const iptcSeg = structured?.iptc || {};
    const xmpSeg = structured?.xmp || {};
    const dcSeg = xmpSeg?.dc || {};

    // Also inspect PNG tEXt / iTXt metadata if PNG file (exifr does not expose arbitrary PNG tEXt tags)
    const pngTextTags = await readPngTextChunks(file);

    // Direct piexif inspection for JPEG files as a rock-solid EXIF and GPS fallback
    let piexifData: any = null;
    const isJpeg =
      ('type' in file && (file.type === 'image/jpeg' || file.type === 'image/jpg')) ||
      ('name' in file && /\.(jpe?g)$/i.test((file as File).name));
    if (isJpeg || !raw.Make) {
      try {
        const slice = await file.slice(0, 128 * 1024).arrayBuffer();
        const bytes = new Uint8Array(slice);
        let binStr = '';
        for (let i = 0; i < bytes.length; i++) {
          binStr += String.fromCharCode(bytes[i]);
        }
        piexifData = piexif.load(binStr);
      } catch { }
    }

    const zeroth = piexifData?.['0th'] || {};
    const exifIfd = piexifData?.Exif || {};
    const gpsIfd = piexifData?.GPS || {};

    const rawMake = raw.Make || zeroth[piexif.ImageIFD.Make];
    const rawModel = raw.Model || zeroth[piexif.ImageIFD.Model];
    const rawArtist = raw.Artist || zeroth[piexif.ImageIFD.Artist];
    const rawCopyright = raw.Copyright || zeroth[piexif.ImageIFD.Copyright];
    const rawImageDesc = raw.ImageDescription || zeroth[piexif.ImageIFD.ImageDescription];
    const rawSoftware = raw.Software || zeroth[piexif.ImageIFD.Software];
    const rawDate = raw.DateTimeOriginal || raw.CreateDate || exifIfd[piexif.ExifIFD.DateTimeOriginal] || zeroth[piexif.ImageIFD.DateTime];

    let gpsLat = typeof raw.latitude === 'number' ? raw.latitude : undefined;
    let gpsLon = typeof raw.longitude === 'number' ? raw.longitude : undefined;
    if ((gpsLat === undefined || gpsLon === undefined) && gpsIfd[piexif.GPSIFD.GPSLatitude]) {
      try {
        const latArr = gpsIfd[piexif.GPSIFD.GPSLatitude];
        const latRef = gpsIfd[piexif.GPSIFD.GPSLatitudeRef] || 'N';
        const lonArr = gpsIfd[piexif.GPSIFD.GPSLongitude];
        const lonRef = gpsIfd[piexif.GPSIFD.GPSLongitudeRef] || 'W';
        if (Array.isArray(latArr) && Array.isArray(lonArr)) {
          const toDec = (dms: number[][]) => (dms[0][0] / dms[0][1]) + (dms[1][0] / dms[1][1]) / 60 + (dms[2][0] / dms[2][1]) / 3600;
          gpsLat = toDec(latArr) * (latRef === 'S' ? -1 : 1);
          gpsLon = toDec(lonArr) * (lonRef === 'W' ? -1 : 1);
        }
      } catch { }
    }

    const title =
      pickString(dcSeg.title, xmpSeg?.title, raw.title, raw.Title, iptcSeg?.ObjectName, iptcSeg?.Headline, pngTextTags.Title) || undefined;
    const description =
      pickString(dcSeg.description, xmpSeg?.description, raw.description, rawImageDesc, iptcSeg?.Caption, raw.XPComment, pngTextTags.Description, pngTextTags.Comment) || undefined;
    const author =
      pickString(dcSeg.creator, xmpSeg?.creator, raw.creator, rawArtist, iptcSeg?.Byline, raw.XPAuthor, pngTextTags.Author) || undefined;
    const copyright =
      pickString(dcSeg.rights, xmpSeg?.rights, raw.rights, rawCopyright, iptcSeg?.CopyrightNotice, pngTextTags.Copyright) || undefined;
    const software =
      pickString(rawSoftware, xmpSeg?.CreatorTool, pngTextTags.Software) || undefined;

    const rawKeywords = xmpSeg?.subject || iptcSeg?.Keywords || raw.XPKeywords || pngTextTags.Keywords;
    const keywords = normalizeKeywords(rawKeywords);

    const locationParts = [iptcSeg?.City || raw.City, iptcSeg?.State || iptcSeg?.ProvinceState, iptcSeg?.Country || raw.Country]
      .filter(Boolean);
    const location = locationParts.length > 0 ? locationParts.join(', ') : (pngTextTags.Location || undefined);

    const dateCreatedRaw = rawDate || iptcSeg?.DateCreated || pngTextTags['Creation Time'];
    let finalDateCreated = dateCreatedRaw ? formatDateValue(dateCreatedRaw) : undefined;
    if (!finalDateCreated && 'name' in file && typeof (file as File).name === 'string') {
      const m = (file as File).name.match(/(\d{4})[._-](\d{2})[._-](\d{2})(?:[._\s-]+(\d{2})[._-](\d{2})[._-](\d{2}))?/);
      if (m) {
        const [, y, mo, d, h, mi, s] = m;
        finalDateCreated = h !== undefined ? `${y}-${mo}-${d}T${h}:${mi}:${s}` : `${y}-${mo}-${d}`;
      }
    }
    if (!finalDateCreated && 'lastModified' in file && (file as File).lastModified > 0) {
      finalDateCreated = new Date((file as File).lastModified).toISOString().replace(/\.\d+Z$/, '');
    }
    const dateDigitizedRaw = raw.DateTimeDigitized || exifIfd[piexif.ExifIFD.DateTimeDigitized] || raw.CreateDate;
    const dateModRaw = raw.ModifyDate || raw.DateTime || zeroth[piexif.ImageIFD.DateTime];
    const ratingVal = typeof raw.Rating === 'number' ? raw.Rating : typeof xmpSeg?.Rating === 'number' ? xmpSeg.Rating : undefined;
    const commentStr = pickString(raw.UserComment, raw.XPComment, pngTextTags.Comment) || undefined;
    const iccProfileName = structured?.icc?.description || (raw.ICCProfileName ? String(raw.ICCProfileName) : undefined);

    const exposureModeLabel =
      raw.ExposureMode === 0 ? 'Auto' : raw.ExposureMode === 1 ? 'Manual' : raw.ExposureMode === 2 ? 'Auto Bracket' : undefined;
    const meteringLabel =
      raw.MeteringMode === 1 ? 'Average' : raw.MeteringMode === 2 ? 'Center-Weighted' : raw.MeteringMode === 3 ? 'Spot' : raw.MeteringMode === 5 ? 'Multi-Segment' : raw.MeteringMode === 6 ? 'Partial' : undefined;
    const wbLabel =
      raw.WhiteBalance === 0 ? 'Auto' : raw.WhiteBalance === 1 ? 'Manual' : typeof raw.WhiteBalance === 'string' ? raw.WhiteBalance : undefined;
    const flashLabel =
      typeof raw.Flash === 'number' ? (raw.Flash & 1 ? 'Fired' : 'Did not fire') : typeof raw.Flash === 'string' ? raw.Flash : undefined;

    const metadata: ImageMetadata = {
      format: raw.format || detectMimeExtension(file),
      width: raw.ImageWidth || raw.ExifImageWidth || raw.PixelXDimension,
      height: raw.ImageHeight || raw.ExifImageHeight || raw.PixelYDimension,
      orientation: typeof raw.Orientation === 'number' ? raw.Orientation : undefined,
      colorSpace: raw.ColorSpace === 1 ? 'sRGB' : raw.ColorSpace === 65535 ? 'Uncalibrated' : raw.ColorSpace ? String(raw.ColorSpace) : undefined,
      iccProfile: iccProfileName,
      title,
      description,
      comment: commentStr,
      author,
      creator: author,
      copyright,
      keywords: keywords.length > 0 ? keywords : undefined,
      rating: ratingVal,
      software,
      dateCreated: finalDateCreated,
      dateDigitized: dateDigitizedRaw ? formatDateValue(dateDigitizedRaw) : undefined,
      dateModified: dateModRaw ? formatDateValue(dateModRaw) : undefined,
      location,
      camera: {
        make: rawMake ? String(rawMake).trim() : undefined,
        model: rawModel ? String(rawModel).trim() : undefined,
        lensMake: raw.LensMake ? String(raw.LensMake).trim() : undefined,
        lens: raw.LensModel || raw.Lens ? String(raw.LensModel || raw.Lens).trim() : undefined,
        focalLength: raw.FocalLength ? `${Number(raw.FocalLength).toFixed(raw.FocalLength % 1 === 0 ? 0 : 1)}mm` : undefined,
        iso: typeof raw.ISO === 'number' ? raw.ISO : typeof exifIfd[piexif.ExifIFD.ISOSpeedRatings] === 'number' ? exifIfd[piexif.ExifIFD.ISOSpeedRatings] : undefined,
        aperture: raw.FNumber ? `ƒ/${raw.FNumber}` : undefined,
        shutterSpeed: typeof raw.ExposureTime === 'number' ? formatExposureTime(raw.ExposureTime) : undefined,
        exposureCompensation: typeof raw.ExposureCompensation === 'number' ? `${raw.ExposureCompensation >= 0 ? '+' : ''}${raw.ExposureCompensation.toFixed(1)} EV` : undefined,
        exposureMode: exposureModeLabel,
        meteringMode: meteringLabel,
        flash: flashLabel,
        whiteBalance: wbLabel,
        dateTime: dateCreatedRaw ? formatDateValue(dateCreatedRaw) : undefined,
      },
      gps: typeof gpsLat === 'number' && typeof gpsLon === 'number' ? {
        latitude: gpsLat,
        longitude: gpsLon,
        altitude: typeof raw.GPSAltitude === 'number' ? raw.GPSAltitude : typeof raw.altitude === 'number' ? raw.altitude : undefined,
      } : undefined,
      iptc: Object.keys(iptcSeg).length > 0 ? iptcSeg : undefined,
      xmp: Object.keys(xmpSeg).length > 0 ? xmpSeg : undefined,
      rawExifTags: { ...pngTextTags, ...raw },
    };

    return metadata;
  } catch (err) {
    console.warn('Failed to parse EXIF metadata:', err);
    return {};
  }
}

function pickString(...vals: any[]): string {
  for (const v of vals) {
    if (!v) continue;
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'string') return v.join(', ').trim();
    if (typeof v === 'object' && typeof v.value === 'string' && v.value.trim()) return v.value.trim();
  }
  return '';
}

function normalizeKeywords(val: any): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val.split(/[;,]/).map(s => s.trim()).filter(Boolean);
  }
  return [];
}

function formatDateValue(val: any): string {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  return String(val);
}

function formatExposureTime(seconds: number): string {
  if (seconds <= 0) return '';
  if (seconds >= 1) return `${seconds}s`;
  const denom = Math.round(1 / seconds);
  return `1/${denom}s`;
}

function detectMimeExtension(file: Blob): string | undefined {
  if (file.type?.includes('jpeg') || file.type?.includes('jpg')) return 'JPEG';
  if (file.type?.includes('png')) return 'PNG';
  if (file.type?.includes('webp')) return 'WEBP';
  return undefined;
}

/**
 * Reads PNG tEXt / iTXt keyword-value chunks cleanly (used because exifr skips custom PNG tEXt chunks)
 */
async function readPngTextChunks(file: Blob): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  try {
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const isPng =
      header.length >= 8 &&
      header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
    if (!isPng) return result;

    const buffer = await file.arrayBuffer();
    const view = new DataView(buffer);
    const ascii = new TextDecoder('ascii');
    const utf8 = new TextDecoder('utf-8');
    const latin1 = new TextDecoder('latin1');
    let offset = 8;

    while (offset + 12 <= view.byteLength) {
      const length = view.getUint32(offset);
      const type = ascii.decode(new Uint8Array(buffer, offset + 4, 4));
      if (offset + 12 + length > view.byteLength) break;

      if (type === 'tEXt') {
        const data = new Uint8Array(buffer, offset + 8, length);
        const nullIdx = data.indexOf(0);
        if (nullIdx > 0) {
          const key = latin1.decode(data.subarray(0, nullIdx));
          const val = latin1.decode(data.subarray(nullIdx + 1));
          result[key] = val;
        }
      } else if (type === 'iTXt') {
        const data = new Uint8Array(buffer, offset + 8, length);
        const nullIdx = data.indexOf(0);
        if (nullIdx > 0) {
          const key = utf8.decode(data.subarray(0, nullIdx));
          // iTXt: keyword\0 compFlag(1) compMethod(1) langTag\0 transKey\0 text
          const compFlag = data[nullIdx + 1];
          let pos = nullIdx + 3;
          const langEnd = data.indexOf(0, pos);
          if (langEnd !== -1) {
            pos = langEnd + 1;
            const transEnd = data.indexOf(0, pos);
            if (transEnd !== -1 && compFlag === 0) {
              const val = utf8.decode(data.subarray(transEnd + 1));
              result[key] = val;
            }
          }
        }
      }

      offset += 12 + length;
      if (type === 'IEND') break;
    }
  } catch {
    // ignore malformed chunks
  }
  return result;
}

/**
 * Losslessly removes EXIF/XMP/IPTC/COM metadata from JPEG by splicing marker segments.
 */
export async function stripJpegMetadataLossless(file: Blob | ArrayBuffer | Uint8Array): Promise<Blob> {
  const arrayBuffer = file instanceof ArrayBuffer 
    ? file 
    : ArrayBuffer.isView(file)
      ? file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer
      : await file.arrayBuffer();
  const dataView = new DataView(arrayBuffer);

  if (dataView.byteLength < 4 || dataView.getUint16(0) !== 0xffd8) {
    return file instanceof Blob ? file : new Blob([arrayBuffer], { type: 'image/jpeg' });
  }

  const chunks: ArrayBuffer[] = [];
  let offset = 2;
  let lastKeptOffset = 0;

  while (offset < dataView.byteLength - 1) {
    if (dataView.getUint8(offset) !== 0xff) {
      offset++;
      continue;
    }

    const marker = dataView.getUint8(offset + 1);
    if (marker === 0xda) break; // Start of Scan
    if (marker >= 0xd0 && marker <= 0xd8) {
      offset += 2;
      continue;
    }
    if (offset + 4 > dataView.byteLength) break;

    const segmentLength = dataView.getUint16(offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > dataView.byteLength) break;

    // 0xE1 = APP1 (EXIF/XMP), 0xED = APP13 (IPTC), 0xE2 = APP2 (optional ICC/FPXR keep ICC? strip APP1/APP13/APP12/COM)
    if (marker === 0xe1 || marker === 0xec || marker === 0xed || marker === 0xfe) {
      if (offset > lastKeptOffset) {
        chunks.push(arrayBuffer.slice(lastKeptOffset, offset));
      }
      offset += 2 + segmentLength;
      lastKeptOffset = offset;
    } else {
      offset += 2 + segmentLength;
    }
  }

  if (lastKeptOffset < arrayBuffer.byteLength) {
    chunks.push(arrayBuffer.slice(lastKeptOffset));
  }

  return new Blob(chunks, { type: 'image/jpeg' });
}

/**
 * Losslessly removes metadata chunks (tEXt, zTXt, iTXt, eXIf, tIME) from PNG files.
 */
export async function stripPngMetadataLossless(file: Blob): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const dataView = new DataView(arrayBuffer);

  if (dataView.byteLength < 8) return file;
  const isPng =
    dataView.getUint8(0) === 0x89 &&
    dataView.getUint8(1) === 0x50 &&
    dataView.getUint8(2) === 0x4e &&
    dataView.getUint8(3) === 0x47 &&
    dataView.getUint8(4) === 0x0d &&
    dataView.getUint8(5) === 0x0a &&
    dataView.getUint8(6) === 0x1a &&
    dataView.getUint8(7) === 0x0a;

  if (!isPng) return file;

  const chunks: ArrayBuffer[] = [];
  let offset = 8;
  let lastKeptOffset = 0;
  const textDecoder = new TextDecoder('ascii');
  const metadataChunkTypes = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);

  while (offset + 8 <= dataView.byteLength) {
    const chunkLength = dataView.getUint32(offset);
    const chunkType = textDecoder.decode(new Uint8Array(arrayBuffer, offset + 4, 4));
    const fullChunkLength = 12 + chunkLength;
    if (offset + fullChunkLength > dataView.byteLength) break;

    if (metadataChunkTypes.has(chunkType)) {
      if (offset > lastKeptOffset) {
        chunks.push(arrayBuffer.slice(lastKeptOffset, offset));
      }
      offset += fullChunkLength;
      lastKeptOffset = offset;
    } else {
      offset += fullChunkLength;
      if (chunkType === 'IEND') break;
    }
  }

  if (lastKeptOffset < arrayBuffer.byteLength) {
    chunks.push(arrayBuffer.slice(lastKeptOffset));
  }

  return new Blob(chunks, { type: 'image/png' });
}

/**
 * Losslessly removes EXIF and XMP RIFF chunks from WebP images without decoding/re-encoding frames.
 * Updates RIFF file size header and clears VP8X EXIF (bit 3) & XMP (bit 2) flags.
 */
export async function stripWebpMetadataLossless(file: Blob): Promise<Blob> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const ascii = new TextDecoder('ascii');

  if (
    bytes.byteLength < 12 ||
    ascii.decode(bytes.subarray(0, 4)) !== 'RIFF' ||
    ascii.decode(bytes.subarray(8, 12)) !== 'WEBP'
  ) {
    return file;
  }

  const keptChunks: Uint8Array[] = [];
  let offset = 12;

  while (offset + 8 <= bytes.byteLength) {
    const fourCC = ascii.decode(bytes.subarray(offset, offset + 4));
    const chunkSize = view.getUint32(offset + 4, true);
    const paddedSize = chunkSize + (chunkSize & 1);
    const fullLen = Math.min(8 + paddedSize, bytes.byteLength - offset);

    if (fourCC === 'EXIF' || fourCC === 'XMP ') {
      offset += fullLen;
      continue;
    }

    const chunkSlice = new Uint8Array(bytes.subarray(offset, offset + fullLen));
    if (fourCC === 'VP8X' && chunkSlice.byteLength >= 12) {
      // Clear EXIF flag (bit 3 = 0x08) and XMP flag (bit 2 = 0x04)
      chunkSlice[8] = chunkSlice[8] & ~(0x08 | 0x04);
    }
    keptChunks.push(chunkSlice);
    offset += fullLen;
  }

  const totalPayloadSize = 4 + keptChunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(8 + totalPayloadSize);
  out.set([0x52, 0x49, 0x46, 0x46], 0); // 'RIFF'
  new DataView(out.buffer).setUint32(4, totalPayloadSize, true);
  out.set([0x57, 0x45, 0x42, 0x50], 8); // 'WEBP'

  let writePos = 12;
  for (const chunk of keptChunks) {
    out.set(chunk, writePos);
    writePos += chunk.byteLength;
  }

  return new Blob([out], { type: 'image/webp' });
}

/**
 * Strips metadata losslessly by inspecting magic bytes (works even when Blob MIME type is missing).
 */
export async function stripAllImageMetadata(file: Blob): Promise<Blob> {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  // JPEG: FF D8
  if (header.length >= 2 && header[0] === 0xff && header[1] === 0xd8) {
    return stripJpegMetadataLossless(file);
  }
  // PNG: 89 50 4E 47
  if (header.length >= 8 && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) {
    return stripPngMetadataLossless(file);
  }
  // WebP: RIFF .... WEBP
  if (
    header.length >= 12 &&
    header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
    header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50
  ) {
    return stripWebpMetadataLossless(file);
  }

  // Re-encode fallback via canvas for BMP/GIF/other decoded browser raster images so metadata never leaks
  if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined') {
    try {
      const bmp = await createImageBitmap(file);
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        bmp.close();
        return await canvas.convertToBlob({ type: 'image/png' });
      }
      bmp.close();
    } catch {
      // Ignore if environment lacks canvas
    }
  }

  return file;
}
