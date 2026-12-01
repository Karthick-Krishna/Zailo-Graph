import piexif from 'piexifjs';
import { EditablePhotoMetadata, ImageMetadata } from '../../types/image';
import {
  parseImageMetadata,
  stripAllImageMetadata,
  stripJpegMetadataLossless,
} from '../../utils/exif';

export interface PhotoMetadataCapability {
  formatLabel: string;
  canLosslessWrite: boolean;
  supportsExifCamera: boolean;
  supportsGps: boolean;
  supportsOwnershipAndXmp: boolean;
  note: string;
}

export function getPhotoMetadataCapabilities(mimeOrName: string): PhotoMetadataCapability {
  const lower = mimeOrName.toLowerCase();
  if (lower.includes('jpeg') || lower.includes('jpg')) {
    return {
      formatLabel: 'JPEG (EXIF + XMP + GPS)',
      canLosslessWrite: true,
      supportsExifCamera: true,
      supportsGps: true,
      supportsOwnershipAndXmp: true,
      note: 'Full lossless editing supported for EXIF camera/exposure tags, GPS location, dates, and XMP ownership without re-compressing pixels.',
    };
  }
  if (lower.includes('png')) {
    return {
      formatLabel: 'PNG (iTXt + XMP)',
      canLosslessWrite: true,
      supportsExifCamera: false,
      supportsGps: false,
      supportsOwnershipAndXmp: true,
      note: 'PNG supports Title, Author, Copyright, Description, Keywords, Software, Creation Date, Location name & Adobe XMP chunks losslessly. Binary camera EXIF/GPS tags require JPEG format.',
    };
  }
  if (lower.includes('webp')) {
    return {
      formatLabel: 'WebP (RIFF XMP)',
      canLosslessWrite: true,
      supportsExifCamera: false,
      supportsGps: false,
      supportsOwnershipAndXmp: true,
      note: 'WebP stores Title, Author, Copyright, Description, Keywords, Software, Creation Date & Location inside its RIFF XMP chunk losslessly. Exposure/GPS EXIF IFDs require JPEG.',
    };
  }
  return {
    formatLabel: lower.includes('heic') || lower.includes('heif') ? 'HEIC / HEIF (Read EXIF)' : 'Read-Only Metadata Format',
    canLosslessWrite: false,
    supportsExifCamera: false,
    supportsGps: false,
    supportsOwnershipAndXmp: false,
    note: 'All EXIF, IPTC, XMP & GPS tags can be inspected immediately. Browser WebAssembly cannot losslessly re-mux HEIC/TIFF EXIF headers — convert to JPEG in Image Converter to save edited EXIF tags.',
  };
}

export interface MetadataDiffEntry {
  field: string;
  before: string;
  after: string;
  changed: boolean;
}

/**
 * Converts a Blob into a binary latin1 string for piexifjs without stack overflow
 */
async function blobToBinaryString(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 8192;
  let str = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    str += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return str;
}

function binaryStringToUint8Array(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

/**
 * Encodes standard UTF-16LE XP* tags for Windows / Explorer compatibility (XPTitle, XPAuthor, XPComment, XPKeywords, XPSubject)
 */
function encodeUtf16LeTag(text: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes.push(code & 0xff, (code >> 8) & 0xff);
  }
  bytes.push(0, 0);
  return bytes;
}

function toExifAscii(val: string): string {
  return val
    .replace(/©/g, '(c)')
    .replace(/®/g, '(R)')
    .replace(/™/g, '(TM)')
    .replace(/[^\x20-\x7E]/g, '?');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Builds an Adobe XMP RDF packet carrying Title, Description, Creator, Copyright, Keywords, Location & Software
 */
function buildXmpPacket(fields: EditablePhotoMetadata): string {
  const keywordsList = (fields.keywords || '')
    .split(/[;,]/)
    .map(k => k.trim())
    .filter(Boolean);

  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
      xmlns:tiff="http://ns.adobe.com/tiff/1.0/"
      xmlns:exif="http://ns.adobe.com/exif/1.0/"
      xmlns:aux="http://ns.adobe.com/exif/1.0/aux/">
      ${fields.title ? `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(fields.title)}</rdf:li></rdf:Alt></dc:title>` : ''}
      ${fields.description ? `<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(fields.description)}</rdf:li></rdf:Alt></dc:description>` : ''}
      ${fields.author ? `<dc:creator><rdf:Seq><rdf:li>${escapeXml(fields.author)}</rdf:li></rdf:Seq></dc:creator>` : ''}
      ${fields.copyright ? `<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(fields.copyright)}</rdf:li></rdf:Alt></dc:rights>` : ''}
      ${keywordsList.length > 0 ? `<dc:subject><rdf:Bag>${keywordsList.map(k => `<rdf:li>${escapeXml(k)}</rdf:li>`).join('')}</rdf:Bag></dc:subject>` : ''}
      ${fields.software ? `<xmp:CreatorTool>${escapeXml(fields.software)}</xmp:CreatorTool>` : ''}
      ${fields.dateCreated ? `<xmp:CreateDate>${escapeXml(fields.dateCreated)}</xmp:CreateDate>` : ''}
      ${fields.location ? `<photoshop:City>${escapeXml(fields.location)}</photoshop:City>` : ''}
      ${fields.rating !== undefined && fields.rating !== '' ? `<xmp:Rating>${Number(fields.rating)}</xmp:Rating>` : ''}
      ${fields.cameraMake ? `<tiff:Make>${escapeXml(fields.cameraMake)}</tiff:Make>` : ''}
      ${fields.cameraModel ? `<tiff:Model>${escapeXml(fields.cameraModel)}</tiff:Model>` : ''}
      ${fields.lensModel ? `<aux:Lens>${escapeXml(fields.lensModel)}</aux:Lens>` : ''}
      ${fields.aperture !== undefined && fields.aperture !== '' ? `<exif:FNumber>${Number(fields.aperture)}</exif:FNumber>` : ''}
      ${fields.digitalZoom !== undefined && fields.digitalZoom !== '' ? `<exif:DigitalZoomRatio>${Number(fields.digitalZoom)}</exif:DigitalZoomRatio>` : ''}
      ${fields.exposureCompensation !== undefined && fields.exposureCompensation !== '' ? `<exif:ExposureBiasValue>${Number(fields.exposureCompensation)}</exif:ExposureBiasValue>` : ''}
      ${fields.shutterSpeed ? `<exif:ExposureTime>${escapeXml(fields.shutterSpeed)}</exif:ExposureTime>` : ''}
      ${fields.focalLength !== undefined && fields.focalLength !== '' ? `<exif:FocalLength>${Number(fields.focalLength)}</exif:FocalLength>` : ''}
      ${fields.focalLength35mm !== undefined && fields.focalLength35mm !== '' ? `<exif:FocalLengthIn35mmFilm>${Math.round(Number(fields.focalLength35mm))}</exif:FocalLengthIn35mmFilm>` : ''}
      ${fields.iso !== undefined && fields.iso !== '' ? `<exif:ISOSpeedRatings><rdf:Seq><rdf:li>${Math.round(Number(fields.iso))}</rdf:li></rdf:Seq></exif:ISOSpeedRatings>` : ''}
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * Formats EXIF DateTime string "YYYY:MM:DD HH:MM:SS"
 */
function formatExifDateTime(input: string): string {
  const parsed = new Date(input);
  if (!isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${parsed.getFullYear()}:${pad(parsed.getMonth() + 1)}:${pad(parsed.getDate())} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`;
  }
  return input.slice(0, 19);
}

/**
 * Injects an XMP APP1 marker right after SOI/existing APP1 in a JPEG binary byte array
 */
function injectJpegXmpSegment(jpegBytes: Uint8Array, xmpPacket: string): Uint8Array {
  const nsHeader = 'http://ns.adobe.com/xap/1.0/\0';
  const payloadBytes = new TextEncoder().encode(nsHeader + xmpPacket);
  const segLen = payloadBytes.length + 2;
  if (segLen > 65535) return jpegBytes;

  // Strip any existing XMP APP1 first
  const view = new DataView(jpegBytes.buffer, jpegBytes.byteOffset, jpegBytes.byteLength);
  const parts: Uint8Array[] = [];
  let offset = 2;
  let lastKept = 0;

  while (offset < jpegBytes.length - 1) {
    if (jpegBytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = jpegBytes[offset + 1];
    if (marker === 0xda) break;
    if (marker >= 0xd0 && marker <= 0xd8) {
      offset += 2;
      continue;
    }
    if (offset + 4 > jpegBytes.length) break;
    const len = view.getUint16(offset + 2);
    if (len < 2 || offset + 2 + len > jpegBytes.length) break;

    if (marker === 0xe1 && offset + 4 + 29 <= jpegBytes.length) {
      const sig = new TextDecoder('ascii').decode(jpegBytes.subarray(offset + 4, offset + 33));
      if (sig.startsWith('http://ns.adobe.com/xap/1.0/')) {
        if (offset > lastKept) parts.push(jpegBytes.subarray(lastKept, offset));
        offset += 2 + len;
        lastKept = offset;
        continue;
      }
    }
    offset += 2 + len;
  }
  if (lastKept < jpegBytes.length) parts.push(jpegBytes.subarray(lastKept));

  const cleaned = concatUint8(parts);

  // Build new APP1 XMP segment
  const xmpSeg = new Uint8Array(4 + payloadBytes.length);
  xmpSeg[0] = 0xff;
  xmpSeg[1] = 0xe1;
  xmpSeg[2] = (segLen >> 8) & 0xff;
  xmpSeg[3] = segLen & 0xff;
  xmpSeg.set(payloadBytes, 4);

  // Insert directly after SOI (offset 2)
  return concatUint8([cleaned.subarray(0, 2), xmpSeg, cleaned.subarray(2)]);
}

function concatUint8(arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.byteLength, 0);
  const res = new Uint8Array(total);
  let pos = 0;
  for (const a of arrays) {
    res.set(a, pos);
    pos += a.byteLength;
  }
  return res;
}

/**
 * CRC32 table for PNG chunk integrity
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildPngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length, false);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  const crcVal = crc32(chunk.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crcVal, false);
  return chunk;
}

function buildPngITxtChunk(keyword: string, value: string): Uint8Array {
  const enc = new TextEncoder();
  const keyBytes = enc.encode(keyword.slice(0, 79));
  const valBytes = enc.encode(value);
  // keyword \0 compFlag(0) compMethod(0) langTag \0 translatedKey \0 text
  const payload = new Uint8Array(keyBytes.length + 5 + valBytes.length);
  payload.set(keyBytes, 0);
  payload[keyBytes.length] = 0;
  payload[keyBytes.length + 1] = 0;
  payload[keyBytes.length + 2] = 0;
  payload[keyBytes.length + 3] = 0;
  payload[keyBytes.length + 4] = 0;
  payload.set(valBytes, keyBytes.length + 5);
  return buildPngChunk('iTXt', payload);
}

/**
 * Losslessly edits metadata inside JPEG, PNG, or WebP without re-compressing original image pixels.
 */
export async function editPhotoMetadata(
  file: Blob,
  fields: EditablePhotoMetadata
): Promise<Blob> {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  // 1. JPEG: Update EXIF IFD0 / ExifIFD / GPS via piexifjs + embed XMP APP1 packet
  if (header.length >= 2 && header[0] === 0xff && header[1] === 0xd8) {
    const binaryStr = await blobToBinaryString(file);
    let exifObj: any = { '0th': {}, Exif: {}, GPS: {}, Interop: {}, '1st': {}, thumbnail: null };
    try {
      exifObj = piexif.load(binaryStr);
    } catch {
      // Fresh EXIF table if image had none
    }

    const zeroth = exifObj['0th'] || {};
    const exif = exifObj.Exif || {};
    const gps = exifObj.GPS || {};

    // Clear requested selective categories first cleanly
    const clears = new Set(fields.clearCategories || []);
    if (clears.has('all')) {
      return stripAllImageMetadata(file);
    }
    if (clears.has('gps')) {
      exifObj.GPS = {};
    }
    if (clears.has('camera')) {
      delete zeroth[piexif.ImageIFD.Make];
      delete zeroth[piexif.ImageIFD.Model];
      delete exif[0xa433]; // LensMake
      delete exif[piexif.ExifIFD.LensModel];
      delete exif[piexif.ExifIFD.ISOSpeedRatings];
      delete exif[piexif.ExifIFD.ExposureTime];
      delete exif[piexif.ExifIFD.FNumber];
      delete exif[piexif.ExifIFD.FocalLength];
      delete exif[0xa405]; // FocalLengthIn35mmFilm
      delete exif[0xa404]; // DigitalZoomRatio
      delete exif[piexif.ExifIFD.Flash];
      delete exif[piexif.ExifIFD.WhiteBalance];
      delete exif[piexif.ExifIFD.ExposureBiasValue];
    }
    if (clears.has('ownership')) {
      delete zeroth[0x9c9b];
      delete zeroth[0x9c9c];
      delete zeroth[0x9c9d];
      delete zeroth[0x9c9e];
      delete zeroth[piexif.ImageIFD.ImageDescription];
      delete zeroth[piexif.ImageIFD.Artist];
      delete zeroth[piexif.ImageIFD.Copyright];
      delete zeroth[piexif.ImageIFD.Software];
    }
    if (clears.has('dates')) {
      delete zeroth[piexif.ImageIFD.DateTime];
      delete exif[piexif.ExifIFD.DateTimeOriginal];
      delete exif[piexif.ExifIFD.DateTimeDigitized];
    }

    // Editable 0th IFD fields
    if (fields.title !== undefined) {
      if (fields.title) zeroth[0x9c9b] = encodeUtf16LeTag(fields.title); // XPTitle
      else delete zeroth[0x9c9b];
    }
    if (fields.description !== undefined) {
      if (fields.description) {
        zeroth[piexif.ImageIFD.ImageDescription] = toExifAscii(fields.description);
        zeroth[0x9c9c] = encodeUtf16LeTag(fields.comment || fields.description); // XPComment
      } else {
        delete zeroth[piexif.ImageIFD.ImageDescription];
        if (!fields.comment) delete zeroth[0x9c9c];
      }
    }
    if (fields.comment !== undefined) {
      if (fields.comment) {
        zeroth[0x9c9c] = encodeUtf16LeTag(fields.comment);
      } else if (!fields.description) {
        delete zeroth[0x9c9c];
      }
    }
    if (fields.author !== undefined) {
      if (fields.author) {
        zeroth[piexif.ImageIFD.Artist] = toExifAscii(fields.author);
        zeroth[0x9c9d] = encodeUtf16LeTag(fields.author); // XPAuthor
      } else {
        delete zeroth[piexif.ImageIFD.Artist];
        delete zeroth[0x9c9d];
      }
    }
    if (fields.copyright !== undefined) {
      if (fields.copyright) zeroth[piexif.ImageIFD.Copyright] = toExifAscii(fields.copyright);
      else delete zeroth[piexif.ImageIFD.Copyright];
    }
    if (fields.keywords !== undefined) {
      if (fields.keywords) zeroth[0x9c9e] = encodeUtf16LeTag(fields.keywords); // XPKeywords
      else delete zeroth[0x9c9e];
    }
    if (fields.software !== undefined) {
      if (fields.software) zeroth[piexif.ImageIFD.Software] = toExifAscii(fields.software);
      else delete zeroth[piexif.ImageIFD.Software];
    }
    if (fields.cameraMake !== undefined) {
      if (fields.cameraMake) zeroth[piexif.ImageIFD.Make] = toExifAscii(fields.cameraMake);
      else delete zeroth[piexif.ImageIFD.Make];
    }
    if (fields.cameraModel !== undefined) {
      if (fields.cameraModel) zeroth[piexif.ImageIFD.Model] = toExifAscii(fields.cameraModel);
      else delete zeroth[piexif.ImageIFD.Model];
    }
    if (fields.orientation !== undefined && fields.orientation >= 1 && fields.orientation <= 8) {
      zeroth[piexif.ImageIFD.Orientation] = fields.orientation;
    }

    // Exif Sub-IFD fields (Camera Optical & Exposure)
    if (fields.lensMake !== undefined) {
      if (fields.lensMake) exif[0xa433] = toExifAscii(fields.lensMake);
      else delete exif[0xa433];
    }
    if (fields.lensModel !== undefined) {
      if (fields.lensModel) exif[piexif.ExifIFD.LensModel] = toExifAscii(fields.lensModel);
      else delete exif[piexif.ExifIFD.LensModel];
    }
    if (fields.iso !== undefined) {
      if (fields.iso !== '' && Number(fields.iso) > 0) exif[piexif.ExifIFD.ISOSpeedRatings] = Math.round(Number(fields.iso));
      else delete exif[piexif.ExifIFD.ISOSpeedRatings];
    }
    if (fields.aperture !== undefined) {
      if (fields.aperture !== '' && Number(fields.aperture) > 0) {
        exif[piexif.ExifIFD.FNumber] = [Math.round(Number(fields.aperture) * 10), 10];
      } else {
        delete exif[piexif.ExifIFD.FNumber];
      }
    }
    if (fields.focalLength !== undefined) {
      if (fields.focalLength !== '' && Number(fields.focalLength) > 0) {
        exif[piexif.ExifIFD.FocalLength] = [Math.round(Number(fields.focalLength) * 10), 10];
      } else {
        delete exif[piexif.ExifIFD.FocalLength];
      }
    }
    if (fields.focalLength35mm !== undefined) {
      if (fields.focalLength35mm !== '' && Number(fields.focalLength35mm) > 0) {
        exif[0xa405] = Math.round(Number(fields.focalLength35mm));
      } else {
        delete exif[0xa405];
      }
    }
    if (fields.digitalZoom !== undefined) {
      if (fields.digitalZoom !== '' && Number(fields.digitalZoom) > 0) {
        exif[0xa404] = [Math.round(Number(fields.digitalZoom) * 100), 100];
      } else {
        delete exif[0xa404];
      }
    }
    if (fields.exposureCompensation !== undefined) {
      if (fields.exposureCompensation !== '' && !isNaN(Number(fields.exposureCompensation))) {
        exif[piexif.ExifIFD.ExposureBiasValue] = [Math.round(Number(fields.exposureCompensation) * 10), 10];
      } else {
        delete exif[piexif.ExifIFD.ExposureBiasValue];
      }
    }
    if (fields.shutterSpeed !== undefined) {
      const sRaw = String(fields.shutterSpeed).replace(/s$/i, '').trim();
      if (sRaw) {
        if (sRaw.includes('/')) {
          const [n, d] = sRaw.split('/').map(Number);
          if (n > 0 && d > 0) exif[piexif.ExifIFD.ExposureTime] = [Math.round(n), Math.round(d)];
        } else {
          const sec = Number(sRaw);
          if (sec >= 1) exif[piexif.ExifIFD.ExposureTime] = [Math.round(sec * 10), 10];
          else if (sec > 0) exif[piexif.ExifIFD.ExposureTime] = [1, Math.max(1, Math.round(1 / sec))];
        }
      } else {
        delete exif[piexif.ExifIFD.ExposureTime];
      }
    }
    if (fields.whiteBalance !== undefined) {
      if (fields.whiteBalance === 'auto') exif[piexif.ExifIFD.WhiteBalance] = 0;
      else if (fields.whiteBalance === 'manual') exif[piexif.ExifIFD.WhiteBalance] = 1;
      else delete exif[piexif.ExifIFD.WhiteBalance];
    }
    if (fields.flash !== undefined) {
      if (fields.flash === 'fired') exif[piexif.ExifIFD.Flash] = 1;
      else if (fields.flash === 'off') exif[piexif.ExifIFD.Flash] = 0;
      else delete exif[piexif.ExifIFD.Flash];
    }
    if (fields.dateCreated !== undefined) {
      if (fields.dateCreated) {
        const dt = formatExifDateTime(fields.dateCreated);
        exif[piexif.ExifIFD.DateTimeOriginal] = dt;
        if (!fields.dateDigitized) exif[piexif.ExifIFD.DateTimeDigitized] = dt;
        zeroth[piexif.ImageIFD.DateTime] = dt;
      } else {
        delete exif[piexif.ExifIFD.DateTimeOriginal];
        if (!fields.dateDigitized) delete exif[piexif.ExifIFD.DateTimeDigitized];
      }
    }
    if (fields.dateDigitized !== undefined) {
      if (fields.dateDigitized) exif[piexif.ExifIFD.DateTimeDigitized] = formatExifDateTime(fields.dateDigitized);
      else if (!fields.dateCreated) delete exif[piexif.ExifIFD.DateTimeDigitized];
    }

    // GPS IFD fields
    if (fields.latitude !== undefined && fields.longitude !== undefined) {
      if (fields.latitude !== '' && fields.longitude !== '' && !isNaN(Number(fields.latitude)) && !isNaN(Number(fields.longitude))) {
        const lat = Number(fields.latitude);
        const lon = Number(fields.longitude);
        gps[piexif.GPSIFD.GPSLatitudeRef] = lat >= 0 ? 'N' : 'S';
        gps[piexif.GPSIFD.GPSLatitude] = piexif.GPSHelper.degToDmsRational(Math.abs(lat));
        gps[piexif.GPSIFD.GPSLongitudeRef] = lon >= 0 ? 'E' : 'W';
        gps[piexif.GPSIFD.GPSLongitude] = piexif.GPSHelper.degToDmsRational(Math.abs(lon));
        if (fields.altitude !== '' && fields.altitude !== undefined && !isNaN(Number(fields.altitude))) {
          const alt = Number(fields.altitude);
          gps[piexif.GPSIFD.GPSAltitudeRef] = alt >= 0 ? 0 : 1;
          gps[piexif.GPSIFD.GPSAltitude] = [Math.round(Math.abs(alt) * 100), 100];
        }
      } else {
        exifObj.GPS = {};
      }
    }

    exifObj['0th'] = zeroth;
    exifObj.Exif = exif;
    if (Object.keys(gps).length > 0 && fields.latitude !== '') {
      exifObj.GPS = gps;
    }

    // Remove old APP1/XMP clean, write EXIF, then append XMP packet
    const stripped = await stripJpegMetadataLossless(file);
    const strippedBin = await blobToBinaryString(stripped);
    const exifBytesStr = piexif.dump(exifObj);
    const withExifStr = piexif.insert(exifBytesStr, strippedBin);
    const withExifBytes = binaryStringToUint8Array(withExifStr);

    const hasXmpContent = Boolean(
      fields.title ||
      fields.description ||
      fields.author ||
      fields.copyright ||
      fields.keywords ||
      fields.location ||
      fields.software ||
      fields.cameraMake ||
      fields.cameraModel ||
      fields.lensModel ||
      fields.digitalZoom !== '' && fields.digitalZoom !== undefined ||
      fields.focalLength35mm !== '' && fields.focalLength35mm !== undefined
    );
    const finalBytes = hasXmpContent
      ? injectJpegXmpSegment(withExifBytes, buildXmpPacket(fields))
      : withExifBytes;

    return new Blob([finalBytes as unknown as BlobPart], { type: 'image/jpeg' });
  }

  // 2. PNG: Strip old metadata chunks, then inject compliant UTF-8 iTXt & XML XMP chunks right after IHDR
  if (header.length >= 8 && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) {
    const cleanPng = await stripAllImageMetadata(file);
    const buf = new Uint8Array(await cleanPng.arrayBuffer());
    const view = new DataView(buf.buffer);
    // Find end of IHDR chunk (8 + 4 + 4 + ihdrLen + 4 = 33 normally)
    const ihdrLen = view.getUint32(8, false);
    const afterIhdr = 8 + 12 + ihdrLen;

    const metaChunks: Uint8Array[] = [];
    if (fields.title) metaChunks.push(buildPngITxtChunk('Title', fields.title));
    if (fields.author) metaChunks.push(buildPngITxtChunk('Author', fields.author));
    if (fields.description) metaChunks.push(buildPngITxtChunk('Description', fields.description));
    if (fields.comment) metaChunks.push(buildPngITxtChunk('Comment', fields.comment));
    if (fields.copyright) metaChunks.push(buildPngITxtChunk('Copyright', fields.copyright));
    if (fields.software) metaChunks.push(buildPngITxtChunk('Software', fields.software));
    if (fields.keywords) metaChunks.push(buildPngITxtChunk('Keywords', fields.keywords));
    if (fields.location) metaChunks.push(buildPngITxtChunk('Location', fields.location));
    if (fields.dateCreated) metaChunks.push(buildPngITxtChunk('Creation Time', fields.dateCreated));
    if (fields.cameraMake) metaChunks.push(buildPngITxtChunk('Camera Make', fields.cameraMake));
    if (fields.cameraModel) metaChunks.push(buildPngITxtChunk('Camera Model', fields.cameraModel));
    if (fields.lensModel) metaChunks.push(buildPngITxtChunk('Lens Model', fields.lensModel));
    if (fields.aperture !== undefined && fields.aperture !== '') metaChunks.push(buildPngITxtChunk('Aperture', String(fields.aperture)));
    if (fields.digitalZoom !== undefined && fields.digitalZoom !== '') metaChunks.push(buildPngITxtChunk('Digital Zoom', String(fields.digitalZoom)));
    if (fields.exposureCompensation !== undefined && fields.exposureCompensation !== '') metaChunks.push(buildPngITxtChunk('Exposure Bias', String(fields.exposureCompensation)));
    if (fields.shutterSpeed) metaChunks.push(buildPngITxtChunk('Exposure Time', fields.shutterSpeed));
    if (fields.focalLength !== undefined && fields.focalLength !== '') metaChunks.push(buildPngITxtChunk('Focal Length', String(fields.focalLength)));
    if (fields.focalLength35mm !== undefined && fields.focalLength35mm !== '') metaChunks.push(buildPngITxtChunk('Focal Length 35mm', String(fields.focalLength35mm)));
    if (fields.iso !== undefined && fields.iso !== '') metaChunks.push(buildPngITxtChunk('ISO', String(fields.iso)));
    if (fields.latitude !== undefined && fields.latitude !== '') metaChunks.push(buildPngITxtChunk('Latitude', String(fields.latitude)));
    if (fields.longitude !== undefined && fields.longitude !== '') metaChunks.push(buildPngITxtChunk('Longitude', String(fields.longitude)));
    metaChunks.push(buildPngITxtChunk('XML:com.adobe.xmp', buildXmpPacket(fields)));

    const out = concatUint8([buf.subarray(0, afterIhdr), ...metaChunks, buf.subarray(afterIhdr)]);
    return new Blob([out as unknown as BlobPart], { type: 'image/png' });
  }

  // 3. WebP: Strip old EXIF/XMP chunks and inject clean RIFF 'XMP ' chunk (zero pixel recompression)
  if (
    header.length >= 12 &&
    header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
    header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50
  ) {
    const cleanWebp = await stripAllImageMetadata(file);
    const buf = new Uint8Array(await cleanWebp.arrayBuffer());
    const xmpBytes = new TextEncoder().encode(buildXmpPacket(fields));
    const paddedLen = xmpBytes.length + (xmpBytes.length & 1);
    const xmpChunk = new Uint8Array(8 + paddedLen);
    xmpChunk.set([0x58, 0x4d, 0x50, 0x20], 0); // 'XMP '
    new DataView(xmpChunk.buffer).setUint32(4, xmpBytes.length, true);
    xmpChunk.set(xmpBytes, 8);

    const out = concatUint8([buf, xmpChunk]);
    new DataView(out.buffer).setUint32(4, out.byteLength - 8, true);
    return new Blob([out as unknown as BlobPart], { type: 'image/webp' });
  }

  throw new Error('Metadata editing preserves original pixels for JPEG, PNG, and WebP files. Convert other formats first.');
}

/**
 * Removes ONLY GPS coordinates & location data cleanly from a JPEG while keeping camera, author, and copyright intact.
 */
export async function removeGpsMetadataOnly(file: Blob): Promise<Blob> {
  const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (header.length >= 2 && header[0] === 0xff && header[1] === 0xd8) {
    const binaryStr = await blobToBinaryString(file);
    try {
      const exifObj = piexif.load(binaryStr);
      exifObj.GPS = {};
      const dumped = piexif.dump(exifObj);
      const updatedStr = piexif.insert(dumped, binaryStr);
      return new Blob([binaryStringToUint8Array(updatedStr) as unknown as BlobPart], { type: 'image/jpeg' });
    } catch {
      return file;
    }
  }
  return stripAllImageMetadata(file);
}

/**
 * Generates a side-by-side metadata diff between two ImageMetadata snapshots.
 */
export function diffPhotoMetadata(before: ImageMetadata, after: ImageMetadata): MetadataDiffEntry[] {
  const rows: Array<[string, string | undefined, string | undefined]> = [
    ['Title', before.title, after.title],
    ['Description', before.description, after.description],
    ['Comment', before.comment, after.comment],
    ['Author / Artist', before.author, after.author],
    ['Copyright', before.copyright, after.copyright],
    ['Keywords', before.keywords?.join(', '), after.keywords?.join(', ')],
    ['Camera Make', before.camera?.make, after.camera?.make],
    ['Camera Model', before.camera?.model, after.camera?.model],
    ['Lens Make', before.camera?.lensMake, after.camera?.lensMake],
    ['Lens Model', before.camera?.lens, after.camera?.lens],
    ['ISO', before.camera?.iso ? String(before.camera.iso) : undefined, after.camera?.iso ? String(after.camera.iso) : undefined],
    ['Aperture', before.camera?.aperture, after.camera?.aperture],
    ['Digital Zoom', before.camera?.digitalZoom, after.camera?.digitalZoom],
    ['Exposure Bias', before.camera?.exposureCompensation, after.camera?.exposureCompensation],
    ['Exposure Time', before.camera?.shutterSpeed, after.camera?.shutterSpeed],
    ['Focal Length', before.camera?.focalLength, after.camera?.focalLength],
    ['Focal Length 35mm', before.camera?.focalLength35mm ? `${before.camera.focalLength35mm}mm` : undefined, after.camera?.focalLength35mm ? `${after.camera.focalLength35mm}mm` : undefined],
    ['White Balance', before.camera?.whiteBalance, after.camera?.whiteBalance],
    ['Flash', before.camera?.flash, after.camera?.flash],
    ['Software', before.software, after.software],
    ['Date Taken', before.dateCreated, after.dateCreated],
    ['Location Name', before.location, after.location],
    ['GPS Coordinates', before.gps ? `${before.gps.latitude?.toFixed(5)}, ${before.gps.longitude?.toFixed(5)}` : undefined, after.gps ? `${after.gps.latitude?.toFixed(5)}, ${after.gps.longitude?.toFixed(5)}` : undefined],
  ];

  return rows.map(([field, b, a]) => ({
    field,
    before: b || '—',
    after: a || '—',
    changed: (b || '') !== (a || ''),
  }));
}

export { parseImageMetadata, stripAllImageMetadata };
