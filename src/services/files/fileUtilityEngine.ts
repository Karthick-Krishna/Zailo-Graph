import JSZip from 'jszip';
import SparkMD5 from 'spark-md5';
import { gunzipSync, gzipSync } from 'fflate';

export interface FileInspectionReport {
  filename: string;
  sizeBytes: number;
  declaredMime: string;
  detectedExtension: string;
  detectedMime: string;
  signatureHex: string;
  isText: boolean;
  entropy: number;
  sha256: string;
  sha512: string;
  md5: string;
  hexPreview: string;
}

export interface SafeArchiveEntry {
  name: string;
  size: number;
  isDirectory: boolean;
  data: Uint8Array;
}

const MAGIC_SIGNATURES: Array<{ bytes: number[]; offset?: number; ext: string; mime: string; label: string }> = [
  { bytes: [0x25, 0x50, 0x44, 0x46], ext: 'pdf', mime: 'application/pdf', label: 'PDF Document' },
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], ext: 'png', mime: 'image/png', label: 'PNG Image' },
  { bytes: [0xff, 0xd8, 0xff], ext: 'jpg', mime: 'image/jpeg', label: 'JPEG Image' },
  { bytes: [0x47, 0x49, 0x46, 0x38], ext: 'gif', mime: 'image/gif', label: 'GIF Image' },
  { bytes: [0x52, 0x49, 0x46, 0x46], ext: 'webp/wav/avi', mime: 'application/octet-stream', label: 'RIFF Container' },
  { bytes: [0x50, 0x4b, 0x03, 0x04], ext: 'zip', mime: 'application/zip', label: 'ZIP / OpenXML Archive' },
  { bytes: [0x1f, 0x8b], ext: 'gz', mime: 'application/gzip', label: 'GZIP Compressed Stream' },
  { bytes: [0x49, 0x44, 0x33], ext: 'mp3', mime: 'audio/mpeg', label: 'MP3 Audio (ID3v2)' },
  { bytes: [0x66, 0x4c, 0x61, 0x43], ext: 'flac', mime: 'audio/flac', label: 'FLAC Lossless Audio' },
  { bytes: [0x4f, 0x67, 0x67, 0x53], ext: 'ogg', mime: 'audio/ogg', label: 'Ogg Container' },
  { bytes: [0x1a, 0x45, 0xdf, 0xa3], ext: 'mkv/webm', mime: 'video/webm', label: 'EBML Matroska / WebM Video' },
  { bytes: [0x42, 0x4d], ext: 'bmp', mime: 'image/bmp', label: 'Windows Bitmap' },
  { bytes: [0xd0, 0xcf, 0x11, 0xe0], ext: 'doc/xls/ppt', mime: 'application/vnd.ms-office', label: 'OLE2 Compound Office' },
];

export function detectFileSignature(bytes: Uint8Array): { ext: string; mime: string; label: string; signatureHex: string } {
  const sigHex = Array.from(bytes.subarray(0, 16))
    .map(b => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  // Specific RIFF sub-types
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    const fourCC = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (fourCC === 'WEBP') return { ext: 'webp', mime: 'image/webp', label: 'WebP Image', signatureHex: sigHex };
    if (fourCC === 'WAVE') return { ext: 'wav', mime: 'audio/wav', label: 'WAVE Audio', signatureHex: sigHex };
    if (fourCC === 'AVI ') return { ext: 'avi', mime: 'video/x-msvideo', label: 'AVI Video', signatureHex: sigHex };
  }

  // ISO BMFF / MP4 / MOV / HEIC (ftyp at offset 4)
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).trim();
    if (brand === 'heic' || brand === 'mif1') {
      return { ext: 'heic', mime: 'image/heic', label: 'Apple HEIC Image', signatureHex: sigHex };
    }
    if (brand === 'qt') {
      return { ext: 'mov', mime: 'video/quicktime', label: 'QuickTime MOV', signatureHex: sigHex };
    }
    return { ext: 'mp4', mime: 'video/mp4', label: `ISO BMFF Video (${brand})`, signatureHex: sigHex };
  }

  // TAR ustar at offset 257
  if (bytes.length >= 263 && String.fromCharCode(...bytes.subarray(257, 262)) === 'ustar') {
    return { ext: 'tar', mime: 'application/x-tar', label: 'POSIX TAR Archive', signatureHex: sigHex };
  }

  for (const sig of MAGIC_SIGNATURES) {
    const off = sig.offset || 0;
    if (bytes.length >= off + sig.bytes.length && sig.bytes.every((b, idx) => bytes[off + idx] === b)) {
      return { ext: sig.ext, mime: sig.mime, label: sig.label, signatureHex: sigHex };
    }
  }

  return { ext: 'bin', mime: 'application/octet-stream', label: 'Unknown Binary / Plain Text', signatureHex: sigHex };
}

export function calculateShannonEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  const sample = bytes.length > 512 * 1024 ? bytes.subarray(0, 512 * 1024) : bytes;
  for (let i = 0; i < sample.length; i++) counts[sample[i]]++;
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (counts[i] === 0) continue;
    const p = counts[i] / sample.length;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(4));
}

export async function computeHashes(buffer: ArrayBuffer): Promise<{ sha256: string; sha512: string; md5: string }> {
  const [sha256Buf, sha512Buf] = await Promise.all([
    crypto.subtle.digest('SHA-256', buffer),
    crypto.subtle.digest('SHA-512', buffer),
  ]);
  const toHex = (buf: ArrayBuffer) =>
    Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

  return {
    sha256: toHex(sha256Buf),
    sha512: toHex(sha512Buf),
    md5: SparkMD5.ArrayBuffer.hash(buffer),
  };
}

export async function inspectFileBinary(file: File): Promise<FileInspectionReport> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sig = detectFileSignature(bytes);
  const hashes = await computeHashes(buffer);
  const entropy = calculateShannonEntropy(bytes);

  const previewBytes = bytes.subarray(0, 128);
  const hexPreview = Array.from(previewBytes)
    .map((b, i) => `${b.toString(16).padStart(2, '0')}${(i + 1) % 16 === 0 ? '\n' : ' '}`)
    .join('')
    .trim();

  // Simple UTF-8 control char heuristic
  let nonPrintable = 0;
  const checkLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < checkLen; i++) {
    const b = bytes[i];
    if (b < 9 || (b > 13 && b < 32)) nonPrintable++;
  }

  return {
    filename: file.name,
    sizeBytes: file.size,
    declaredMime: file.type || 'unspecified',
    detectedExtension: sig.ext,
    detectedMime: sig.mime,
    signatureHex: sig.signatureHex,
    isText: checkLen > 0 && nonPrintable / checkLen < 0.02,
    entropy,
    ...hashes,
    hexPreview,
  };
}

/**
 * Prevents zip-slip path traversal attacks when extracting archives
 */
function sanitizeArchivePath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, '/')
    .replace(/^(\.\.\/)+/, '')
    .replace(/^\/+/, '')
    .split('/')
    .filter(seg => seg && seg !== '.' && seg !== '..')
    .join('/');
}

/**
 * Safely creates a ZIP archive from multiple uploaded files
 */
export async function createZipArchive(files: File[], archiveName = 'zailo_archive.zip'): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  for (const file of files) {
    const cleanName = sanitizeArchivePath(file.name) || 'file.bin';
    zip.file(cleanName, await file.arrayBuffer());
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { blob, filename: archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip` };
}

/**
 * Safely extracts entries from a ZIP archive (enforcing size & path traversal guards)
 */
export async function extractZipArchiveSafe(file: File): Promise<SafeArchiveEntry[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries: SafeArchiveEntry[] = [];
  const MAX_TOTAL_UNCOMPRESSED = 250 * 1024 * 1024;
  let runningSize = 0;

  for (const [rawName, zipObj] of Object.entries(zip.files)) {
    if (zipObj.dir) continue;
    const cleanName = sanitizeArchivePath(rawName);
    if (!cleanName) continue;
    const data = await zipObj.async('uint8array');
    runningSize += data.byteLength;
    if (runningSize > MAX_TOTAL_UNCOMPRESSED) {
      throw new Error('Archive exceeds 250 MB safe browser extraction limit (possible zip bomb).');
    }
    entries.push({ name: cleanName, size: data.byteLength, isDirectory: false, data });
  }
  return entries;
}

/**
 * Safe POSIX USTAR TAR parser + optional GZIP decompression (.tar / .tar.gz / .tgz)
 */
export async function extractTarArchiveSafe(file: File, isGzipped: boolean): Promise<SafeArchiveEntry[]> {
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (isGzipped || (bytes[0] === 0x1f && bytes[1] === 0x8b)) {
    bytes = gunzipSync(bytes);
  }

  const entries: SafeArchiveEntry[] = [];
  const ascii = new TextDecoder('utf-8');
  let offset = 0;

  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    // Check 512 zero bytes EOF block
    if (header.every(b => b === 0)) break;

    const rawName = ascii.decode(header.subarray(0, 100)).replace(/\0.*$/, '');
    const sizeStr = ascii.decode(header.subarray(124, 136)).replace(/\0.*$/, '').trim();
    const typeFlag = header[156];
    const prefix = ascii.decode(header.subarray(345, 500)).replace(/\0.*$/, '');

    const fileSize = parseInt(sizeStr || '0', 8) || 0;
    offset += 512;

    const fullPath = sanitizeArchivePath(prefix ? `${prefix}/${rawName}` : rawName);
    const dataSlice = bytes.subarray(offset, Math.min(offset + fileSize, bytes.length));
    const blocks = Math.ceil(fileSize / 512) * 512;
    offset += blocks;

    // Only regular files ('0' or 0)
    if (fullPath && (typeFlag === 48 || typeFlag === 0) && fileSize >= 0) {
      entries.push({
        name: fullPath,
        size: dataSlice.byteLength,
        isDirectory: false,
        data: new Uint8Array(dataSlice),
      });
    }
  }
  return entries;
}

export function createGzipBlob(data: Uint8Array, filename: string): Blob {
  const gz = gzipSync(data);
  return new Blob([gz as unknown as BlobPart], { type: 'application/gzip' });
}

/**
 * Text / Data formatters & validators (JSON, XML, CSV, Base64)
 */
export function formatAndValidateJson(input: string, indent = 2): { valid: boolean; formatted: string; error?: string } {
  try {
    const parsed = JSON.parse(input);
    return { valid: true, formatted: JSON.stringify(parsed, null, indent) };
  } catch (err: any) {
    return { valid: false, formatted: input, error: err.message || 'Invalid JSON syntax' };
  }
}

export function formatAndValidateXml(input: string): { valid: boolean; formatted: string; error?: string } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(input, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    return { valid: false, formatted: input, error: parserError.textContent || 'Invalid XML syntax' };
  }

  // Clean indentation pretty-printer
  const reg = /(>)(<)(\/*)/g;
  const xml = input.trim().replace(reg, '$1\n$2$3');
  let pad = 0;
  const lines = xml.split('\n').map(node => {
    let indent = 0;
    if (node.match(/.+<\/\w[^>]*>$/)) indent = 0;
    else if (node.match(/^<\/\w/) && pad > 0) pad -= 1;
    else if (node.match(/^<\w[^>]*[^/]>.*$/)) indent = 1;
    const line = '  '.repeat(pad) + node.trim();
    pad += indent;
    return line;
  });
  return { valid: true, formatted: lines.join('\n') };
}

export function formatAndValidateCsv(input: string, delimiter = ','): { valid: boolean; formatted: string; rows: number; cols: number; error?: string } {
  const lines = input.replace(/\r\n/g, '\n').split('\n').filter(l => l.trim().length > 0);
  if (lines.length === 0) return { valid: false, formatted: '', rows: 0, cols: 0, error: 'Empty CSV input' };

  const parseRow = (line: string): string[] => {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const parsedRows = lines.map(parseRow);
  const maxCols = Math.max(...parsedRows.map(r => r.length));
  const padded = parsedRows.map(r => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy.map(cell => (cell.includes(delimiter) || cell.includes('"') ? `"${cell.replace(/"/g, '""')}"` : cell)).join(delimiter);
  });

  return { valid: true, formatted: padded.join('\n'), rows: parsedRows.length, cols: maxCols };
}

export function batchRenameFiles(
  files: File[],
  pattern: { prefix?: string; suffix?: string; replaceFrom?: string; replaceTo?: string; startIndex?: number }
): Array<{ originalName: string; newName: string; file: File }> {
  const start = pattern.startIndex ?? 1;
  return files.map((file, idx) => {
    const dotIdx = file.name.lastIndexOf('.');
    const base = dotIdx > 0 ? file.name.slice(0, dotIdx) : file.name;
    const ext = dotIdx > 0 ? file.name.slice(dotIdx) : '';

    let cleanBase = base;
    if (pattern.replaceFrom) {
      cleanBase = cleanBase.split(pattern.replaceFrom).join(pattern.replaceTo || '');
    }
    const newBase = `${pattern.prefix || ''}${cleanBase}${pattern.suffix ? `${pattern.suffix}_${start + idx}` : `_${start + idx}`}`;
    return {
      originalName: file.name,
      newName: `${newBase}${ext}`,
      file: new File([file], `${newBase}${ext}`, { type: file.type }),
    };
  });
}

export async function findDuplicateFiles(files: File[]): Promise<{
  totalFiles: number;
  duplicateGroups: Array<{ sha256: string; sizeBytes: number; filenames: string[] }>;
}> {
  const map = new Map<string, { sizeBytes: number; filenames: string[] }>();
  for (const file of files) {
    const buf = await file.arrayBuffer();
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    const existing = map.get(hex);
    if (existing) existing.filenames.push(file.name);
    else map.set(hex, { sizeBytes: file.size, filenames: [file.name] });
  }

  const duplicateGroups: Array<{ sha256: string; sizeBytes: number; filenames: string[] }> = [];
  for (const [sha256, entry] of map.entries()) {
    if (entry.filenames.length > 1) {
      duplicateGroups.push({ sha256, ...entry });
    }
  }
  return { totalFiles: files.length, duplicateGroups };
}

export interface PrivacyScanFinding {
  severity: 'high' | 'medium' | 'low';
  category: string;
  detail: string;
}

export interface FilePrivacyReport {
  filename: string;
  detectedType: string;
  riskLevel: 'High' | 'Medium' | 'Low';
  findings: PrivacyScanFinding[];
  recommendedToolId?: string;
}

/**
 * Inspects real file headers/metadata across Images (EXIF/GPS), PDFs (Author/Producer/Encryption/JS),
 * Archives (ZIP filenames), and Plaintext (emails/tokens) to report concrete privacy exposure risks.
 */
export async function scanFilePrivacyRisks(file: File): Promise<FilePrivacyReport> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sig = detectFileSignature(bytes);
  const findings: PrivacyScanFinding[] = [];
  let recommendedToolId: string | undefined;

  if (sig.ext === 'jpg' || sig.ext === 'png' || sig.ext === 'webp') {
    const { parseImageMetadata } = await import('../../utils/exif');
    const meta = await parseImageMetadata(file);
    if (meta.gps?.latitude !== undefined && meta.gps?.longitude !== undefined) {
      findings.push({
        severity: 'high',
        category: 'Embedded GPS Coordinates',
        detail: `Exact location exposed (${meta.gps.latitude.toFixed(5)}, ${meta.gps.longitude.toFixed(5)}).`,
      });
      recommendedToolId = 'remove-image-gps';
    }
    if (meta.camera?.make || meta.camera?.model) {
      findings.push({
        severity: 'medium',
        category: 'Camera Hardware Fingerprint',
        detail: `Device tags present: ${[meta.camera.make, meta.camera.model].filter(Boolean).join(' ')}.`,
      });
      recommendedToolId = recommendedToolId || 'remove-image-metadata';
    }
    if (meta.author || meta.copyright || meta.software || meta.dateCreated) {
      findings.push({
        severity: 'low',
        category: 'Author / Software / Timestamp Metadata',
        detail: [meta.author && `Author: ${meta.author}`, meta.software && `Software: ${meta.software}`, meta.dateCreated && `Date: ${meta.dateCreated}`].filter(Boolean).join(' | '),
      });
      recommendedToolId = recommendedToolId || 'remove-image-metadata';
    }
  } else if (sig.ext === 'pdf') {
    const { inspectPdfInfo } = await import('../pdf/pdfEngine');
    const pdfInfo = await inspectPdfInfo(file);
    if (pdfInfo.author || pdfInfo.creator || pdfInfo.producer) {
      findings.push({
        severity: 'medium',
        category: 'PDF Author & Producer Tags',
        detail: [pdfInfo.author && `Author: ${pdfInfo.author}`, pdfInfo.creator && `Creator: ${pdfInfo.creator}`, pdfInfo.producer && `Producer: ${pdfInfo.producer}`].filter(Boolean).join(' | '),
      });
      recommendedToolId = 'clean-pdf-objects';
    }
    if (!pdfInfo.isEncrypted) {
      findings.push({
        severity: 'low',
        category: 'Unencrypted PDF',
        detail: 'PDF is not password-protected or restricted.',
      });
      recommendedToolId = recommendedToolId || 'protect-pdf';
    }
    const rawStr = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 300000)));
    if (/\/JavaScript\b|\/JS\b/i.test(rawStr)) {
      findings.push({
        severity: 'high',
        category: 'Embedded PDF Action Script',
        detail: 'Contains /JS or /JavaScript dictionary entry.',
      });
    }
  } else if (sig.ext === 'zip') {
    const entries = await extractZipArchiveSafe(file).catch(() => []);
    const hidden = entries.filter(e => e.name.split('/').some(s => s.startsWith('.') || s === '__MACOSX'));
    if (hidden.length > 0) {
      findings.push({
        severity: 'low',
        category: 'Hidden OS Metadata Entries',
        detail: `Found ${hidden.length} hidden/macOS metadata file(s) inside ZIP (${hidden[0].name}).`,
      });
    }
  } else if (sig.ext === 'bin') {
    const textSample = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 65536));
    const emails = textSample.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    if (emails && emails.length > 0) {
      findings.push({
        severity: 'medium',
        category: 'Plaintext Email Addresses',
        detail: `Detected ${new Set(emails).size} unique email string(s) inside text payload.`,
      });
    }
  }

  const riskLevel: FilePrivacyReport['riskLevel'] = findings.some(f => f.severity === 'high')
    ? 'High'
    : findings.some(f => f.severity === 'medium')
    ? 'Medium'
    : 'Low';

  if (findings.length === 0) {
    findings.push({
      severity: 'low',
      category: 'Clean Surface Scan',
      detail: 'No obvious GPS coordinates, embedded author tags, or high-risk metadata markers detected.',
    });
  }

  return {
    filename: file.name,
    detectedType: sig.label,
    riskLevel,
    findings,
    recommendedToolId,
  };
}
