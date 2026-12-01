export interface ExtractedTextSpan {
  text: string;
  x: number; // left in top-down points
  y: number; // top in top-down points
  w: number;
  h: number;
  baselineY: number;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  italic: boolean;
  colorHex: string; // 6-char hex without '#'
}

export interface ExtractedBox {
  x: number;
  y: number;
  w: number;
  h: number;
  fillHex?: string; // 6-char hex without '#'
  strokeHex?: string; // 6-char hex without '#'
  strokeWidthPt: number;
}

export interface ExtractedHLine {
  x1: number;
  x2: number;
  y: number;
  colorHex: string;
  widthPt: number;
}

export interface ExtractedVLine {
  x: number;
  y1: number;
  y2: number;
  colorHex: string;
  widthPt: number;
}

export interface ExtractedGraphic {
  x: number;
  y: number;
  w: number;
  h: number;
  pngBytes?: Uint8Array;
}

export interface ExtractedPdfPageLayout {
  pageWidthPt: number;
  pageHeightPt: number;
  spans: ExtractedTextSpan[];
  boxes: ExtractedBox[];
  hLines: ExtractedHLine[];
  vLines: ExtractedVLine[];
  graphics: ExtractedGraphic[];
  backgroundGraphicsPng?: Uint8Array;
}

interface GraphicsState {
  ctm: [number, number, number, number, number, number];
  fillHex: string;
  strokeHex: string;
  lineWidth: number;
}

function mulMatrix(
  m1: readonly [number, number, number, number, number, number],
  m2: readonly [number, number, number, number, number, number]
): [number, number, number, number, number, number] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrix(
  m: readonly [number, number, number, number, number, number],
  x: number,
  y: number
): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function normalizeHex(raw: unknown, fallback = '0F172A'): string {
  if (typeof raw === 'string') {
    const clean = raw.replace('#', '').trim();
    if (/^[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return clean
        .split('')
        .map(c => c + c)
        .join('')
        .toUpperCase();
    }
  }
  if (Array.isArray(raw) && raw.length >= 3) {
    const scale = raw[0] <= 1 && raw[1] <= 1 && raw[2] <= 1 ? 255 : 1;
    const hex = raw
      .slice(0, 3)
      .map(v => Math.max(0, Math.min(255, Math.round(Number(v) * scale))).toString(16).padStart(2, '0'))
      .join('');
    return hex.toUpperCase();
  }
  return fallback;
}

function colorFromOp(fn: number, args: any[], OPS: Record<string, number>): string | undefined {
  if (!args || args.length === 0) return undefined;
  if (fn === OPS.setFillRGBColor || fn === OPS.setStrokeRGBColor) {
    if (args.length >= 3 && typeof args[0] === 'number') {
      return normalizeHex([args[0], args[1], args[2]]);
    }
    return normalizeHex(args[0]);
  }
  if (fn === OPS.setFillGray || fn === OPS.setStrokeGray) {
    const g = Math.max(0, Math.min(255, Math.round((Number(args[0]) || 0) * 255)));
    const h = g.toString(16).padStart(2, '0').toUpperCase();
    return `${h}${h}${h}`;
  }
  if (fn === OPS.setFillCMYKColor || fn === OPS.setStrokeCMYKColor) {
    if (typeof args[0] === 'string') return normalizeHex(args[0]);
    const [c = 0, m = 0, y = 0, k = 0] = args.map(Number);
    const r = Math.round(255 * (1 - c) * (1 - k));
    const g = Math.round(255 * (1 - m) * (1 - k));
    const b = Math.round(255 * (1 - y) * (1 - k));
    return normalizeHex([r, g, b]);
  }
  return undefined;
}

function classifyFontFamily(fontName = ''): 'sans' | 'serif' | 'mono' {
  const lower = fontName.toLowerCase();
  if (/mono|courier|consolas|menlo|code/.test(lower)) return 'mono';
  if (/sans-serif|helvetica|arial|calibri|inter|roboto|segoe|verdana|tahoma|gothic|futura|avenir/.test(lower)) return 'sans';
  if (/times|\bserif\b|georgia|garamond|cambria|palatino|baskerville/.test(lower)) return 'serif';
  return 'sans';
}

function isNearWhite(hex?: string): boolean {
  if (!hex) return true;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return r >= 252 && g >= 252 && b >= 252;
}

interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxesOverlap(a: BBox, b: BBox, pad = 2): boolean {
  return (
    a.x <= b.x + b.w + pad &&
    a.x + a.w + pad >= b.x &&
    a.y <= b.y + b.h + pad &&
    a.y + a.h + pad >= b.y
  );
}

function mergeBBoxes(regions: BBox[]): BBox[] {
  const list = regions.map(r => ({ ...r }));
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (boxesOverlap(list[i], list[j], 6)) {
          const minX = Math.min(list[i].x, list[j].x);
          const minY = Math.min(list[i].y, list[j].y);
          const maxX = Math.max(list[i].x + list[i].w, list[j].x + list[j].w);
          const maxY = Math.max(list[i].y + list[i].h, list[j].y + list[j].h);
          list[i] = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
          list.splice(j, 1);
          changed = true;
          break outer;
        }
      }
    }
  }
  return list;
}

/**
 * Extracts vector geometry (boxes, fills, borders, horizontal/vertical divider lines),
 * styled text spans (position, size, bold/italic, font family, color), and cropped non-text
 * graphics/raster images in exact top-down page point coordinates.
 */
export async function extractPdfPageLayout(
  page: any,
  pdfjsLib: any,
  opts: { renderVisuals?: boolean } = {}
): Promise<ExtractedPdfPageLayout> {
  const viewport = page.getViewport({ scale: 1 });
  const pageWidthPt = viewport.width;
  const pageHeightPt = viewport.height;
  const OPS: Record<string, number> = pdfjsLib.OPS || {};

  const opList = await page.getOperatorList();
  const textContent = await page.getTextContent();

  const stateStack: GraphicsState[] = [];
  let state: GraphicsState = {
    ctm: [...viewport.transform] as [number, number, number, number, number, number],
    fillHex: '0F172A',
    strokeHex: '0F172A',
    lineWidth: 1,
  };

  const boxes: ExtractedBox[] = [];
  const hLines: ExtractedHLine[] = [];
  const vLines: ExtractedVLine[] = [];
  const complexGraphicRects: BBox[] = [];
  const textColorSamples: Array<{ x: number; y: number; hex: string }> = [];
  let hasShading = false;

  // Track text state for color mapping in opList
  let inTextObj = false;
  let textMatrix: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  let textLineMatrix: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  let textLeading = 0;

  const paintStrokeSet = new Set([
    OPS.stroke,
    OPS.closeStroke,
    OPS.fillStroke,
    OPS.eoFillStroke,
    OPS.closeFillStroke,
    OPS.closeEOFillStroke,
  ]);
  const paintFillSet = new Set([
    OPS.fill,
    OPS.eoFill,
    OPS.fillStroke,
    OPS.eoFillStroke,
    OPS.closeFillStroke,
    OPS.closeEOFillStroke,
  ]);

  const recordPathSegment = (
    subOps: ArrayLike<number>,
    paintOp: number,
    ctm: readonly [number, number, number, number, number, number],
    fillHex: string,
    strokeHex: string,
    lineWidth: number
  ) => {
    const hasStroke = paintStrokeSet.has(paintOp);
    const hasFill = paintFillSet.has(paintOp);
    if (!hasStroke && !hasFill) return;

    const scaleX = Math.hypot(ctm[0], ctm[1]) || 1;
    const effLineWidth = Math.max(0.5, lineWidth * scaleX);

    // Split subOps into individual subpaths (starting at DrawOPS 0 = moveTo)
    const subpaths: Array<{ pts: Array<[number, number]>; hasCurves: boolean; closed: boolean }> = [];
    let cur: { pts: Array<[number, number]>; hasCurves: boolean; closed: boolean } | null = null;
    let idx = 0;
    while (idx < subOps.length) {
      const op = subOps[idx++];
      if (op === 0) {
        if (cur && cur.pts.length > 0) subpaths.push(cur);
        const x = subOps[idx++] ?? 0;
        const y = subOps[idx++] ?? 0;
        cur = { pts: [applyMatrix(ctm, x, y)], hasCurves: false, closed: false };
      } else if (op === 1) {
        const x = subOps[idx++] ?? 0;
        const y = subOps[idx++] ?? 0;
        cur?.pts.push(applyMatrix(ctm, x, y));
      } else if (op === 2) {
        idx += 4;
        const x = subOps[idx++] ?? 0;
        const y = subOps[idx++] ?? 0;
        if (cur) {
          cur.hasCurves = true;
          cur.pts.push(applyMatrix(ctm, x, y));
        }
      } else if (op === 3) {
        idx += 2;
        const x = subOps[idx++] ?? 0;
        const y = subOps[idx++] ?? 0;
        if (cur) {
          cur.hasCurves = true;
          cur.pts.push(applyMatrix(ctm, x, y));
        }
      } else if (op === 4) {
        if (cur) cur.closed = true;
      } else {
        break;
      }
    }
    if (cur && cur.pts.length > 0) subpaths.push(cur);

    for (const sp of subpaths) {
      if (sp.pts.length < 2) continue;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [px, py] of sp.pts) {
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
      const w = maxX - minX;
      const h = maxY - minY;

      // Skip full-page canvas background clears (e.g. white page backdrop)
      if (w >= pageWidthPt * 0.96 && h >= pageHeightPt * 0.96 && (!hasStroke || isNearWhite(strokeHex)) && isNearWhite(fillHex)) {
        continue;
      }

      // Line detection: 2-point axis-aligned line or ultra-thin rect bar (<= 3.5pt thick)
      if (!sp.hasCurves && sp.pts.length === 2) {
        const [p0, p1] = sp.pts;
        const dx = Math.abs(p1[0] - p0[0]);
        const dy = Math.abs(p1[1] - p0[1]);
        if (dy <= 1.2 && dx >= 6 && hasStroke) {
          hLines.push({ x1: minX, x2: maxX, y: (p0[1] + p1[1]) / 2, colorHex: strokeHex, widthPt: effLineWidth });
          continue;
        }
        if (dx <= 1.2 && dy >= 6 && hasStroke) {
          vLines.push({ x: (p0[0] + p1[0]) / 2, y1: minY, y2: maxY, colorHex: strokeHex, widthPt: effLineWidth });
          continue;
        }
      }

      if (!sp.hasCurves && h <= 3.5 && w >= 6) {
        const lineHex = hasFill && !isNearWhite(fillHex) ? fillHex : strokeHex;
        hLines.push({ x1: minX, x2: maxX, y: minY + h / 2, colorHex: lineHex, widthPt: Math.max(h, effLineWidth) });
        continue;
      }
      if (!sp.hasCurves && w <= 3.5 && h >= 6) {
        const lineHex = hasFill && !isNearWhite(fillHex) ? fillHex : strokeHex;
        vLines.push({ x: minX + w / 2, y1: minY, y2: maxY, colorHex: lineHex, widthPt: Math.max(w, effLineWidth) });
        continue;
      }

      // Closed 4-point axis-aligned rectangle (e.g. rect box / shaded banner / table cell)
      const isAxisRect =
        !sp.hasCurves &&
        (sp.pts.length === 4 || sp.pts.length === 5) &&
        sp.pts.every(([px, py]) => (Math.abs(px - minX) <= 1.5 || Math.abs(px - maxX) <= 1.5) && (Math.abs(py - minY) <= 1.5 || Math.abs(py - maxY) <= 1.5));

      if (isAxisRect && w > 3.5 && h > 3.5) {
        const visibleFill = hasFill && !isNearWhite(fillHex) ? fillHex : undefined;
        const visibleStroke = hasStroke && !isNearWhite(strokeHex) ? strokeHex : undefined;
        if (visibleFill || visibleStroke) {
          boxes.push({
            x: minX,
            y: minY,
            w,
            h,
            fillHex: visibleFill,
            strokeHex: visibleStroke,
            strokeWidthPt: visibleStroke ? effLineWidth : 0,
          });
        }
        continue;
      }

      // Rounded rect or small badge/pill with straight/curved borders (treat large rounded card as box too!)
      if (w >= 28 && h >= 14 && (sp.hasCurves || sp.pts.length > 4) && w <= pageWidthPt * 0.96 && h <= pageHeightPt * 0.96) {
        const hasVisibleFill = hasFill && !isNearWhite(fillHex);
        const hasVisibleStroke = hasStroke && !isNearWhite(strokeHex);
        if (hasVisibleFill || hasVisibleStroke) {
          complexGraphicRects.push({
            x: Math.max(0, minX - 1),
            y: Math.max(0, minY - 1),
            w: Math.min(pageWidthPt, w + 2),
            h: Math.min(pageHeightPt, h + 2),
          });
          // Also record rounded-corner container boxes so text inside cards gets card styling cleanly
          if (w >= 80 && h >= 22) {
            boxes.push({
              x: minX,
              y: minY,
              w,
              h,
              fillHex: hasVisibleFill ? fillHex : undefined,
              strokeHex: hasVisibleStroke ? strokeHex : undefined,
              strokeWidthPt: hasVisibleStroke ? effLineWidth : 0,
            });
          }
        }
      }
    }
  };

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i] || [];

    if (fn === OPS.save) {
      stateStack.push({ ...state, ctm: [...state.ctm] });
    } else if (fn === OPS.restore) {
      const prev = stateStack.pop();
      if (prev) state = prev;
    } else if (fn === OPS.paintFormXObjectBegin) {
      stateStack.push({ ...state, ctm: [...state.ctm] });
      const mat = args[0];
      if (Array.isArray(mat) && mat.length === 6) {
        state.ctm = mulMatrix(state.ctm, mat as [number, number, number, number, number, number]);
      }
    } else if (fn === OPS.paintFormXObjectEnd) {
      const prev = stateStack.pop();
      if (prev) state = prev;
    } else if (fn === OPS.transform) {
      const m = args.length === 1 && args[0] && typeof args[0].length === 'number' ? args[0] : args;
      if (m.length >= 6) {
        state.ctm = mulMatrix(state.ctm, [m[0], m[1], m[2], m[3], m[4], m[5]]);
      }
    } else if (fn === OPS.setLineWidth && typeof args[0] === 'number') {
      state.lineWidth = args[0];
    } else if (fn === OPS.setFillRGBColor || fn === OPS.setFillGray || fn === OPS.setFillCMYKColor) {
      const c = colorFromOp(fn, args, OPS);
      if (c) state.fillHex = c;
    } else if (fn === OPS.setStrokeRGBColor || fn === OPS.setStrokeGray || fn === OPS.setStrokeCMYKColor) {
      const c = colorFromOp(fn, args, OPS);
      if (c) state.strokeHex = c;
    } else if (fn === OPS.constructPath) {
      const paintOp = Number(args[0]);
      const rawCoords = args[1];
      const coords =
        Array.isArray(rawCoords) && rawCoords.length > 0 && rawCoords[0] && typeof rawCoords[0].length === 'number'
          ? rawCoords[0]
          : rawCoords;
      if (coords && typeof coords.length === 'number') {
        recordPathSegment(coords, paintOp, state.ctm, state.fillHex, state.strokeHex, state.lineWidth);
      }
    } else if (fn === OPS.shadingFill) {
      hasShading = true;
    } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) {
      // Image unit square in user space: (0,0), (1,0), (1,1), (0,1)
      const p00 = applyMatrix(state.ctm, 0, 0);
      const p10 = applyMatrix(state.ctm, 1, 0);
      const p11 = applyMatrix(state.ctm, 1, 1);
      const p01 = applyMatrix(state.ctm, 0, 1);
      const minX = Math.min(p00[0], p10[0], p11[0], p01[0]);
      const minY = Math.min(p00[1], p10[1], p11[1], p01[1]);
      const maxX = Math.max(p00[0], p10[0], p11[0], p01[0]);
      const maxY = Math.max(p00[1], p10[1], p11[1], p01[1]);
      const w = maxX - minX;
      const h = maxY - minY;
      if (w >= 6 && h >= 6) {
        complexGraphicRects.push({
          x: Math.max(0, minX),
          y: Math.max(0, minY),
          w: Math.min(pageWidthPt - Math.max(0, minX), w),
          h: Math.min(pageHeightPt - Math.max(0, minY), h),
        });
      }
    } else if (fn === OPS.beginText) {
      inTextObj = true;
      textMatrix = [1, 0, 0, 1, 0, 0];
      textLineMatrix = [1, 0, 0, 1, 0, 0];
    } else if (fn === OPS.endText) {
      inTextObj = false;
    } else if (inTextObj) {
      if (fn === OPS.setLeading) {
        textLeading = Number(args[0]) || 0;
      } else if (fn === OPS.setTextMatrix) {
        const tm = args.length === 1 && args[0] && typeof args[0].length === 'number' ? args[0] : args;
        if (tm.length >= 6) {
          textMatrix = [tm[0], tm[1], tm[2], tm[3], tm[4], tm[5]];
          textLineMatrix = [...textMatrix];
        }
      } else if (fn === OPS.moveText || fn === OPS.setLeadingMoveText) {
        const tx = Number(args[0]) || 0;
        const ty = Number(args[1]) || 0;
        if (fn === OPS.setLeadingMoveText) textLeading = -ty;
        textLineMatrix = mulMatrix(textLineMatrix, [1, 0, 0, 1, tx, ty]);
        textMatrix = [...textLineMatrix];
      } else if (fn === OPS.nextLine) {
        textLineMatrix = mulMatrix(textLineMatrix, [1, 0, 0, 1, 0, -textLeading]);
        textMatrix = [...textLineMatrix];
      } else if (fn === OPS.showText || fn === OPS.nextLineShowText || fn === OPS.nextLineSetSpacingShowText) {
        if (fn !== OPS.showText) {
          textLineMatrix = mulMatrix(textLineMatrix, [1, 0, 0, 1, 0, -textLeading]);
          textMatrix = [...textLineMatrix];
        }
        const combined = mulMatrix(state.ctm, textMatrix);
        textColorSamples.push({ x: combined[4], y: combined[5], hex: state.fillHex });
      }
    }
  }

  // Convert textContent items using viewport.transform & resolved font/color metadata
  const spans: ExtractedTextSpan[] = [];
  const stylesMap: Record<string, any> = (textContent as any).styles || {};

  for (const rawItem of (textContent.items as any[])) {
    if (!rawItem.str || !rawItem.str.trim()) continue;
    const tr = rawItem.transform as [number, number, number, number, number, number];
    const [vx, baselineY] = applyMatrix(viewport.transform, tr[4], tr[5]);
    const fontScaleY = Math.hypot(tr[2], tr[3]) || Math.hypot(tr[0], tr[1]) || 11;
    const h = rawItem.height && rawItem.height > 0 ? rawItem.height : fontScaleY;
    const w = rawItem.width && rawItem.width > 0 ? rawItem.width : Math.max(4, rawItem.str.length * fontScaleY * 0.5);
    const y = Math.max(0, baselineY - h * 0.85);

    // Resolve font weight/style/family from page.commonObjs + styles map
    let fontFaceName = '';
    let bold = false;
    let italic = false;
    try {
      if (rawItem.fontName && page.commonObjs?.has(rawItem.fontName)) {
        const fObj = page.commonObjs.get(rawItem.fontName);
        fontFaceName = fObj?.name || fObj?.loadedName || '';
        bold = Boolean(fObj?.bold || fObj?.black || /bold|black|heavy|semibold|demi/i.test(fontFaceName));
        italic = Boolean(fObj?.italic || /italic|oblique/i.test(fontFaceName));
      }
    } catch {}

    const styleFamily = stylesMap[rawItem.fontName]?.fontFamily || fontFaceName;
    const fontFamily = classifyFontFamily(styleFamily || fontFaceName);

    // Match nearest recorded textPaint color sample
    let colorHex = '0F172A';
    let bestDist = 18;
    for (const sample of textColorSamples) {
      const dist = Math.abs(sample.x - vx) * 0.4 + Math.abs(sample.y - baselineY);
      if (dist < bestDist) {
        bestDist = dist;
        colorHex = sample.hex;
      }
    }

    spans.push({
      text: rawItem.str.replace(/\s+/g, ' '),
      x: Math.max(0, vx),
      y,
      w,
      h,
      baselineY,
      fontSize: Math.max(6, Math.min(72, Math.round(fontScaleY * 10) / 10)),
      fontFamily,
      bold,
      italic,
      colorHex,
    });
  }

  // Merge non-text graphic regions that don't purely duplicate a box with text inside
  const mergedGraphics = mergeBBoxes(complexGraphicRects).filter(region => {
    const insideTextCount = spans.filter(
      s => s.x >= region.x - 4 && s.x <= region.x + region.w + 4 && s.baselineY >= region.y - 4 && s.baselineY <= region.y + region.h + 6
    ).length;
    // Keep region as a cropped visual image if it has NO text (pure logo/photo/chart/diagram)
    // OR if it's a compact vector badge/graphic (width <= 120 && height <= 120) with no large text block
    return insideTextCount === 0 && region.w >= 14 && region.h >= 14;
  });

  const graphics: ExtractedGraphic[] = mergedGraphics.map(r => ({ ...r }));
  let backgroundGraphicsPng: Uint8Array | undefined;

  // Render pixel-exact non-text graphics background (borders, boxes, fills, lines, curves, images) when browser canvas is available
  const hasVisualElements =
    boxes.length > 0 ||
    hLines.length > 0 ||
    vLines.length > 0 ||
    complexGraphicRects.length > 0 ||
    hasShading ||
    spans.length === 0;

  const canUseRealCanvas =
    typeof document !== 'undefined' &&
    !(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || ''));

  if (opts.renderVisuals && (hasVisualElements || graphics.length > 0) && canUseRealCanvas) {
    try {
      const renderScale = 2;
      const vp2 = page.getViewport({ scale: renderScale });
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = Math.round(vp2.width);
      bgCanvas.height = Math.round(vp2.height);
      const bgCtx = bgCanvas.getContext('2d');
      if (bgCtx) {
        if (spans.length === 0) {
          bgCtx.fillStyle = '#FFFFFF';
          bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
        } else {
          bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
        }

        const textDrawOps = new Set<number>([
          OPS.showText,
          OPS.showSpacedText,
          OPS.nextLineShowText,
          OPS.nextLineSetSpacingShowText,
        ]);

        const renderParams: Record<string, any> = {
          canvasContext: bgCtx,
          viewport: vp2,
          canvas: bgCanvas,
        };
        if (spans.length > 0) {
          renderParams.operationsFilter = (idx: number, list: { fnArray: number[] }) => !textDrawOps.has(list.fnArray[idx]);
        }

        await page.render(renderParams).promise;

        if (hasVisualElements) {
          const bgBlob = await new Promise<Blob | null>(res => bgCanvas.toBlob(res, 'image/png'));
          if (bgBlob) backgroundGraphicsPng = new Uint8Array(await bgBlob.arrayBuffer());
        }

        for (const g of graphics) {
          const sx = Math.max(0, Math.floor(g.x * renderScale));
          const sy = Math.max(0, Math.floor(g.y * renderScale));
          const sw = Math.min(bgCanvas.width - sx, Math.max(4, Math.ceil(g.w * renderScale)));
          const sh = Math.min(bgCanvas.height - sy, Math.max(4, Math.ceil(g.h * renderScale)));
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = sw;
          cropCanvas.height = sh;
          const cropCtx = cropCanvas.getContext('2d');
          if (cropCtx) {
            cropCtx.drawImage(bgCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
            const blob = await new Promise<Blob | null>(res => cropCanvas.toBlob(res, 'image/png'));
            if (blob) g.pngBytes = new Uint8Array(await blob.arrayBuffer());
          }
        }
      }
    } catch {
      // Fallback safely if offscreen canvas render fails
    }
  }

  return { pageWidthPt, pageHeightPt, spans, boxes, hLines, vLines, graphics, backgroundGraphicsPng };
}

export interface TextLineBand {
  y: number;
  bottomY: number;
  x: number;
  rightX: number;
  spans: ExtractedTextSpan[];
  text: string;
}

/**
 * Groups text spans into horizontal visual bands sorted top-to-bottom, left-to-right.
 */
export function groupSpansIntoLines(spans: ExtractedTextSpan[]): TextLineBand[] {
  if (spans.length === 0) return [];
  const sorted = [...spans].sort((a, b) => a.baselineY - b.baselineY || a.x - b.x);
  const lines: TextLineBand[] = [];

  for (const sp of sorted) {
    const prev = lines[lines.length - 1];
    const tol = Math.max(3.5, Math.min(sp.fontSize, prev ? prev.spans[0].fontSize : sp.fontSize) * 0.45);
    if (prev && Math.abs(sp.baselineY - prev.y) <= tol) {
      prev.spans.push(sp);
      prev.bottomY = Math.max(prev.bottomY, sp.baselineY + sp.fontSize * 0.25);
    } else {
      lines.push({
        y: sp.baselineY,
        bottomY: sp.baselineY + sp.fontSize * 0.25,
        x: sp.x,
        rightX: sp.x + sp.w,
        spans: [sp],
        text: '',
      });
    }
  }

  for (const line of lines) {
    line.spans.sort((a, b) => a.x - b.x);
    line.x = line.spans[0].x;
    line.rightX = Math.max(...line.spans.map(s => s.x + s.w));
    line.text = joinSpansWithGapSpacing(line.spans);
  }
  return lines;
}

/**
 * Joins spans horizontally preserving meaningful inter-column spaces without breaking adjacent words.
 */
export function joinSpansWithGapSpacing(spans: ExtractedTextSpan[]): string {
  if (spans.length === 0) return '';
  let out = spans[0].text.trim();
  for (let i = 1; i < spans.length; i++) {
    const prev = spans[i - 1];
    const cur = spans[i];
    const gap = cur.x - (prev.x + prev.w);
    const spaceUnit = Math.max(2.5, cur.fontSize * 0.28);
    if (gap > spaceUnit * 4) out += '  ';
    else if (gap > spaceUnit * 0.35 || (!out.endsWith(' ') && !cur.text.startsWith(' '))) out += ' ';
    out += cur.text.trim();
  }
  return out.trim();
}

/**
 * Clusters consecutive multi-column lines into aligned column boundaries for spreadsheet / table reconstruction.
 */
export function clusterRowsByColumnX(lines: TextLineBand[]): { colStarts: number[]; rows: string[][] } {
  const colAnchors: number[] = [];
  for (const l of lines) {
    // Merge adjacent spans inside the same line when horizontal gap <= 12pt (same table cell)
    const cells = splitLineIntoCellsByGap(l.spans, 12);
    for (const c of cells) {
      const match = colAnchors.find(ax => Math.abs(ax - c.x) <= 22);
      if (match === undefined) colAnchors.push(c.x);
    }
  }
  colAnchors.sort((a, b) => a - b);
  if (colAnchors.length === 0) colAnchors.push(0);

  const rows = lines.map(l => {
    const row = Array(colAnchors.length).fill('');
    const cells = splitLineIntoCellsByGap(l.spans, 12);
    for (const c of cells) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < colAnchors.length; i++) {
        const d = Math.abs(colAnchors[i] - c.x);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      row[bestIdx] = row[bestIdx] ? `${row[bestIdx]} ${c.text}`.trim() : c.text;
    }
    return row;
  });

  return { colStarts: colAnchors, rows };
}

export function splitLineIntoCellsByGap(
  spans: ExtractedTextSpan[],
  gapThresholdPt = 14
): Array<{ x: number; rightX: number; text: string; spans: ExtractedTextSpan[] }> {
  if (spans.length === 0) return [];
  const sorted = [...spans].sort((a, b) => a.x - b.x);
  const groups: Array<{ x: number; rightX: number; text: string; spans: ExtractedTextSpan[] }> = [
    { x: sorted[0].x, rightX: sorted[0].x + sorted[0].w, text: sorted[0].text.trim(), spans: [sorted[0]] },
  ];

  for (let i = 1; i < sorted.length; i++) {
    const sp = sorted[i];
    const last = groups[groups.length - 1];
    const gap = sp.x - last.rightX;
    if (gap > gapThresholdPt) {
      groups.push({ x: sp.x, rightX: sp.x + sp.w, text: sp.text.trim(), spans: [sp] });
    } else {
      last.spans.push(sp);
      last.rightX = Math.max(last.rightX, sp.x + sp.w);
      last.text = `${last.text} ${sp.text.trim()}`.replace(/\s+/g, ' ').trim();
    }
  }
  return groups;
}
