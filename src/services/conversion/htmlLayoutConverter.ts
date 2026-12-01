import { jsPDF } from 'jspdf';
import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

function parseCssColor(raw?: string | null): [number, number, number] | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map(c => c + c).join('') : hex[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgbMatch = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
}

function getInlineStyleProp(el: Element, prop: string): string | null {
  const styleAttr = el.getAttribute('style') || '';
  const regex = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = styleAttr.match(regex);
  return m ? m[1].trim() : null;
}

function detectImageFormatFromSrc(src: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (src.startsWith('data:image/png')) return 'PNG';
  if (src.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

function getDataUrlDimensions(dataUrl: string): { w: number; h: number } | null {
  try {
    const b64 = dataUrl.split(',')[1];
    if (!b64) return null;
    const bin = atob(b64.slice(0, 256));
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
      const view = new DataView(bytes.buffer);
      return { w: view.getUint32(16), h: view.getUint32(20) };
    }
    // Scan larger slice for JPEG SOF markers if needed
    const fullBin = atob(b64.slice(0, 8192));
    const jBytes = Uint8Array.from(fullBin, c => c.charCodeAt(0));
    let i = 2;
    while (i < jBytes.length - 9) {
      if (jBytes[i] === 0xff) {
        const m = jBytes[i + 1];
        if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
          return { w: (jBytes[i + 7] << 8) | jBytes[i + 8], h: (jBytes[i + 5] << 8) | jBytes[i + 6] };
        }
        const len = (jBytes[i + 2] << 8) | jBytes[i + 3];
        if (len < 2) break;
        i += 2 + len;
      } else {
        i++;
      }
    }
  } catch {}
  return null;
}

/**
 * Renders structured HTML (including nested divs/sections, multi-line tables, blockquotes,
 * code blocks, lists, inline styling, horizontal dividers, and embedded images) to a multi-page vector PDF.
 */
export function renderStructuredHtmlToPdf(html: string, fallbackTitle?: string): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let cursorY = margin;

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - margin - 26) {
      doc.addPage();
      cursorY = margin;
    }
  };

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(html, 'text/html');
  parsedDoc.querySelectorAll('script, style, meta, link, title, head').forEach(n => n.remove());

  const hasStructuredNodes = parsedDoc.body.children.length > 0;
  if (!hasStructuredNodes) {
    const raw = (parsedDoc.body.textContent || fallbackTitle || '').trim();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    for (const para of raw.split(/\n+/)) {
      const lines = doc.splitTextToSize(para || ' ', contentWidth);
      for (const l of lines) {
        ensureSpace(15);
        doc.text(l, margin, cursorY);
        cursorY += 14.5;
      }
      cursorY += 4;
    }
  }

  const renderTable = (tableEl: Element, xLeft: number, maxW: number) => {
    const rows = Array.from(tableEl.querySelectorAll('tr'));
    if (rows.length === 0) return;

    const numCols = Math.max(...rows.map(r => r.children.length), 1);
    const colWidth = maxW / numCols;

    const renderSingleRow = (row: Element, rowIdx: number) => {
      const isHeader = rowIdx === 0 || row.querySelectorAll('th').length > 0;
      const cellLinesList = Array.from(row.children).map(cell => {
        const txt = (cell.textContent || '').replace(/\s+/g, ' ').trim();
        doc.setFont('helvetica', isHeader ? 'bold' : 'normal');
        doc.setFontSize(isHeader ? 9.5 : 9);
        return doc.splitTextToSize(txt, Math.max(24, colWidth - 10));
      });
      const maxLines = Math.max(1, ...cellLinesList.map(ls => ls.length));
      const rowHeight = Math.max(22, maxLines * 12 + 10);

      if (cursorY + rowHeight > pageHeight - margin - 26) {
        doc.addPage();
        cursorY = margin;
        if (!isHeader && rows[0]) {
          renderSingleRow(rows[0], 0);
        }
      }

      if (isHeader) {
        doc.setFillColor(241, 245, 249);
        doc.rect(xLeft, cursorY, maxW, rowHeight, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
      } else {
        doc.setFillColor(rowIdx % 2 === 0 ? 255 : 250, rowIdx % 2 === 0 ? 255 : 251, rowIdx % 2 === 0 ? 255 : 253);
        doc.rect(xLeft, cursorY, maxW, rowHeight, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
      }

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.75);
      doc.rect(xLeft, cursorY, maxW, rowHeight, 'S');

      for (let c = 0; c < numCols; c++) {
        const cellX = xLeft + c * colWidth;
        if (c > 0) doc.line(cellX, cursorY, cellX, cursorY + rowHeight);
        const lines = cellLinesList[c] || [];
        lines.forEach((ln: string, li: number) => {
          doc.text(ln, cellX + 5, cursorY + 14 + li * 12);
        });
      }
      cursorY += rowHeight;
    };

    rows.forEach((r, idx) => renderSingleRow(r, idx));
    cursorY += 10;
  };

  const renderImageEl = (imgEl: HTMLImageElement, xLeft: number, maxW: number) => {
    const src = imgEl.getAttribute('src') || '';
    if (!src.startsWith('data:image/')) return;
    const dims = getDataUrlDimensions(src);
    const natW = dims?.w || Number(imgEl.getAttribute('width')) || 360;
    const natH = dims?.h || Number(imgEl.getAttribute('height')) || 220;
    const ratio = natH / Math.max(1, natW);
    let drawW = Math.min(maxW, natW);
    let drawH = drawW * ratio;
    if (drawH > 320) {
      drawH = 320;
      drawW = drawH / Math.max(0.05, ratio);
    }
    ensureSpace(drawH + 14);
    try {
      doc.addImage(src, detectImageFormatFromSrc(src), xLeft, cursorY, drawW, drawH);
      cursorY += drawH + 12;
    } catch {}
  };

  const walkNode = (node: Node, xLeft: number, maxW: number, listContext?: { ordered: boolean; idx: number }) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt) return;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85);
      const lines = doc.splitTextToSize(txt, maxW);
      ensureSpace(lines.length * 14.5 + 4);
      doc.text(lines, xLeft, cursorY);
      cursorY += lines.length * 14.5 + 4;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === 'hr') {
      ensureSpace(14);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.8);
      doc.line(xLeft, cursorY, xLeft + maxW, cursorY);
      cursorY += 12;
      return;
    }

    if (tag === 'img') {
      renderImageEl(el as HTMLImageElement, xLeft, maxW);
      return;
    }

    if (tag === 'table') {
      renderTable(el, xLeft, maxW);
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children).filter(c => c.tagName.toLowerCase() === 'li');
      items.forEach((li, idx) => walkNode(li, xLeft + 12, maxW - 12, { ordered: tag === 'ol', idx: idx + 1 }));
      cursorY += 4;
      return;
    }

    if (tag === 'li') {
      const directText = (el.textContent || '').replace(/\s+/g, ' ').trim();
      const hasSubList = Boolean(el.querySelector('ul, ol, table'));
      if (!hasSubList && directText) {
        const bullet = listContext?.ordered ? `${listContext.idx}. ` : '• ';
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(`${bullet}${directText}`, maxW - 8);
        ensureSpace(lines.length * 14.5 + 4);
        doc.text(lines, xLeft, cursorY);
        cursorY += lines.length * 14.5 + 4;
        return;
      }
    }

    if (tag === 'blockquote' || tag === 'pre') {
      const raw = (el.textContent || '').trim();
      if (!raw) return;
      const isCode = tag === 'pre';
      doc.setFont(isCode ? 'courier' : 'helvetica', isCode ? 'normal' : 'italic');
      doc.setFontSize(isCode ? 9.5 : 10);
      const lines = doc.splitTextToSize(raw, maxW - 20);
      const boxH = lines.length * 13.5 + 14;
      ensureSpace(boxH + 8);
      doc.setFillColor(isCode ? 241 : 248, isCode ? 245 : 250, isCode ? 249 : 252);
      doc.rect(xLeft, cursorY, maxW, boxH, 'F');
      doc.setFillColor(37, 99, 235);
      doc.rect(xLeft, cursorY, 3, boxH, 'F');
      if (isCode) {
        doc.setDrawColor(203, 213, 225);
        doc.rect(xLeft, cursorY, maxW, boxH, 'S');
      }
      doc.setTextColor(30, 41, 59);
      doc.text(lines, xLeft + 10, cursorY + 14);
      cursorY += boxH + 10;
      return;
    }

    if (/^h[1-6]$/.test(tag)) {
      const level = parseInt(tag[1], 10) || 2;
      const fontSize = Math.max(11.5, 19 - (level - 1) * 2);
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      const color = parseCssColor(getInlineStyleProp(el, 'color')) || [15, 23, 42];
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines = doc.splitTextToSize(text, maxW);
      ensureSpace(lines.length * (fontSize + 4) + 12);
      cursorY += 5;
      doc.text(lines, xLeft, cursorY);
      cursorY += lines.length * (fontSize + 4) + 4;
      if (level <= 2) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.7);
        doc.line(xLeft, cursorY - 2, xLeft + maxW, cursorY - 2);
        cursorY += 6;
      }
      return;
    }

    // Container / boxed element with inline border or background styling
    const bgCss = parseCssColor(getInlineStyleProp(el, 'background') || getInlineStyleProp(el, 'background-color'));
    const hasBorder = Boolean(getInlineStyleProp(el, 'border'));
    const hasBlockChildren = Array.from(el.children).some(ch =>
      /^(div|section|article|header|main|p|h[1-6]|table|ul|ol|blockquote|pre|hr|img)$/i.test(ch.tagName)
    );

    if ((bgCss || hasBorder) && !hasBlockChildren) {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(txt, maxW - 18);
        const boxH = lines.length * 14 + 14;
        ensureSpace(boxH + 8);
        if (bgCss) {
          doc.setFillColor(bgCss[0], bgCss[1], bgCss[2]);
          doc.rect(xLeft, cursorY, maxW, boxH, 'F');
        }
        if (hasBorder) {
          const borderCol = parseCssColor(getInlineStyleProp(el, 'border-color')) || [203, 213, 225];
          doc.setDrawColor(borderCol[0], borderCol[1], borderCol[2]);
          doc.setLineWidth(0.8);
          doc.rect(xLeft, cursorY, maxW, boxH, 'S');
        }
        const fg = parseCssColor(getInlineStyleProp(el, 'color')) || [30, 41, 59];
        doc.setTextColor(fg[0], fg[1], fg[2]);
        doc.text(lines, xLeft + 9, cursorY + 14);
        cursorY += boxH + 8;
        return;
      }
    }

    if (hasBlockChildren) {
      for (const child of Array.from(el.childNodes)) {
        walkNode(child, xLeft, maxW);
      }
      return;
    }

    // Leaf paragraph / inline text possibly containing embedded <img> tags
    const embeddedImgs = Array.from(el.querySelectorAll('img'));
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt) {
      const hasStrong = Boolean(el.querySelector('strong, b')) && txt.length < 140 && el.textContent === el.querySelector('strong, b')?.textContent;
      doc.setFont('helvetica', hasStrong ? 'bold' : 'normal');
      doc.setFontSize(10.5);
      const fg = parseCssColor(getInlineStyleProp(el, 'color')) || [51, 65, 85];
      doc.setTextColor(fg[0], fg[1], fg[2]);
      const lines = doc.splitTextToSize(txt, maxW);
      ensureSpace(lines.length * 14.5 + 8);
      doc.text(lines, xLeft, cursorY);
      cursorY += lines.length * 14.5 + 6;
    }
    for (const im of embeddedImgs) {
      renderImageEl(im, xLeft, maxW);
    }
  };

  if (hasStructuredNodes) {
    for (const node of Array.from(parsedDoc.body.childNodes)) {
      walkNode(node, margin, contentWidth);
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 18, { align: 'center' });
  }

  return doc.output('blob');
}

function collectInlineRuns(node: Node, style: { bold?: boolean; italics?: boolean; underline?: boolean; code?: boolean; color?: string } = {}): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const val = node.textContent || '';
    if (!val) return [];
    return [
      new TextRun({
        text: val,
        bold: style.bold,
        italics: style.italics,
        underline: style.underline ? {} : undefined,
        font: style.code ? 'Courier New' : 'Calibri',
        size: style.code ? 20 : 22,
        color: style.color || '1E293B',
      }),
    ];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return [new TextRun({ break: 1 })];
  const nextStyle = {
    bold: style.bold || tag === 'strong' || tag === 'b',
    italics: style.italics || tag === 'em' || tag === 'i',
    underline: style.underline || tag === 'u',
    code: style.code || tag === 'code',
    color: style.color,
  };
  const runs: TextRun[] = [];
  for (const ch of Array.from(el.childNodes)) {
    runs.push(...collectInlineRuns(ch, nextStyle));
  }
  return runs;
}

/**
 * Recursively converts structured HTML into an editable OpenXML Word (.docx) document,
 * preserving bordered tables, headings, lists, blockquotes, code blocks, horizontal rules, and inline formatting.
 */
export async function convertStructuredHtmlToDocxBlob(html: string): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  parsed.querySelectorAll('script, style, meta, link, title, head').forEach(n => n.remove());

  const children: Array<Paragraph | Table> = [];
  const usableDxa = 9600;

  const walk = (node: Node, listCtx?: { ordered: boolean; idx: number; depth: number }) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent || '').trim();
      if (t) children.push(new Paragraph({ children: [new TextRun({ text: t, size: 22 })] }));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === 'hr') {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 4 } },
          children: [],
        })
      );
      return;
    }

    if (/^h[1-6]$/.test(tag)) {
      const level = parseInt(tag[1], 10);
      const headingMap: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
        1: HeadingLevel.HEADING_1,
        2: HeadingLevel.HEADING_2,
        3: HeadingLevel.HEADING_3,
        4: HeadingLevel.HEADING_4,
      };
      const runs = collectInlineRuns(el, { bold: true, color: '0F172A' });
      const sized = runs.map(
        () =>
          new TextRun({
            text: (el.textContent || '').trim(),
            bold: true,
            size: Math.max(22, 34 - (level - 1) * 4),
            color: '0F172A',
          })
      );
      children.push(
        new Paragraph({
          heading: headingMap[level] || HeadingLevel.HEADING_3,
          spacing: { before: 180, after: 80 },
          children: sized.length > 0 ? [sized[0]] : [new TextRun({ text: '' })],
        })
      );
      return;
    }

    if (tag === 'table') {
      const trs = Array.from(el.querySelectorAll('tr'));
      if (trs.length === 0) return;
      const numCols = Math.max(...trs.map(r => r.children.length), 1);
      const colW = Math.floor(usableDxa / numCols);
      const colWidths = Array(numCols).fill(colW);

      const rows = trs.map((tr, rIdx) => {
        const isHeader = rIdx === 0 || tr.querySelectorAll('th').length > 0;
        const cells = Array.from({ length: numCols }, (_, cIdx) => {
          const cellEl = tr.children[cIdx];
          const runs = cellEl ? collectInlineRuns(cellEl, { bold: isHeader, color: isHeader ? '0F172A' : '334155' }) : [];
          return new TableCell({
            width: { size: colW, type: WidthType.DXA },
            shading: isHeader
              ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' }
              : rIdx % 2 === 1
                ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F8FAFC' }
                : undefined,
            borders: {
              top: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
              left: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
              right: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
            },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: [new Paragraph({ children: runs.length > 0 ? runs : [new TextRun({ text: '' })] })],
          });
        });
        return new TableRow({ children: cells });
      });

      children.push(
        new Table({
          layout: TableLayoutType.FIXED,
          width: { size: colW * numCols, type: WidthType.DXA },
          columnWidths: colWidths,
          rows,
        })
      );
      children.push(new Paragraph({ spacing: { before: 80, after: 40 }, children: [] }));
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children).filter(c => c.tagName.toLowerCase() === 'li');
      const depth = listCtx ? listCtx.depth + 1 : 0;
      items.forEach((li, i) => walk(li, { ordered: tag === 'ol', idx: i + 1, depth }));
      return;
    }

    if (tag === 'li') {
      const prefix = listCtx?.ordered ? `${listCtx.idx}. ` : '• ';
      const runs = collectInlineRuns(el);
      children.push(
        new Paragraph({
          indent: { left: 360 * ((listCtx?.depth ?? 0) + 1) },
          spacing: { before: 40, after: 40 },
          children: [new TextRun({ text: prefix, bold: true, size: 22 }), ...runs],
        })
      );
      return;
    }

    if (tag === 'blockquote' || tag === 'pre') {
      const isCode = tag === 'pre';
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 100 },
          indent: { left: 240, right: 120 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: isCode ? 'F1F5F9' : 'F8FAFC' },
          border: {
            left: { style: BorderStyle.SINGLE, size: 18, color: '2563EB', space: 8 },
          },
          children: [
            new TextRun({
              text: (el.textContent || '').trim(),
              font: isCode ? 'Courier New' : 'Calibri',
              italics: !isCode,
              size: isCode ? 20 : 22,
              color: '334155',
            }),
          ],
        })
      );
      return;
    }

    const hasBlockChildren = Array.from(el.children).some(ch =>
      /^(div|section|article|header|main|p|h[1-6]|table|ul|ol|blockquote|pre|hr)$/i.test(ch.tagName)
    );
    if (hasBlockChildren) {
      for (const ch of Array.from(el.childNodes)) walk(ch, listCtx);
      return;
    }

    const runs = collectInlineRuns(el);
    if (runs.length > 0) {
      children.push(new Paragraph({ spacing: { before: 60, after: 80 }, children: runs }));
    }
  };

  for (const ch of Array.from(parsed.body.childNodes)) {
    walk(ch);
  }

  const doc = new Document({
    sections: [
      {
        children: children.length > 0 ? children : [new Paragraph({ children: [new TextRun({ text: '', size: 22 })] })],
      },
    ],
  });
  return Packer.toBlob(doc);
}
