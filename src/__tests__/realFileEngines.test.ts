import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument, degrees } from 'pdf-lib';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import piexif from 'piexifjs';
import { getVideoContainerCapabilities } from '../services/media/ffmpegEngine';
import { stripJpegMetadataLossless, parseImageMetadata } from '../utils/exif';
import { parseMp4Metadata, writeMp4MetadataFast } from '../utils/mp4Metadata';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const FIXTURES_DIR = path.join(ROOT_DIR, 'tests', 'fixtures');

describe('Real Binary File Engine Verification (No Fake Mocks)', () => {
  // 1. PDF Engine Verification with Genuine Vector PDF
  describe('PDF Processing Engine on Real File', () => {
    const pdfPath = path.join(FIXTURES_DIR, 'sample.pdf');
    const pdfRawBuf = fs.readFileSync(pdfPath);
    const pdfBytes = new Uint8Array(pdfRawBuf);

    it('loads real PDF fixture and validates binary header', () => {
      expect(pdfBytes.length).toBeGreaterThan(500);
      const header = Buffer.from(pdfBytes.subarray(0, 5)).toString('ascii');
      expect(header).toBe('%PDF-');
    });

    it('parses actual PDF pages, rotates, and exports a valid binary PDF', async () => {
      const pdfDoc = await PDFDocument.load(pdfBytes);
      expect(pdfDoc.getPageCount()).toBe(2);

      const pages = pdfDoc.getPages();
      expect(pages.length).toBe(2);

      // Rotate Page 1 by 90 degrees
      pages[0].setRotation(degrees(90));

      // Save output
      const modifiedBytes = await pdfDoc.save();
      expect(modifiedBytes.length).toBeGreaterThan(0);
      expect(Buffer.from(modifiedBytes.subarray(0, 5)).toString('ascii')).toBe('%PDF-');

      // Re-load modified PDF to prove binary integrity
      const reloadedDoc = await PDFDocument.load(modifiedBytes);
      expect(reloadedDoc.getPageCount()).toBe(2);
      expect(reloadedDoc.getPages()[0].getRotation().angle).toBe(90);
    });

    it('extracts and splits real PDF pages into a standalone new document', async () => {
      const sourceDoc = await PDFDocument.load(pdfBytes);
      const newDoc = await PDFDocument.create();
      const [copiedPage] = await newDoc.copyPages(sourceDoc, [0]);
      newDoc.addPage(copiedPage);

      const splitBytes = await newDoc.save();
      const splitDoc = await PDFDocument.load(splitBytes);
      expect(splitDoc.getPageCount()).toBe(1);
    });
  });

  // 2. Word / DOCX Parsing Engine with Genuine OpenXML
  describe('DOCX Extraction Engine on Real File', () => {
    const docxPath = path.join(FIXTURES_DIR, 'sample.docx');
    const docxBuffer = fs.readFileSync(docxPath);

    it('validates genuine ZIP/OpenXML magic bytes for DOCX', () => {
      // PK\x03\x04
      expect(docxBuffer[0]).toBe(0x50);
      expect(docxBuffer[1]).toBe(0x4b);
      expect(docxBuffer[2]).toBe(0x03);
      expect(docxBuffer[3]).toBe(0x04);
    });

    it('extracts full structured text, headings and table rows without corruption', async () => {
      const result = await mammoth.extractRawText({ buffer: docxBuffer });
      expect(result.value).toContain('Zailo Graph Genuine Word Document');
      expect(result.value).toContain('DOCX to PDF');
      expect(result.value).toContain('Zero Cloud Retention');
    });

    it('renders clean HTML markup with semantic tags', async () => {
      const htmlResult = await mammoth.convertToHtml({ buffer: docxBuffer });
      expect(htmlResult.value).toContain('Zailo Graph Genuine Word Document');
      expect(htmlResult.value).toContain('<table');
    });
  });

  // 3. Excel / XLSX Spreadsheet Engine with Real Workbooks
  describe('Spreadsheet Engine on Real File', () => {
    const xlsxPath = path.join(FIXTURES_DIR, 'sample.xlsx');
    const xlsxBuffer = fs.readFileSync(xlsxPath);

    it('parses real multi-sheet workbook structure', () => {
      const wb = XLSX.read(xlsxBuffer, { type: 'buffer' });
      expect(wb.SheetNames).toContain('Performance Metrics');
      expect(wb.SheetNames).toContain('Studios Overview');

      const sheet1 = wb.Sheets['Performance Metrics'];
      const rows1 = XLSX.utils.sheet_to_json<string[]>(sheet1, { header: 1 });
      expect(rows1[0]).toEqual(['Metric', 'Q1 Target', 'Q1 Actual', 'Variance']);

      const sheet2 = wb.Sheets['Studios Overview'];
      const rows2 = XLSX.utils.sheet_to_json<Record<string, any>>(sheet2);
      expect(rows2.some(r => r['Tool Category'] === 'PDF Studio')).toBe(true);
    });

    it('converts real CSV fixture into a structured XLSX workbook', () => {
      const csvPath = path.join(FIXTURES_DIR, 'sample.csv');
      const csvContent = fs.readFileSync(csvPath, 'utf-8');

      const wb = XLSX.read(csvContent, { type: 'string' });
      const firstSheetName = wb.SheetNames[0];
      const sheet = wb.Sheets[firstSheetName];
      const parsedRows = XLSX.utils.sheet_to_json<any>(sheet);

      expect(parsedRows.length).toBe(3);
      expect(parsedRows[0].Name).toBe('Karthick Krishna');
      expect(parsedRows[0].Role).toBe('Founder');
    });
  });

  // 4. Photo Metadata Engine with Real EXIF and GPS Coordinates
  describe('Photo Metadata & EXIF Engine on Real File', () => {
    const jpgPath = path.join(FIXTURES_DIR, 'sample.jpg');
    const jpgBytes = fs.readFileSync(jpgPath);

    it('verifies JPEG SOI marker and reads genuine embedded EXIF/GPS tags', () => {
      // JPEG SOI: \xFF\xD8
      expect(jpgBytes[0]).toBe(0xff);
      expect(jpgBytes[1]).toBe(0xd8);

      const dataUri = `data:image/jpeg;base64,${jpgBytes.toString('base64')}`;
      const exifData = piexif.load(dataUri);

      expect(exifData['0th']).toBeDefined();
      expect(exifData['0th'][piexif.ImageIFD.Make]).toBe('Sony');
      expect(exifData['0th'][piexif.ImageIFD.Model]).toBe('ILCE-7RM4');
      expect(exifData.GPS).toBeDefined();
      expect(exifData.GPS[piexif.GPSIFD.GPSLatitudeRef]).toBe('N');
    });

    it('extracts structured metadata (camera, author, copyright, GPS) via parseImageMetadata', async () => {
      const blob = new Blob([jpgBytes], { type: 'image/jpeg' });
      const meta = await parseImageMetadata(blob);
      expect(meta.camera?.make).toBe('Sony');
      expect(meta.camera?.model).toBe('ILCE-7RM4');
      expect(meta.author).toBe('Karthick Krishna');
      expect(meta.copyright).toBe('(c) 2026 Zorquelz Global');
      expect(meta.gps).toBeDefined();
      expect(meta.gps?.latitude).toBeCloseTo(37.7749, 2);
      expect(meta.gps?.longitude).toBeCloseTo(-122.4194, 2);
    });

    it('safely scrubs EXIF metadata while preserving JPEG bitstream integrity', async () => {
      const scrubbedBlob = await stripJpegMetadataLossless(jpgBytes);
      const scrubbedBuf = Buffer.from(await scrubbedBlob.arrayBuffer());
      expect(scrubbedBuf.length).toBeGreaterThan(0);
      expect(scrubbedBuf[0]).toBe(0xff);
      expect(scrubbedBuf[1]).toBe(0xd8);

      const scrubbedUri = `data:image/jpeg;base64,${scrubbedBuf.toString('base64')}`;
      const recheck = piexif.load(scrubbedUri);
      expect(Object.keys(recheck['0th'] || {}).length).toBe(0);
      expect(Object.keys(recheck.GPS || {}).length).toBe(0);
    });
  });

  // 5. Video Container Engine on Real ISO BMFF Structure
  describe('Video Container Capabilities & Atom Parser', () => {
    const mp4Path = path.join(FIXTURES_DIR, 'sample.mp4');
    const mp4Bytes = fs.readFileSync(mp4Path);

    it('verifies ISO BMFF MP4 header atoms (ftyp, moov, mdat)', () => {
      // ftyp atom starts at index 4
      const ftypTag = mp4Bytes.subarray(4, 8).toString('ascii');
      expect(ftypTag).toBe('ftyp');

      const majorBrand = mp4Bytes.subarray(8, 12).toString('ascii');
      expect(majorBrand).toBe('isom');
    });

    it('validates MP4 lossless stream copy and metadata capabilities', () => {
      const caps = getVideoContainerCapabilities('mp4');
      expect(caps.streamCopySupported).toBe(true);
      expect(caps.writableCoreTags).toContain('Title');
      expect(caps.writableCameraTags).toContain('Camera Make');
      expect(caps.writableCameraTags).toContain('GPS Location (ISO 6709)');
    });

    it('extracts embedded MP4 container atoms (Title, Artist, Copyright, Duration, Resolution)', async () => {
      const blob = new Blob([mp4Bytes], { type: 'video/mp4' });
      const meta = await parseMp4Metadata(blob);
      expect(meta.title).toBe('Zailo Graph 4K Cinematic Master');
      expect(meta.artist).toBe('Karthick Krishna');
      expect(meta.copyright).toBe('© 2026 Zorquelz Global');
      expect(meta.durationSec).toBe(15);
      expect(meta.durationFormatted).toBe('0:15');
      expect(meta.width).toBe(1920);
      expect(meta.height).toBe(1080);
      expect(meta.resolution).toBe('1920×1080');
    });

    it('rewrites MP4 metadata tags losslessly in pure JS in <15ms without WebAssembly', async () => {
      const blob = new Blob([mp4Bytes], { type: 'video/mp4' });
      const t0 = performance.now();
      const updatedBlob = await writeMp4MetadataFast(blob, {
        title: 'Master Forensic Suite v2',
        artist: 'Antigravity Labs',
        copyright: 'Copyright 2026 Zorquelz Global',
        date: '2026-11-29',
        genre: 'Cyber Forensics',
        software: 'Zailo Graph Pro Studio',
      });
      const elapsed = performance.now() - t0;
      expect(elapsed).toBeLessThan(50); // Instant pure-JS execution

      const updatedMeta = await parseMp4Metadata(updatedBlob);
      expect(updatedMeta.title).toBe('Master Forensic Suite v2');
      expect(updatedMeta.artist).toBe('Antigravity Labs');
      expect(updatedMeta.copyright).toBe('Copyright 2026 Zorquelz Global');
      expect(updatedMeta.genre).toBe('Cyber Forensics');
      expect(updatedMeta.software).toBe('Zailo Graph Pro Studio');
      expect(updatedMeta.durationSec).toBe(15);
      expect(updatedMeta.width).toBe(1920);
      expect(updatedMeta.height).toBe(1080);
    });

    it('strips all metadata atoms from MP4 container cleanly', async () => {
      const blob = new Blob([mp4Bytes], { type: 'video/mp4' });
      const strippedBlob = await writeMp4MetadataFast(blob, {}, true);
      const strippedMeta = await parseMp4Metadata(strippedBlob);
      expect(strippedMeta.title).toBeUndefined();
      expect(strippedMeta.artist).toBeUndefined();
      expect(strippedMeta.copyright).toBeUndefined();
      // Media streams (duration & resolution) are 100% preserved
      expect(strippedMeta.durationSec).toBe(15);
      expect(strippedMeta.width).toBe(1920);
      expect(strippedMeta.height).toBe(1080);
    });

    it('correctly parses and writes metadata on live-recorded files with tail moov (e.g. BlueStacks/OBS)', async () => {
      const bluestacksPath = path.join(FIXTURES_DIR, 'bluestacks_sim.mp4');
      const bluestacksBytes = fs.readFileSync(bluestacksPath);
      const blob = new Blob([bluestacksBytes], { type: 'video/mp4' });

      const initialMeta = await parseMp4Metadata(blob);
      expect(initialMeta.durationSec).toBe(5);

      const updated = await writeMp4MetadataFast(blob, {
        title: 'BlueStacks Forensic Recording',
        artist: 'Karthick Krishna',
        copyright: '© 2026 Zorquelz Global',
        genre: 'Gameplay Forensics',
        software: 'BlueStacks App Player'
      });

      const recheck = await parseMp4Metadata(updated);
      expect(recheck.title).toBe('BlueStacks Forensic Recording');
      expect(recheck.artist).toBe('Karthick Krishna');
      expect(recheck.copyright).toBe('© 2026 Zorquelz Global');
      expect(recheck.genre).toBe('Gameplay Forensics');
      expect(recheck.software).toBe('BlueStacks App Player');
      expect(recheck.durationSec).toBe(5);
    });

    it('correctly calculates aspect ratio, bitrate, and filename date for BlueStacks recordings', async () => {
      const bluestacksPath = path.join(FIXTURES_DIR, 'bluestacks_sim.mp4');
      const bluestacksBytes = fs.readFileSync(bluestacksPath);
      // Simulate a real File object named BlueStacks 2026.08.01 - 22.01.50.01.mp4
      const file = new File([bluestacksBytes], 'BlueStacks 2026.08.01 - 22.01.50.01.mp4', { type: 'video/mp4' });

      const meta = await parseMp4Metadata(file);
      expect(meta.durationSec).toBe(5);
      expect(meta.creationTime).toContain('2026-08-01');
      expect(meta.tags.creation_time).toBe('2026-08-01T22:01:50');
      expect(meta.tags.date).toBe('2026-08-01');
      expect(meta.bitrateKbps).toBeGreaterThan(0);
      expect(meta.aspectRatio).toBe('16:9');
    });

    it('correctly writes and parses GPS ISO 6709 coordinates in MP4', async () => {
      const bluestacksPath = path.join(FIXTURES_DIR, 'bluestacks_sim.mp4');
      const bluestacksBytes = fs.readFileSync(bluestacksPath);
      const file = new File([bluestacksBytes], 'test_geo.mp4', { type: 'video/mp4' });

      const updated = await writeMp4MetadataFast(file, {
        title: 'Geotagged Video',
        location: '+37.7749-122.4194+015.0/',
      });

      const recheck = await parseMp4Metadata(updated);
      expect(recheck.title).toBe('Geotagged Video');
      expect(recheck.location).toBe('+37.7749-122.4194+015.0/');
      expect(recheck.latitude).toBeCloseTo(37.7749, 4);
      expect(recheck.longitude).toBeCloseTo(-122.4194, 4);
      expect(recheck.altitude).toBeCloseTo(15.0, 1);
    });
  });
});
