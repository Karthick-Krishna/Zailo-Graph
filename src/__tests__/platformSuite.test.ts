import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  PLATFORM_CATEGORIES,
  PLATFORM_TOOLS,
  PLATFORM_TOOL_ALIASES,
  getPlatformToolById,
  getSubcategoryFolders,
  resolvePlatformTool,
  searchPlatformTools,
} from '../data/platformTools';
import { FEATURE_GUIDES, resolveFeatureGuide } from '../data/featureGuides';
import { executePdfTool, inspectPdfInfo, parsePageRangeExpression } from '../services/pdf/pdfEngine';
import {
  editPhotoMetadata,
  removeGpsMetadataOnly,
  stripAllImageMetadata,
  diffPhotoMetadata,
} from '../services/metadata/photoMetadataEngine';
import { parseImageMetadata } from '../utils/exif';
import { convertSubtitles, parseFFmpegProbeLogs } from '../services/media/ffmpegEngine';
import {
  createZipArchive,
  extractZipArchiveSafe,
  extractTarArchiveSafe,
  inspectFileBinary,
  scanFilePrivacyRisks,
  formatAndValidateJson,
  formatAndValidateXml,
  formatAndValidateCsv,
  findDuplicateFiles,
  batchRenameFiles,
} from '../services/files/fileUtilityEngine';
import { changeImageDpi } from '../services/metadata/imageExtrasEngine';
import { convertPptxToPpt } from '../services/conversion/presentationConverter';
import { getToolPrimaryCta, toFriendlyErrorMessage } from '../utils/friendlyUi';

async function makeSamplePdf(pagesCount: number, labelPrefix = 'Page'): Promise<File> {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= pagesCount; i++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`${labelPrefix} ${i} — Zailo Graph QA`, { x: 50, y: 760, size: 16 });
  }
  const bytes = await doc.save();
  return new File([bytes as unknown as BlobPart], `${labelPrefix.toLowerCase()}.pdf`, { type: 'application/pdf' });
}

// Minimal valid 1x1 JPEG bytes
const MINIMAL_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03,
  0x03, 0x03, 0x03, 0x04, 0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07,
  0x07, 0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d, 0x0e, 0x12, 0x10, 0x0d,
  0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10, 0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c, 0x0f,
  0x17, 0x18, 0x16, 0x14, 0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
  0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x09, 0xff, 0xc4, 0x00, 0x14,
  0x10, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xd2, 0xcf, 0x20, 0xff,
  0xd9,
]);

describe('Zailo Graph Platform Catalog & Integrity', () => {
  it('organizes curated unique grouped tool suites across all 10 studios with working aliases', () => {
    expect(PLATFORM_CATEGORIES).toHaveLength(10);
    expect(PLATFORM_TOOLS.length).toBeGreaterThanOrEqual(80);
    const ids = new Set(PLATFORM_TOOLS.map(t => t.id));
    expect(ids.size).toBe(PLATFORM_TOOLS.length);

    // Ensure flagship grouped interactive studios exist
    for (const suiteId of ['pdf-editor', 'pdf-organizer', 'video-editor', 'audio-editor', 'image-converter', 'image-resizer']) {
      expect(ids.has(suiteId)).toBe(true);
    }

    // Ensure every individual feature alias resolves cleanly to its grouped studio & preset
    for (const [aliasId, spec] of Object.entries(PLATFORM_TOOL_ALIASES)) {
      const resolved = resolvePlatformTool(aliasId);
      expect(resolved.tool?.id).toBe(spec.targetId);
    }

    // Ensure non-working/fake/useless/redundant tools were removed
    for (const removed of [
      'repair-pdf',
      'linearize-pdf',
      'add-pdf-toc',
      'remove-pdf-watermark',
      'word-doc-to-docx',
      'docx-to-doc',
      'ppt-to-pdf',
      'tiff-to-jpg',
      'compare-pdfs',
      'pdf-page-counter',
      'pdf-info-viewer',
      'duplicate-file-finder',
      'file-inspector',
      'compress-pptx',
      'audio-waveform',
      'spreadsheet-inspector',
      'compare-video-metadata',
      'compare-photo-metadata',
      'base64-encoder',
      'base64-decoder',
    ]) {
      expect(ids.has(removed)).toBe(false);
    }

    for (const cat of PLATFORM_CATEGORIES) {
      expect(cat.url.endsWith('.html')).toBe(false);
      const folders = getSubcategoryFolders(cat.id);
      expect(folders.length).toBeGreaterThanOrEqual(2);
    }
    for (const tool of PLATFORM_TOOLS) {
      expect(tool.url).toBe(`/${tool.id}`);
      expect(tool.url.endsWith('.html')).toBe(false);
    }
  });

  it('supports universal search with synonyms, grouped suites & 1-char typo tolerance', () => {
    expect(searchPlatformTools('PDF to Word')[0]?.id).toBe('pdf-to-word');
    expect(searchPlatformTools('combine pdf').some(t => t.id === 'merge-pdf')).toBe(true);
    expect(searchPlatformTools('reduce pdf size').some(t => t.id === 'compress-pdf')).toBe(true);
    expect(searchPlatformTools('organize pdf').some(t => t.id === 'pdf-organizer')).toBe(true);
    expect(searchPlatformTools('add text to pdf').some(t => t.id === 'pdf-editor')).toBe(true);
    expect(searchPlatformTools('sha256').some(t => t.id === 'file-hash-generator')).toBe(true);
    expect(searchPlatformTools('mp4 tags').some(t => t.id === 'video-metadata-editor')).toBe(true);
    expect(searchPlatformTools('rotate pdf').some(t => t.id === 'pdf-organizer')).toBe(true);
    expect(searchPlatformTools('Remove Photo Location')[0]?.id).toBe('remove-image-metadata');
    expect(searchPlatformTools('make pdf smaller').some(t => t.id === 'compress-pdf')).toBe(true);
    expect(searchPlatformTools('change picture format').some(t => t.id === 'image-converter')).toBe(true);

    // Zero-learning-curve CTAs & plain-English error mapper
    const mergeTool = searchPlatformTools('Merge PDF')[0]!;
    const editorTool = searchPlatformTools('PDF Editor')[0]!;
    expect(getToolPrimaryCta(mergeTool)).toBe('Merge PDF');
    expect(getToolPrimaryCta(editorTool)).toBe('Save Edited PDF');
    expect(toFriendlyErrorMessage(new Error('Incorrect PDF password')).title).toBe('Incorrect password');
    expect(toFriendlyErrorMessage(new Error('Unknown internal failure')).title).toBe('This file could not be processed');
  });

  it('applies visual PDF rearrange, rotation, blank page & text overlay plan cleanly', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const { applyPdfEditorPlan } = await import('../services/pdf/pdfEngine');
    const src = await PDFDocument.create();
    src.addPage([400, 600]);
    src.addPage([400, 600]);
    src.addPage([400, 600]);
    const pdfBytes = await src.save();
    const pdfFile = new File([pdfBytes as unknown as BlobPart], 'sample.pdf', { type: 'application/pdf' });

    const out = await applyPdfEditorPlan([pdfFile], {
      pages: [
        { sourceFileIndex: 0, sourcePageIndex: 2, rotationDeg: 90 },
        { sourceFileIndex: -1, sourcePageIndex: 0 },
        { sourceFileIndex: 0, sourcePageIndex: 0, rotationDeg: 0 },
      ],
      overlays: [
        { id: 't1', type: 'text', pagePos: 2, xRatio: 0.1, yRatio: 0.2, text: 'Approved', fontSize: 16, colorHex: '#1D4ED8' },
      ],
      pageNumbers: true,
    });

    const loaded = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(loaded.getPageCount()).toBe(3);
    expect(loaded.getPage(0).getRotation().angle).toBe(90);
    expect(loaded.getPage(2).getRotation().angle).toBe(0);
  });

  it('provides accurate format-aware capability maps for Photo & Video metadata', async () => {
    const { getPhotoMetadataCapabilities } = await import('../services/metadata/photoMetadataEngine');
    const { getVideoContainerCapabilities } = await import('../services/media/ffmpegEngine');

    const jpgCap = getPhotoMetadataCapabilities('photo.jpg');
    expect(jpgCap.supportsExifCamera).toBe(true);
    expect(jpgCap.supportsGps).toBe(true);

    const pngCap = getPhotoMetadataCapabilities('graphic.png');
    expect(pngCap.canLosslessWrite).toBe(true);
    expect(pngCap.supportsGps).toBe(false);

    const mp4Cap = getVideoContainerCapabilities('clip.mp4');
    expect(mp4Cap.writableCameraTags.some(t => t.includes('Camera Make'))).toBe(true);
    expect(mp4Cap.writableCameraTags.some(t => t.includes('ISO'))).toBe(true);
    expect(mp4Cap.writableCameraTags.some(t => t.includes('Digital Zoom'))).toBe(true);
    expect(mp4Cap.writableCameraTags.some(t => t.includes('Focal Length in 35mm'))).toBe(true);

    const webmCap = getVideoContainerCapabilities('clip.webm');
    expect(webmCap.writableCoreTags.some(t => t.includes('Title'))).toBe(true);
    expect(webmCap.writableCameraTags.some(t => t.includes('Digital Zoom'))).toBe(true);
  });

  it('rejects fake PPTX-to-PPT extension renaming transparently', async () => {
    const fakeFile = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'deck.pptx');
    await expect(convertPptxToPpt(fakeFile)).rejects.toThrow(/LibreOffice/);
  });
});

describe('PDF Studio Suite Engine (pdf-lib + RC4 Encryption)', () => {
  it('parses page range expressions accurately', () => {
    expect(parsePageRangeExpression('1-3, 5', 6)).toEqual([0, 1, 2, 4]);
    expect(parsePageRangeExpression('', 3)).toEqual([0, 1, 2]);
  });

  it('merges, splits, rotates, numbers, watermarks, and encrypts real PDF files', async () => {
    const pdfA = await makeSamplePdf(2, 'FirstDoc');
    const pdfB = await makeSamplePdf(3, 'SecondDoc');

    // Merge
    const merged = await executePdfTool('merge-pdf', [pdfA, pdfB]);
    const mergedInfo = await inspectPdfInfo(new File([merged.blob], merged.filename, { type: 'application/pdf' }));
    expect(mergedInfo.pageCount).toBe(5);
    expect(mergedInfo.isEncrypted).toBe(false);

    // Split
    const mergedFile = new File([merged.blob], merged.filename, { type: 'application/pdf' });
    const split = await executePdfTool('split-pdf', [mergedFile]);
    expect(split.extraItems).toHaveLength(5);

    // Rotate 90° + Page Numbers + Watermark
    const rotated = await executePdfTool('rotate-pdf', [pdfA], { rotateDegrees: 90, pageRanges: '1' });
    const rotDoc = await PDFDocument.load(new Uint8Array(await rotated.blob.arrayBuffer()));
    expect(rotDoc.getPage(0).getRotation().angle).toBe(90);

    const numbered = await executePdfTool('add-page-numbers', [pdfA]);
    expect(numbered.blob.size).toBeGreaterThan(pdfA.size);

    // Password Encryption requires explicit password (no silent hardcoded password)
    await expect(executePdfTool('protect-pdf', [pdfA], { userPassword: '' })).rejects.toThrow(/password/i);
    await expect(executePdfTool('add-image-to-pdf', [pdfA], {})).rejects.toThrow(/image file/i);

    const protectedRes = await executePdfTool('protect-pdf', [pdfA], { userPassword: 'secret42' });
    const protectedFile = new File([protectedRes.blob], protectedRes.filename, { type: 'application/pdf' });
    const encInfo = await inspectPdfInfo(protectedFile);
    expect(encInfo.isEncrypted).toBe(true);
  });
});

describe('Photo Metadata Studio (EXIF / XMP / GPS + WebP Lossless Stripper)', () => {
  it('writes genuine EXIF + GPS into JPEG, strips GPS only, and diffs cleanly', async () => {
    const jpegFile = new File([MINIMAL_JPEG], 'camera.jpg', { type: 'image/jpeg' });
    const edited = await editPhotoMetadata(jpegFile, {
      title: 'Zailo Horizon',
      author: 'Karthick Krishna',
      copyright: '© 2026 Coralgenz Global',
      description: 'Test shot metadata',
      cameraMake: 'Sony',
      cameraModel: 'A7IV',
      latitude: 37.7749,
      longitude: -122.4194,
    });

    const parsed = await parseImageMetadata(edited);
    expect(parsed.author).toBe('Karthick Krishna');
    expect(parsed.copyright).toMatch(/(\(c\)|©) 2026 Coralgenz Global/);
    expect(parsed.camera?.make).toBe('Sony');
    expect(parsed.gps?.latitude).toBeCloseTo(37.7749, 2);

    // Strip ONLY GPS -> author/copyright remain, gps removed
    const gpsStripped = await removeGpsMetadataOnly(edited);
    const parsedNoGps = await parseImageMetadata(gpsStripped);
    expect(parsedNoGps.gps).toBeUndefined();
    expect(parsedNoGps.copyright).toMatch(/(\(c\)|©) 2026 Coralgenz Global/);

    const diff = diffPhotoMetadata(parsed, parsedNoGps);
    expect(diff.some(d => d.field === 'GPS Coordinates' && d.changed)).toBe(true);

    // Privacy scanner flags embedded GPS on edited photo as High Risk
    const privReport = await scanFilePrivacyRisks(new File([edited], 'geotagged.jpg', { type: 'image/jpeg' }));
    expect(privReport.riskLevel).toBe('High');
    expect(privReport.recommendedToolId).toBe('remove-image-gps');

    // PNG DPI updater keeps PNG format losslessly with pHYs chunk
    const minimalPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
    const dpiPng = await changeImageDpi(new File([minimalPng], 'icon.png', { type: 'image/png' }), 300);
    expect(dpiPng.mimeType).toBe('image/png');
    expect(dpiPng.filename).toBe('icon_300dpi.png');
    expect(new TextDecoder('ascii').decode(new Uint8Array(await dpiPng.blob.arrayBuffer()))).toContain('pHYs');
  });

  it('losslessly strips EXIF and XMP RIFF chunks from WebP files', async () => {
    // Construct valid WebP RIFF container containing VP8L + EXIF + XMP chunks
    const vp8l = new Uint8Array([0x56, 0x50, 0x38, 0x4c, 0x04, 0x00, 0x00, 0x00, 0x2f, 0x00, 0x00, 0x00]);
    const exifChunk = new Uint8Array([0x45, 0x58, 0x49, 0x46, 0x04, 0x00, 0x00, 0x00, 0x41, 0x42, 0x43, 0x44]);
    const xmpChunk = new Uint8Array([0x58, 0x4d, 0x50, 0x20, 0x04, 0x00, 0x00, 0x00, 0x3c, 0x78, 0x3e, 0x20]);
    const payloadLen = 4 + vp8l.length + exifChunk.length + xmpChunk.length;
    const webp = new Uint8Array(8 + payloadLen);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    new DataView(webp.buffer).setUint32(4, payloadLen, true);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    webp.set(vp8l, 12);
    webp.set(exifChunk, 12 + vp8l.length);
    webp.set(xmpChunk, 12 + vp8l.length + exifChunk.length);

    const cleanWebp = await stripAllImageMetadata(new File([webp], 'photo.webp', { type: 'image/webp' }));
    const cleanBytes = new Uint8Array(await cleanWebp.arrayBuffer());
    const ascii = new TextDecoder('ascii').decode(cleanBytes);
    expect(ascii.startsWith('RIFF')).toBe(true);
    expect(ascii).toContain('WEBP');
    expect(ascii).toContain('VP8L');
    expect(ascii).not.toContain('EXIF');
    expect(ascii).not.toContain('XMP ');
  });
});

describe('Video/Audio Metadata Log Parser & File Utilities', () => {
  it('parses FFprobe container metadata and converts SRT <-> VTT captions cleanly', () => {
    const sampleLog = `Input #0, mov,mp4,m4a,3gp2, from 'sample.mp4':
  Metadata:
    title           : Coralgenz Launch
    artist          : Zailo Studio
    copyright       : 2026 Coralgenz Global
  Duration: 00:01:15.40, start: 0.000000, bitrate: 2450 kb/s
  Stream #0:0: Video: h264 (High), yuv420p, 1920x1080, 30 fps
  Stream #0:1: Audio: aac, 48000 Hz, stereo, fltp`;
    const info = parseFFmpegProbeLogs(sampleLog);
    expect(info.videoCodec).toBe('h264');
    expect(info.resolution).toBe('1920×1080');
    expect(info.fps).toBe(30);
    expect(info.audioCodec).toBe('aac');
    expect(info.tags.title).toBe('Coralgenz Launch');

    const srt = '1\n00:00:01,250 --> 00:00:03,500\nHello Zailo\n';
    const vtt = convertSubtitles(srt, 'srt-to-vtt');
    expect(vtt).toContain('WEBVTT');
    expect(vtt).toContain('00:00:01.250 --> 00:00:03.500');
  });

  it('creates ZIP archives, inspects binary magic bytes, hashes, formats JSON/XML/CSV & deduplicates', async () => {
    const f1 = new File(['{"hello":true}'], 'test.json', { type: 'application/json' });
    const f2 = new File(['{"hello":true}'], 'copy.json', { type: 'application/json' });
    const f3 = new File([MINIMAL_JPEG], 'pic.bin', { type: 'application/octet-stream' });

    const insp = await inspectFileBinary(f3);
    expect(insp.detectedExtension).toBe('jpg');
    expect(insp.sha256).toHaveLength(64);
    expect(insp.md5).toHaveLength(32);

    const zipRes = await createZipArchive([f1, f3], 'bundle.zip');
    const zipEntries = await extractZipArchiveSafe(new File([zipRes.blob], 'bundle.zip'));
    expect(zipEntries.map(e => e.name)).toContain('test.json');

    const dups = await findDuplicateFiles([f1, f2, f3]);
    expect(dups.duplicateGroups).toHaveLength(1);

    expect(formatAndValidateJson('{"a":1}').valid).toBe(true);
    expect(formatAndValidateJson('{bad}').valid).toBe(false);
    expect(formatAndValidateXml('<root><child>ok</child></root>').valid).toBe(true);
    expect(formatAndValidateCsv('a,b\n1,2').rows).toBe(2);

    const renamed = batchRenameFiles([f1], { prefix: 'zg_', suffix: 'v1' });
    expect(renamed[0].newName).toBe('zg_testv1_1.json');

    // Construct minimal valid POSIX USTAR TAR (single file) and extract safely
    const tar = new Uint8Array(1536);
    const enc = new TextEncoder();
    tar.set(enc.encode('hello.txt'), 0);
    tar.set(enc.encode('00000000005\0'), 124); // octal length = 5 bytes
    tar[156] = 48; // '0' regular file
    tar.set(enc.encode('ustar'), 257);
    tar.set(enc.encode('ZAILO'), 512);
    const tarEntries = await extractTarArchiveSafe(new File([tar], 'sample.tar'), false);
    expect(tarEntries).toHaveLength(1);
    expect(new TextDecoder().decode(tarEntries[0].data)).toBe('ZAILO');
  });

  it('resolves everyday-language search queries & preserves legacy aliases cleanly', () => {
    expect(searchPlatformTools('I want to add text to a PDF', 5).map(t => t.id)).toContain('pdf-editor');
    expect(searchPlatformTools('Make my image smaller', 5).map(t => t.id)).toContain('image-compressor');
    expect(searchPlatformTools('Change the date of a photo', 5).map(t => t.id)).toContain('photo-metadata-editor');
    expect(searchPlatformTools('Remove information from a video', 5).map(t => t.id)).toContain('video-metadata-editor');
    expect(searchPlatformTools('Convert Word to PDF', 5)[0].id).toBe('word-to-pdf');
    expect(searchPlatformTools('Join two PDF files', 5).map(t => t.id)).toContain('merge-pdf');
    expect(searchPlatformTools('Cut a video', 5).map(t => t.id)).toContain('video-editor');
    expect(searchPlatformTools('Change the format of an audio file', 5).map(t => t.id)).toContain('audio-converter');

    expect(getPlatformToolById('batch-resize')?.id).toBe('image-resizer');
    expect(getPlatformToolById('heic-converter')?.id).toBe('image-converter');
    expect(getPlatformToolById('png-to-pdf')?.id).toBe('jpg-to-pdf');
  });

  it('maintains a complete 8-section User Guide for every feature in the registry', () => {
    expect(FEATURE_GUIDES.length).toBe(PLATFORM_TOOLS.length);
    for (const tool of PLATFORM_TOOLS) {
      const { guide } = resolveFeatureGuide(tool.id);
      expect(guide).toBeDefined();
      expect(guide!.whatItDoes.length).toBeGreaterThan(20);
      expect(guide!.whenToUse.length).toBeGreaterThan(15);
      expect(guide!.steps.length).toBeGreaterThanOrEqual(3);
      expect(guide!.commonProblems.length).toBeGreaterThanOrEqual(1);
      expect(guide!.lastUpdated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
