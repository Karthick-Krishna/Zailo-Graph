import { describe, it, expect } from 'vitest';
import {
  CONVERSIONS,
  CONVERSION_CATEGORIES,
  getConversionById,
  getConversionsByCategory,
  findConversionForFile,
  validateFileForConversion
} from '../services/conversion/conversionRegistry';
import {
  convertTxtToPdf,
  convertRtfToDocx,
  convertDocxToRtf,
  convertPdfToWord,
  convertOdtToDocx,
} from '../services/conversion/documentConverter';
import {
  convertHtmlToPdf,
  convertHtmlToDocx,
  convertMarkdownToDocx,
  convertPdfToHtmlOrMd,
  convertPdfToPptx,
} from '../services/conversion/extendedConverters';
import { convertPptxToPdf } from '../services/conversion/presentationConverter';
import { extractPdfStructuredText } from '../services/pdf/pdfEngine';
import { createDemoSamplePdfFile } from '../utils/samplePdfGenerator';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  convertCsvToXlsx,
  convertXlsxToCsv,
  convertXlsxToPdf,
  convertXlsToXlsx,
  convertXlsxToXls,
  convertCsvToXls,
  convertXlsToPdf,
} from '../services/conversion/spreadsheetConverter';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

describe('Document Conversion System - Registry & Validation', () => {
  it('defines all 5 mandatory conversion categories', () => {
    const categoryIds = CONVERSION_CATEGORIES.map(c => c.id);
    expect(categoryIds).toContain('documents');
    expect(categoryIds).toContain('presentations');
    expect(categoryIds).toContain('spreadsheets');
    expect(categoryIds).toContain('images_to_pdf');
    expect(categoryIds).toContain('pdf_to_images');
  });

  it('contains all 31 genuine client-side conversion operations and omits unsupported binary .doc/.ppt/TIFF', () => {
    expect(CONVERSIONS.length).toBe(31);

    // Verify authentic supported operations exist
    expect(getConversionById('word-to-pdf')).toBeDefined();
    expect(getConversionById('pdf-to-word')).toBeDefined();
    expect(getConversionById('pdf-to-txt')).toBeDefined();
    expect(getConversionById('txt-to-pdf')).toBeDefined();
    expect(getConversionById('pptx-to-pdf')).toBeDefined();
    expect(getConversionById('pptx-to-images')).toBeDefined();
    expect(getConversionById('xlsx-to-pdf')).toBeDefined();
    expect(getConversionById('xls-to-pdf')).toBeDefined();
    expect(getConversionById('xlsx-to-csv')).toBeDefined();
    expect(getConversionById('xls-to-csv')).toBeDefined();
    expect(getConversionById('csv-to-xlsx')).toBeDefined();
    expect(getConversionById('xls-to-xlsx')).toBeDefined();
    expect(getConversionById('xlsx-to-xls')).toBeDefined();
    expect(getConversionById('csv-to-xls')).toBeDefined();
    expect(getConversionById('xls-to-ods')).toBeDefined();
    expect(getConversionById('ods-to-xls')).toBeDefined();
    expect(getConversionById('images-to-pdf')).toBeDefined();
    expect(getConversionById('pdf-to-png')).toBeDefined();

    // Unsupported/misleading binary formats excluded cleanly
    expect(getConversionById('word-doc-to-docx')).toBeUndefined();
    expect(getConversionById('docx-to-doc')).toBeUndefined();
    expect(getConversionById('ppt-to-pdf')).toBeUndefined();
    expect(getConversionById('tiff-to-pdf')).toBeUndefined();
  });

  it('categorizes operations accurately', () => {
    const docs = getConversionsByCategory('documents');
    expect(docs.length).toBe(9);

    const presentations = getConversionsByCategory('presentations');
    expect(presentations.length).toBe(2);

    const spreadsheets = getConversionsByCategory('spreadsheets');
    expect(spreadsheets.length).toBe(13);

    const imagesToPdf = getConversionsByCategory('images_to_pdf');
    expect(imagesToPdf.length).toBe(5);

    const pdfToImages = getConversionsByCategory('pdf_to_images');
    expect(pdfToImages.length).toBe(2);
  });

  it('validates file extensions and limits properly', () => {
    const wordConv = getConversionById('word-to-pdf')!;
    const validFile = new File(['mock content'], 'report.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
    const invalidFile = new File(['mock content'], 'photo.jpg', { type: 'image/jpeg' });

    expect(validateFileForConversion(validFile, wordConv).isValid).toBe(true);
    expect(validateFileForConversion(invalidFile, wordConv).isValid).toBe(false);
  });
});

describe('Document Conversions Engine', () => {
  it('converts TXT to a genuine PDF document', async () => {
    const txtFile = new File(['Zailo Graph Privacy-First Text Document\nLine 2 content.'], 'notes.txt', {
      type: 'text/plain'
    });

    const result = await convertTxtToPdf(txtFile);
    expect(result.primaryBlob).toBeDefined();
    expect(result.primaryBlob.size).toBeGreaterThan(100);
    expect(result.primaryMimeType).toBe('application/pdf');
    expect(result.primaryFilename).toBe('notes.pdf');
  });

  it('converts RTF to editable Word DOCX without leaking font table noise', async () => {
    const rtfContent = '{\\rtf1\\ansi\\deff0 {\\fonttbl{\\f0 Courier New;}}{\\colortbl;\\red0\\green0\\blue0;}\\f0\\fs20 Hello RTF Document\\par}';
    const rtfFile = new File([rtfContent], 'memo.rtf', { type: 'application/rtf' });

    const result = await convertRtfToDocx(rtfFile);
    expect(result.primaryBlob).toBeDefined();
    expect(result.primaryBlob.size).toBeGreaterThan(1000);
    expect(result.primaryMimeType).toContain('wordprocessingml.document');
    expect(result.primaryFilename).toBe('memo.docx');

    const zip = await JSZip.loadAsync(result.primaryBlob);
    const xml = await zip.file('word/document.xml')?.async('string') || '';
    expect(xml).toContain('Hello RTF Document');
    expect(xml).not.toContain('Courier New');
  });
});

describe('Spreadsheet Conversions Engine', () => {
  it('converts CSV to XLSX and back to CSV losslessly', async () => {
    const originalCsv = 'Item,Quantity,Price\nCamera,5,899\nLens,10,249\nTripod,15,99';
    const csvFile = new File([originalCsv], 'inventory.csv', { type: 'text/csv' });

    // CSV -> XLSX
    const xlsxResult = await convertCsvToXlsx(csvFile);
    expect(xlsxResult.primaryBlob).toBeDefined();
    expect(xlsxResult.primaryBlob.size).toBeGreaterThan(1000);
    expect(xlsxResult.primaryFilename).toBe('inventory.xlsx');

    // XLSX -> CSV
    const xlsxFile = new File([xlsxResult.primaryBlob], 'inventory.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const csvResult = await convertXlsxToCsv(xlsxFile);
    const roundtripText = await csvResult.primaryBlob.text();
    expect(roundtripText.trim()).toBe(originalCsv.trim());
  });

  it('converts Excel XLSX with embedded images to PDF with graphics preserved', async () => {
    // Create valid base XLSX structure using SheetJS
    const baseWb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Revenue', '$10,000'],
      ['Expenses', '$6,000']
    ]);
    XLSX.utils.book_append_sheet(baseWb, ws, 'Sales Summary');
    const baseBuffer = XLSX.write(baseWb, { type: 'array', bookType: 'xlsx' });

    // Inject drawings, relationships and media image into the XLSX archive
    const zip = await JSZip.loadAsync(baseBuffer);
    zip.file('xl/worksheets/_rels/sheet1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>');
    zip.file('xl/drawings/drawing1.xml', '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:row>2</xdr:row></xdr:from><xdr:to><xdr:col>2</xdr:col><xdr:row>4</xdr:row></xdr:to><xdr:pic><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/></xdr:blipFill></xdr:pic></xdr:twoCellAnchor></xdr:wsDr>');
    zip.file('xl/drawings/_rels/drawing1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>');

    // 1x1 PNG image
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
    zip.file('xl/media/image1.png', pngBytes);

    const xlsxBuffer = await zip.generateAsync({ type: 'arraybuffer' });
    const xlsxFile = new File([xlsxBuffer], 'report_with_logo.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const result = await convertXlsxToPdf(xlsxFile);
    expect(result.primaryBlob).toBeDefined();
    expect(result.primaryBlob.size).toBeGreaterThan(1500);
    expect(result.primaryMimeType).toBe('application/pdf');
    expect(result.primaryFilename).toBe('report_with_logo_sheets.pdf');
    expect(result.summary).toContain('embedded image');
  });

  it('supports full bidirectional XLS conversions (XLS <-> XLSX, CSV -> XLS, XLS -> PDF)', async () => {
    // 1. Create a binary BIFF8 XLS workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Product', 'Q1 Sales', 'Q2 Sales'],
      ['Zailo Studio', 12000, 18500],
      ['Coralgenz Pro', 8500, 14200],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Quarterly');
    const xlsBuffer = XLSX.write(wb, { bookType: 'biff8', type: 'array' });
    const xlsFile = new File([xlsBuffer], 'quarterly_report.xls', {
      type: 'application/vnd.ms-excel',
    });

    // 2. Convert XLS -> XLSX
    const xlsxResult = await convertXlsToXlsx(xlsFile);
    expect(xlsxResult.primaryBlob).toBeDefined();
    expect(xlsxResult.primaryFilename).toBe('quarterly_report.xlsx');
    expect(xlsxResult.primaryMimeType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    // 3. Convert XLSX -> XLS
    const convertedXlsxFile = new File([xlsxResult.primaryBlob], 'quarterly_report.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const xlsResult = await convertXlsxToXls(convertedXlsxFile);
    expect(xlsResult.primaryBlob).toBeDefined();
    expect(xlsResult.primaryFilename).toBe('quarterly_report.xls');
    expect(xlsResult.primaryMimeType).toBe('application/vnd.ms-excel');

    // 4. Convert CSV -> XLS
    const csvFile = new File(['Col1,Col2\nVal1,Val2'], 'data.csv', { type: 'text/csv' });
    const csvToXlsResult = await convertCsvToXls(csvFile);
    expect(csvToXlsResult.primaryBlob).toBeDefined();
    expect(csvToXlsResult.primaryFilename).toBe('data.xls');
    expect(csvToXlsResult.primaryMimeType).toBe('application/vnd.ms-excel');

    // 5. Convert XLS -> PDF
    const pdfResult = await convertXlsToPdf(xlsFile);
    expect(pdfResult.primaryBlob).toBeDefined();
    expect(pdfResult.primaryMimeType).toBe('application/pdf');
    expect(pdfResult.primaryFilename).toBe('quarterly_report_sheets.pdf');
  });
});

describe('High-Fidelity Layout, Border, Box & Document Order Preservation', () => {
  it('converts PDF with drawn boxes, borders, fills, divider lines & table grid into bordered/shaded DOCX structures', async () => {
    const samplePdf = await createDemoSamplePdfFile();
    const res = await convertPdfToWord(samplePdf);
    expect(res.primaryBlob.size).toBeGreaterThan(2000);
    expect(res.primaryMimeType).toContain('wordprocessingml.document');

    const zip = await JSZip.loadAsync(res.primaryBlob);
    const docXml = (await zip.file('word/document.xml')?.async('string')) || '';

    // Preserves exact page coordinates via anchored DrawingML shapes, behindDoc="1" graphics, wrap="none" text frames, borders, fills, and text
    expect(docXml).toContain('<wp:anchor');
    expect(docXml).toContain('<wp:positionH relativeFrom="page"');
    expect(docXml).toContain('<wp:positionV relativeFrom="page"');
    expect(docXml).toContain('<wps:wsp>');
    expect(docXml).toContain('behindDoc="1"');
    expect(docXml).toContain('wrap="none"');
    expect(docXml).toContain('<a:srgbClr val="');
    expect(docXml).toContain('ZAILO GRAPH QUARTERLY SUMMARY REPORT');
    expect(docXml).toContain('Workflow Module');
    expect(docXml).toContain('Editable DOCX');
    // Does not prepend synthetic divider banners
    expect(docXml).not.toContain('Editable Zailo Graph Word Document');
    expect(docXml).not.toContain('— Page 1 —');
  });

  it('preserves PDF vector boxes, horizontal/vertical lines, and formatted text in PDF to HTML, Markdown & PPTX', async () => {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 842]);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    page.drawRectangle({
      x: 40,
      y: 720,
      width: 515,
      height: 60,
      color: rgb(0.93, 0.96, 1),
      borderColor: rgb(0.15, 0.39, 0.92),
      borderWidth: 2,
    });
    page.drawText('INVOICE SUMMARY', { x: 56, y: 745, size: 16, font: bold, color: rgb(0.06, 0.09, 0.16) });
    page.drawLine({ start: { x: 40, y: 700 }, end: { x: 555, y: 700 }, thickness: 1, color: rgb(0.5, 0.5, 0.5) });
    page.drawText('Item', { x: 50, y: 670, size: 11, font: bold });
    page.drawText('Amount', { x: 420, y: 670, size: 11, font: bold });
    page.drawText('License', { x: 50, y: 650, size: 11 });
    page.drawText('999', { x: 420, y: 650, size: 11 });

    const pdfBytes = await pdfDoc.save();
    const pdfFile = new File([pdfBytes as unknown as BlobPart], 'invoice.pdf', { type: 'application/pdf' });

    const htmlRes = await convertPdfToHtmlOrMd(pdfFile, 'html');
    const htmlStr = await htmlRes.primaryBlob.text();
    expect(htmlStr).toContain('border:');
    expect(htmlStr).toContain('background:');
    expect(htmlStr).toContain('INVOICE SUMMARY');

    const mdRes = await convertPdfToHtmlOrMd(pdfFile, 'md');
    const mdStr = await mdRes.primaryBlob.text();
    expect(mdStr).toContain('# INVOICE SUMMARY');
    expect(mdStr).toContain('| Item | Amount |');

    const pptxRes = await convertPdfToPptx(pdfFile);
    const pZip = await JSZip.loadAsync(pptxRes.primaryBlob);
    const slide1 = (await pZip.file('ppt/slides/slide1.xml')?.async('string')) || '';
    expect(slide1).toContain('<a:srgbClr val="');
    expect(slide1).toContain('INVOICE SUMMARY');

    const excelExtract = await extractPdfStructuredText(pdfFile);
    expect(excelExtract.pages[0].lines.some(l => l.cells[0] === 'License' && l.cells[1] === '999')).toBe(true);
  });

  it('preserves nested HTML/Markdown tables and lists in PDF and DOCX outputs', async () => {
    const htmlContent = `
      <section>
        <h1>Project Spec</h1>
        <div>
          <p>First overview paragraph.</p>
          <ul><li>Alpha feature</li><li>Beta feature</li></ul>
          <table>
            <tr><th>Column A</th><th>Column B</th></tr>
            <tr><td>Multi word cell content that wraps cleanly inside column A</td><td>Ready</td></tr>
          </table>
        </div>
      </section>`;
    const htmlFile = new File([htmlContent], 'spec.html', { type: 'text/html' });
    const pdfRes = await convertHtmlToPdf(htmlFile);
    expect(pdfRes.primaryBlob.size).toBeGreaterThan(1500);

    const docxFromHtml = await convertHtmlToDocx(htmlFile);
    const hZip = await JSZip.loadAsync(docxFromHtml.primaryBlob);
    const hXml = (await hZip.file('word/document.xml')?.async('string')) || '';
    expect(hXml).toContain('<w:tbl');
    expect(hXml).toContain('Column A');
    expect(hXml).toContain('Alpha feature');

    const mdFile = new File(['# Title\n\n- Item 1\n\n| K | V |\n| - | - |\n| A | B |'], 'doc.md', { type: 'text/markdown' });
    const docxFromMd = await convertMarkdownToDocx(mdFile);
    const mZip = await JSZip.loadAsync(docxFromMd.primaryBlob);
    const mXml = (await mZip.file('word/document.xml')?.async('string')) || '';
    expect(mXml).toContain('<w:tbl');
    expect(mXml).toContain('Item 1');
  });

  it('preserves exact ODT reading order & tables, and safely escapes braces in DOCX -> RTF', async () => {
    const odtZip = new JSZip();
    odtZip.file(
      'content.xml',
      `<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">
        <office:body><office:text>
          <text:h text:outline-level="1">First Heading</text:h>
          <text:p>Body Under First Heading</text:p>
          <table:table><table:table-row><table:table-cell><text:p>Cell1</text:p></table:table-cell><table:table-cell><text:p>Cell2</text:p></table:table-cell></table:table-row></table:table>
          <text:h text:outline-level="2">Second Heading</text:h>
        </office:text></office:body>
      </office:document-content>`
    );
    const odtBlob = await odtZip.generateAsync({ type: 'blob' });
    const odtFile = new File([odtBlob], 'ordered.odt', { type: 'application/vnd.oasis.opendocument.text' });
    const odtDocx = await convertOdtToDocx(odtFile);
    const odtOutZip = await JSZip.loadAsync(odtDocx.primaryBlob);
    const xml = (await odtOutZip.file('word/document.xml')?.async('string')) || '';
    const idxFirst = xml.indexOf('First Heading');
    const idxBody = xml.indexOf('Body Under First Heading');
    const idxSecond = xml.indexOf('Second Heading');
    expect(idxFirst).toBeGreaterThan(-1);
    expect(idxBody).toBeGreaterThan(idxFirst);
    expect(idxSecond).toBeGreaterThan(idxBody);
    expect(xml).toContain('<w:tbl');

    // RTF escaping on DOCX with braces
    const { Document: DDoc, Paragraph: DPara, TextRun: DRun, Packer: DPacker } = await import('docx');
    const docxWithBraces = await DPacker.toBlob(new DDoc({ sections: [{ children: [new DPara({ children: [new DRun('Price {₹500} \\ ok')] })] }] }));
    const rtfRes = await convertDocxToRtf(new File([docxWithBraces], 'braces.docx'));
    const rtfStr = await rtfRes.primaryBlob.text();
    expect(rtfStr).toContain('\\{');
    expect(rtfStr).toContain('\\}');
    expect(rtfStr).toContain('\\\\');

    // PPTX -> PDF with _rels media resolution & valid XML
    const pptxRes = await convertPptxToPdf(new File([await convertPdfToPptx(await createDemoSamplePdfFile()).then(r => r.primaryBlob)], 'deck.pptx'));
    expect(pptxRes.primaryMimeType).toBe('application/pdf');
    expect(pptxRes.primaryBlob.size).toBeGreaterThan(1000);
  });
});
