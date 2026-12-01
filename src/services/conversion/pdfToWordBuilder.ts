import {
  Document,
  HorizontalPositionRelativeFrom,
  ImageRun,
  ImportedXmlComponent,
  Packer,
  Paragraph,
  TextRun,
  TextWrappingType,
  VerticalPositionRelativeFrom,
  WpsShapeRun,
} from 'docx';
import {
  ExtractedBox,
  ExtractedHLine,
  ExtractedPdfPageLayout,
  ExtractedTextSpan,
  ExtractedVLine,
  extractPdfPageLayout,
  groupSpansIntoLines,
  splitLineIntoCellsByGap,
} from './pdfLayoutExtractor';

export interface PdfToWordBuildResult {
  blob: Blob;
  scannedPagesCount: number;
  extractedCharCount: number;
}

function ptToTwips(pt: number): number {
  return Math.max(0, Math.round(pt * 20));
}

function ptToEmu(pt: number): number {
  return Math.round(pt * 12700);
}

function ptToPx(pt: number): number {
  return Math.max(1, (pt * 96) / 72);
}

function mapDocxFont(family: ExtractedTextSpan['fontFamily']): string {
  if (family === 'mono') return 'Courier New';
  if (family === 'serif') return 'Times New Roman';
  return 'Arial';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildTextRunsXmlFromSpans(spans: ExtractedTextSpan[]): string {
  const sorted = [...spans].sort((a, b) => a.x - b.x);
  const parts: string[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    let prefixSpace = '';
    if (i > 0) {
      const prev = sorted[i - 1];
      const gap = cur.x - (prev.x + prev.w);
      const unit = Math.max(2.5, cur.fontSize * 0.28);
      if (gap > unit * 4) prefixSpace = '  ';
      else if (gap > unit * 0.35 && !prev.text.endsWith(' ') && !cur.text.startsWith(' ')) prefixSpace = ' ';
    }

    const runText = prefixSpace + cur.text.trim();
    if (!runText) continue;

    const szHalfPt = Math.max(12, Math.min(120, Math.round(cur.fontSize * 2)));
    const color = /^[0-9A-Fa-f]{6}$/.test(cur.colorHex || '') ? cur.colorHex.toUpperCase() : '0F172A';
    const fontName = mapDocxFont(cur.fontFamily);
    const boldXml = cur.bold ? '<w:b/><w:bCs/>' : '';
    const italicXml = cur.italic ? '<w:i/><w:iCs/>' : '';

    parts.push(
      `<w:r>` +
        `<w:rPr>` +
          `<w:rFonts w:ascii="${fontName}" w:hAnsi="${fontName}" w:cs="${fontName}"/>` +
          boldXml +
          italicXml +
          `<w:color w:val="${color}"/>` +
          `<w:sz w:val="${szHalfPt}"/><w:szCs w:val="${szHalfPt}"/>` +
        `</w:rPr>` +
        `<w:t xml:space="preserve">${escapeXml(runText)}</w:t>` +
      `</w:r>`
    );
  }

  return parts.length > 0 ? parts.join('') : '<w:r><w:t></w:t></w:r>';
}

function buildPositionedTextShape(
  xPt: number,
  yPt: number,
  wPt: number,
  hPt: number,
  spans: ExtractedTextSpan[],
  shapeId: number,
  zIdx = 1000
): any {
  const xEmu = ptToEmu(Math.max(0, xPt));
  const yEmu = ptToEmu(Math.max(0, yPt));
  const wEmu = ptToEmu(Math.max(18, wPt));
  const hEmu = ptToEmu(Math.max(12, hPt));
  const runsXml = buildTextRunsXmlFromSpans(spans);

  const xml =
    `<w:r>` +
      `<w:drawing>` +
        `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" allowOverlap="1" behindDoc="0" locked="0" layoutInCell="1" relativeHeight="${zIdx}">` +
          `<wp:simplePos x="0" y="0"/>` +
          `<wp:positionH relativeFrom="page"><wp:posOffset>${xEmu}</wp:posOffset></wp:positionH>` +
          `<wp:positionV relativeFrom="page"><wp:posOffset>${yEmu}</wp:posOffset></wp:positionV>` +
          `<wp:extent cx="${wEmu}" cy="${hEmu}"/>` +
          `<wp:effectExtent t="0" r="0" b="0" l="0"/>` +
          `<wp:wrapNone/>` +
          `<wp:docPr id="${shapeId}" name="TextFrame ${shapeId}"/>` +
          `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
          `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
            `<a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">` +
              `<wps:wsp>` +
                `<wps:cNvSpPr txBox="1"/>` +
                `<wps:spPr bwMode="auto">` +
                  `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${wEmu}" cy="${hEmu}"/></a:xfrm>` +
                  `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` +
                  `<a:noFill/>` +
                  `<a:ln><a:noFill/></a:ln>` +
                `</wps:spPr>` +
                `<wps:txbx>` +
                  `<w:txbxContent>` +
                    `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>${runsXml}</w:p>` +
                  `</w:txbxContent>` +
                `</wps:txbx>` +
                `<wps:bodyPr wrap="none" lIns="0" rIns="0" tIns="0" bIns="0"/>` +
              `</wps:wsp>` +
            `</a:graphicData>` +
          `</a:graphic>` +
        `</wp:anchor>` +
      `</w:drawing>` +
    `</w:r>`;

  const parsed = ImportedXmlComponent.fromXmlString(xml);
  return (parsed as any).root[0];
}

function buildVectorBoxShape(box: ExtractedBox, zIdx = 2): WpsShapeRun {
  return new WpsShapeRun({
    type: 'wps',
    transformation: {
      width: ptToPx(Math.max(2, box.w)),
      height: ptToPx(Math.max(2, box.h)),
    },
    solidFill: box.fillHex ? { type: 'rgb', value: box.fillHex } : undefined,
    outline: box.strokeHex
      ? {
        type: 'solidFill',
        solidFillType: 'rgb',
        value: box.strokeHex,
        width: ptToEmu(Math.max(0.5, box.strokeWidthPt)),
      }
      : { type: 'noFill' },
    bodyProperties: {
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
    },
    floating: {
      horizontalPosition: {
        relative: HorizontalPositionRelativeFrom.PAGE,
        offset: ptToEmu(box.x),
      },
      verticalPosition: {
        relative: VerticalPositionRelativeFrom.PAGE,
        offset: ptToEmu(box.y),
      },
      wrap: { type: TextWrappingType.NONE },
      behindDocument: true,
      allowOverlap: true,
      zIndex: zIdx,
    },
    children: [],
  });
}

function buildVectorLineShape(
  x: number,
  y: number,
  w: number,
  h: number,
  colorHex: string,
  zIdx = 2
): WpsShapeRun {
  return new WpsShapeRun({
    type: 'wps',
    transformation: {
      width: ptToPx(Math.max(0.75, w)),
      height: ptToPx(Math.max(0.75, h)),
    },
    solidFill: { type: 'rgb', value: colorHex || 'CBD5E1' },
    outline: { type: 'noFill' },
    bodyProperties: {
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
    },
    floating: {
      horizontalPosition: {
        relative: HorizontalPositionRelativeFrom.PAGE,
        offset: ptToEmu(x),
      },
      verticalPosition: {
        relative: VerticalPositionRelativeFrom.PAGE,
        offset: ptToEmu(y),
      },
      wrap: { type: TextWrappingType.NONE },
      behindDocument: true,
      allowOverlap: true,
      zIndex: zIdx,
    },
    children: [],
  });
}

/**
 * Converts a PDF document to an exact-layout editable Word (.docx) document:
 * - Each PDF page preserves exact page size and zero-drift coordinates in its own Word section.
 * - Background graphics, borders, boxes, fills, divider lines, gradients, and embedded images
 *   are placed strictly behind the text layer (`behindDoc="1"`) at exact page coordinates.
 * - All extracted text is placed in front (`behindDoc="0"`) at exact `(x, y)` PDF coordinates
 *   with `wrap="none"` so text never clips, wraps unexpectedly, or disappears behind graphics.
 */
export async function buildWordDocxFromPdf(
  pdf: any,
  pdfjsLib: any,
  onProgress?: (pct: number, phase: string) => void
): Promise<PdfToWordBuildResult> {
  const numPages = pdf.numPages;
  const pageSections: Array<{
    properties: {
      page: {
        size: { width: number; height: number };
        margin: { top: number; right: number; bottom: number; left: number };
      };
    };
    children: Paragraph[];
  }> = [];

  let scannedPagesCount = 0;
  let extractedCharCount = 0;
  let nextShapeId = 100;

  for (let p = 1; p <= numPages; p++) {
    onProgress?.(
      Math.min(88, Math.round(20 + (p / Math.max(1, numPages)) * 65)),
      `Matching exact PDF image & text layout on page ${p} of ${numPages}...`
    );

    const page = await pdf.getPage(p);
    const layout: ExtractedPdfPageLayout = await extractPdfPageLayout(page, pdfjsLib, {
      renderVisuals: true,
    });

    const pageCharCount = layout.spans.reduce((s, sp) => s + sp.text.trim().length, 0);
    extractedCharCount += pageCharCount;
    if (layout.spans.length === 0 && layout.boxes.length === 0 && layout.hLines.length === 0) {
      scannedPagesCount++;
    }

    const pageRuns: any[] = [];

    // Layer 1: Exact non-text graphics / borders / boxes / fills / images strictly BEHIND text (behindDoc="1")
    if (layout.backgroundGraphicsPng) {
      pageRuns.push(
        new ImageRun({
          type: 'png',
          data: layout.backgroundGraphicsPng,
          transformation: {
            width: ptToPx(layout.pageWidthPt),
            height: ptToPx(layout.pageHeightPt),
          },
          floating: {
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.PAGE,
              offset: 0,
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PAGE,
              offset: 0,
            },
            wrap: { type: TextWrappingType.NONE },
            behindDocument: true,
            allowOverlap: true,
            zIndex: 1,
          },
        })
      );
    } else {
      // Pure vector DrawingML fallback (Node/non-canvas environments or plain graphic vectors)
      for (const bx of layout.boxes) {
        pageRuns.push(buildVectorBoxShape(bx));
      }
      for (const hl of layout.hLines as ExtractedHLine[]) {
        pageRuns.push(buildVectorLineShape(hl.x1, hl.y, hl.x2 - hl.x1, hl.widthPt, hl.colorHex));
      }
      for (const vl of layout.vLines as ExtractedVLine[]) {
        pageRuns.push(buildVectorLineShape(vl.x, vl.y1, vl.widthPt, vl.y2 - vl.y1, vl.colorHex));
      }
      for (const gr of layout.graphics) {
        if (!gr.pngBytes) continue;
        pageRuns.push(
          new ImageRun({
            type: 'png',
            data: gr.pngBytes,
            transformation: { width: ptToPx(gr.w), height: ptToPx(gr.h) },
            floating: {
              horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: ptToEmu(gr.x) },
              verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: ptToEmu(gr.y) },
              wrap: { type: TextWrappingType.NONE },
              behindDocument: true,
              allowOverlap: true,
              zIndex: 5,
            },
          })
        );
      }
    }

    // Layer 2: Scanned fallback notice only if neither canvas nor text exists
    if (layout.spans.length === 0 && !layout.backgroundGraphicsPng) {
      pageRuns.push(
        new TextRun({
          text: '[Blank or scanned image-only page — use Scanned PDF OCR to extract editable text]',
          size: 20,
          color: '64748B',
        })
      );
    }

    // Layer 3: Positioned editable Word text frames at exact (x, y) PDF coordinates in front of background
    const lines = groupSpansIntoLines(layout.spans);
    let textZ = 1000;
    for (const line of lines) {
      const cells = splitLineIntoCellsByGap(line.spans, 14);
      for (let c = 0; c < cells.length; c++) {
        const cell = cells[c];
        const cellW = Math.max(12, cell.rightX - cell.x);
        const maxFont = Math.max(...cell.spans.map(s => s.fontSize), 10);
        const minTop = Math.min(...cell.spans.map(s => s.baselineY - s.fontSize * 0.92));

        const rightRoom =
          c < cells.length - 1
            ? Math.max(cellW + 8, cells[c + 1].x - cell.x - 4)
            : Math.max(cellW + 32, layout.pageWidthPt - cell.x - 4);
        const frameW = Math.min(rightRoom, cellW + Math.max(24, maxFont * 2.2));
        const frameH = Math.max(14, maxFont * 1.55);

        pageRuns.push(
          buildPositionedTextShape(cell.x, minTop, frameW, frameH, cell.spans, nextShapeId++, textZ++)
        );
      }
    }

    pageSections.push({
      properties: {
        page: {
          size: {
            width: ptToTwips(layout.pageWidthPt),
            height: ptToTwips(layout.pageHeightPt),
          },
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
        },
      },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: pageRuns,
        }),
      ],
    });
  }

  const doc = new Document({
    sections:
      pageSections.length > 0
        ? pageSections
        : [
          {
            children: [new Paragraph({ children: [new TextRun({ text: '', size: 22 })] })],
          },
        ],
  });

  const blob = await Packer.toBlob(doc);
  return { blob, scannedPagesCount, extractedCharCount };
}
