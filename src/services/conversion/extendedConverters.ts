import mammoth from 'mammoth';
import { Document, Paragraph, TextRun, Packer } from 'docx';
import { marked } from 'marked';
import { getPdfJs } from '../../utils/pdfjsSetup';
const pdfjsLib = getPdfJs();
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { ConversionProgressState, ConversionResult } from '../../types/conversion';
import { convertStructuredHtmlToDocxBlob, renderStructuredHtmlToPdf } from './htmlLayoutConverter';
import { extractPdfPageLayout, groupSpansIntoLines, splitLineIntoCellsByGap } from './pdfLayoutExtractor';

type ProgressCallback = (state: ConversionProgressState) => void;

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function convertWordToTxt(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Extracting plain text from Word document...', percent: 50 });
  const buf = await file.arrayBuffer();
  const input: any = typeof Buffer !== 'undefined' ? { buffer: Buffer.from(buf) } : { arrayBuffer: buf };
  const res = await mammoth.extractRawText(input);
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
  onProgress?.({ status: 'processing', phase: 'Rendering HTML layout & tables to PDF...', percent: 50 });
  const html = await file.text();
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = renderStructuredHtmlToPdf(html, base);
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
  onProgress?.({ status: 'processing', phase: 'Converting HTML structure & tables to Word DOCX...', percent: 50 });
  const html = await file.text();
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = await convertStructuredHtmlToDocxBlob(html);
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
  const blob = renderStructuredHtmlToPdf(html, base);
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
  onProgress?.({ status: 'processing', phase: 'Converting Markdown & tables to Word DOCX...', percent: 50 });
  const md = await file.text();
  const html = await marked.parse(md);
  const base = file.name.replace(/\.[^/.]+$/, '');
  const blob = await convertStructuredHtmlToDocxBlob(html);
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
  onProgress?.({ status: 'processing', phase: 'Extracting EPUB chapters & XHTML formatting...', percent: 45 });
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xhtmlFiles = Object.keys(zip.files)
    .filter(f => /\.(xhtml|html|htm)$/i.test(f) && !zip.files[f].dir)
    .sort();

  const chapterBodies: string[] = [];
  const parser = new DOMParser();
  for (const ch of xhtmlFiles.slice(0, 80)) {
    const content = await zip.file(ch)?.async('string');
    if (content) {
      const parsed = parser.parseFromString(content, 'text/html');
      const inner = parsed.body?.innerHTML?.trim();
      if (inner) chapterBodies.push(`<section>${inner}</section><hr />`);
    }
  }

  const base = file.name.replace(/\.[^/.]+$/, '');
  const combinedHtml = chapterBodies.join('\n') || `<p>${escapeXml(base)}</p>`;
  const blob = renderStructuredHtmlToPdf(combinedHtml, base);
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
  onProgress?.({ status: 'processing', phase: 'Extracting PDF layout, borders, tables & typography...', percent: 40 });
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const base = file.name.replace(/\.[^/.]+$/, '');
  const sections: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const layout = await extractPdfPageLayout(page, pdfjsLib, { renderVisuals: target === 'html' });
    const lines = groupSpansIntoLines(layout.spans);

    if (target === 'md') {
      const mdLines: string[] = [];
      if (pdf.numPages > 1) mdLines.push(`## Page ${p}\n`);

      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        const cells = splitLineIntoCellsByGap(line.spans, 16);
        if (cells.length >= 2) {
          const tableRows: string[][] = [];
          while (i < lines.length) {
            const c = splitLineIntoCellsByGap(lines[i].spans, 16);
            if (c.length < 2) break;
            tableRows.push(c.map(col => col.text.replace(/\|/g, '\\|')));
            i++;
          }
          const maxC = Math.max(...tableRows.map(r => r.length));
          const header = tableRows[0].concat(Array(Math.max(0, maxC - tableRows[0].length)).fill(''));
          mdLines.push(`| ${header.join(' | ')} |`);
          mdLines.push(`| ${header.map(() => '---').join(' | ')} |`);
          for (let r = 1; r < tableRows.length; r++) {
            const padded = tableRows[r].concat(Array(Math.max(0, maxC - tableRows[r].length)).fill(''));
            mdLines.push(`| ${padded.join(' | ')} |`);
          }
          mdLines.push('');
          continue;
        }

        const fSize = line.spans[0]?.fontSize || 11;
        const isBold = line.spans.every(s => s.bold);
        if (fSize >= 15) mdLines.push(`# ${line.text}\n`);
        else if (fSize >= 12.5 && isBold) mdLines.push(`## ${line.text}\n`);
        else mdLines.push(line.text);
        i++;
      }
      sections.push(mdLines.join('\n'));
    } else {
      // Positioned HTML page preserving exact boxes, borders, fills, horizontal/vertical lines, and styled text
      const boxDivs = layout.boxes
        .map(b => {
          const bg = b.fillHex ? `background:#${b.fillHex};` : '';
          const border = b.strokeHex ? `border:${Math.max(0.75, b.strokeWidthPt)}pt solid #${b.strokeHex};` : '';
          return `<div style="position:absolute;left:${b.x.toFixed(1)}pt;top:${b.y.toFixed(1)}pt;width:${b.w.toFixed(1)}pt;height:${b.h.toFixed(1)}pt;${bg}${border}box-sizing:border-box;"></div>`;
        })
        .join('\n');

      const hDivs = layout.hLines
        .map(
          h =>
            `<div style="position:absolute;left:${h.x1.toFixed(1)}pt;top:${h.y.toFixed(1)}pt;width:${Math.max(1, h.x2 - h.x1).toFixed(1)}pt;border-top:${Math.max(0.75, h.widthPt)}pt solid #${h.colorHex};"></div>`
        )
        .join('\n');

      const vDivs = layout.vLines
        .map(
          v =>
            `<div style="position:absolute;left:${v.x.toFixed(1)}pt;top:${v.y1.toFixed(1)}pt;height:${Math.max(1, v.y2 - v.y1).toFixed(1)}pt;border-left:${Math.max(0.75, v.widthPt)}pt solid #${v.colorHex};"></div>`
        )
        .join('\n');

      const spanDivs = layout.spans
        .map(
          sp =>
            `<span style="position:absolute;left:${sp.x.toFixed(1)}pt;top:${sp.y.toFixed(1)}pt;font-size:${sp.fontSize.toFixed(1)}pt;font-family:${sp.fontFamily === 'mono' ? 'monospace' : sp.fontFamily === 'serif' ? 'Georgia,serif' : 'sans-serif'};font-weight:${sp.bold ? 700 : 400};font-style:${sp.italic ? 'italic' : 'normal'};color:#${sp.colorHex};white-space:pre;">${escapeXml(sp.text)}</span>`
        )
        .join('\n');

      sections.push(
        `<section style="position:relative;width:${layout.pageWidthPt.toFixed(1)}pt;height:${layout.pageHeightPt.toFixed(1)}pt;margin:16px auto;background:#fff;box-shadow:0 2px 12px rgba(15,23,42,.08);overflow:hidden;">\n${boxDivs}\n${hDivs}\n${vDivs}\n${spanDivs}\n</section>`
      );
    }
  }

  const output =
    target === 'html'
      ? `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeXml(base)}</title><style>body{margin:0;padding:16px;background:#f1f5f9;}</style></head><body>\n${sections.join('\n')}\n</body></html>`
      : sections.join('\n\n---\n\n');

  const mime = target === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8';
  const blob = new Blob([output], { type: mime });
  onProgress?.({ status: 'done', phase: `PDF to ${target.toUpperCase()} complete!`, percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.${target}`,
    primaryMimeType: target === 'html' ? 'text/html' : 'text/markdown',
    primarySize: blob.size,
    summary: `Exported ${pdf.numPages} PDF page(s) to ${target.toUpperCase()} with preserved layout.`,
  };
}

export async function convertPdfToPptx(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'processing', phase: 'Converting PDF pages, boxes & text into PPTX slides...', percent: 30 });
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const zip = new JSZip();
  const base = file.name.replace(/\.[^/.]+$/, '');

  const slideCount = Math.min(pdf.numPages, 50);
  const EMU = 12700;

  let cxEmu = 12192000;
  let cyEmu = 6858000;

  for (let i = 1; i <= slideCount; i++) {
    onProgress?.({
      status: 'generating',
      phase: `Building editable slide ${i} of ${slideCount}...`,
      percent: Math.min(92, Math.round(35 + (i / slideCount) * 55)),
    });
    const page = await pdf.getPage(i);
    const layout = await extractPdfPageLayout(page, pdfjsLib, { renderVisuals: false });

    if (i === 1) {
      cxEmu = Math.round(layout.pageWidthPt * EMU);
      cyEmu = Math.round(layout.pageHeightPt * EMU);
    }

    let shapeId = 2;
    const shapesXml: string[] = [];

    // 1. Drawn Boxes (with fill color & border stroke!)
    for (const bx of layout.boxes) {
      const fillXml = bx.fillHex
        ? `<a:solidFill><a:srgbClr val="${bx.fillHex}"/></a:solidFill>`
        : `<a:noFill/>`;
      const lnXml = bx.strokeHex
        ? `<a:ln w="${Math.round(Math.max(0.75, bx.strokeWidthPt) * EMU)}"><a:solidFill><a:srgbClr val="${bx.strokeHex}"/></a:solidFill></a:ln>`
        : `<a:ln><a:noFill/></a:ln>`;
      shapesXml.push(`<p:sp>
        <p:nvSpPr><p:cNvPr id="${shapeId++}" name="Box"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${Math.round(bx.x * EMU)}" y="${Math.round(bx.y * EMU)}"/><a:ext cx="${Math.max(EMU, Math.round(bx.w * EMU))}" cy="${Math.max(EMU, Math.round(bx.h * EMU))}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          ${fillXml}
          ${lnXml}
        </p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody>
      </p:sp>`);
    }

    // 2. Horizontal & Vertical Lines
    for (const hl of layout.hLines) {
      const thick = Math.max(1, hl.widthPt);
      shapesXml.push(`<p:sp>
        <p:nvSpPr><p:cNvPr id="${shapeId++}" name="HLine"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${Math.round(hl.x1 * EMU)}" y="${Math.round(hl.y * EMU)}"/><a:ext cx="${Math.max(EMU, Math.round((hl.x2 - hl.x1) * EMU))}" cy="${Math.round(thick * EMU)}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="${hl.colorHex}"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
      </p:sp>`);
    }
    for (const vl of layout.vLines) {
      const thick = Math.max(1, vl.widthPt);
      shapesXml.push(`<p:sp>
        <p:nvSpPr><p:cNvPr id="${shapeId++}" name="VLine"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${Math.round(vl.x * EMU)}" y="${Math.round(vl.y1 * EMU)}"/><a:ext cx="${Math.round(thick * EMU)}" cy="${Math.max(EMU, Math.round((vl.y2 - vl.y1) * EMU))}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="${vl.colorHex}"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
      </p:sp>`);
    }

    // 3. Positioned editable text frames per cell/span group
    const lines = groupSpansIntoLines(layout.spans);
    for (const ln of lines) {
      const cells = splitLineIntoCellsByGap(ln.spans, 14);
      for (const cell of cells) {
        const first = cell.spans[0];
        const szAttr = Math.max(800, Math.min(6000, Math.round(first.fontSize * 100)));
        const runsXml = cell.spans
          .map((sp, idx) => {
            const prefix = idx > 0 && !sp.text.startsWith(' ') ? ' ' : '';
            const boldAttr = sp.bold ? ' b="1"' : '';
            const italAttr = sp.italic ? ' i="1"' : '';
            return `<a:r><a:rPr lang="en-US" sz="${Math.max(800, Math.round(sp.fontSize * 100))}"${boldAttr}${italAttr}><a:solidFill><a:srgbClr val="${sp.colorHex}"/></a:solidFill></a:rPr><a:t>${escapeXml(prefix + sp.text.trim())}</a:t></a:r>`;
          })
          .join('');
        const w = Math.max(40, cell.rightX - cell.x + 12);
        const h = Math.max(16, first.fontSize * 1.45);
        shapesXml.push(`<p:sp>
          <p:nvSpPr><p:cNvPr id="${shapeId++}" name="Text"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="${Math.round(cell.x * EMU)}" y="${Math.round(first.y * EMU)}"/><a:ext cx="${Math.round(w * EMU)}" cy="${Math.round(h * EMU)}"/></a:xfrm>
            <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
            <a:noFill/><a:ln><a:noFill/></a:ln>
          </p:spPr>
          <p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"/><a:lstStyle/><a:p>${runsXml}<a:endParaRPr lang="en-US" sz="${szAttr}"/></a:p></p:txBody>
        </p:sp>`);
      }
    }

    zip.file(
      `ppt/slides/slide${i}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    ${shapesXml.join('\n')}
  </p:spTree></p:cSld>
</p:sld>`
    );
  }

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${Array.from({ length: slideCount }, (_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('\n')}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst>${Array.from({ length: slideCount }, (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldIdLst>
  <p:sldSz cx="${cxEmu}" cy="${cyEmu}"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${Array.from({ length: slideCount }, (_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('\n')}
</Relationships>`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  onProgress?.({ status: 'done', phase: 'PDF to PPTX complete!', percent: 100 });
  return {
    primaryBlob: blob,
    primaryFilename: `${base}.pptx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    primarySize: blob.size,
    summary: `Converted ${slideCount} PDF page(s) into PowerPoint PPTX slides with boxes, lines, and typography (${(blob.size / 1024).toFixed(1)} KB).`,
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
    const slideNames = Object.keys(zip.files)
      .filter(f => /^ppt\/slides\/slide\d+\.xml$/i.test(f))
      .sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0));
    const out: string[] = [];
    for (const sName of slideNames) {
      const xml = (await zip.file(sName)?.async('string')) || '';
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
