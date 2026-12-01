import { jsPDF } from 'jspdf';
import { Document, Paragraph, TextRun, Packer } from 'docx';
import mammoth from 'mammoth';
import { getPdfJs } from '../../utils/pdfjsSetup';
const pdfjsLib = getPdfJs();
import JSZip from 'jszip';
import { ConversionProgressState, ConversionResult } from '../../types/conversion';
import { convertStructuredHtmlToDocxBlob, renderStructuredHtmlToPdf } from './htmlLayoutConverter';
import { buildWordDocxFromPdf } from './pdfToWordBuilder';

type ProgressCallback = (state: ConversionProgressState) => void;

function toMammothInput(arrayBuffer: ArrayBuffer): any {
  return typeof Buffer !== 'undefined' ? { buffer: Buffer.from(arrayBuffer) } : { arrayBuffer };
}

/**
 * 1. Word to PDF (.docx -> .pdf)
 */
export async function convertWordToPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading Word document...', percent: 15 });
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new Error('Legacy binary Word (.doc) requires desktop Word/LibreOffice. Please save your document as .docx, .odt, .rtf, or .txt first.');
  }

  onProgress?.({ status: 'processing', phase: 'Extracting formatting, tables, and embedded images...', percent: 45 });
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const result = await mammoth.convertToHtml(toMammothInput(arrayBuffer));
  const html = result.value || `<p>${baseName}</p>`;

  onProgress?.({ status: 'generating', phase: 'Rendering vector PDF pages...', percent: 80 });
  const pdfBlob = renderStructuredHtmlToPdf(html, baseName);

  onProgress?.({ status: 'done', phase: 'Word to PDF conversion complete!', percent: 100 });
  return {
    primaryBlob: pdfBlob,
    primaryFilename: `${baseName}_converted.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: pdfBlob.size,
    summary: `Converted ${file.name} to vector PDF (${(pdfBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 2. PDF to Word (.pdf -> .docx)
 * Reconstructs exact page dimensions, borders, drawn boxes, fills, divider rules,
 * multi-column tables, fonts, colors, and graphics into a genuine editable DOCX.
 */
export async function convertPdfToWord(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Opening PDF document...', percent: 10 });
  const arrayBuffer = await file.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);

  onProgress?.({ status: 'processing', phase: 'Extracting PDF boxes, borders, typography & tables...', percent: 20 });
  const pdfjsLib = getPdfJs();
  const loadingTask = pdfjsLib.getDocument({ data: uint8 });
  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  const { blob: docxBlob, scannedPagesCount, extractedCharCount } = await buildWordDocxFromPdf(
    pdf,
    pdfjsLib,
    (pct, phase) => onProgress?.({ status: 'processing', phase, percent: pct })
  );

  onProgress?.({ status: 'done', phase: 'PDF to Word conversion complete!', percent: 100 });
  const isLikelyScanned = numPages > 0 && (scannedPagesCount === numPages || extractedCharCount < 15);
  return {
    primaryBlob: docxBlob,
    primaryFilename: `${baseName}_editable.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: docxBlob.size,
    scannedPagesCount,
    extractedCharCount,
    summary: isLikelyScanned
      ? `Scanned or image-only PDF preserved visually (${scannedPagesCount}/${numPages} page(s)). Use Scanned PDF OCR to make scanned text editable.`
      : `Converted ${numPages} PDF page(s) to editable Word DOCX with borders, boxes, and tables (${(docxBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 3. Word DOC to DOCX (.doc -> .docx)
 */
export async function convertDocToDocx(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Parsing binary Word document...', percent: 20 });
  const arrayBuffer = await file.arrayBuffer();

  onProgress?.({ status: 'processing', phase: 'Extracting text and modernizing structure...', percent: 50 });
  let text = '';
  try {
    const raw = await mammoth.extractRawText(toMammothInput(arrayBuffer));
    text = raw.value;
  } catch {
    // Binary fallback: extract ASCII/UTF-16 text chunks
    const dec = new TextDecoder('latin1');
    const str = dec.decode(arrayBuffer);
    text = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const paragraphs = text
    .split('\n')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => new Paragraph({ children: [new TextRun({ text: p, size: 22 })] }));

  if (paragraphs.length === 0) {
    paragraphs.push(new Paragraph({ children: [new TextRun({ text: `Converted from ${file.name}` })] }));
  }

  onProgress?.({ status: 'generating', phase: 'Packaging OpenXML DOCX...', percent: 85 });
  const doc = new Document({
    sections: [{ children: paragraphs }]
  });
  const docxBlob = await Packer.toBlob(doc);

  onProgress?.({ status: 'done', phase: 'DOC to DOCX complete!', percent: 100 });
  return {
    primaryBlob: docxBlob,
    primaryFilename: `${baseName}.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: docxBlob.size,
    summary: `Modernized ${file.name} to OpenXML DOCX (${(docxBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 4. DOCX to DOC (.docx -> .doc)
 */
export async function convertDocxToDoc(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading DOCX archive...', percent: 20 });
  const arrayBuffer = await file.arrayBuffer();

  onProgress?.({ status: 'processing', phase: 'Converting to Word compound document...', percent: 50 });
  const result = await mammoth.convertToHtml(toMammothInput(arrayBuffer));
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  // Microsoft Word natively opens HTML with Word namespace as a rich .doc file
  const docHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'><title>${baseName}</title>
    <!--[if gte mso 9]>
    <xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml>
    <![endif]-->
    <style>body { font-family: 'Calibri', 'Segoe UI', sans-serif; font-size: 11pt; color: #1e293b; }</style>
    </head>
    <body>${result.value}</body>
    </html>
  `.trim();

  const docBlob = new Blob([docHtml], { type: 'application/msword;charset=utf-8' });

  onProgress?.({ status: 'done', phase: 'DOCX to DOC complete!', percent: 100 });
  return {
    primaryBlob: docBlob,
    primaryFilename: `${baseName}.doc`,
    primaryMimeType: 'application/msword',
    primarySize: docBlob.size,
    summary: `Exported ${file.name} to Microsoft Word .doc format (${(docBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 5. PDF to TXT (.pdf -> .txt)
 */
export async function convertPdfToTxt(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Loading PDF...', percent: 20 });
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;

  let fullText = '';
  for (let p = 1; p <= numPages; p++) {
    onProgress?.({
      status: 'processing',
      phase: `Extracting text from page ${p} of ${numPages}...`,
      percent: Math.min(85, Math.round(20 + (p / numPages) * 65))
    });

    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageText = (content.items as any[])
      .map(i => i.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    fullText += `=== Page ${p} ===\n\n${pageText}\n\n`;
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const txtBlob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });

  onProgress?.({ status: 'done', phase: 'PDF to TXT complete!', percent: 100 });
  return {
    primaryBlob: txtBlob,
    primaryFilename: `${baseName}.txt`,
    primaryMimeType: 'text/plain',
    primarySize: txtBlob.size,
    summary: `Extracted ${numPages} pages of text into plain UTF-8 text (${(txtBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 6. TXT to PDF (.txt -> .pdf)
 */
export async function convertTxtToPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading text file...', percent: 25 });
  const text = await file.text();
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  onProgress?.({ status: 'generating', phase: 'Formatting PDF document...', percent: 60 });
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 50;
  const contentWidth = pageWidth - margin * 2;
  let cursorY = margin;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(baseName, margin, cursorY);
  cursorY += 25;

  doc.setFont('courier', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);

  const rawLines = text.split('\n');
  for (const rawLine of rawLines) {
    const wrapped = doc.splitTextToSize(rawLine || ' ', contentWidth);
    for (const w of wrapped) {
      if (cursorY + 14 > pageHeight - margin) {
        doc.addPage();
        cursorY = margin;
      }
      doc.text(w, margin, cursorY);
      cursorY += 13;
    }
  }

  const pdfBlob = doc.output('blob');

  onProgress?.({ status: 'done', phase: 'TXT to PDF complete!', percent: 100 });
  return {
    primaryBlob: pdfBlob,
    primaryFilename: `${baseName}.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: pdfBlob.size,
    summary: `Formatted text into paginated PDF (${(pdfBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * Strips RTF header groups (fonttbl, colortbl, stylesheet, info, pict, object) and extracts readable plain text.
 */
function parseRtfToPlainText(rtfText: string): string {
  // Remove destination/header groups that hold non-document text
  let cleaned = rtfText;
  const skipGroups = ['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', '\\*'];
  for (const grp of skipGroups) {
    // Strip nested brace blocks starting with {\grp or {\*\grp
    const pattern = grp === '\\*' ? /\{\\\*\\[a-z0-9-]+[^}]*\}/gi : new RegExp(`\\{\\\\${grp}[\\s\\S]*?\\}`, 'gi');
    cleaned = cleaned.replace(pattern, '');
  }

  return cleaned
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line\b/g, '\n')
    .replace(/\\tab\b/g, ' ')
    .replace(/\\u(-?\d+)\?/g, (_, code) => {
      const n = Number(code);
      return String.fromCharCode(n < 0 ? n + 65536 : n);
    })
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * 7. RTF to PDF (.rtf -> .pdf)
 */
export async function convertRtfToPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Parsing RTF document...', percent: 25 });
  const rtfText = await file.text();
  const cleanText = parseRtfToPlainText(rtfText);

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const html = cleanText
    .split('\n')
    .filter(Boolean)
    .map(p => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
    .join('');

  onProgress?.({ status: 'generating', phase: 'Generating PDF...', percent: 70 });
  const pdfBlob = renderStructuredHtmlToPdf(html, baseName);

  onProgress?.({ status: 'done', phase: 'RTF to PDF complete!', percent: 100 });
  return {
    primaryBlob: pdfBlob,
    primaryFilename: `${baseName}.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: pdfBlob.size,
    summary: `Converted RTF to PDF (${(pdfBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 8. RTF to DOCX (.rtf -> .docx)
 */
export async function convertRtfToDocx(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Parsing RTF formatting...', percent: 30 });
  const rtfText = await file.text();
  const cleanText = parseRtfToPlainText(rtfText);

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const paragraphs = cleanText
    .split('\n')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => new Paragraph({ children: [new TextRun({ text: p, size: 22 })] }));

  onProgress?.({ status: 'generating', phase: 'Creating Word DOCX...', percent: 75 });
  const doc = new Document({
    sections: [{ children: paragraphs.length > 0 ? paragraphs : [new Paragraph('')] }]
  });
  const docxBlob = await Packer.toBlob(doc);

  onProgress?.({ status: 'done', phase: 'RTF to DOCX complete!', percent: 100 });
  return {
    primaryBlob: docxBlob,
    primaryFilename: `${baseName}.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: docxBlob.size,
    summary: `Converted RTF into structured Word DOCX (${(docxBlob.size / 1024).toFixed(1)} KB).`,
  };
}

function escapeRtfText(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ch === '\\' || ch === '{' || ch === '}') {
      out += '\\' + ch;
    } else if (code > 127) {
      const signed = code > 32767 ? code - 65536 : code;
      out += `\\u${signed}?`;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * 9. DOCX to RTF (.docx -> .rtf)
 */
export async function convertDocxToRtf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading DOCX paragraphs...', percent: 30 });
  const arrayBuffer = await file.arrayBuffer();
  const raw = await mammoth.extractRawText(toMammothInput(arrayBuffer));
  const paragraphs = raw.value.split('\n').filter(Boolean);

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const rtfBody = paragraphs.map(p => `${escapeRtfText(p)}\\par`).join('\n');
  const rtfContent = `{\\rtf1\\ansi\\deff0\n{\\fonttbl{\\f0\\fnil\\fcharset0 Calibri;}}\n\\f0\\fs22\n${rtfBody}\n}`;

  const rtfBlob = new Blob([rtfContent], { type: 'application/rtf;charset=utf-8' });

  onProgress?.({ status: 'done', phase: 'DOCX to RTF complete!', percent: 100 });
  return {
    primaryBlob: rtfBlob,
    primaryFilename: `${baseName}.rtf`,
    primaryMimeType: 'application/rtf',
    primarySize: rtfBlob.size,
    summary: `Exported DOCX to Rich Text Format .rtf (${(rtfBlob.size / 1024).toFixed(1)} KB).`,
  };
}

function escapeXmlHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function odtContentXmlToHtml(xmlStr: string): string {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlStr, 'text/xml');
  const textRoot = xmlDoc.getElementsByTagName('office:text')[0] || xmlDoc.documentElement;
  const parts: string[] = [];

  for (const node of Array.from(textRoot.children)) {
    const tag = node.tagName;
    if (tag === 'text:h') {
      const lvl = Math.max(1, Math.min(4, Number(node.getAttribute('text:outline-level')) || 2));
      const txt = node.textContent?.trim();
      if (txt) parts.push(`<h${lvl}>${escapeXmlHtml(txt)}</h${lvl}>`);
    } else if (tag === 'text:p') {
      const txt = node.textContent?.trim();
      if (txt) parts.push(`<p>${escapeXmlHtml(txt)}</p>`);
    } else if (tag === 'text:list') {
      const items = Array.from(node.getElementsByTagName('text:list-item'))
        .map(li => `<li>${escapeXmlHtml(li.textContent?.trim() || '')}</li>`)
        .join('');
      if (items) parts.push(`<ul>${items}</ul>`);
    } else if (tag === 'table:table') {
      const rows = Array.from(node.getElementsByTagName('table:table-row'))
        .map((tr, rIdx) => {
          const cells = Array.from(tr.getElementsByTagName('table:table-cell'))
            .map(td => {
              const tagCell = rIdx === 0 ? 'th' : 'td';
              return `<${tagCell}>${escapeXmlHtml(td.textContent?.trim() || '')}</${tagCell}>`;
            })
            .join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      if (rows) parts.push(`<table>${rows}</table>`);
    }
  }

  if (parts.length === 0) {
    // Fallback preserving XML tree order via XPath-free walk
    const ordered = Array.from(xmlDoc.querySelectorAll('h, p'));
    for (const n of ordered) {
      const txt = n.textContent?.trim();
      if (!txt) continue;
      parts.push(n.tagName === 'text:h' ? `<h2>${escapeXmlHtml(txt)}</h2>` : `<p>${escapeXmlHtml(txt)}</p>`);
    }
  }
  return parts.join('\n');
}

/**
 * 10. ODT to PDF (.odt -> .pdf)
 */
export async function convertOdtToPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading OpenDocument archive...', percent: 20 });
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const contentXmlFile = zip.file('content.xml');

  if (!contentXmlFile) {
    throw new Error('Invalid ODT document: missing content.xml');
  }

  onProgress?.({ status: 'processing', phase: 'Extracting OpenDocument layout, tables and text...', percent: 50 });
  const xmlStr = await contentXmlFile.async('string');
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const html = odtContentXmlToHtml(xmlStr) || `<p>${escapeXmlHtml(baseName)}</p>`;

  onProgress?.({ status: 'generating', phase: 'Generating PDF...', percent: 80 });
  const pdfBlob = renderStructuredHtmlToPdf(html, baseName);

  onProgress?.({ status: 'done', phase: 'ODT to PDF complete!', percent: 100 });
  return {
    primaryBlob: pdfBlob,
    primaryFilename: `${baseName}.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: pdfBlob.size,
    summary: `Converted OpenDocument Text (.odt) to PDF (${(pdfBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 11. ODT to DOCX (.odt -> .docx)
 */
export async function convertOdtToDocx(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading OpenDocument archive...', percent: 20 });
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const contentXmlFile = zip.file('content.xml');

  if (!contentXmlFile) {
    throw new Error('Invalid ODT document: missing content.xml');
  }

  onProgress?.({ status: 'processing', phase: 'Extracting text, tables, and structure...', percent: 50 });
  const xmlStr = await contentXmlFile.async('string');
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const html = odtContentXmlToHtml(xmlStr) || `<p>${escapeXmlHtml(baseName)}</p>`;

  onProgress?.({ status: 'generating', phase: 'Packaging Word DOCX...', percent: 80 });
  const docxBlob = await convertStructuredHtmlToDocxBlob(html);

  onProgress?.({ status: 'done', phase: 'ODT to DOCX complete!', percent: 100 });
  return {
    primaryBlob: docxBlob,
    primaryFilename: `${baseName}.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: docxBlob.size,
    summary: `Converted OpenDocument Text (.odt) to Word DOCX (${(docxBlob.size / 1024).toFixed(1)} KB).`,
  };
}

