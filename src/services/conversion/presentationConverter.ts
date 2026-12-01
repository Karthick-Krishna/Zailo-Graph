import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { ConversionProgressState, ConversionResult, ConvertedOutputItem } from '../../types/conversion';

type ProgressCallback = (state: ConversionProgressState) => void;

interface SlideImage {
  name: string;
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  xRatio: number;
  yRatio: number;
  wRatio: number;
  hRatio: number;
}

interface SlideTable {
  rows: string[][];
}

interface ExtractedSlide {
  slideNumber: number;
  title: string;
  bullets: string[];
  tables: SlideTable[];
  bgHex: string;
  rawText: string;
  images: SlideImage[];
}

function unescapeXml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Parses OpenXML PPTX archive cleanly: extracts slide order, titles, bullets,
 * tables (<a:tbl>), background colors, and per-slide linked images via _rels/*.rels.
 */
async function parsePptxSlides(arrayBuffer: ArrayBuffer): Promise<{ widthPt: number; heightPt: number; slides: ExtractedSlide[] }> {
  const header = new Uint8Array(arrayBuffer.slice(0, 4));
  if (header.length >= 4 && header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0) {
    throw new Error('Legacy binary PowerPoint (.ppt 97-2003) is not supported in browser WASM. Save as .pptx first.');
  }
  const zip = await JSZip.loadAsync(arrayBuffer);

  // Slide size in points (default 16:9 960x540pt)
  let widthPt = 960;
  let heightPt = 540;
  const presXml = await zip.file('ppt/presentation.xml')?.async('string');
  if (presXml) {
    const szMatch = presXml.match(/<p:sldSz\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/i);
    if (szMatch) {
      widthPt = Math.max(480, Math.round(Number(szMatch[1]) / 12700));
      heightPt = Math.max(320, Math.round(Number(szMatch[2]) / 12700));
    }
  }
  const slideCxEmu = widthPt * 12700;
  const slideCyEmu = heightPt * 12700;

  const slideFilenames = Object.keys(zip.files)
    .filter(f => /^ppt\/slides\/slide\d+\.xml$/i.test(f))
    .sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0));

  if (slideFilenames.length === 0) {
    const anySlides = Object.keys(zip.files).filter(f => f.includes('slide') && f.endsWith('.xml'));
    slideFilenames.push(...anySlides);
  }

  const slides: ExtractedSlide[] = [];

  for (let idx = 0; idx < slideFilenames.length; idx++) {
    const filename = slideFilenames[idx];
    const xml = (await zip.file(filename)?.async('string')) || '';

    // Parse slide background fill if present
    const bgMatch = xml.match(/<p:bg>[\s\S]*?<a:srgbClr\s+val="([0-9A-Fa-f]{6})"/);
    const bgHex = bgMatch ? `#${bgMatch[1]}` : '#FFFFFF';

    // Extract tables (<a:tbl>) cleanly so table cell text doesn't clutter bullet list
    const tables: SlideTable[] = [];
    const tblBlocks = Array.from(xml.matchAll(/<a:tbl\b[\s\S]*?<\/a:tbl>/g));
    let xmlWithoutTables = xml;
    for (const tb of tblBlocks) {
      xmlWithoutTables = xmlWithoutTables.replace(tb[0], '');
      const trs = Array.from(tb[0].matchAll(/<a:tr\b[\s\S]*?<\/a:tr>/g));
      const rows = trs.map(tr =>
        Array.from(tr[0].matchAll(/<a:tc\b[\s\S]*?<\/a:tc>/g)).map(tc =>
          unescapeXml(Array.from(tc[0].matchAll(/<a:t[^>]*>([^<]*)<\/a:t>/g)).map(m => m[1]).join(' ').trim())
        )
      );
      if (rows.length > 0) tables.push({ rows });
    }

    const pMatches = Array.from(xmlWithoutTables.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g));
    const paragraphs = pMatches
      .map(pm =>
        unescapeXml(
          Array.from(pm[1].matchAll(/<a:t[^>]*>([^<]*)<\/a:t>/g))
            .map(m => m[1])
            .join('')
            .trim()
        )
      )
      .filter(Boolean);

    const textMatches = Array.from(xml.matchAll(/<a:t[^>]*>([^<]*)<\/a:t>/g)).map(m => unescapeXml(m[1]));
    const title = paragraphs[0] || textMatches[0] || `Slide ${idx + 1}`;
    const bullets = paragraphs.length > 0 ? paragraphs.slice(1) : textMatches.slice(1);

    // Resolve images actually referenced by this slide's .rels file
    const slideImages: SlideImage[] = [];
    const relsPath = filename.replace(/([^/]+)$/, '_rels/$1.rels');
    const relsXml = await zip.file(relsPath)?.async('string');
    if (relsXml) {
      const relMap = new Map<string, string>();
      for (const rm of relsXml.matchAll(/<Relationship\b([^>]+)>/g)) {
        const attrs = rm[1];
        const idM = attrs.match(/\bId="([^"]+)"/);
        const tgtM = attrs.match(/\bTarget="([^"]+)"/);
        if (idM && tgtM) {
          let target = tgtM[1];
          if (target.startsWith('../')) target = 'ppt/' + target.replace(/^\.\.\//, '');
          else if (!target.startsWith('ppt/')) target = 'ppt/slides/' + target;
          relMap.set(idM[1], target);
        }
      }

      for (const picMatch of xml.matchAll(/<p:pic\b[\s\S]*?<\/p:pic>/g)) {
        const picXml = picMatch[0];
        const embedM = picXml.match(/\br:embed="([^"]+)"/);
        if (!embedM) continue;
        const mediaPath = relMap.get(embedM[1]);
        if (!mediaPath) continue;
        const mediaFile = zip.file(mediaPath);
        if (!mediaFile) continue;

        const ext = mediaPath.split('.').pop()?.toLowerCase() || 'png';
        if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) continue;

        const offM = picXml.match(/<a:off\s+x="(\d+)"\s+y="(\d+)"/);
        const extM = picXml.match(/<a:ext\s+cx="(\d+)"\s+cy="(\d+)"/);
        const xRatio = offM ? Number(offM[1]) / slideCxEmu : 0.64;
        const yRatio = offM ? Number(offM[2]) / slideCyEmu : 0.22;
        const wRatio = extM ? Number(extM[1]) / slideCxEmu : 0.3;
        const hRatio = extM ? Number(extM[2]) / slideCyEmu : 0.4;

        try {
          const b64 = await mediaFile.async('base64');
          const fmt: 'PNG' | 'JPEG' = ext === 'jpg' || ext === 'jpeg' ? 'JPEG' : 'PNG';
          const mime = fmt === 'JPEG' ? 'image/jpeg' : 'image/png';
          slideImages.push({
            name: mediaPath.split('/').pop() || 'slide_image.png',
            dataUrl: `data:${mime};base64,${b64}`,
            format: fmt,
            xRatio: Math.max(0.02, Math.min(0.85, xRatio)),
            yRatio: Math.max(0.02, Math.min(0.85, yRatio)),
            wRatio: Math.max(0.08, Math.min(0.95, wRatio)),
            hRatio: Math.max(0.08, Math.min(0.95, hRatio)),
          });
        } catch {}
      }
    }

    slides.push({
      slideNumber: idx + 1,
      title,
      bullets,
      tables,
      bgHex,
      rawText: textMatches.join(' '),
      images: slideImages,
    });
  }

  if (slides.length === 0) {
    slides.push({
      slideNumber: 1,
      title: 'Presentation Slide',
      bullets: ['Slide content converted by Zailo Graph.'],
      tables: [],
      bgHex: '#FFFFFF',
      rawText: 'Presentation Slide',
      images: [],
    });
  }

  return { widthPt, heightPt, slides };
}

/**
 * 1. PPTX to PDF (.pptx -> .pdf)
 */
export async function convertPptxToPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading PowerPoint presentation...', percent: 15 });
  const arrayBuffer = await file.arrayBuffer();

  onProgress?.({ status: 'processing', phase: 'Extracting slides, tables, and embedded media...', percent: 40 });
  const { widthPt, heightPt, slides } = await parsePptxSlides(arrayBuffer);
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  onProgress?.({ status: 'generating', phase: 'Rendering PDF presentation slides...', percent: 70 });
  const doc = new jsPDF({
    orientation: widthPt >= heightPt ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [widthPt, heightPt],
  });

  slides.forEach((slide, sIdx) => {
    if (sIdx > 0) doc.addPage([widthPt, heightPt], widthPt >= heightPt ? 'landscape' : 'portrait');

    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, widthPt, heightPt, 'F');
    doc.setFillColor(0, 82, 255);
    doc.rect(0, 0, widthPt, 5, 'F');

    const hasRightMedia = slide.images.some(im => im.xRatio > 0.45);
    const textMaxW = hasRightMedia ? widthPt * 0.54 : widthPt - 110;

    // Images positioned cleanly from slide XML
    for (const img of slide.images) {
      try {
        doc.addImage(
          img.dataUrl,
          img.format,
          img.xRatio * widthPt,
          img.yRatio * heightPt,
          img.wRatio * widthPt,
          img.hRatio * heightPt
        );
      } catch {}
    }

    // Slide Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(slide.title, widthPt - 110);
    doc.text(titleLines, 54, 68);
    let cursorY = 68 + titleLines.length * 28 + 14;

    // Bullets
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(14);
    doc.setTextColor(51, 65, 85);
    for (const bullet of slide.bullets) {
      if (cursorY > heightPt - 70) break;
      doc.setFillColor(0, 82, 255);
      doc.circle(62, cursorY - 4, 2.8, 'F');
      const lines = doc.splitTextToSize(bullet, textMaxW);
      doc.text(lines, 76, cursorY);
      cursorY += lines.length * 19 + 8;
    }

    // Native PPTX Tables
    for (const tbl of slide.tables) {
      if (cursorY > heightPt - 80 || tbl.rows.length === 0) break;
      const numCols = Math.max(...tbl.rows.map(r => r.length), 1);
      const colW = (widthPt - 108) / numCols;
      tbl.rows.forEach((row, rIdx) => {
        if (cursorY + 24 > heightPt - 40) return;
        const isHdr = rIdx === 0;
        doc.setFillColor(isHdr ? 241 : 255, isHdr ? 245 : 255, isHdr ? 249 : 255);
        doc.rect(54, cursorY, widthPt - 108, 22, 'F');
        doc.setDrawColor(203, 213, 225);
        doc.rect(54, cursorY, widthPt - 108, 22, 'S');
        doc.setFont('helvetica', isHdr ? 'bold' : 'normal');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        row.forEach((cell, cIdx) => {
          if (cIdx > 0) doc.line(54 + cIdx * colW, cursorY, 54 + cIdx * colW, cursorY + 22);
          const snippet = doc.splitTextToSize(cell, colW - 8)[0] || '';
          doc.text(snippet, 54 + cIdx * colW + 4, cursorY + 14);
        });
        cursorY += 22;
      });
      cursorY += 12;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`${baseName} • Slide ${slide.slideNumber} of ${slides.length}`, 54, heightPt - 24);
  });

  const pdfBlob = doc.output('blob');
  onProgress?.({ status: 'done', phase: 'PowerPoint to PDF complete!', percent: 100 });
  return {
    primaryBlob: pdfBlob,
    primaryFilename: `${baseName}_presentation.pdf`,
    primaryMimeType: 'application/pdf',
    primarySize: pdfBlob.size,
    summary: `Converted ${slides.length} PowerPoint slides to landscape PDF (${(pdfBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 2. PPT to PDF (.ppt -> .pdf)
 */
export async function convertPptToPdf(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  return convertPptxToPdf(file, onProgress);
}

/**
 * 3. PPT to PPTX (.ppt -> .pptx)
 */
export async function convertPptToPptx(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading legacy PPT...', percent: 20 });
  const arrayBuffer = await file.arrayBuffer();

  onProgress?.({ status: 'processing', phase: 'Converting to OpenXML slides...', percent: 50 });
  const { slides } = await parsePptxSlides(arrayBuffer);
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  onProgress?.({ status: 'generating', phase: 'Packaging modern PPTX...', percent: 80 });
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('\n')}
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
  <p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slides.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('\n')}
</Relationships>`
  );

  slides.forEach((slide, i) => {
    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Slide Content"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="457200" y="457200"/><a:ext cx="11277600" cy="5943600"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/><a:lstStyle/>
          <a:p><a:r><a:t>${escapeXml(slide.title)}</a:t></a:r></a:p>
          ${slide.bullets.map(b => `<a:p><a:r><a:t>${escapeXml(b)}</a:t></a:r></a:p>`).join('\n')}
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`;
    zip.file(`ppt/slides/slide${i + 1}.xml`, slideXml);
  });

  const pptxBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.({ status: 'done', phase: 'PPT to PPTX complete!', percent: 100 });
  return {
    primaryBlob: pptxBlob,
    primaryFilename: `${baseName}.pptx`,
    primaryMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    primarySize: pptxBlob.size,
    summary: `Converted PPT to modern OpenXML PPTX (${(pptxBlob.size / 1024).toFixed(1)} KB).`,
  };
}

/**
 * 4. PPTX to PPT (.pptx -> .ppt)
 */
export async function convertPptxToPpt(file: File, onProgress?: ProgressCallback): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Checking PowerPoint container...', percent: 20 });
  throw new Error(
    `Direct binary Word/PowerPoint 97-2003 (.ppt) encoding from "${file.name}" requires server-side LibreOffice. Export as PDF, PPTX, or High-Res Slide Images cleanly in-browser.`
  );
}

/**
 * 5. PPTX / PPT to Images (PNG/JPG) with wrapped text, tables, and embedded slide images
 */
export async function convertPptxToImages(
  file: File,
  format: 'png' | 'jpg' = 'png',
  onProgress?: ProgressCallback
): Promise<ConversionResult> {
  onProgress?.({ status: 'validating', phase: 'Reading presentation slides...', percent: 15 });
  const arrayBuffer = await file.arrayBuffer();
  const { slides } = await parsePptxSlides(arrayBuffer);
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  const items: ConvertedOutputItem[] = [];
  const zip = new JSZip();

  const width = 1920;
  const height = 1080;

  for (let i = 0; i < slides.length; i++) {
    onProgress?.({
      status: 'generating',
      phase: `Rendering slide ${i + 1} of ${slides.length}...`,
      percent: Math.min(85, Math.round(20 + ((i + 1) / slides.length) * 65)),
    });

    const slide = slides[i];
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = slide.bgHex || '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#0052FF';
      ctx.fillRect(0, 0, width, 12);

      // Draw slide images linked in _rels at proportional coordinates
      for (const im of slide.images) {
        try {
          const imgEl = await new Promise<HTMLImageElement>((res, rej) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = rej;
            el.src = im.dataUrl;
          });
          ctx.drawImage(imgEl, im.xRatio * width, im.yRatio * height, im.wRatio * width, im.hRatio * height);
        } catch {}
      }

      // Slide Number Badge
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(1720, 44, 150, 44, 12);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`Slide ${slide.slideNumber}/${slides.length}`, 1742, 74);

      const hasRightImg = slide.images.some(im => im.xRatio > 0.45);
      const maxTextW = hasRightImg ? 980 : 1620;

      // Wrapped Slide Title
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 54px sans-serif';
      const titleLines = wrapCanvasText(ctx, slide.title, 1560);
      let cursorY = 165;
      for (const tl of titleLines.slice(0, 2)) {
        ctx.fillText(tl, 110, cursorY);
        cursorY += 66;
      }

      ctx.fillStyle = '#0052FF';
      ctx.fillRect(110, cursorY - 36, 120, 6);
      cursorY += 20;

      // Wrapped Bullets
      ctx.font = '32px sans-serif';
      for (const bullet of slide.bullets) {
        if (cursorY > 960) break;
        ctx.fillStyle = '#0052FF';
        ctx.beginPath();
        ctx.arc(128, cursorY - 10, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#334155';
        const wrapped = wrapCanvasText(ctx, bullet, maxTextW);
        for (const wl of wrapped) {
          if (cursorY > 960) break;
          ctx.fillText(wl, 158, cursorY);
          cursorY += 46;
        }
        cursorY += 12;
      }

      // Render PPTX Tables
      for (const tbl of slide.tables) {
        if (cursorY > 940 || tbl.rows.length === 0) break;
        const numCols = Math.max(...tbl.rows.map(r => r.length), 1);
        const tblW = 1680;
        const colW = tblW / numCols;
        const rowH = 54;
        tbl.rows.forEach((row, rIdx) => {
          if (cursorY + rowH > 980) return;
          ctx.fillStyle = rIdx === 0 ? '#F1F5F9' : rIdx % 2 === 1 ? '#FFFFFF' : '#F8FAFC';
          ctx.fillRect(110, cursorY, tblW, rowH);
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 2;
          ctx.strokeRect(110, cursorY, tblW, rowH);
          row.forEach((cell, cIdx) => {
            if (cIdx > 0) {
              ctx.beginPath();
              ctx.moveTo(110 + cIdx * colW, cursorY);
              ctx.lineTo(110 + cIdx * colW, cursorY + rowH);
              ctx.stroke();
            }
            ctx.fillStyle = '#0F172A';
            ctx.font = rIdx === 0 ? 'bold 24px sans-serif' : '22px sans-serif';
            const line = wrapCanvasText(ctx, cell, colW - 24)[0] || '';
            ctx.fillText(line, 110 + cIdx * colW + 12, cursorY + 35);
          });
          cursorY += rowH;
        });
        cursorY += 20;
      }

      ctx.fillStyle = '#94A3B8';
      ctx.font = '20px monospace';
      ctx.fillText(`${baseName} • Slide ${slide.slideNumber}`, 110, 1025);
    }

    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpg' ? 'jpg' : 'png';
    const slideFilename = `${baseName}_slide_${slide.slideNumber}.${ext}`;

    const slideBlob = await new Promise<Blob>(resolve => {
      canvas.toBlob(b => resolve(b || new Blob()), mimeType, 0.95);
    });

    const itemUrl = URL.createObjectURL(slideBlob);
    items.push({
      id: `slide_${slide.slideNumber}`,
      name: slideFilename,
      size: slideBlob.size,
      blob: slideBlob,
      mimeType,
      url: itemUrl,
      previewUrl: itemUrl,
      pageOrSlideIndex: slide.slideNumber,
    });
    zip.file(slideFilename, slideBlob);
  }

  onProgress?.({ status: 'generating', phase: 'Building slide ZIP archive...', percent: 90 });
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipFilename = `${baseName}_slides_${format.toUpperCase()}.zip`;

  onProgress?.({ status: 'done', phase: `Exported ${slides.length} slide images!`, percent: 100 });
  return {
    primaryBlob: zipBlob,
    primaryFilename: zipFilename,
    primaryMimeType: 'application/zip',
    primarySize: zipBlob.size,
    items,
    zipBlob,
    zipFilename,
    zipSize: zipBlob.size,
    summary: `Rendered ${slides.length} slides to high-res ${format.toUpperCase()} images with ZIP download.`,
  };
}
