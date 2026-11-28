import { jsPDF } from 'jspdf';
import { Document, Paragraph, TextRun, Packer, HeadingLevel } from 'docx';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { getPdfJs } from '../../utils/pdfjsSetup';
const pdfjsLib = getPdfJs();
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { ConversionProgressState, ConversionResult } from '../../types/conversion';

type ProgressCallback = (state: ConversionProgressState) => void;

function htmlToPlainText(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return doc.body.textContent || '';
}

function renderHtmlStringToPdf(html: string, title: string): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 45;
  const maxW = pageWidth - margin * 2;
  let y = margin;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(title, margin, y);
  y += 26;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const nodes = Array.from(parsed.body.children);
  if (nodes.length === 0) {
    const fallbackLines = doc.splitTextToSize(parsed.body.textContent || '', maxW);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    for (const l of fallbackLines) {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(l, margin, y);
      y += 15;
    }
  } else {
    for (const el of nodes) {
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || '').trim();
      if (!text) continue;
      const isHeading = tag.startsWith('h');
      const size = isHeading ? Math.max(12, 18 - (Number(tag[1]) || 2) * 2) : 11;
      doc.setFont('helvetica', isHeading ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.setTextColor(isHeading ? 15 : 51, isHeading ? 23 : 65, isHeading ? 42 : 85);
      const lines = doc.splitTextToSize(text, maxW);
      for (const l of lines) {
        if (y > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(l, margin, y);
        y += size + 4;
      }
      y += isHeading ? 8 : 6;
    }
  }
  return doc.output('blob');
}

async function htmlToDocxBlob(html: string): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const nodes = Array.from(parsed.body.children);
  const children: Paragraph[] = [];

  if (nodes.length === 0) {
    const text = (parsed.body.textContent || '').trim();
    text.split('\n').filter(Boolean).forEach(line => {
      children.push(new Paragraph({ children: [new TextRun({ text: line, size: 22 })] }));
    });
  } else {
    for (const el of nodes) {
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || '').trim();
      if (!text) continue;
      if (tag === 'h1') {
        children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text, bold: true, size: 32 })] }));
      } else if (tag === 'h2' || tag === 'h3') {
        children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, bold: true, size: 26 })] }));
      } else {
        children.push(new Paragraph({ children: [new TextRun({ text, size: 22 })] }));
      }
    }
  }

  const doc = new Document({ sections: [{ children: children.length > 0 ? children : [new Paragraph('')] }] });
  return Packer.toBlob(doc);
}

export async function convertWordToTxt(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Extracting plain text from Word document...', percent: 50 });
  const buf = await file.arrayBuffer();
  const res = await mammoth.extractRawText({ arrayBuffer: buf });
  const blob = new Blob([res.value], { type: 'text/plain;charset=utf-8' });
  const base = file.name.replace(/\.[^/.]+$/, '');
  onProgress?.({ status: 'done', phase: 'Word to TXT complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.txt`,
    primaryMimeType: 'text/plain',
    primarySize: blob.size,
    summary: `Extracted plain text from ${file.name} (${res.value.length.toLocaleString()} chars).`,
  };
}

export async function convertTxtToWord(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Building OpenXML Word DOCX...', percent: 50 });
  const text = await file.text();
  const paragraphs = text.split('\n').map(l => new Paragraph({ children: [new TextRun({ text: l, size: 22 })] }));
  const doc = new Document({ sections: [{ children: paragraphs.length > 0 ? paragraphs : [new Paragraph('')] }] });
  const blob = await Packer.toBlob(doc);
  const base = file.name.replace(/\.[^/.]+$/, '');
  onProgress?.({ status: 'done', phase: 'TXT to Word complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: blob.size,
    summary: `Converted plain text to Microsoft Word DOCX (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function convertHtmlToPdf(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Rendering HTML DOM to PDF...', percent: 50 });
  const html = await file.text();
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = renderHtmlStringToPdf(html, base);
  onProgress?.({ status: 'done', phase: 'HTML to PDF complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: blob.size,
    summary: `Converted HTML document to vector PDF (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function convertHtmlToDocx(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Converting HTML to Word DOCX...', percent: 50 });
  const html = await file.text();
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = await htmlToDocxBlob(html);
  onProgress?.({ status: 'done', phase: 'HTML to DOCX complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: blob.size,
    summary: `Converted HTML markup into editable Word DOCX (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function convertMarkdownToPdf(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Parsing Markdown & formatting PDF...', percent: 50 });
  const md = await file.text();
  const html = await marked.parse(md);
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = renderHtmlStringToPdf(html, base);
  onProgress?.({ status: 'done', phase: 'Markdown to PDF complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: blob.size,
    summary: `Compiled Markdown to formatted PDF (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function convertMarkdownToDocx(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Converting Markdown to Word DOCX...', percent: 50 });
  const md = await file.text();
  const html = await marked.parse(md);
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = await htmlToDocxBlob(html);
  onProgress?.({ status: 'done', phase: 'Markdown to DOCX complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.docx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    primarySize: blob.size,
    summary: `Converted Markdown document to OpenXML DOCX (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function convertEpubToPdf(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Extracting EPUB chapters & XHTML spine...', percent: 45 });
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xhtmlFiles = Object.keys(zip.files)
    .filter(f => /\.(xhtml|html|htm)$/i.test(f) && !zip.files[f].dir)
    .sort();

  const chapterTexts: string[] = [];
  for (const ch of xhtmlFiles.slice(0, 60)) {
    const content = await zip.file(ch)?.async('string');
    if (content) {
      chapterTexts.push(htmlToPlainText(content).trim());
    }
  }

  const base = file.name.replace(/\.[^/.]+$/, '');
  const combinedHtml = chapterTexts
    .filter(Boolean)
    .map(c => `<p>${c.replace(/</g, '&lt;')}</p>`)
    .join('\n');
  const blob = renderHtmlStringToPdf(combinedHtml || `<p>${base}</p>`, base);
  onProgress?.({ status: 'done', phase: 'EPUB to PDF complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: blob.size,
    summary: `Converted ${xhtmlFiles.length} EPUB chapter(s) to PDF (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function convertPdfToHtmlOrMd(
  file: File,
  target: 'html' | 'md',
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Extracting PDF pages & typography...', percent: 40 });
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const base = file.name.replace(/\.[^/.]+$/, '');
  const sections: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const lines = (tc.items as any[]).map(i => i.str).filter(Boolean).join(' ');
    if (target === 'html') {
      sections.push(`<section><h2>Page ${p}</h2><p>${lines.replace(/</g, '&lt;')}</p></section>`);
    } else {
      sections.push(`## Page ${p}\n\n${lines}`);
    }
  }

  const output = target === 'html'
    ? `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${base}</title></head><body><h1>${base}</h1>${sections.join('\n')}</body></html>`
    : `# ${base}\n\n${sections.join('\n\n')}`;

  const mime = target === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8';
  const blob = new Blob([output], { type: mime });
  onProgress?.({ status: 'done', phase: `PDF to ${target.toUpperCase()} complete!`, percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.${target}`,
    primaryMimeType: target === 'html' ? 'text/html' : 'text/markdown',
    primarySize: blob.size,
    summary: `Exported ${pdf.numPages} PDF page(s) to ${target.toUpperCase()}.`,
  };
}

export async function convertPdfToPptx(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Rendering PDF pages to PPTX slides...', percent: 35 });
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const zip = new JSZip();
  const base = file.name.replace(/\.[^/.]+$/, '');

  const slideCount = Math.min(pdf.numPages, 50);
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${Array.from({ length: slideCount }, (_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('\n')}
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`);

  zip.file('ppt/presentation.xml', `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst>${Array.from({ length: slideCount }, (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
</p:presentation>`);

  zip.file('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${Array.from({ length: slideCount }, (_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('\n')}
</Relationships>`);

  for (let i = 1; i <= slideCount; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const lines = (tc.items as any[]).map(it => it.str).filter(Boolean).join(' ').slice(0, 1200);
    const escaped = lines.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    zip.file(`ppt/slides/slide${i}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    <p:sp>
      <p:nvSpPr><p:cNvPr id="2" name="Slide Content"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="457200" y="457200"/><a:ext cx="11277600" cy="5943600"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </p:spPr>
      <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1400"/><a:t>${escaped || `Slide ${i}`}</a:t></a:r></a:p></p:txBody>
    </p:sp>
  </p:spTree></p:cSld>
</p:sld>`);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  onProgress?.({ status: 'done', phase: 'PDF to PPTX complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.pptx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    primarySize: blob.size,
    summary: `Converted ${slideCount} PDF page(s) into PowerPoint PPTX slides (${(blob.size / 1024).toFixed(1)} KB).`,
  };
}

export async function extractPptxMediaOrText(
  file: File,
  mode: 'images' | 'text',
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: `Scanning PPTX ${mode}...`, percent: 45 });
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const base = file.name.replace(/\.[^/.]+$/, '');

  if (mode === 'text') {
    const slideNames = Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/i.test(f)).sort();
    const out: string[] = [];
    for (const sName of slideNames) {
      const xml = await zip.file(sName)?.async('string') || '';
      const texts = Array.from(xml.matchAll(/<a:t[^>]*>([^<]+)<\/a:t>/g)).map(m => m[1]);
      out.push(`=== ${sName} ===\n${texts.join(' ')}`);
    }
    const blob = new Blob([out.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    return {
      primaryBlob: blob,
      primaryFilename: `${base}_slides.txt`,
      primaryMimeType: 'text/plain',
      primarySize: blob.size,
      summary: `Extracted text from ${slideNames.length} slide(s).`,
    };
  }

  const mediaNames = Object.keys(zip.files).filter(f => f.startsWith('ppt/media/') && !zip.files[f].dir);
  if (mediaNames.length === 0) throw new Error('No embedded images found inside PPTX.');
  const outZip = new JSZip();
  for (const mName of mediaNames) {
    const bytes = await zip.file(mName)?.async('uint8array');
    if (bytes) outZip.file(mName.split('/').pop() || 'img.png', bytes);
  }
  const zipBlob = await outZip.generateAsync({ type: 'blob' });
  return {
    primaryBlob: zipBlob,
    primaryFilename: `${base}_media.zip`,
    primaryMimeType: 'application/zip',
    primarySize: zipBlob.size,
    summary: `Extracted ${mediaNames.length} embedded media file(s) from PPTX.`,
  };
}

export async function inspectSpreadsheetFile(file: File): Promise<{
  filename: string;
  sheetCount: number;
  sheets: Array<{ name: string; rows: number; cols: number; formulaCount: number; sampleRows: any[][] }>;
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheets = wb.SheetNames.map(name => {
    const ws = wb.Sheets[name];
    const aoa: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
    let formulaCount = 0;
    Object.keys(ws).forEach(k => {
      if (!k.startsWith('!') && ws[k]?.f) formulaCount++;
    });
    const maxCols = Math.max(0, ...aoa.map(r => (Array.isArray(r) ? r.length : 0)));
    return {
      name,
      rows: aoa.length,
      cols: maxCols,
      formulaCount,
      sampleRows: aoa.slice(0, 15),
    };
  });
  return { filename: file.name, sheetCount: wb.SheetNames.length, sheets };
}

export async function compressPptxFile(file: File): Promise<ConversionResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const compressed = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  const base = file.name.replace(/\.[^/.]+$/, '');
  return {
    primaryBlob: compressed,
    primaryFilename: `${base}_compressed.pptx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    primarySize: compressed.size,
    summary: `Re-packed OpenXML PPTX at DEFLATE level 9 (${(file.size / 1024).toFixed(1)} KB → ${(compressed.size / 1024).toFixed(1)} KB).`,
  };
}
