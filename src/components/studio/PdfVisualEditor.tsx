import React, { useEffect, useRef, useState } from 'react';
import type {
  PdfCanvasOverlay,
  PdfEditorPlan,
  PdfPagePlanItem,
} from '../../services/pdf/pdfEngine';
import { getPdfJs } from '../../utils/pdfjsSetup';
import {
  LayoutGrid,
  Type,
  ImagePlus,
  PenTool,
  ShieldAlert,
  SlidersHorizontal,
  RotateCw,
  Copy,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Plus,
  Check,
  ArrowUpDown,
  FilePlus2,
  Download,
  Scissors,
  X,
  Highlighter,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export type PdfEditorMode = 'organize' | 'text' | 'image' | 'signature' | 'annotate' | 'redact' | 'design';

interface ArrangedPage extends PdfPagePlanItem {
  uid: string;
  label: string;
}

interface PdfVisualEditorProps {
  files: File[];
  initialMode?: PdfEditorMode;
  isRunning?: boolean;
  onAddMorePdfFiles: (newFiles: File[]) => void;
  onSavePlan: (plan: PdfEditorPlan, customSummaryLabel?: string) => void;
}

const uidGen = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const PdfVisualEditor: React.FC<PdfVisualEditorProps> = ({
  files,
  initialMode = 'organize',
  isRunning = false,
  onAddMorePdfFiles,
  onSavePlan,
}) => {
  const [mode, setMode] = useState<PdfEditorMode>(initialMode);
  const [pages, setPages] = useState<ArrangedPage[]>([]);
  const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set());
  const [activePagePos, setActivePagePos] = useState(0);
  const [thumbCache, setThumbCache] = useState<Record<string, string>>({});
  const [hiResPageUrl, setHiResPageUrl] = useState<string | null>(null);
  const [loadingThumbs, setLoadingThumbs] = useState(false);

  // Drag reorder state
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Canvas Overlays across any arranged page + Undo/Redo history
  const [overlays, setOverlays] = useState<PdfCanvasOverlay[]>([]);
  const [overlayUndo, setOverlayUndo] = useState<PdfCanvasOverlay[][]>([]);
  const [overlayRedo, setOverlayRedo] = useState<PdfCanvasOverlay[][]>([]);
  const [activeOverlayId, setActiveOverlayId] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState<number>(100);

  // Default tool creation properties
  const [draftText, setDraftText] = useState('Added note');
  const [draftFontSize, setDraftFontSize] = useState(16);
  const [draftColor, setDraftColor] = useState('#1D4ED8');

  // Design / Watermark / Layout / Security state
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.2);
  const [pageNumbers, setPageNumbers] = useState(false);
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [cropMarginPt, setCropMarginPt] = useState(0);
  const [pageSize, setPageSize] = useState<'original' | 'A4' | 'Letter' | 'Legal' | 'A3'>('original');
  const [orientation, setOrientation] = useState<'original' | 'portrait' | 'landscape'>('original');
  const [docTitle, setDocTitle] = useState('');
  const [docAuthor, setDocAuthor] = useState('');
  const [docPassword, setDocPassword] = useState('');

  // File / Signature inputs
  const extraPdfRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const sigImgInputRef = useRef<HTMLInputElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingSigRef = useRef(false);
  const canvasBoxRef = useRef<HTMLDivElement>(null);
  const draggingOverlayRef = useRef<{ id: string; startX: number; startY: number; origXRatio: number; origYRatio: number } | null>(null);

  // Track which files have been parsed into ArrangedPage entries
  const loadedFileSignaturesRef = useRef<string[]>([]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Load pages & generate thumbnail previews whenever files change
  useEffect(() => {
    if (files.length === 0) {
      setPages([]);
      setOverlays([]);
      setSelectedUids(new Set());
      setThumbCache({});
      loadedFileSignaturesRef.current = [];
      return;
    }

    const firstSig = `${files[0].name}-${files[0].size}`;
    const prevFirstSig = loadedFileSignaturesRef.current[0];
    const isFreshPrimary = prevFirstSig !== firstSig;

    let cancelled = false;
    (async () => {
      setLoadingThumbs(true);
      try {
        const pdfjsLib = getPdfJs();
        const startFileIdx = isFreshPrimary ? 0 : loadedFileSignaturesRef.current.length;
        const newPages: ArrangedPage[] = [];
        const newSigs = isFreshPrimary ? [] : [...loadedFileSignaturesRef.current];

        for (let fi = startFileIdx; fi < files.length; fi++) {
          const file = files[fi];
          const bytes = new Uint8Array(await file.arrayBuffer());
          const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
          if (cancelled) return;
          newSigs[fi] = `${file.name}-${file.size}`;

          for (let p = 1; p <= pdf.numPages; p++) {
            const pageIdx = p - 1;
            const cacheKey = `${fi}:${pageIdx}`;
            newPages.push({
              uid: uidGen(),
              sourceFileIndex: fi,
              sourcePageIndex: pageIdx,
              rotationDeg: 0,
              label: `Page ${p}`,
            });

            const page = await pdf.getPage(p);
            const vp = page.getViewport({ scale: 0.42 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(vp.width);
            canvas.height = Math.round(vp.height);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
              const url = canvas.toDataURL('image/jpeg', 0.82);
              if (!cancelled) {
                setThumbCache(prev => ({ ...prev, [cacheKey]: url }));
              }
            }
          }
        }

        if (!cancelled) {
          loadedFileSignaturesRef.current = newSigs;
          if (isFreshPrimary) {
            setPages(newPages);
            setOverlays([]);
            setSelectedUids(new Set());
            setActivePagePos(0);
          } else if (newPages.length > 0) {
            setPages(prev => [...prev, ...newPages]);
          }
        }
      } catch {
        // Handled cleanly if invalid PDF
      } finally {
        if (!cancelled) setLoadingThumbs(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [files]);

  // Render high-res active page whenever activePagePos or arranged page changes (outside organize grid)
  useEffect(() => {
    if (mode === 'organize' || pages.length === 0) return;
    const clampedPos = Math.max(0, Math.min(pages.length - 1, activePagePos));
    const pageSpec = pages[clampedPos];
    if (!pageSpec || pageSpec.sourceFileIndex < 0) {
      setHiResPageUrl(null);
      return;
    }
    const file = files[pageSpec.sourceFileIndex];
    if (!file) return;

    let cancelled = false;
    (async () => {
      try {
        const pdfjsLib = getPdfJs();
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
        const page = await pdf.getPage(pageSpec.sourcePageIndex + 1);
        const vp = page.getViewport({ scale: 1.5, rotation: (page.rotate + (pageSpec.rotationDeg || 0)) % 360 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
          if (!cancelled) setHiResPageUrl(canvas.toDataURL('image/png'));
        }
      } catch {
        if (!cancelled) setHiResPageUrl(null);
      }
    })();
    return () => { cancelled = true; };
  }, [mode, activePagePos, pages, files]);

  // Keep activePagePos clamped if pages are deleted
  useEffect(() => {
    if (activePagePos >= pages.length && pages.length > 0) {
      setActivePagePos(pages.length - 1);
    }
  }, [pages.length, activePagePos]);

  const toggleSelect = (uid: string) => {
    setSelectedUids(prev => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const movePage = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= pages.length || toIdx >= pages.length) return;
    setPages(prev => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    // Remap overlay pagePos automatically so annotations travel with their moved page!
    setOverlays(prev =>
      prev.map(ov => {
        if (ov.pagePos === fromIdx) return { ...ov, pagePos: toIdx };
        if (fromIdx < toIdx && ov.pagePos > fromIdx && ov.pagePos <= toIdx) return { ...ov, pagePos: ov.pagePos - 1 };
        if (toIdx < fromIdx && ov.pagePos >= toIdx && ov.pagePos < fromIdx) return { ...ov, pagePos: ov.pagePos + 1 };
        return ov;
      })
    );
  };

  const rotatePage = (uid: string, delta = 90) => {
    setPages(prev => prev.map(p => (p.uid === uid ? { ...p, rotationDeg: ((p.rotationDeg || 0) + delta) % 360 } : p)));
  };

  const rotateSelected = (delta = 90) => {
    if (selectedUids.size === 0) return;
    setPages(prev => prev.map(p => (selectedUids.has(p.uid) ? { ...p, rotationDeg: ((p.rotationDeg || 0) + delta) % 360 } : p)));
  };

  const duplicateSelected = () => {
    if (selectedUids.size === 0) return;
    setPages(prev => {
      const next: ArrangedPage[] = [];
      for (const p of prev) {
        next.push(p);
        if (selectedUids.has(p.uid)) {
          next.push({ ...p, uid: uidGen() });
        }
      }
      return next;
    });
  };

  const deleteSelected = () => {
    if (selectedUids.size === 0 || selectedUids.size >= pages.length) return;
    setPages(prev => prev.filter(p => !selectedUids.has(p.uid)));
    setSelectedUids(new Set());
  };

  const reverseAllPages = () => {
    setPages(prev => [...prev].reverse());
  };

  const addBlankPageAfterSelected = () => {
    const blank: ArrangedPage = {
      uid: uidGen(),
      sourceFileIndex: -1,
      sourcePageIndex: 0,
      rotationDeg: 0,
      label: 'Blank Page',
    };
    setPages(prev => [...prev, blank]);
  };

  const commitOverlayList = (next: PdfCanvasOverlay[]) => {
    setOverlayUndo(u => [...u.slice(-19), overlays]);
    setOverlayRedo([]);
    setOverlays(next);
  };

  const handleUndoOverlay = () => {
    if (overlayUndo.length === 0) return;
    const prev = overlayUndo[overlayUndo.length - 1];
    setOverlayUndo(u => u.slice(0, -1));
    setOverlayRedo(r => [...r, overlays]);
    setOverlays(prev);
  };

  const handleRedoOverlay = () => {
    if (overlayRedo.length === 0) return;
    const next = overlayRedo[overlayRedo.length - 1];
    setOverlayRedo(r => r.slice(0, -1));
    setOverlayUndo(u => [...u, overlays]);
    setOverlays(next);
  };

  const addTextOverlay = (xRatio = 0.14, yRatio = 0.18) => {
    const id = uidGen();
    const item: PdfCanvasOverlay = {
      id,
      type: 'text',
      pagePos: activePagePos,
      xRatio,
      yRatio,
      text: draftText || 'New text note',
      fontSize: draftFontSize,
      colorHex: draftColor,
    };
    commitOverlayList([...overlays, item]);
    setActiveOverlayId(id);
  };

  const addHighlightOverlay = (style: 'highlight' | 'underline' | 'strikeout' | 'whiteout', xRatio = 0.14, yRatio = 0.22) => {
    const id = uidGen();
    const item: PdfCanvasOverlay = {
      id,
      type: style === 'whiteout' ? 'whiteout' : 'highlight',
      pagePos: activePagePos,
      xRatio,
      yRatio,
      wRatio: 0.36,
      hRatio: style === 'underline' || style === 'strikeout' ? 0.025 : 0.04,
      colorHex: style === 'whiteout' ? '#FFFFFF' : style === 'highlight' ? '#FACC15' : '#2563EB',
      style,
    };
    commitOverlayList([...overlays, item]);
    setActiveOverlayId(id);
  };

  const addShapeOverlay = (shape: 'rectangle' | 'circle', xRatio = 0.2, yRatio = 0.24) => {
    const id = uidGen();
    const item: PdfCanvasOverlay = {
      id,
      type: 'shape',
      pagePos: activePagePos,
      xRatio,
      yRatio,
      wRatio: 0.24,
      hRatio: 0.14,
      colorHex: draftColor,
      shape,
    };
    commitOverlayList([...overlays, item]);
    setActiveOverlayId(id);
  };

  const addRedactOverlay = (xRatio = 0.15, yRatio = 0.2) => {
    const id = uidGen();
    const item: PdfCanvasOverlay = {
      id,
      type: 'redact',
      pagePos: activePagePos,
      xRatio,
      yRatio,
      wRatio: 0.28,
      hRatio: 0.06,
    };
    commitOverlayList([...overlays, item]);
    setActiveOverlayId(id);
  };

  const addImageDataOverlay = (dataUrl: string, kind: 'image' | 'signature', aspect: number, defaultWidthRatio = 0.28) => {
    const id = uidGen();
    const item: PdfCanvasOverlay = {
      id,
      type: kind,
      pagePos: activePagePos,
      xRatio: 0.2,
      yRatio: kind === 'signature' ? 0.72 : 0.25,
      wRatio: defaultWidthRatio,
      dataUrl,
      aspect,
    };
    setOverlays(prev => [...prev, item]);
    setActiveOverlayId(id);
  };

  const handleImageFileSelect = (file: File, kind: 'image' | 'signature') => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        // Normalize WEBP/SVG/etc. to clean PNG so pdf-lib embeds 100% reliably
        const c = document.createElement('canvas');
        const scale = Math.min(1, 1400 / Math.max(1, img.width));
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const pngUrl = c.toDataURL('image/png');
          addImageDataOverlay(pngUrl, kind, c.height / c.width, kind === 'signature' ? 0.26 : 0.3);
        } else {
          addImageDataOverlay(rawUrl, kind, img.height / Math.max(1, img.width), 0.28);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  // Draw signature pad
  const handleSigPadPointer = (e: React.PointerEvent<HTMLCanvasElement>, phase: 'down' | 'move' | 'up') => {
    const c = sigCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    if (phase === 'down') {
      isDrawingSigRef.current = true;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (phase === 'move' && isDrawingSigRef.current) {
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (phase === 'up') {
      isDrawingSigRef.current = false;
    }
  };

  const placeDrawnSignature = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const dataUrl = c.toDataURL('image/png');
    addImageDataOverlay(dataUrl, 'signature', c.height / c.width, 0.28);
  };

  const clearSigPad = () => {
    const c = sigCanvasRef.current;
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  // Dragging overlays inside the visual canvas
  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingOverlayRef.current;
    const box = canvasBoxRef.current;
    if (!drag || !box) return;
    const rect = box.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / Math.max(1, rect.width);
    const dy = (e.clientY - drag.startY) / Math.max(1, rect.height);
    const nextX = Math.max(0.01, Math.min(0.92, drag.origXRatio + dx));
    const nextY = Math.max(0.01, Math.min(0.94, drag.origYRatio + dy));
    setOverlays(prev => prev.map(o => (o.id === drag.id ? { ...o, xRatio: nextX, yRatio: nextY } : o)));
  };

  const handleCanvasPointerUp = () => {
    draggingOverlayRef.current = null;
  };

  const handleCanvasBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).dataset.canvasBg !== 'true') return;
    const box = canvasBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const xr = Math.max(0.02, Math.min(0.85, (e.clientX - rect.left) / rect.width));
    const yr = Math.max(0.02, Math.min(0.9, (e.clientY - rect.top) / rect.height));
    if (mode === 'text') addTextOverlay(xr, yr);
    else if (mode === 'annotate') addHighlightOverlay('highlight', xr, yr);
    else if (mode === 'redact') addRedactOverlay(xr, yr);
  };

  const activeOverlay = overlays.find(o => o.id === activeOverlayId) || null;
  const pageOverlays = overlays.filter(o => o.pagePos === activePagePos);

  const buildPlan = (overridePages?: ArrangedPage[]): PdfEditorPlan => ({
    pages: (overridePages || pages).map(p => ({
      sourceFileIndex: p.sourceFileIndex,
      sourcePageIndex: p.sourcePageIndex,
      rotationDeg: p.rotationDeg || 0,
    })),
    overlays,
    watermark: watermarkText.trim() ? { text: watermarkText.trim(), opacity: watermarkOpacity } : undefined,
    pageNumbers,
    headerText: headerText.trim() || undefined,
    footerText: footerText.trim() || undefined,
    cropMarginPt: cropMarginPt > 0 ? cropMarginPt : undefined,
    pageSize,
    orientation,
    documentMeta: (docTitle.trim() || docAuthor.trim()) ? { title: docTitle.trim() || undefined, author: docAuthor.trim() || undefined } : undefined,
    userPassword: docPassword.trim() || undefined,
  });

  const tabs: Array<{ id: PdfEditorMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'organize', label: `Pages (${pages.length})`, icon: LayoutGrid },
    { id: 'text', label: 'Add Text', icon: Type },
    { id: 'image', label: 'Add Image', icon: ImagePlus },
    { id: 'signature', label: 'Sign', icon: PenTool },
    { id: 'annotate', label: 'Highlight & Shapes', icon: Highlighter },
    { id: 'redact', label: 'Redact', icon: ShieldAlert },
    { id: 'design', label: 'Watermark & Protect', icon: SlidersHorizontal },
  ];

  return (
    <div className="space-y-4">
      <input
        ref={extraPdfRef}
        type="file"
        accept=".pdf"
        multiple
        onChange={e => {
          if (e.target.files?.length) onAddMorePdfFiles(Array.from(e.target.files));
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={imgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={e => {
          if (e.target.files?.[0]) handleImageFileSelect(e.target.files[0], 'image');
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={sigImgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={e => {
          if (e.target.files?.[0]) handleImageFileSelect(e.target.files[0], 'signature');
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Combined Editor Mode Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[40px] transition ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* MODE 1: VISUAL PAGE ORGANIZER (Select, Rearrange, Rotate, Delete, Extract, Duplicate, Add PDF) */}
      {mode === 'organize' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedUids(new Set(pages.map(p => p.uid)))}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium cursor-pointer min-h-[36px]"
              >
                Select All
              </button>
              {selectedUids.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedUids(new Set())}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium cursor-pointer min-h-[36px]"
                >
                  Clear ({selectedUids.size})
                </button>
              )}
              <button
                type="button"
                disabled={selectedUids.size === 0}
                onClick={() => rotateSelected(90)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 min-h-[36px]"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotate</span>
              </button>
              <button
                type="button"
                disabled={selectedUids.size === 0}
                onClick={duplicateSelected}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 min-h-[36px]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                disabled={selectedUids.size === 0 || selectedUids.size >= pages.length}
                onClick={deleteSelected}
                className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 min-h-[36px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
              {selectedUids.size > 0 && selectedUids.size < pages.length && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => {
                    const subset = pages.filter(p => selectedUids.has(p.uid));
                    onSavePlan(buildPlan(subset), `Extracted ${subset.length} selected page(s)`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Extract Selected ({selectedUids.size})</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={reverseAllPages}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Reverse Order</span>
              </button>
              <button
                type="button"
                onClick={addBlankPageAfterSelected}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Blank Page</span>
              </button>
              <button
                type="button"
                onClick={() => extraPdfRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Add PDF</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            Drag and drop pages (or use arrows) to rearrange order. Click a page to select it for rotate, duplicate, delete, or extract.
            {loadingThumbs && <span className="ml-2 font-medium text-blue-600">Rendering page previews...</span>}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {pages.map((page, idx) => {
              const isSelected = selectedUids.has(page.uid);
              const thumbUrl = page.sourceFileIndex >= 0 ? thumbCache[`${page.sourceFileIndex}:${page.sourcePageIndex}`] : null;
              const isDropTarget = dragOverIdx === idx && dragFromIdx !== idx;

              return (
                <div
                  key={page.uid}
                  draggable
                  onDragStart={() => setDragFromIdx(idx)}
                  onDragOver={e => {
                    e.preventDefault();
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={e => {
                    e.preventDefault();
                    if (dragFromIdx !== null) movePage(dragFromIdx, idx);
                    setDragFromIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragFromIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`group rounded-2xl border p-2.5 bg-white dark:bg-neutral-900 transition flex flex-col justify-between gap-2 ${
                    isDropTarget
                      ? 'border-blue-600 ring-2 ring-blue-500/40 scale-[1.02]'
                      : isSelected
                      ? 'border-blue-600 ring-2 ring-blue-500/25 bg-blue-50/30 dark:bg-blue-950/20'
                      : 'border-neutral-200 dark:border-neutral-800 hover:border-blue-400'
                  }`}
                >
                  {/* Thumbnail Click Area -> Select */}
                  <div
                    onClick={() => toggleSelect(page.uid)}
                    className="relative aspect-[3/4] rounded-xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 overflow-hidden flex items-center justify-center cursor-pointer"
                  >
                    {page.sourceFileIndex < 0 ? (
                      <div className="text-xs font-medium text-neutral-400 text-center p-2">Blank Page</div>
                    ) : thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={`Page ${idx + 1}`}
                        className="max-w-full max-h-full object-contain transition-transform duration-150 pointer-events-none"
                        style={{ transform: `rotate(${page.rotationDeg || 0}deg)` }}
                      />
                    ) : (
                      <div className="text-xs font-mono text-neutral-400">Page {idx + 1}</div>
                    )}

                    {/* Top-Left Order Badge */}
                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-neutral-900/80 text-white text-[11px] font-bold">
                      {idx + 1}
                    </span>

                    {/* Top-Right Selection Checkbox */}
                    <span
                      className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center border transition ${
                        isSelected
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white/90 dark:bg-neutral-900/90 border-neutral-300 dark:border-neutral-700 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  {/* Quick Per-Page Actions */}
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePage(idx, idx - 1)}
                        aria-label="Move page left"
                        title="Move left"
                        className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1}
                        onClick={() => movePage(idx, idx + 1)}
                        aria-label="Move page right"
                        title="Move right"
                        className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => rotatePage(page.uid, 90)}
                        aria-label="Rotate page 90 degrees"
                        title="Rotate 90°"
                        className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePagePos(idx);
                          setMode('text');
                        }}
                        className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* MODE 2: INTERACTIVE VISUAL CANVAS EDITOR (Text, Image, Signature, Redact, Watermark/Layout) */
        <div className="space-y-4">
          {/* Page Strip Switcher */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            {pages.map((p, idx) => {
              const tUrl = p.sourceFileIndex >= 0 ? thumbCache[`${p.sourceFileIndex}:${p.sourcePageIndex}`] : null;
              const isAct = idx === activePagePos;
              const ovCount = overlays.filter(o => o.pagePos === idx).length;
              return (
                <button
                  key={p.uid}
                  type="button"
                  onClick={() => setActivePagePos(idx)}
                  className={`relative shrink-0 w-16 rounded-xl border p-1 cursor-pointer transition bg-white dark:bg-neutral-900 ${
                    isAct ? 'border-blue-600 ring-2 ring-blue-500/30' : 'border-neutral-200 dark:border-neutral-800 hover:border-blue-400'
                  }`}
                >
                  <div className="aspect-[3/4] rounded-lg bg-neutral-100 dark:bg-neutral-950 overflow-hidden flex items-center justify-center">
                    {tUrl ? (
                      <img src={tUrl} alt={`Page ${idx + 1}`} className="max-w-full max-h-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-neutral-400">Blank</span>
                    )}
                  </div>
                  <div className="text-[10px] font-semibold text-neutral-700 dark:text-neutral-300 mt-1 text-center">
                    P.{idx + 1}
                  </div>
                  {ovCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                      {ovCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
            {/* Interactive Center PDF Page Canvas */}
            <div className="rounded-2xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-3 sm:p-5 space-y-3 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={overlayUndo.length === 0}
                    onClick={handleUndoOverlay}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    disabled={overlayRedo.length === 0}
                    onClick={handleRedoOverlay}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                    <span>Redo</span>
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoomPct(z => Math.max(70, z - 15))}
                    aria-label="Zoom out"
                    className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono px-1.5 text-neutral-600 dark:text-neutral-300">{zoomPct}%</span>
                  <button
                    type="button"
                    onClick={() => setZoomPct(z => Math.min(145, z + 15))}
                    aria-label="Zoom in"
                    className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="overflow-auto flex justify-center">
              <div
                ref={canvasBoxRef}
                data-canvas-bg="true"
                onClick={handleCanvasBackgroundClick}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                style={{ maxWidth: `${Math.round(600 * (zoomPct / 100))}px` }}
                className={`relative w-full bg-white shadow-md rounded-lg overflow-hidden select-none shrink-0 ${
                  mode === 'text' || mode === 'annotate' || mode === 'redact' ? 'cursor-crosshair' : ''
                }`}
              >
                {hiResPageUrl ? (
                  <img
                    src={hiResPageUrl}
                    alt={`Editing Page ${activePagePos + 1}`}
                    data-canvas-bg="true"
                    className="w-full h-auto block pointer-events-none"
                  />
                ) : (
                  <div className="aspect-[3/4] w-full flex items-center justify-center text-sm text-neutral-400" data-canvas-bg="true">
                    {pages[activePagePos]?.sourceFileIndex === -1 ? 'Blank A4 Page' : 'Loading PDF page...'}
                  </div>
                )}

                {/* Watermark Live Preview */}
                {watermarkText.trim() && (
                  <div
                    className="absolute inset-0 pointer-events-none flex items-center justify-center"
                    style={{ opacity: Math.max(0.08, watermarkOpacity) }}
                  >
                    <span className="text-2xl sm:text-4xl font-bold text-neutral-500 -rotate-35 tracking-wider">
                      {watermarkText}
                    </span>
                  </div>
                )}

                {/* Header / Footer / Page Number Previews */}
                {headerText.trim() && (
                  <div className="absolute top-2 left-4 text-[10px] text-neutral-500 pointer-events-none">
                    {headerText}
                  </div>
                )}
                {footerText.trim() && (
                  <div className="absolute bottom-2 left-4 text-[10px] text-neutral-500 pointer-events-none">
                    {footerText}
                  </div>
                )}
                {pageNumbers && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-medium text-neutral-600 pointer-events-none">
                    Page {activePagePos + 1} of {pages.length}
                  </div>
                )}

                {/* Placed Interactive Overlays */}
                {pageOverlays.map(ov => {
                  const selected = ov.id === activeOverlayId;
                  const onStartDrag = (e: React.PointerEvent) => {
                    e.stopPropagation();
                    setActiveOverlayId(ov.id);
                    draggingOverlayRef.current = {
                      id: ov.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origXRatio: ov.xRatio,
                      origYRatio: ov.yRatio,
                    };
                  };

                  return (
                    <div
                      key={ov.id}
                      onPointerDown={onStartDrag}
                      onClick={e => {
                        e.stopPropagation();
                        setActiveOverlayId(ov.id);
                      }}
                      style={{
                        left: `${ov.xRatio * 100}%`,
                        top: `${ov.yRatio * 100}%`,
                        width: ov.type !== 'text' ? `${ov.wRatio * 100}%` : undefined,
                        height: ov.type === 'redact' || ov.type === 'highlight' || ov.type === 'whiteout' || ov.type === 'shape' ? `${ov.hRatio * 100}%` : undefined,
                        touchAction: 'none',
                      }}
                      className={`absolute cursor-move group ${
                        selected ? 'ring-2 ring-blue-600 rounded' : 'hover:ring-1 hover:ring-blue-400 rounded'
                      }`}
                    >
                      {ov.type === 'text' && (
                        <div
                          className="px-1 py-0.5 whitespace-pre-wrap font-sans leading-tight bg-white/60 rounded"
                          style={{
                            color: ov.colorHex,
                            fontSize: `${Math.max(10, Math.round(ov.fontSize * 0.9))}px`,
                          }}
                        >
                          {ov.text}
                        </div>
                      )}
                      {(ov.type === 'image' || ov.type === 'signature') && (
                        <img src={ov.dataUrl} alt={ov.type} className="w-full h-auto block pointer-events-none" />
                      )}
                      {ov.type === 'redact' && <div className="w-full h-full bg-black border border-red-500" />}
                      {ov.type === 'whiteout' && <div className="w-full h-full bg-white border border-neutral-300" />}
                      {ov.type === 'highlight' && (
                        ov.style === 'underline' ? (
                          <div className="w-full h-full flex items-end"><div className="w-full h-0.5" style={{ backgroundColor: ov.colorHex }} /></div>
                        ) : ov.style === 'strikeout' ? (
                          <div className="w-full h-full flex items-center"><div className="w-full h-0.5" style={{ backgroundColor: ov.colorHex }} /></div>
                        ) : (
                          <div className="w-full h-full opacity-45 rounded-xs" style={{ backgroundColor: ov.colorHex }} />
                        )
                      )}
                      {ov.type === 'shape' && (
                        <div
                          className={`w-full h-full border-2 ${ov.shape === 'circle' ? 'rounded-full' : 'rounded-xs'}`}
                          style={{ borderColor: ov.colorHex, backgroundColor: `${ov.colorHex}20` }}
                        />
                      )}

                      {selected && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            commitOverlayList(overlays.filter(o => o.id !== ov.id));
                            setActiveOverlayId(null);
                          }}
                          aria-label="Remove item"
                          className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              </div>
            </div>

            {/* Contextual Mode Controls Sidebar (Clean Single Column Beside Page) */}
            <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 space-y-4">
              {mode === 'text' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Add & Edit Text</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Click anywhere on the page to place text, or drag existing text labels to move them.
                  </p>
                  {activeOverlay && activeOverlay.type === 'text' ? (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="text-xs font-semibold block mb-1">Selected Text</label>
                        <textarea
                          rows={2}
                          value={activeOverlay.text}
                          onChange={e => {
                            const val = e.target.value;
                            setOverlays(prev => prev.map(o => (o.id === activeOverlay.id && o.type === 'text' ? { ...o, text: val } : o)));
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-950"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold block mb-1">Size ({activeOverlay.fontSize}px)</label>
                        <input
                          type="range"
                          min={10}
                          max={48}
                          value={activeOverlay.fontSize}
                          onChange={e => {
                            const sz = Number(e.target.value);
                            setOverlays(prev => prev.map(o => (o.id === activeOverlay.id && o.type === 'text' ? { ...o, fontSize: sz } : o)));
                          }}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold block mb-1">Text Color</label>
                        <input
                          type="color"
                          value={activeOverlay.colorHex}
                          onChange={e => {
                            const col = e.target.value;
                            setOverlays(prev => prev.map(o => (o.id === activeOverlay.id && o.type === 'text' ? { ...o, colorHex: col } : o)));
                          }}
                          className="w-full h-10 rounded-xl border border-neutral-300 dark:border-neutral-700 p-1 bg-white dark:bg-neutral-950"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <input
                        value={draftText}
                        onChange={e => setDraftText(e.target.value)}
                        placeholder="Text to add..."
                        className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-950"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={10}
                          max={48}
                          value={draftFontSize}
                          onChange={e => setDraftFontSize(Number(e.target.value))}
                          className="flex-1 accent-blue-600"
                        />
                        <input
                          type="color"
                          value={draftColor}
                          onChange={e => setDraftColor(e.target.value)}
                          className="w-10 h-9 rounded-lg border border-neutral-300 p-0.5"
                        />
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => addTextOverlay()}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer min-h-[40px]"
                  >
                    + Add Text Box on Page {activePagePos + 1}
                  </button>
                </div>
              )}

              {mode === 'image' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Add Picture to PDF</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Upload a PNG or JPEG image and drag it anywhere on the page.
                  </p>
                  <button
                    type="button"
                    onClick={() => imgInputRef.current?.click()}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>Choose Picture (PNG / JPG)</span>
                  </button>
                  {activeOverlay && (activeOverlay.type === 'image' || activeOverlay.type === 'signature') && (
                    <div>
                      <label className="text-xs font-semibold block mb-1">
                        Selected Width ({Math.round(activeOverlay.wRatio * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={85}
                        value={Math.round(activeOverlay.wRatio * 100)}
                        onChange={e => {
                          const wRatio = Number(e.target.value) / 100;
                          setOverlays(prev =>
                            prev.map(o => (o.id === activeOverlay.id && (o.type === 'image' || o.type === 'signature') ? { ...o, wRatio } : o))
                          );
                        }}
                        className="w-full accent-blue-600"
                      />
                    </div>
                  )}
                </div>
              )}

              {mode === 'signature' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Sign PDF</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Draw your signature below and place it on page {activePagePos + 1}, then drag to move.
                  </p>
                  <canvas
                    ref={sigCanvasRef}
                    width={360}
                    height={110}
                    onPointerDown={e => handleSigPadPointer(e, 'down')}
                    onPointerMove={e => handleSigPadPointer(e, 'move')}
                    onPointerUp={e => handleSigPadPointer(e, 'up')}
                    onPointerLeave={e => handleSigPadPointer(e, 'up')}
                    className="w-full h-28 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 cursor-crosshair touch-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={clearSigPad}
                      className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer min-h-[38px]"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={placeDrawnSignature}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer min-h-[38px]"
                    >
                      Place Signature
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => sigImgInputRef.current?.click()}
                    className="w-full py-2 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-medium cursor-pointer min-h-[38px]"
                  >
                    Or Upload Signature Image
                  </button>
                </div>
              )}

              {mode === 'annotate' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Highlight, Shapes &amp; Whiteout</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Place highlights, underlines, strikeouts, shapes, or clean whiteout blocks onto page {activePagePos + 1}.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => addHighlightOverlay('highlight')} className="px-3 py-2 rounded-xl bg-yellow-100 dark:bg-yellow-950/60 text-yellow-900 dark:text-yellow-200 text-xs font-semibold cursor-pointer">
                      + Highlight
                    </button>
                    <button type="button" onClick={() => addHighlightOverlay('underline')} className="px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 text-xs font-semibold cursor-pointer">
                      + Underline
                    </button>
                    <button type="button" onClick={() => addHighlightOverlay('strikeout')} className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 text-xs font-semibold cursor-pointer">
                      + Strikeout
                    </button>
                    <button type="button" onClick={() => addHighlightOverlay('whiteout')} className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-semibold cursor-pointer">
                      + Whiteout
                    </button>
                    <button type="button" onClick={() => addShapeOverlay('rectangle')} className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold cursor-pointer">
                      + Rectangle
                    </button>
                    <button type="button" onClick={() => addShapeOverlay('circle')} className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold cursor-pointer">
                      + Circle
                    </button>
                  </div>
                  {activeOverlay && (activeOverlay.type === 'highlight' || activeOverlay.type === 'whiteout' || activeOverlay.type === 'shape') && (
                    <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                      <div>
                        <label className="text-xs font-semibold block mb-1">Width ({Math.round(activeOverlay.wRatio * 100)}%)</label>
                        <input type="range" min={8} max={90} value={Math.round(activeOverlay.wRatio * 100)} onChange={e => {
                          const wRatio = Number(e.target.value) / 100;
                          setOverlays(prev => prev.map(o => o.id === activeOverlay.id && 'wRatio' in o ? { ...o, wRatio } : o));
                        }} className="w-full accent-blue-600" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold block mb-1">Height ({Math.round(activeOverlay.hRatio * 100)}%)</label>
                        <input type="range" min={2} max={45} value={Math.round(activeOverlay.hRatio * 100)} onChange={e => {
                          const hRatio = Number(e.target.value) / 100;
                          setOverlays(prev => prev.map(o => o.id === activeOverlay.id && 'hRatio' in o ? { ...o, hRatio } : o));
                        }} className="w-full accent-blue-600" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {mode === 'redact' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Permanent Redact</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Click on sensitive info or add a block. Redacted content is permanently erased when saved.
                  </p>
                  <button
                    type="button"
                    onClick={() => addRedactOverlay()}
                    className="w-full py-2.5 px-4 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer min-h-[40px]"
                  >
                    + Add Redaction Block
                  </button>
                  {activeOverlay && activeOverlay.type === 'redact' && (
                    <div className="space-y-2 pt-1">
                      <div>
                        <label className="text-xs font-semibold block mb-1">Width ({Math.round(activeOverlay.wRatio * 100)}%)</label>
                        <input
                          type="range"
                          min={8}
                          max={90}
                          value={Math.round(activeOverlay.wRatio * 100)}
                          onChange={e => {
                            const wRatio = Number(e.target.value) / 100;
                            setOverlays(prev => prev.map(o => (o.id === activeOverlay.id && o.type === 'redact' ? { ...o, wRatio } : o)));
                          }}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold block mb-1">Height ({Math.round(activeOverlay.hRatio * 100)}%)</label>
                        <input
                          type="range"
                          min={2}
                          max={40}
                          value={Math.round(activeOverlay.hRatio * 100)}
                          onChange={e => {
                            const hRatio = Number(e.target.value) / 100;
                            setOverlays(prev => prev.map(o => (o.id === activeOverlay.id && o.type === 'redact' ? { ...o, hRatio } : o)));
                          }}
                          className="w-full accent-blue-600"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {mode === 'design' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Watermark, Numbers & Size</h3>
                  <div>
                    <label className="text-xs font-semibold block mb-1">Watermark Text (Optional)</label>
                    <input
                      value={watermarkText}
                      onChange={e => setWatermarkText(e.target.value)}
                      placeholder="e.g. CONFIDENTIAL"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-950"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={pageNumbers}
                      onChange={e => setPageNumbers(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                    <span>Add Page Numbers (Page 1 of N)</span>
                  </label>
                  <div>
                    <label className="text-xs font-semibold block mb-1">Top Header</label>
                    <input
                      value={headerText}
                      onChange={e => setHeaderText(e.target.value)}
                      placeholder="Optional header"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-950"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold block mb-1">Bottom Footer</label>
                    <input
                      value={footerText}
                      onChange={e => setFooterText(e.target.value)}
                      placeholder="Optional footer"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-950"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-semibold block mb-1">Paper Size</label>
                      <select
                        value={pageSize}
                        onChange={e => setPageSize(e.target.value as any)}
                        className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-950"
                      >
                        <option value="original">Keep Original</option>
                        <option value="A4">A4</option>
                        <option value="Letter">US Letter</option>
                        <option value="Legal">US Legal</option>
                        <option value="A3">A3</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold block mb-1">Orientation</label>
                      <select
                        value={orientation}
                        onChange={e => setOrientation(e.target.value as any)}
                        className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-950"
                      >
                        <option value="original">Keep Original</option>
                        <option value="portrait">Portrait</option>
                        <option value="landscape">Landscape</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold block mb-1">Trim White Margins ({cropMarginPt}pt)</label>
                    <input
                      type="range"
                      min={0}
                      max={72}
                      step={6}
                      value={cropMarginPt}
                      onChange={e => setCropMarginPt(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                  <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                    <div className="text-xs font-bold text-neutral-800 dark:text-neutral-200">Document Properties &amp; Password</div>
                    <input
                      value={docTitle}
                      onChange={e => setDocTitle(e.target.value)}
                      placeholder="PDF Document Title (Optional)"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-950"
                    />
                    <input
                      value={docAuthor}
                      onChange={e => setDocAuthor(e.target.value)}
                      placeholder="Author Name (Optional)"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-950"
                    />
                    <input
                      type="password"
                      value={docPassword}
                      onChange={e => setDocPassword(e.target.value)}
                      placeholder="Lock With Password (Optional)"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-950"
                    />
                  </div>
                </div>
              )}

              {overlays.length > 0 && (
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400">
                  {overlays.length} edit(s) placed across this PDF. Click any item on the page to drag or delete.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Primary Save Button for the Entire Visual Session */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-neutral-500 dark:text-neutral-400">
          {pages.length} page(s){overlays.length > 0 ? ` • ${overlays.length} annotation(s)` : ''}
        </span>
        <button
          type="button"
          disabled={isRunning || pages.length === 0}
          onClick={() => onSavePlan(buildPlan())}
          className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 dark:disabled:bg-neutral-800 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer shadow-sm min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          <span>{isRunning ? 'Saving PDF...' : 'Save & Download PDF'}</span>
        </button>
      </div>
    </div>
  );
};
