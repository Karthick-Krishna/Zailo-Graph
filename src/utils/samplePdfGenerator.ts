import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Generates a genuine valid multi-section PDF with bordered header boxes, section divider lines,
 * and a bordered shaded table so users can test PDF-to-Word visual fidelity ("Try Demo").
 */
export async function createDemoSamplePdfFile(): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Header Banner Box with border and subtle blue fill
  page.drawRectangle({
    x: 42,
    y: 722,
    width: 511,
    height: 76,
    color: rgb(0.94, 0.96, 1.0),
    borderColor: rgb(0.15, 0.39, 0.92),
    borderWidth: 1.5,
  });

  page.drawText('ZAILO GRAPH QUARTERLY SUMMARY REPORT', {
    x: 56,
    y: 770,
    size: 16,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  page.drawText('Prepared by Coralgenz Global  |  Sample Document for PDF to Word Conversion', {
    x: 56,
    y: 744,
    size: 10.5,
    font: regular,
    color: rgb(0.28, 0.35, 0.45),
  });

  let y = 690;
  page.drawText('PROJECT OVERVIEW', {
    x: 42,
    y,
    size: 13,
    font: bold,
    color: rgb(0.11, 0.25, 0.65),
  });
  page.drawLine({
    start: { x: 42, y: y - 6 },
    end: { x: 553, y: y - 6 },
    thickness: 1,
    color: rgb(0.8, 0.84, 0.9),
  });
  y -= 26;

  const paragraphs = [
    'Zailo Graph enables fast browser-based document, image, audio, video, and metadata',
    'workflows without uploading sensitive client files to external storage servers.',
    'Below is a bordered summary table extracted cleanly into editable Word rows and cells.',
  ];
  for (const line of paragraphs) {
    page.drawText(line, { x: 42, y, size: 11, font: regular, color: rgb(0.15, 0.2, 0.27) });
    y -= 17;
  }
  y -= 16;

  page.drawText('DELIVERABLE BREAKDOWN', {
    x: 42,
    y,
    size: 13,
    font: bold,
    color: rgb(0.11, 0.25, 0.65),
  });
  y -= 16;

  const rows: Array<[string, string, string]> = [
    ['Workflow Module', 'Output Format', 'Status'],
    ['PDF to Word Converter', 'Editable DOCX', 'Verified'],
    ['Document Studio', 'PDF / DOCX / ODT', 'Ready'],
    ['Images to PDF', 'PDF', 'Active'],
    ['Media & EXIF Tools', 'MP4 / MP3 / JPG', 'Active'],
  ];

  const colXs = [42, 242, 422, 553];
  const rowH = 26;
  const tableTop = y;
  const tableBottom = tableTop - rows.length * rowH;

  for (let idx = 0; idx < rows.length; idx++) {
    const rowTop = tableTop - idx * rowH;
    const rowBot = rowTop - rowH;
    const isHeader = idx === 0;
    const rowBg = isHeader ? rgb(0.92, 0.95, 0.99) : idx % 2 === 1 ? rgb(1, 1, 1) : rgb(0.97, 0.98, 0.99);

    page.drawRectangle({
      x: colXs[0],
      y: rowBot,
      width: colXs[3] - colXs[0],
      height: rowH,
      color: rowBg,
      borderColor: rgb(0.75, 0.8, 0.88),
      borderWidth: 0.9,
    });

    const [col1, col2, col3] = rows[idx];
    const rowFont = isHeader ? bold : regular;
    const rowColor = isHeader ? rgb(0.06, 0.09, 0.16) : rgb(0.2, 0.25, 0.33);
    const baselineY = rowBot + 9;
    page.drawText(col1, { x: colXs[0] + 10, y: baselineY, size: 10.5, font: rowFont, color: rowColor });
    page.drawText(col2, { x: colXs[1] + 10, y: baselineY, size: 10.5, font: rowFont, color: rowColor });
    page.drawText(col3, { x: colXs[2] + 10, y: baselineY, size: 10.5, font: rowFont, color: rowColor });
  }

  // Draw vertical table grid dividers
  for (let c = 1; c <= 2; c++) {
    page.drawLine({
      start: { x: colXs[c], y: tableTop },
      end: { x: colXs[c], y: tableBottom },
      thickness: 0.9,
      color: rgb(0.75, 0.8, 0.88),
    });
  }

  const bytes = await pdfDoc.save();
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([ab], 'ZailoGraph_Sample_Report.pdf', { type: 'application/pdf' });
}
