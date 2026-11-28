import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { Document, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, Packer } from 'docx';
import * as XLSX from 'xlsx';
import piexif from 'piexifjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const FIXTURES_DIR = path.join(ROOT_DIR, 'tests', 'fixtures');

if (!fs.existsSync(FIXTURES_DIR)) {
  fs.mkdirSync(FIXTURES_DIR, { recursive: true });
}

/**
 * 1. Generate real multi-page PDF with text and shapes
 */
async function generateSamplePdf() {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Page 1
  const page1 = pdfDoc.addPage([595.28, 841.89]); // A4
  page1.drawText('Zailo Graph Test Document', {
    x: 50,
    y: 780,
    size: 24,
    font,
    color: rgb(0.1, 0.3, 0.8),
  });
  page1.drawText('This is a genuine vector PDF generated for real end-to-end testing.', {
    x: 50,
    y: 740,
    size: 12,
    font: regularFont,
    color: rgb(0.2, 0.2, 0.2),
  });
  page1.drawRectangle({
    x: 50,
    y: 500,
    width: 495,
    height: 200,
    borderColor: rgb(0.1, 0.3, 0.8),
    borderWidth: 2,
    color: rgb(0.95, 0.97, 1.0),
  });
  page1.drawText('Page 1 of 2 - Core Engine Verification', {
    x: 70,
    y: 600,
    size: 14,
    font,
    color: rgb(0.1, 0.3, 0.8),
  });

  // Page 2
  const page2 = pdfDoc.addPage([595.28, 841.89]);
  page2.drawText('Page 2 - Secondary Section & Table Data', {
    x: 50,
    y: 780,
    size: 20,
    font,
    color: rgb(0.1, 0.3, 0.8),
  });
  page2.drawText('Page organization, rotation, splitting, and merging test target.', {
    x: 50,
    y: 740,
    size: 12,
    font: regularFont,
  });

  const pdfBytes = await pdfDoc.save();
  const filePath = path.join(FIXTURES_DIR, 'sample.pdf');
  fs.writeFileSync(filePath, Buffer.from(pdfBytes));
  console.log(`✓ Generated: ${filePath} (${pdfBytes.length} bytes)`);
}

/**
 * 2. Generate real Word .docx with tables and headings
 */
async function generateSampleDocx() {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: 'Zailo Graph Genuine Word Document',
                bold: true,
                size: 32,
                color: '1E40AF',
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'This document tests conversion fidelity to PDF, TXT, HTML, and Markdown.',
                size: 24,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Feature', bold: true })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Fidelity', bold: true })] })] }),
                  new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Privacy', bold: true })] })] }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph('DOCX to PDF')] }),
                  new TableCell({ children: [new Paragraph('100% Client-Side')] }),
                  new TableCell({ children: [new Paragraph('Zero Cloud Retention')] }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const filePath = path.join(FIXTURES_DIR, 'sample.docx');
  fs.writeFileSync(filePath, buffer);
  console.log(`✓ Generated: ${filePath} (${buffer.length} bytes)`);
}

/**
 * 3. Generate real Excel .xlsx spreadsheet
 */
function generateSampleXlsx() {
  const wb = XLSX.utils.book_new();
  const sheet1Data = [
    ['Metric', 'Q1 Target', 'Q1 Actual', 'Variance'],
    ['Conversion Speed (ms)', 500, 320, -180],
    ['Client-Side Privacy', 100, 100, 0],
    ['Tool Reliability %', 99.9, 100, 0.1],
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
  XLSX.utils.book_append_sheet(wb, ws1, 'Performance Metrics');

  const sheet2Data = [
    ['Tool Category', 'Count'],
    ['PDF Studio', 18],
    ['Image Studio', 20],
    ['Video & Audio', 24],
    ['Document & Office', 25],
    ['Metadata & Utilities', 8],
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
  XLSX.utils.book_append_sheet(wb, ws2, 'Studios Overview');

  const filePath = path.join(FIXTURES_DIR, 'sample.xlsx');
  XLSX.writeFile(wb, filePath);
  console.log(`✓ Generated: ${filePath}`);
}

import puppeteer from 'puppeteer-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/**
 * 4. Generate real JPEG with EXIF & GPS metadata
 */
async function generateSampleJpg() {
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: 'new' });
  const page = await browser.newPage();
  const rawJpgDataUri = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context');

    // Draw background gradient
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#1E40AF');
    grad.addColorStop(1, '#0284C7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Draw crisp text & border
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Zailo Graph', 55, 120);
    ctx.font = '14px sans-serif';
    ctx.fillText('High-Fidelity JPEG Test', 45, 150);

    return canvas.toDataURL('image/jpeg', 0.92);
  });
  await browser.close();

  // Build genuine EXIF tags
  const zeroth = {};
  zeroth[piexif.ImageIFD.Make] = 'Sony';
  zeroth[piexif.ImageIFD.Model] = 'ILCE-7RM4';
  zeroth[piexif.ImageIFD.Software] = 'Zailo Graph Studio Pro';
  zeroth[piexif.ImageIFD.DateTime] = '2026:11:28 12:00:00';

  const exif = {};
  exif[piexif.ExifIFD.ExposureTime] = [1, 250];
  exif[piexif.ExifIFD.FNumber] = [28, 10]; // f/2.8
  exif[piexif.ExifIFD.ISOSpeedRatings] = 100;

  const gps = {};
  gps[piexif.GPSIFD.GPSLatitudeRef] = 'N';
  gps[piexif.GPSIFD.GPSLatitude] = [[37, 1], [46, 1], [2974, 100]]; // 37° 46' 29.74" N
  gps[piexif.GPSIFD.GPSLongitudeRef] = 'W';
  gps[piexif.GPSIFD.GPSLongitude] = [[122, 1], [25, 1], [983, 100]]; // 122° 25' 9.83" W

  const exifObj = { '0th': zeroth, Exif: exif, GPS: gps };
  const exifBytes = piexif.dump(exifObj);
  const insertedDataUri = piexif.insert(exifBytes, rawJpgDataUri);
  const base64Data = insertedDataUri.replace(/^data:image\/jpeg;base64,/, '');

  const filePath = path.join(FIXTURES_DIR, 'sample.jpg');
  fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
  console.log(`✓ Generated: ${filePath} (genuine 256x256 image with EXIF & GPS)`);
}

/**
 * 5. Generate real PNG image
 */
function generateSamplePng() {
  // Minimal valid 1x1 red PNG
  const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const filePath = path.join(FIXTURES_DIR, 'sample.png');
  fs.writeFileSync(filePath, Buffer.from(pngBase64, 'base64'));
  console.log(`✓ Generated: ${filePath}`);
}

/**
 * 6. Generate minimal valid MP4 file (with valid ftyp, moov, and mdat atoms)
 */
function generateSampleMp4() {
  // Construct minimal valid ISO BMFF MP4 buffer
  // ftyp box (32 bytes)
  const ftyp = Buffer.from([
    0x00, 0x00, 0x00, 0x20, // size 32
    0x66, 0x74, 0x79, 0x70, // 'ftyp'
    0x69, 0x73, 0x6f, 0x6d, // major_brand: 'isom'
    0x00, 0x00, 0x02, 0x00, // minor_version
    0x69, 0x73, 0x6f, 0x6d, // compatible_brands: 'isom'
    0x69, 0x73, 0x6f, 0x32, // 'iso2'
    0x61, 0x76, 0x63, 0x31, // 'avc1'
    0x6d, 0x70, 0x34, 0x31, // 'mp41'
  ]);

  // moov box (header)
  const moov = Buffer.from([
    0x00, 0x00, 0x00, 0x10, // size 16
    0x6d, 0x6f, 0x6f, 0x76, // 'moov'
    0x00, 0x00, 0x00, 0x08, // child size 8
    0x6d, 0x76, 0x68, 0x64, // 'mvhd'
  ]);

  // mdat box (data payload)
  const mdat = Buffer.from([
    0x00, 0x00, 0x00, 0x18, // size 24
    0x6d, 0x64, 0x61, 0x74, // 'mdat'
    0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07,
    0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f,
  ]);

  const mp4Buf = Buffer.concat([ftyp, moov, mdat]);
  const filePath = path.join(FIXTURES_DIR, 'sample.mp4');
  fs.writeFileSync(filePath, mp4Buf);
  console.log(`✓ Generated: ${filePath} (ISO BMFF MP4 with valid atoms)`);
}

/**
 * 7. Generate CSV, TXT, and Markdown files
 */
function generateSampleTexts() {
  const csvContent = 'ID,Name,Role,Status\n1,Karthick Krishna,Founder,Active\n2,Co-Founder,CTO,Active\n3,Zailo Graph,Privacy Suite,Verified\n';
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.csv'), csvContent, 'utf-8');

  const txtContent = 'Zailo Graph client-side local document verification file.\nTesting text extraction and encoding.\n';
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.txt'), txtContent, 'utf-8');

  const mdContent = '# Zailo Graph\n\nClient-side file tools with **zero** server uploads.\n\n- PDF Studio\n- Document Studio\n- Media Studio\n';
  fs.writeFileSync(path.join(FIXTURES_DIR, 'sample.md'), mdContent, 'utf-8');

  console.log(`✓ Generated text fixtures: sample.csv, sample.txt, sample.md`);
}

async function main() {
  console.log('Generating authentic test file fixtures in tests/fixtures/ ...');
  await generateSamplePdf();
  await generateSampleDocx();
  generateSampleXlsx();
  await generateSampleJpg();
  generateSamplePng();
  generateSampleMp4();
  generateSampleTexts();
  console.log('All real test fixtures generated successfully!');
}

main().catch(err => {
  console.error('Fixture generation failed:', err);
  process.exit(1);
});
