import {
  PDFDocument,
  PDFName,
  StandardFonts,
  rgb,
  degrees,
  PageSizes,
} from 'pdf-lib';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { getPdfJs } from '../../utils/pdfjsSetup';
const pdfjsLib = getPdfJs();
import { createWorker } from 'tesseract.js';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

export interface PdfPagePlanItem {
  sourceFileIndex: number; // 0 = primary PDF, 1+ = appended PDFs, -1 = blank page
  sourcePageIndex: number; // 0-based page index inside source PDF
  rotationDeg?: number; // extra degrees (0, 90, 180, 270)
}

export type PdfCanvasOverlay =
  | {
      id: string;
      type: 'text';
      pagePos: number; // 0-based index inside the arranged output PDF
      xRatio: number;
      yRatio: number;
      text: string;
      fontSize: number;
      colorHex: string;
    }
  | {
      id: string;
      type: 'image' | 'signature';
      pagePos: number;
      xRatio: number;
      yRatio: number;
      wRatio: number;
      dataUrl: string;
      aspect: number; // height / width
    }
  | {
      id: string;
      type: 'redact';
      pagePos: number;
      xRatio: number;
      yRatio: number;
      wRatio: number;
      hRatio: number;
    }
  | {
      id: string;
      type: 'highlight' | 'whiteout';
      pagePos: number;
      xRatio: number;
      yRatio: number;
      wRatio: number;
      hRatio: number;
      colorHex: string;
      style?: 'highlight' | 'underline' | 'strikeout' | 'whiteout';
    }
  | {
      id: string;
      type: 'shape';
      pagePos: number;
      xRatio: number;
      yRatio: number;
      wRatio: number;
      hRatio: number;
      colorHex: string;
      shape?: 'rectangle' | 'circle';
    };

export interface PdfEditorPlan {
  pages: PdfPagePlanItem[];
  overlays: PdfCanvasOverlay[];
  watermark?: { text: string; opacity?: number };
  pageNumbers?: boolean;
  headerText?: string;
  footerText?: string;
  cropMarginPt?: number;
  pageSize?: 'original' | 'A4' | 'Letter' | 'Legal' | 'A3';
  orientation?: 'original' | 'portrait' | 'landscape';
  documentMeta?: { title?: string; author?: string; subject?: string; keywords?: string };
  userPassword?: string;
}

export interface PdfJobOptions {
  pageRanges?: string; // e.g. "1-3, 5, 7-9"
  pageOrder?: number[]; // 1-based page indices for rearrange
  pageIndex?: number; // 1-based target page for overlay/highlight/shape/image/sign
  rotateDegrees?: 90 | 180 | 270;
  text?: string;
  x?: number;
  y?: number;
  xRatio?: number; // 0..1 relative from left
  yRatio?: number; // 0..1 relative from top
  wRatio?: number; // 0..1 relative width
  hRatio?: number; // 0..1 relative height
  fontSize?: number;
  colorHex?: string;
  shapeType?: 'rectangle' | 'circle' | 'callout';
  headerText?: string;
  footerText?: string;
  watermarkText?: string;
  opacity?: number;
  cropMarginPt?: number;
  pageSize?: 'A4' | 'Letter' | 'Legal' | 'A3';
  orientation?: 'portrait' | 'landscape';
  blankInsertAt?: number; // 1-based index
  compressionMode?: 'lossless' | 'balanced' | 'strong';
  userPassword?: string;
  ownerPassword?: string;
  allowPrinting?: boolean;
  allowCopying?: boolean;
  allowModifying?: boolean;
  allowAnnotating?: boolean;
  redactRegions?: Array<{ pageIndex: number; xRatio: number; yRatio: number; wRatio: number; hRatio: number }>;
  signatureDataUrl?: string;
  imageFile?: File;
  quality?: number; // 0.3..0.95 for raster compression
  ocrLanguage?: string;
  editorPlan?: PdfEditorPlan;
}

/**
 * Sanitizes text for WinAnsi StandardFonts so Unicode characters never crash pdf-lib drawText.
 */
function safePdfText(input: string): string {
  return String(input || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/[^\x20-\xFF]/g, '?');
}

export interface PdfProcessResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  summary: string;
  reportData?: Record<string, any>;
  extraItems?: Array<{ name: string; blob: Blob; mimeType: string }>;
}

/**
 * Parses 1-based page expression ("1-3, 5, 8-") cleanly into validated 0-based indices
 */
export function parsePageRangeExpression(expr: string, totalPages: number): number[] {
  if (!expr || !expr.trim()) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const indices: number[] = [];
  const seen = new Set<number>();
  const parts = expr.split(',').map(s => s.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [aRaw, bRaw] = part.split('-').map(s => s.trim());
      const start = Math.max(1, parseInt(aRaw, 10) || 1);
      const end = Math.min(totalPages, parseInt(bRaw || String(totalPages), 10) || totalPages);
      for (let p = start; p <= end; p++) {
        if (!seen.has(p - 1)) {
          seen.add(p - 1);
          indices.push(p - 1);
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= totalPages && !seen.has(p - 1)) {
        seen.add(p - 1);
        indices.push(p - 1);
      }
    }
  }
  return indices;
}

function hexToRgbTuple(hex = '#1E293B'): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(isNaN)) return [0.12, 0.16, 0.23];
  return [r / 255, g / 255, b / 255];
}

async function renderPdfPageToCanvas(page: any, scale = 1.5): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas;
}

export async function inspectPdfInfo(file: File): Promise<{
  pageCount: number;
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
  isEncrypted: boolean;
  hasFormFields: boolean;
  hasSignatures: boolean;
  pageDimensions: Array<{ page: number; widthPt: number; heightPt: number }>;
}> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const rawStr = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 250000)));
  const isEncrypted = /\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</.test(rawStr);
  const hasSignatures = /\/Type\s*\/Sig\b|\/ByteRange\b/.test(rawStr);

  const safeMeta = <T,>(fn: () => T): T | undefined => {
    try { return fn(); } catch { return undefined; }
  };

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const fields = safeMeta(() => doc.getForm().getFields()) || [];
  const pages = doc.getPages();

  return {
    pageCount: pages.length,
    title: isEncrypted ? undefined : safeMeta(() => doc.getTitle()),
    author: isEncrypted ? undefined : safeMeta(() => doc.getAuthor()),
    subject: isEncrypted ? undefined : safeMeta(() => doc.getSubject()),
    creator: isEncrypted ? undefined : safeMeta(() => doc.getCreator()),
    producer: isEncrypted ? undefined : safeMeta(() => doc.getProducer()),
    creationDate: isEncrypted ? undefined : safeMeta(() => doc.getCreationDate()?.toISOString()),
    modificationDate: isEncrypted ? undefined : safeMeta(() => doc.getModificationDate()?.toISOString()),
    isEncrypted,
    hasFormFields: fields.length > 0,
    hasSignatures,
    pageDimensions: pages.slice(0, 20).map((p, idx) => {
      const sz = p.getSize();
      return { page: idx + 1, widthPt: Math.round(sz.width), heightPt: Math.round(sz.height) };
    }),
  };
}

/**
 * Extracts text per page using PDF.js with positional line reconstruction
 */
export async function extractPdfStructuredText(file: File): Promise<{
  numPages: number;
  pages: Array<{ pageNumber: number; text: string; lines: Array<{ y: number; text: string; cells: string[] }> }>;
}> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pages: Array<{ pageNumber: number; text: string; lines: Array<{ y: number; text: string; cells: string[] }> }> = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const items = (tc.items as any[]).filter(i => i.str && i.str.trim());
    items.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]);

    const lines: Array<{ y: number; text: string; cells: string[] }> = [];
    let currentLine: any[] = [];
    let currentY: number | null = null;

    for (const item of items) {
      const y = Math.round(item.transform[5]);
      if (currentY === null || Math.abs(y - currentY) <= 4) {
        currentLine.push(item);
        if (currentY === null) currentY = y;
      } else {
        currentLine.sort((a, b) => a.transform[4] - b.transform[4]);
        lines.push({
          y: currentY,
          text: currentLine.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim(),
          cells: currentLine.map(i => i.str.trim()),
        });
        currentLine = [item];
        currentY = y;
      }
    }
    if (currentLine.length > 0 && currentY !== null) {
      currentLine.sort((a, b) => a.transform[4] - b.transform[4]);
      lines.push({
        y: currentY,
        text: currentLine.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim(),
        cells: currentLine.map(i => i.str.trim()),
      });
    }

    pages.push({
      pageNumber: p,
      text: lines.map(l => l.text).join('\n'),
      lines,
    });
  }

  return { numPages: pdf.numPages, pages };
}

/**
 * Extracts embedded raster images from a PDF by inspecting page resources / XObjects via PDF.js
 */
export async function extractImagesFromPdf(file: File): Promise<{
  images: Array<{ name: string; blob: Blob; width: number; height: number }>;
  zipBlob: Blob;
}> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const extracted: Array<{ name: string; blob: Blob; width: number; height: number }> = [];
  const zip = new JSZip();
  const seenKeys = new Set<string>();

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const opList = await page.getOperatorList();
    // Ensure page resources load by fetching viewport & triggering objs resolution
    await page.getViewport({ scale: 1 });

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      if (fn === pdfjsLib.OPS.paintImageXObject || fn === pdfjsLib.OPS.paintInlineImageXObject) {
        const arg = opList.argsArray[i]?.[0];
        if (!arg) continue;
        const imgObj = typeof arg === 'string' && page.objs.has(arg) ? page.objs.get(arg) : arg;
        if (!imgObj || !imgObj.data || !imgObj.width || !imgObj.height) continue;

        const key = `${imgObj.width}x${imgObj.height}_${imgObj.data.length}_${p}_${i}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const canvas = document.createElement('canvas');
        canvas.width = imgObj.width;
        canvas.height = imgObj.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        const imgData = ctx.createImageData(imgObj.width, imgObj.height);
        const src: Uint8ClampedArray = imgObj.data;
        const dst = imgData.data;

        if (src.length === imgObj.width * imgObj.height * 4) {
          dst.set(src);
        } else if (src.length === imgObj.width * imgObj.height * 3) {
          for (let px = 0, j = 0; px < src.length; px += 3, j += 4) {
            dst[j] = src[px];
            dst[j + 1] = src[px + 1];
            dst[j + 2] = src[px + 2];
            dst[j + 3] = 255;
          }
        } else if (src.length === imgObj.width * imgObj.height) {
          for (let px = 0, j = 0; px < src.length; px++, j += 4) {
            dst[j] = dst[j + 1] = dst[j + 2] = src[px];
            dst[j + 3] = 255;
          }
        } else {
          continue;
        }

        ctx.putImageData(imgData, 0, 0);
        const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'));
        if (blob) {
          const name = `pdf_p${p}_img_${extracted.length + 1}.png`;
          extracted.push({ name, blob, width: imgObj.width, height: imgObj.height });
          zip.file(name, blob);
        }
      }
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { images: extracted, zipBlob };
}

export async function applyPdfEditorPlan(
  files: File[],
  plan: PdfEditorPlan,
  onProgress?: (pct: number, msg: string) => void
): Promise<PdfProcessResult> {
  if (files.length === 0) throw new Error('Please open a PDF file first.');
  if (!plan.pages || plan.pages.length === 0) throw new Error('The PDF must keep at least 1 page.');

  onProgress?.(15, 'Loading PDF pages...');
  const baseName = files[0].name.replace(/\.[^/.]+$/, '');
  const sourceDocs = await Promise.all(
    files.map(async f => PDFDocument.load(new Uint8Array(await f.arrayBuffer()), { ignoreEncryption: true }))
  );

  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.HelveticaBold);
  const regFont = await outDoc.embedFont(StandardFonts.Helvetica);

  // 1. Assemble pages in exact user order (supports rearrange, duplicate, extract, delete, append PDF, blank page & per-page rotation)
  for (let i = 0; i < plan.pages.length; i++) {
    onProgress?.(20 + Math.round(((i + 1) / plan.pages.length) * 35), `Arranging page ${i + 1} of ${plan.pages.length}...`);
    const spec = plan.pages[i];
    if (spec.sourceFileIndex < 0) {
      const p = outDoc.addPage(PageSizes.A4);
      if (spec.rotationDeg) p.setRotation(degrees(spec.rotationDeg % 360));
      continue;
    }
    const srcDoc = sourceDocs[spec.sourceFileIndex] || sourceDocs[0];
    const safeIdx = Math.max(0, Math.min(srcDoc.getPageCount() - 1, spec.sourcePageIndex));
    const [copied] = await outDoc.copyPages(srcDoc, [safeIdx]);
    if (spec.rotationDeg) {
      const cur = copied.getRotation().angle;
      copied.setRotation(degrees((cur + spec.rotationDeg) % 360));
    }
    outDoc.addPage(copied);
  }

  const targetSizeMap: Record<string, [number, number]> = {
    A4: PageSizes.A4,
    Letter: PageSizes.Letter,
    Legal: PageSizes.Legal,
    A3: PageSizes.A3,
  };

  // 2. Apply Page Size / Orientation / Crop Margins
  const outPages = outDoc.getPages();
  const totalOut = outPages.length;
  for (const page of outPages) {
    const cur = page.getSize();
    let [w, h] = plan.pageSize && plan.pageSize !== 'original' ? (targetSizeMap[plan.pageSize] || [cur.width, cur.height]) : [cur.width, cur.height];
    if (plan.orientation === 'landscape' && h > w) [w, h] = [h, w];
    if (plan.orientation === 'portrait' && w > h) [w, h] = [h, w];
    if (w !== cur.width || h !== cur.height) page.setSize(w, h);

    if (plan.cropMarginPt && plan.cropMarginPt > 0 && w > plan.cropMarginPt * 2 + 50 && h > plan.cropMarginPt * 2 + 50) {
      page.setCropBox(plan.cropMarginPt, plan.cropMarginPt, w - plan.cropMarginPt * 2, h - plan.cropMarginPt * 2);
    }
  }

  // 3. Apply Vector Overlays (Text, Images, Signatures)
  onProgress?.(65, 'Applying text, pictures, and signatures...');
  const embedCache = new Map<string, any>();

  for (const ov of plan.overlays) {
    if (ov.pagePos < 0 || ov.pagePos >= totalOut) continue;
    const page = outPages[ov.pagePos];
    const { width, height } = page.getSize();

    if (ov.type === 'text') {
      const [r, g, b] = hexToRgbTuple(ov.colorHex);
      const drawX = Math.max(8, Math.min(width - 24, ov.xRatio * width));
      const drawY = Math.max(12, Math.min(height - 16, height - ov.yRatio * height - ov.fontSize));
      const lines = safePdfText(ov.text || 'Note').split('\n');
      lines.forEach((line, lineIdx) => {
        page.drawText(line, {
          x: drawX,
          y: Math.max(10, drawY - lineIdx * (ov.fontSize * 1.25)),
          size: ov.fontSize || 14,
          font: regFont,
          color: rgb(r, g, b),
        });
      });
    } else if (ov.type === 'image' || ov.type === 'signature') {
      if (!ov.dataUrl || !ov.dataUrl.includes(',')) continue;
      let embedded = embedCache.get(ov.dataUrl);
      if (!embedded) {
        const mimeMatch = ov.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!mimeMatch) continue;
        const raw = atob(mimeMatch[2]);
        const bytes = new Uint8Array(raw.length);
        for (let k = 0; k < raw.length; k++) bytes[k] = raw.charCodeAt(k);
        embedded = mimeMatch[1].includes('png') ? await outDoc.embedPng(bytes) : await outDoc.embedJpg(bytes);
        embedCache.set(ov.dataUrl, embedded);
      }
      const targetW = Math.max(24, Math.min(width - 16, ov.wRatio * width));
      const aspect = ov.aspect || (embedded.height / Math.max(1, embedded.width));
      const targetH = Math.max(14, targetW * aspect);
      const drawX = Math.max(6, Math.min(width - targetW - 6, ov.xRatio * width));
      const drawY = Math.max(6, Math.min(height - targetH - 6, height - ov.yRatio * height - targetH));
      page.drawImage(embedded, {
        x: drawX,
        y: drawY,
        width: targetW,
        height: targetH,
      });
    } else if (ov.type === 'highlight' || ov.type === 'whiteout') {
      const rectW = Math.max(18, ov.wRatio * width);
      const rectH = Math.max(6, ov.hRatio * height);
      const drawX = Math.max(4, ov.xRatio * width);
      const drawY = Math.max(4, height - ov.yRatio * height - rectH);
      const [r, g, b] = ov.type === 'whiteout' ? [1, 1, 1] : hexToRgbTuple(ov.colorHex || '#FACC15');
      if (ov.style === 'underline' || ov.style === 'strikeout') {
        const lineY = ov.style === 'underline' ? drawY + 2 : drawY + rectH / 2;
        page.drawRectangle({
          x: drawX,
          y: lineY,
          width: rectW,
          height: 2,
          color: rgb(r, g, b),
          opacity: 0.9,
        });
      } else {
        page.drawRectangle({
          x: drawX,
          y: drawY,
          width: rectW,
          height: rectH,
          color: rgb(r, g, b),
          opacity: ov.type === 'whiteout' ? 1 : 0.4,
        });
      }
    } else if (ov.type === 'shape') {
      const rectW = Math.max(20, ov.wRatio * width);
      const rectH = Math.max(20, ov.hRatio * height);
      const drawX = Math.max(4, ov.xRatio * width);
      const drawY = Math.max(4, height - ov.yRatio * height - rectH);
      const [r, g, b] = hexToRgbTuple(ov.colorHex || '#2563EB');
      if (ov.shape === 'circle') {
        const rad = Math.min(rectW, rectH) / 2;
        page.drawCircle({
          x: drawX + rad,
          y: drawY + rad,
          size: rad,
          borderColor: rgb(r, g, b),
          borderWidth: 2,
          color: rgb(r, g, b),
          opacity: 0.14,
        });
      } else {
        page.drawRectangle({
          x: drawX,
          y: drawY,
          width: rectW,
          height: rectH,
          borderColor: rgb(r, g, b),
          borderWidth: 2,
          color: rgb(r, g, b),
          opacity: 0.1,
        });
      }
    }
  }

  if (plan.documentMeta) {
    if (plan.documentMeta.title !== undefined) outDoc.setTitle(plan.documentMeta.title);
    if (plan.documentMeta.author !== undefined) outDoc.setAuthor(plan.documentMeta.author);
    if (plan.documentMeta.subject !== undefined) outDoc.setSubject(plan.documentMeta.subject);
    if (plan.documentMeta.keywords) {
      outDoc.setKeywords(plan.documentMeta.keywords.split(/[;,]/).map(s => s.trim()).filter(Boolean));
    }
  }

  // 4. Watermark, Page Numbers, Header / Footer
  if (plan.watermark?.text?.trim()) {
    const wm = safePdfText(plan.watermark.text.trim());
    const op = plan.watermark.opacity ?? 0.22;
    for (const page of outPages) {
      const { width, height } = page.getSize();
      page.drawText(wm, {
        x: width * 0.16,
        y: height * 0.44,
        size: 36,
        font,
        color: rgb(0.55, 0.58, 0.65),
        opacity: op,
        rotate: degrees(35),
      });
    }
  }

  if (plan.pageNumbers || plan.headerText?.trim() || plan.footerText?.trim()) {
    outPages.forEach((page, idx) => {
      const { width, height } = page.getSize();
      if (plan.headerText?.trim()) {
        page.drawText(safePdfText(plan.headerText.trim()), {
          x: 40,
          y: height - 28,
          size: 9,
          font: regFont,
          color: rgb(0.35, 0.4, 0.48),
        });
      }
      if (plan.footerText?.trim()) {
        page.drawText(safePdfText(plan.footerText.trim()), {
          x: 40,
          y: 20,
          size: 9,
          font: regFont,
          color: rgb(0.35, 0.4, 0.48),
        });
      }
      if (plan.pageNumbers) {
        page.drawText(`Page ${idx + 1} of ${totalOut}`, {
          x: width / 2 - 28,
          y: 20,
          size: 10,
          font: regFont,
          color: rgb(0.35, 0.4, 0.48),
        });
      }
    });
  }

  let savedBytes = await outDoc.save({ useObjectStreams: true });

  // 5. Permanent Redactions (burn pixel blackouts unrecoverably if redact boxes exist)
  const redactOverlays = plan.overlays.filter((o): o is Extract<PdfCanvasOverlay, { type: 'redact' }> => o.type === 'redact');
  if (redactOverlays.length > 0) {
    onProgress?.(82, 'Burning permanent redaction blocks...');
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(savedBytes) }).promise;
    const redactedDoc = await PDFDocument.create();
    const loadedForCopy = await PDFDocument.load(savedBytes);
    const redactedPages = new Set(redactOverlays.map(r => r.pagePos));

    for (let p = 1; p <= pdf.numPages; p++) {
      const zeroIdx = p - 1;
      if (!redactedPages.has(zeroIdx)) {
        const [copied] = await redactedDoc.copyPages(loadedForCopy, [zeroIdx]);
        redactedDoc.addPage(copied);
        continue;
      }
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(page, 1.75);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#000000';
      for (const r of redactOverlays.filter(b => b.pagePos === zeroIdx)) {
        ctx.fillRect(r.xRatio * canvas.width, r.yRatio * canvas.height, r.wRatio * canvas.width, r.hRatio * canvas.height);
      }
      const jpgBlob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.93));
      if (jpgBlob) {
        const img = await redactedDoc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
        const np = redactedDoc.addPage([vp.width, vp.height]);
        np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
    }
    savedBytes = await redactedDoc.save({ useObjectStreams: true });
  }

  if (plan.userPassword?.trim()) {
    savedBytes = await encryptPDF(savedBytes, plan.userPassword.trim(), {
      ownerPassword: plan.userPassword.trim(),
      allowPrinting: true,
      allowCopying: true,
      allowModifying: false,
      allowAnnotating: true,
    });
  }

  return {
    blob: new Blob([savedBytes as unknown as BlobPart], { type: 'application/pdf' }),
    filename: `${baseName}_edited.pdf`,
    mimeType: 'application/pdf',
    summary: `Saved "${baseName}_edited.pdf" (${totalOut} pages, ${(savedBytes.byteLength / 1024).toFixed(1)} KB).`,
  };
}

/**
 * Main dispatcher for all PDF tools
 */
export async function executePdfTool(
  toolId: string,
  files: File[],
  opts: PdfJobOptions = {},
  onProgress?: (pct: number, msg: string) => void
): Promise<PdfProcessResult> {
  if (files.length === 0) throw new Error('Please upload at least one PDF file.');
  if (opts.editorPlan) {
    return applyPdfEditorPlan(files, opts.editorPlan, onProgress);
  }
  const primary = files[0];
  const baseName = primary.name.replace(/\.[^/.]+$/, '');
  const primaryBytes = new Uint8Array(await primary.arrayBuffer());

  // 1. Merge PDF
  if (toolId === 'merge-pdf') {
    if (files.length < 2) throw new Error('Select 2 or more PDF files to merge.');
    const merged = await PDFDocument.create();
    for (let i = 0; i < files.length; i++) {
      onProgress?.(Math.round(((i + 1) / files.length) * 85), `Merging ${files[i].name}...`);
      const doc = await PDFDocument.load(new Uint8Array(await files[i].arrayBuffer()), { ignoreEncryption: true });
      const copied = await merged.copyPages(doc, doc.getPageIndices());
      copied.forEach(p => merged.addPage(p));
    }
    const out = await merged.save();
    return {
      blob: new Blob([out as unknown as BlobPart], { type: 'application/pdf' }),
      filename: `${baseName}_merged.pdf`,
      mimeType: 'application/pdf',
      summary: `Merged ${files.length} PDF files (${merged.getPageCount()} pages total).`,
    };
  }

  // 2. Compare two PDFs
  if (toolId === 'compare-pdfs') {
    if (files.length < 2) throw new Error('Upload 2 PDF files to compare.');
    onProgress?.(30, 'Extracting text from both PDF documents...');
    const [a, b] = await Promise.all([extractPdfStructuredText(files[0]), extractPdfStructuredText(files[1])]);
    const diffs: Array<{ page: number; status: string; onlyInFirst: string[]; onlyInSecond: string[] }> = [];
    const maxP = Math.max(a.numPages, b.numPages);
    for (let p = 1; p <= maxP; p++) {
      const linesA = (a.pages[p - 1]?.text || '').split('\n').filter(Boolean);
      const linesB = (b.pages[p - 1]?.text || '').split('\n').filter(Boolean);
      const setA = new Set(linesA);
      const setB = new Set(linesB);
      const onlyA = linesA.filter(l => !setB.has(l));
      const onlyB = linesB.filter(l => !setA.has(l));
      diffs.push({
        page: p,
        status: onlyA.length === 0 && onlyB.length === 0 ? 'Identical' : 'Modified',
        onlyInFirst: onlyA.slice(0, 15),
        onlyInSecond: onlyB.slice(0, 15),
      });
    }
    const reportBlob = new Blob([JSON.stringify({ file1: files[0].name, file2: files[1].name, diffs }, null, 2)], { type: 'application/json' });
    return {
      blob: reportBlob,
      filename: `${baseName}_comparison.json`,
      mimeType: 'application/json',
      summary: `Compared ${files[0].name} (${a.numPages}p) vs ${files[1].name} (${b.numPages}p).`,
      reportData: { file1: files[0].name, file2: files[1].name, diffs },
    };
  }

  // 3. Extract Images from PDF
  if (toolId === 'extract-pdf-images' || toolId === 'extract-images-pdf') {
    onProgress?.(35, 'Scanning PDF XObject image streams...');
    const { images, zipBlob } = await extractImagesFromPdf(primary);
    if (images.length === 0) {
      throw new Error('No raster image XObjects found in this PDF.');
    }
    return {
      blob: zipBlob,
      filename: `${baseName}_images.zip`,
      mimeType: 'application/zip',
      summary: `Extracted ${images.length} embedded image(s) from PDF into ZIP archive.`,
      extraItems: images.map(im => ({ name: im.name, blob: im.blob, mimeType: 'image/png' })),
    };
  }

  // 4. Extract PDF Text / Info / Page Counter
  if (['extract-pdf-text', 'pdf-page-counter', 'pdf-info-viewer', 'inspect-pdf-security', 'verify-pdf-signatures'].includes(toolId)) {
    onProgress?.(30, 'Analyzing PDF document structure...');
    const info = await inspectPdfInfo(primary);
    if (toolId === 'pdf-page-counter' || toolId === 'pdf-info-viewer' || toolId === 'inspect-pdf-security' || toolId === 'verify-pdf-signatures') {
      const jsonBlob = new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' });
      return {
        blob: jsonBlob,
        filename: `${baseName}_pdf_report.json`,
        mimeType: 'application/json',
        summary: `Pages: ${info.pageCount} | Encrypted: ${info.isEncrypted ? 'Yes' : 'No'} | Digital Signatures: ${info.hasSignatures ? 'Present' : 'None found'}.`,
        reportData: info,
      };
    }

    const extracted = await extractPdfStructuredText(primary);
    const fullTxt = extracted.pages.map(p => `=== Page ${p.pageNumber} ===\n${p.text}`).join('\n\n');
    const txtBlob = new Blob([fullTxt], { type: 'text/plain;charset=utf-8' });
    return {
      blob: txtBlob,
      filename: `${baseName}.txt`,
      mimeType: 'text/plain',
      summary: `Extracted text across ${extracted.numPages} page(s) (${fullTxt.length.toLocaleString()} chars).`,
      reportData: { pageCount: extracted.numPages, preview: fullTxt.slice(0, 2000) },
    };
  }

  // 5. Extract PDF Tables (CSV + XLSX bundle)
  if (toolId === 'extract-pdf-tables' || toolId === 'pdf-to-excel') {
    onProgress?.(40, 'Detecting tabular grid coordinates...');
    const extracted = await extractPdfStructuredText(primary);
    const wb = XLSX.utils.book_new();
    let totalRows = 0;

    extracted.pages.forEach((p, idx) => {
      const rows = p.lines.map(l => l.cells.length > 0 ? l.cells : [l.text]);
      totalRows += rows.length;
      const ws = XLSX.utils.aoa_to_sheet(rows.length > 0 ? rows : [['']]);
      XLSX.utils.book_append_sheet(wb, ws, `Page_${idx + 1}`);
    });

    const outExt = toolId === 'pdf-to-excel' ? 'xlsx' : 'csv';
    if (outExt === 'xlsx') {
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      return {
        blob,
        filename: `${baseName}_tables.xlsx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        summary: `Extracted ${totalRows} rows across ${extracted.numPages} worksheet(s) into Excel XLSX.`,
      };
    } else {
      const firstCsv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
      const blob = new Blob([firstCsv], { type: 'text/csv;charset=utf-8' });
      return {
        blob,
        filename: `${baseName}_tables.csv`,
        mimeType: 'text/csv',
        summary: `Extracted ${totalRows} tabular rows from ${extracted.numPages} page(s) into CSV.`,
      };
    }
  }

  // 6. OCR Searchable PDF or PDF OCR text
  if (toolId === 'pdf-ocr' || toolId === 'ocr-searchable-pdf') {
    const pdf = await pdfjsLib.getDocument({ data: primaryBytes }).promise;
    const worker = await createWorker(opts.ocrLanguage || 'eng');
    const outPdf = toolId === 'ocr-searchable-pdf' ? await PDFDocument.create() : null;
    const font = outPdf ? await outPdf.embedFont(StandardFonts.Helvetica) : null;
    const ocrTexts: string[] = [];

    try {
      for (let p = 1; p <= pdf.numPages; p++) {
        onProgress?.(Math.round((p / pdf.numPages) * 90), `Running Tesseract OCR on page ${p}/${pdf.numPages}...`);
        const page = await pdf.getPage(p);
        const canvas = await renderPdfPageToCanvas(page, 2.0);
        const res = await worker.recognize(canvas);
        ocrTexts.push(`=== Page ${p} ===\n${res.data.text}`);

        if (outPdf && font) {
          const jpgBlob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.85));
          if (jpgBlob) {
            const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
            const img = await outPdf.embedJpg(jpgBytes);
            const vp = page.getViewport({ scale: 1 });
            const pdfPage = outPdf.addPage([vp.width, vp.height]);
            pdfPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
            // Draw invisible searchable text overlay (opacity 0.01) with safe WinAnsi sanitization
            const lines = res.data.text.split('\n').filter(Boolean);
            let cursorY = vp.height - 30;
            for (const line of lines.slice(0, 60)) {
              const safeLine = safePdfText(line.slice(0, 110));
              if (!safeLine.trim()) continue;
              pdfPage.drawText(safeLine, {
                x: 24,
                y: Math.max(12, cursorY),
                size: 10,
                font,
                opacity: 0.01,
              });
              cursorY -= 14;
            }
          }
        }
      }
    } finally {
      await worker.terminate();
    }

    if (outPdf) {
      const outBytes = await outPdf.save();
      return {
        blob: new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' }),
        filename: `${baseName}_searchable.pdf`,
        mimeType: 'application/pdf',
        summary: `Completed OCR on ${pdf.numPages} page(s) and built searchable PDF.`,
      };
    }

    const txtBlob = new Blob([ocrTexts.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    return {
      blob: txtBlob,
      filename: `${baseName}_ocr.txt`,
      mimeType: 'text/plain',
      summary: `Recognized text across ${pdf.numPages} page(s) via Tesseract WASM OCR.`,
      reportData: { preview: ocrTexts.join('\n\n').slice(0, 2000) },
    };
  }

  // 7. Password Unlock (requires user-supplied authorized password)
  if (toolId === 'unlock-pdf') {
    if (!opts.userPassword?.trim()) {
      throw new Error('Enter the current document password to unlock this PDF.');
    }
    onProgress?.(35, 'Decrypting PDF pages with authorized credentials...');
    let pdf: any;
    try {
      pdf = await pdfjsLib.getDocument({
        data: primaryBytes,
        password: opts.userPassword,
      }).promise;
    } catch (err: any) {
      if (err?.name === 'PasswordException') {
        throw new Error('Incorrect PDF password. Please verify the authorized password and try again.');
      }
      throw err;
    }
    const unlockedDoc = await PDFDocument.create();
    for (let p = 1; p <= pdf.numPages; p++) {
      onProgress?.(Math.round(35 + (p / pdf.numPages) * 60), `Reconstructing unlocked page ${p}/${pdf.numPages}...`);
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(page, 2.0);
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.92));
      if (blob) {
        const img = await unlockedDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        const np = unlockedDoc.addPage([vp.width, vp.height]);
        np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
    }
    const saved = await unlockedDoc.save();
    return {
      blob: new Blob([saved as unknown as BlobPart], { type: 'application/pdf' }),
      filename: `${baseName}_unlocked.pdf`,
      mimeType: 'application/pdf',
      summary: `Unlocked ${pdf.numPages} authorized PDF page(s) without password protection.`,
    };
  }

  // 8. Compress PDF Size (Lossless object stream re-pack OR tunable raster quality reduction)
  if (toolId === 'compress-pdf') {
    if (opts.compressionMode === 'lossless') {
      onProgress?.(50, 'Packing PDF object streams losslessly (preserving vector text)...');
      const loaded = await PDFDocument.load(primaryBytes, { ignoreEncryption: true });
      const packed = await loaded.save({ useObjectStreams: true });
      const deltaPct = Math.round((1 - packed.byteLength / primary.size) * 100);
      return {
        blob: new Blob([packed as unknown as BlobPart], { type: 'application/pdf' }),
        filename: `${baseName}_compressed.pdf`,
        mimeType: 'application/pdf',
        summary: deltaPct > 0
          ? `Losslessly compressed vector PDF: ${(primary.size / 1024).toFixed(1)} KB -> ${(packed.byteLength / 1024).toFixed(1)} KB (${deltaPct}% smaller).`
          : `Re-packed vector PDF (${(packed.byteLength / 1024).toFixed(1)} KB). Switch to Balanced or Strong mode to downsample embedded graphics.`,
      };
    }

    const pdf = await pdfjsLib.getDocument({ data: primaryBytes }).promise;
    const compressed = await PDFDocument.create();
    const scale = opts.compressionMode === 'strong' ? 1.05 : 1.35;
    const quality = opts.quality ?? (opts.compressionMode === 'strong' ? 0.52 : 0.72);

    for (let p = 1; p <= pdf.numPages; p++) {
      onProgress?.(Math.round((p / pdf.numPages) * 90), `Compressing page ${p}/${pdf.numPages}...`);
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(page, scale);
      const jpgBlob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', quality));
      if (jpgBlob) {
        const img = await compressed.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
        const np = compressed.addPage([vp.width, vp.height]);
        np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
    }

    const outBytes = await compressed.save({ useObjectStreams: true });
    const savedPct = Math.max(0, Math.round((1 - outBytes.byteLength / primary.size) * 100));
    return {
      blob: new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' }),
      filename: `${baseName}_compressed.pdf`,
      mimeType: 'application/pdf',
      summary: `Compressed ${pdf.numPages} page(s): ${(primary.size / 1024).toFixed(1)} KB -> ${(outBytes.byteLength / 1024).toFixed(1)} KB (${savedPct}% smaller).`,
    };
  }

  // 9. Permanent Redact PDF (Rasterizes target pages after burning permanent solid blackout rectangles!)
  if (toolId === 'redact-pdf') {
    const pdf = await pdfjsLib.getDocument({ data: primaryBytes }).promise;
    const redacted = await PDFDocument.create();
    const regions = opts.redactRegions || [{ pageIndex: 0, xRatio: 0.1, yRatio: 0.1, wRatio: 0.35, hRatio: 0.08 }];

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const canvas = await renderPdfPageToCanvas(page, 1.75);
      const ctx = canvas.getContext('2d')!;
      const pageRegions = regions.filter(r => r.pageIndex === p - 1);
      if (pageRegions.length > 0) {
        ctx.fillStyle = '#000000';
        for (const r of pageRegions) {
          ctx.fillRect(
            r.xRatio * canvas.width,
            r.yRatio * canvas.height,
            r.wRatio * canvas.width,
            r.hRatio * canvas.height
          );
        }
      }
      const pngBlob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.92));
      if (pngBlob) {
        const img = await redacted.embedJpg(new Uint8Array(await pngBlob.arrayBuffer()));
        const np = redacted.addPage([vp.width, vp.height]);
        np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
    }
    const outBytes = await redacted.save();
    return {
      blob: new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' }),
      filename: `${baseName}_redacted.pdf`,
      mimeType: 'application/pdf',
      summary: `Permanently burned redaction blocks into pixel bitmap across ${pdf.numPages} page(s) (unrecoverable).`,
    };
  }

  // 10. Structural PDF Operations powered by pdf-lib
  const pdfDoc = await PDFDocument.load(primaryBytes, { ignoreEncryption: true });
  const totalPages = pdfDoc.getPageCount();
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  if (toolId === 'split-pdf') {
    const zip = new JSZip();
    const items: Array<{ name: string; blob: Blob; mimeType: string }> = [];
    for (let i = 0; i < totalPages; i++) {
      onProgress?.(Math.round(((i + 1) / totalPages) * 90), `Splitting page ${i + 1}/${totalPages}...`);
      const single = await PDFDocument.create();
      const [copied] = await single.copyPages(pdfDoc, [i]);
      single.addPage(copied);
      const b = await single.save();
      const name = `${baseName}_page_${i + 1}.pdf`;
      const blob = new Blob([b as unknown as BlobPart], { type: 'application/pdf' });
      items.push({ name, blob, mimeType: 'application/pdf' });
      zip.file(name, b);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return {
      blob: zipBlob,
      filename: `${baseName}_split_pages.zip`,
      mimeType: 'application/zip',
      summary: `Split ${totalPages} pages into individual PDF files (ZIP archive).`,
      extraItems: items,
    };
  }

  if (toolId === 'extract-pdf-pages' || toolId === 'delete-pdf-pages' || toolId === 'rearrange-pdf-pages' || toolId === 'duplicate-pdf-pages' || toolId === 'reverse-pdf') {
    let keepIndices: number[] = [];
    if (toolId === 'extract-pdf-pages') {
      keepIndices = parsePageRangeExpression(opts.pageRanges || '1', totalPages);
    } else if (toolId === 'delete-pdf-pages') {
      const toDelete = new Set(parsePageRangeExpression(opts.pageRanges || '1', totalPages));
      keepIndices = Array.from({ length: totalPages }, (_, i) => i).filter(i => !toDelete.has(i));
    } else if (toolId === 'reverse-pdf') {
      keepIndices = Array.from({ length: totalPages }, (_, i) => totalPages - 1 - i);
    } else if (toolId === 'duplicate-pdf-pages') {
      const target = new Set(parsePageRangeExpression(opts.pageRanges || '1', totalPages));
      for (let i = 0; i < totalPages; i++) {
        keepIndices.push(i);
        if (target.has(i)) keepIndices.push(i);
      }
    } else {
      keepIndices = opts.pageOrder && opts.pageOrder.length > 0
        ? opts.pageOrder.map(n => Math.max(0, Math.min(totalPages - 1, n - 1)))
        : parsePageRangeExpression(opts.pageRanges || '', totalPages);
    }

    if (keepIndices.length === 0) throw new Error('Resulting PDF must contain at least 1 page.');
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(pdfDoc, keepIndices);
    copied.forEach(p => outDoc.addPage(p));
    const saved = await outDoc.save();
    return {
      blob: new Blob([saved as unknown as BlobPart], { type: 'application/pdf' }),
      filename: `${baseName}_${toolId}.pdf`,
      mimeType: 'application/pdf',
      summary: `Organized PDF now contains ${outDoc.getPageCount()} page(s).`,
    };
  }

  const targetPageIdx = Math.max(0, Math.min(totalPages - 1, (opts.pageIndex ?? 1) - 1));

  if (toolId === 'rotate-pdf') {
    const deg = opts.rotateDegrees || 90;
    const targets = new Set(parsePageRangeExpression(opts.pageRanges || '', totalPages));
    pdfDoc.getPages().forEach((page, idx) => {
      if (targets.has(idx)) {
        const cur = page.getRotation().angle;
        page.setRotation(degrees((cur + deg) % 360));
      }
    });
  } else if (toolId === 'flatten-pdf') {
    try { pdfDoc.getForm().flatten(); } catch {}
  } else if (toolId === 'clean-pdf-objects') {
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setProducer('Zailo Graph Clean PDF');
    pdfDoc.setCreator('');
    try { pdfDoc.catalog.delete(PDFName.of('Metadata')); } catch {}
  } else if (toolId === 'add-text-to-pdf' || toolId === 'annotate-pdf') {
    const targetPage = pdfDoc.getPage(targetPageIdx);
    const { width, height } = targetPage.getSize();
    const [r, g, b] = hexToRgbTuple(opts.colorHex);
    const drawX = opts.x ?? Math.round((opts.xRatio ?? 0.1) * width);
    const drawY = opts.y ?? Math.round(height - (opts.yRatio ?? 0.15) * height);
    targetPage.drawText(safePdfText(opts.text || 'Annotated via Zailo Graph'), {
      x: Math.max(12, Math.min(width - 40, drawX)),
      y: Math.max(16, Math.min(height - 20, drawY)),
      size: opts.fontSize ?? 14,
      font: regFont,
      color: rgb(r, g, b),
    });
  } else if (toolId === 'highlight-pdf') {
    const targetPage = pdfDoc.getPage(targetPageIdx);
    const { width, height } = targetPage.getSize();
    const rectW = Math.round((opts.wRatio ?? 0.38) * width);
    const rectH = Math.round((opts.hRatio ?? 0.035) * height);
    const drawX = Math.round((opts.xRatio ?? 0.1) * width);
    const drawY = Math.round(height - (opts.yRatio ?? 0.15) * height - rectH);
    const [r, g, b] = opts.colorHex ? hexToRgbTuple(opts.colorHex) : [1, 0.92, 0.23];
    targetPage.drawRectangle({
      x: Math.max(8, drawX),
      y: Math.max(8, drawY),
      width: Math.max(20, rectW),
      height: Math.max(10, rectH),
      color: rgb(r, g, b),
      opacity: 0.42,
    });
  } else if (toolId === 'add-shapes-to-pdf') {
    const targetPage = pdfDoc.getPage(targetPageIdx);
    const { width, height } = targetPage.getSize();
    const rectW = Math.round((opts.wRatio ?? 0.28) * width);
    const rectH = Math.round((opts.hRatio ?? 0.12) * height);
    const drawX = Math.round((opts.xRatio ?? 0.12) * width);
    const drawY = Math.round(height - (opts.yRatio ?? 0.2) * height - rectH);
    const [r, g, b] = opts.colorHex ? hexToRgbTuple(opts.colorHex) : [0.15, 0.39, 0.92];
    if (opts.shapeType === 'circle') {
      const rad = Math.max(12, Math.min(rectW, rectH) / 2);
      targetPage.drawCircle({
        x: drawX + rad,
        y: drawY + rad,
        size: rad,
        borderColor: rgb(r, g, b),
        borderWidth: 2,
        color: rgb(r, g, b),
        opacity: 0.18,
      });
    } else {
      targetPage.drawRectangle({
        x: Math.max(8, drawX),
        y: Math.max(8, drawY),
        width: Math.max(24, rectW),
        height: Math.max(20, rectH),
        borderColor: rgb(r, g, b),
        borderWidth: 2,
        color: rgb(r, g, b),
        opacity: opts.shapeType === 'callout' ? 0.16 : 0.12,
      });
    }
  } else if (toolId === 'add-image-to-pdf') {
    if (!opts.imageFile) {
      throw new Error('Select a PNG or JPEG image file to place onto the PDF page.');
    }
    const targetPage = pdfDoc.getPage(targetPageIdx);
    const { width, height } = targetPage.getSize();
    const imgBytes = new Uint8Array(await opts.imageFile.arrayBuffer());
    const isPng = imgBytes.length >= 4 && imgBytes[0] === 0x89 && imgBytes[1] === 0x50;
    const embedded = isPng ? await pdfDoc.embedPng(imgBytes) : await pdfDoc.embedJpg(imgBytes);
    const targetW = Math.max(36, Math.round((opts.wRatio ?? 0.3) * width));
    const aspect = embedded.height / Math.max(1, embedded.width);
    const targetH = Math.round(targetW * aspect);
    const drawX = Math.round((opts.xRatio ?? 0.1) * width);
    const drawY = Math.round(height - (opts.yRatio ?? 0.15) * height - targetH);
    targetPage.drawImage(embedded, {
      x: Math.max(8, Math.min(width - targetW - 8, drawX)),
      y: Math.max(8, Math.min(height - targetH - 8, drawY)),
      width: targetW,
      height: targetH,
    });
  } else if (toolId === 'sign-pdf') {
    const targetPage = pdfDoc.getPage(targetPageIdx);
    const { width, height } = targetPage.getSize();
    const drawX = Math.round((opts.xRatio ?? 0.12) * width);
    const drawY = Math.round(height - (opts.yRatio ?? 0.8) * height);
    if (opts.imageFile) {
      const imgBytes = new Uint8Array(await opts.imageFile.arrayBuffer());
      const isPng = imgBytes.length >= 4 && imgBytes[0] === 0x89 && imgBytes[1] === 0x50;
      const embedded = isPng ? await pdfDoc.embedPng(imgBytes) : await pdfDoc.embedJpg(imgBytes);
      const dims = embedded.scale(0.4);
      targetPage.drawImage(embedded, {
        x: Math.max(16, drawX),
        y: Math.max(16, drawY),
        width: Math.min(dims.width, 220),
        height: Math.min(dims.height, 90),
      });
    } else if (opts.signatureDataUrl) {
      const b64 = opts.signatureDataUrl.split(',')[1];
      const sigBytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const embedded = await pdfDoc.embedPng(sigBytes);
      targetPage.drawImage(embedded, { x: Math.max(16, drawX), y: Math.max(16, drawY), width: 180, height: 64 });
    } else {
      targetPage.drawRectangle({ x: Math.max(16, drawX), y: Math.max(16, drawY), width: 220, height: 48, borderColor: rgb(0.15, 0.39, 0.92), borderWidth: 1.5 });
      targetPage.drawText(safePdfText(opts.text || `Signed • ${new Date().toISOString().slice(0, 10)}`), {
        x: Math.max(26, drawX + 10),
        y: Math.max(34, drawY + 18),
        size: 10,
        font,
        color: rgb(0.1, 0.25, 0.65),
      });
    }
  } else if (toolId === 'add-page-numbers') {
    pdfDoc.getPages().forEach((page, i) => {
      const { width } = page.getSize();
      page.drawText(`Page ${i + 1} of ${totalPages}`, {
        x: width / 2 - 28,
        y: 22,
        size: 10,
        font: regFont,
        color: rgb(0.35, 0.4, 0.48),
      });
    });
  } else if (toolId === 'add-headers-footers') {
    pdfDoc.getPages().forEach((page, i) => {
      const { height } = page.getSize();
      if (opts.headerText) {
        page.drawText(safePdfText(opts.headerText), { x: 40, y: height - 28, size: 9, font: regFont, color: rgb(0.35, 0.4, 0.48) });
      }
      const foot = safePdfText(opts.footerText || `Document - Page ${i + 1}`);
      page.drawText(foot, { x: 40, y: 20, size: 9, font: regFont, color: rgb(0.35, 0.4, 0.48) });
    });
  } else if (toolId === 'add-pdf-watermark') {
    const wm = safePdfText(opts.watermarkText || 'CONFIDENTIAL - ZAILO GRAPH');
    const op = opts.opacity ?? 0.22;
    pdfDoc.getPages().forEach(page => {
      const { width, height } = page.getSize();
      page.drawText(wm, {
        x: width * 0.18,
        y: height * 0.45,
        size: 36,
        font,
        color: rgb(0.55, 0.58, 0.65),
        opacity: op,
        rotate: degrees(35),
      });
    });
  } else if (toolId === 'crop-pdf') {
    const m = opts.cropMarginPt ?? 36;
    pdfDoc.getPages().forEach(page => {
      const { width, height } = page.getSize();
      if (width > m * 2 + 50 && height > m * 2 + 50) {
        page.setCropBox(m, m, width - m * 2, height - m * 2);
      }
    });
  } else if (toolId === 'change-pdf-page-size' || toolId === 'change-pdf-orientation') {
    const targetMap: Record<string, [number, number]> = {
      A4: PageSizes.A4,
      Letter: PageSizes.Letter,
      Legal: PageSizes.Legal,
      A3: PageSizes.A3,
    };
    const baseSize = targetMap[opts.pageSize || 'A4'] || PageSizes.A4;
    pdfDoc.getPages().forEach(page => {
      const cur = page.getSize();
      let [w, h] = toolId === 'change-pdf-page-size' ? baseSize : [cur.width, cur.height];
      if (opts.orientation === 'landscape' && h > w) [w, h] = [h, w];
      if (opts.orientation === 'portrait' && w > h) [w, h] = [h, w];
      page.setSize(w, h);
    });
  } else if (toolId === 'add-blank-pages') {
    const idx = Math.max(0, Math.min(totalPages, opts.blankInsertAt ?? totalPages));
    pdfDoc.insertPage(idx, PageSizes.A4);
  }

  let finalBytes = await pdfDoc.save({ useObjectStreams: toolId === 'optimize-pdf' || toolId === 'clean-pdf-objects' });

  // 11. Real PDF Password Protection & Permissions via RC4 128-bit encryption
  if (toolId === 'protect-pdf' || toolId === 'add-pdf-permissions') {
    if (toolId === 'protect-pdf' && !opts.userPassword?.trim()) {
      throw new Error('Enter a document password before protecting the PDF.');
    }
    const userPwd = toolId === 'protect-pdf' ? opts.userPassword!.trim() : '';
    const ownerPwd = opts.ownerPassword?.trim() || userPwd || 'zailo_permissions_key';
    finalBytes = await encryptPDF(finalBytes, userPwd, {
      ownerPassword: ownerPwd,
      allowPrinting: opts.allowPrinting ?? true,
      allowCopying: opts.allowCopying ?? (toolId === 'protect-pdf'),
      allowModifying: opts.allowModifying ?? false,
      allowAnnotating: opts.allowAnnotating ?? true,
    });
  }

  return {
    blob: new Blob([finalBytes as unknown as BlobPart], { type: 'application/pdf' }),
    filename: `${baseName}_${toolId}.pdf`,
    mimeType: 'application/pdf',
    summary: `Processed "${primary.name}" cleanly (${pdfDoc.getPageCount()} pages, ${(finalBytes.byteLength / 1024).toFixed(1)} KB).`,
  };
}
