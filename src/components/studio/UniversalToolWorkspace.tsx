import React, { useState, useRef, useEffect } from 'react';
import {
  PlatformTool,
  PLATFORM_CATEGORIES,
  getRelatedPlatformTools,
} from '../../data/platformTools';
import { executePlatformTool, UnifiedJobOutput, UnifiedJobOptions } from '../../services/platformDispatcher';
import { useSession } from '../../context/SessionContext';
import { useAuth } from '../../context/AuthContext';
import { SUBSCRIPTION_PLANS, getRequiredPlanForTool, isFreeFeature } from '../../data/subscriptionPlans';
import type { PdfEditorPlan } from '../../services/pdf/pdfEngine';
import { PdfVisualEditor, PdfEditorMode } from './PdfVisualEditor';
import { MediaVisualEditor } from './MediaVisualEditor';
import { MetadataVisualEditor } from './MetadataVisualEditor';
import { FileConverterCenter } from './FileConverterCenter';
import { trackToolEvent } from '../../utils/analytics';
import { formatBytes } from '../../utils/formatters';
import { getToolPrimaryCta, toFriendlyErrorMessage } from '../../utils/friendlyUi';
import {
  PageContainer,
  BreadcrumbNav,
  ToolCategoryIcon,
  FeaturePlanBadge,
  GoogleLogoSvg,
  ProcessingBanner,
  SuccessResultBanner,
  FriendlyErrorBanner,
} from '../ui/DesignSystem';
import {
  UploadCloud,
  Download,
  ShieldCheck,
  Sparkles,
  BookOpen,
  PenTool,
  ImagePlus,
  X,
  Plus,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  HelpCircle,
  Lock,
} from 'lucide-react';

interface UniversalToolWorkspaceProps {
  tool: PlatformTool;
  preset?: string;
  onSelectTool: (toolId: string) => void;
  onBackToStudio: () => void;
}

const PDF_VISUAL_TOOLS = new Set<string>([]);

function getDefaultSubTool(toolId: string, preset?: string): string {
  if (preset && preset !== 'text' && preset !== 'image' && preset !== 'signature' && preset !== 'redact' && preset !== 'design' && preset !== 'organize') {
    if (toolId === 'remove-image-metadata' && preset === 'gps') return 'remove-image-gps';
    if (toolId === 'photo-metadata-editor' && preset === 'view') return 'image-exif-viewer';
    if (toolId === 'photo-metadata-editor' && preset === 'gps') return 'edit-image-gps';
    if (toolId === 'video-metadata-editor' && preset === 'view') return 'video-metadata-viewer';
    if (toolId === 'video-metadata-editor' && preset === 'camera') return 'edit-video-camera';
    if (toolId === 'video-metadata-editor' && preset === 'remove') return 'video-metadata-remover';
    if (toolId === 'audio-metadata-editor' && preset === 'view') return 'audio-metadata-viewer';
    if (toolId === 'audio-metadata-editor' && preset === 'remove') return 'audio-metadata-remover';
    if (toolId === 'image-resizer' && preset === 'resize') return 'image-resolution-changer';
    if (toolId === 'image-resizer' && preset === 'aspect') return 'image-aspect-ratio';
    if (toolId === 'image-resizer' && preset === 'dpi') return 'image-dpi-changer';
    return preset;
  }
  switch (toolId) {
    case 'video-editor': return 'video-trimmer';
    case 'audio-editor': return 'audio-converter';
    case 'image-resizer': return 'image-resolution-changer';
    default: return toolId;
  }
}

export const UniversalToolWorkspace: React.FC<UniversalToolWorkspaceProps> = ({
  tool,
  preset,
  onSelectTool,
  onBackToStudio,
}) => {
  const { openHelpGuide } = useSession();
  const { isAuthInitializing, isUtilityUnlocked, getToolRequiredPlan, startPlanSelection } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [fileThumbUrls, setFileThumbUrls] = useState<Record<string, string>>({});
  const [isDragOver, setIsDragOver] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressPhase, setProgressPhase] = useState('');
  const [friendlyError, setFriendlyError] = useState<{ title: string; detail: string } | null>(null);
  const [result, setResult] = useState<UnifiedJobOutput | null>(null);
  const [resultPreviewUrl, setResultPreviewUrl] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showReportDetails, setShowReportDetails] = useState(false);
  const [studioSubTool, setStudioSubTool] = useState<string>(() => getDefaultSubTool(tool.id, preset));

  // PDF options
  const [pageRanges, setPageRanges] = useState('1');
  const [rotateDeg, setRotateDeg] = useState<90 | 180 | 270>(90);
  const [targetPageNum, setTargetPageNum] = useState(1);
  const [totalPdfPages, setTotalPdfPages] = useState(1);
  const [posXRatio, setPosXRatio] = useState(0.1);
  const [posYRatio, setPosYRatio] = useState(0.15);
  const [boxWRatio, setBoxWRatio] = useState(0.35);
  const [boxHRatio, setBoxHRatio] = useState(0.08);
  const [shapeType, setShapeType] = useState<'rectangle' | 'circle' | 'callout'>('rectangle');
  const [overlayColor, setOverlayColor] = useState('#2563EB');
  const [textOverlay, setTextOverlay] = useState('Note added in Zailo Graph');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [cropMarginPt, setCropMarginPt] = useState(36);
  const [blankInsertAt, setBlankInsertAt] = useState(1);
  const [pdfCompressMode, setPdfCompressMode] = useState<'lossless' | 'balanced' | 'strong'>('balanced');
  const [ocrLanguage, setOcrLanguage] = useState('eng');
  const [pdfPageSize, setPdfPageSize] = useState<'A4' | 'Letter' | 'Legal' | 'A3'>('A4');
  const [pdfOrientation, setPdfOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [overlayImageFile, setOverlayImageFile] = useState<File | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | undefined>(undefined);
  const [pdfPreviewDataUrl, setPdfPreviewDataUrl] = useState<string | null>(null);

  // Image options
  const [qualityPct, setQualityPct] = useState(80);
  const [dpiVal, setDpiVal] = useState(300);
  const [imgTargetFmt, setImgTargetFmt] = useState<'jpg' | 'png' | 'webp'>('jpg');
  const [imgWidth, setImgWidth] = useState<number>(1280);
  const [imgHeight, setImgHeight] = useState<number>(0);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [aspectMode, setAspectMode] = useState<'crop' | 'pad'>('crop');
  const [borderPx, setBorderPx] = useState(24);
  const [borderColor, setBorderColor] = useState('#FFFFFF');

  // Photo / Video / Audio Metadata states
  const [isPrefillingMeta, setIsPrefillingMeta] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [metaAlbum, setMetaAlbum] = useState('');
  const [metaGenre, setMetaGenre] = useState('');
  const [metaCopyright, setMetaCopyright] = useState('');
  const [metaDesc, setMetaDesc] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');
  const [metaDate, setMetaDate] = useState('');
  const [metaLat, setMetaLat] = useState('');
  const [metaLon, setMetaLon] = useState('');

  // Video / Audio options
  const [mediaTargetFmt, setMediaTargetFmt] = useState('mp4');
  const [mediaStart, setMediaStart] = useState('00:00:00');
  const [mediaEnd, setMediaEnd] = useState('00:00:10');
  const [mediaWidth, setMediaWidth] = useState(1280);
  const [mediaCrf, setMediaCrf] = useState(26);
  const [mediaFps, setMediaFps] = useState(30);
  const [mediaSpeed, setMediaSpeed] = useState(1.0);
  const [cropW, setCropW] = useState(640);
  const [cropH, setCropH] = useState(360);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [frameIntervalSec, setFrameIntervalSec] = useState('2');
  const [audioBitrate, setAudioBitrate] = useState(192);
  const [audioChannels, setAudioChannels] = useState<1 | 2>(2);
  const [audioVolume, setAudioVolume] = useState(1.25);

  // Text / Utility inputs
  const [textInput, setTextInput] = useState('');
  const [expectedHash, setExpectedHash] = useState('');
  const [renamePrefix, setRenamePrefix] = useState('');
  const [renameSuffix, setRenameSuffix] = useState('clean');
  const [renameReplaceFrom, setRenameReplaceFrom] = useState('');
  const [renameReplaceTo, setRenameReplaceTo] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);
  const overlayImgInputRef = useRef<HTMLInputElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingSigRef = useRef(false);

  const categoryMeta = PLATFORM_CATEGORIES.find(c => c.id === tool.category);
  const related = getRelatedPlatformTools(tool, 6);
  const primaryCtaLabel = getToolPrimaryCta(tool);

  useEffect(() => {
    setFiles([]);
    setResult(null);
    setFriendlyError(null);
    setProgressPct(0);
    setProgressPhase('');
    setShowAdvanced(false);
    setShowReportDetails(false);
    setOverlayImageFile(null);
    setSignatureDataUrl(undefined);
    setPdfPreviewDataUrl(null);
    setTargetPageNum(1);
    setTotalPdfPages(1);
    setMetaTitle('');
    setMetaAuthor('');
    setMetaAlbum('');
    setMetaGenre('');
    setMetaCopyright('');
    setMetaDesc('');
    setMetaKeywords('');
    setMetaDate('');
    setMetaLat('');
    setMetaLon('');
    setOverlayColor('#2563EB');
    setStudioSubTool(getDefaultSubTool(tool.id, preset));
    if (tool.id === 'image-converter' && (preset === 'jpg' || preset === 'png' || preset === 'webp')) {
      setImgTargetFmt(preset);
    }
    if ((tool.id === 'video-converter' || tool.id === 'audio-converter' || tool.id === 'video-to-mp3') && preset) {
      setMediaTargetFmt(preset);
    } else if (tool.id === 'audio-converter' || tool.id === 'audio-editor' || tool.id === 'video-to-mp3') {
      setMediaTargetFmt('mp3');
    } else if (tool.id === 'video-converter' || tool.id === 'video-editor') {
      setMediaTargetFmt('mp4');
    }
    trackToolEvent('tool_page_viewed', { toolId: tool.id, category: tool.category });
  }, [tool.id, tool.category, preset]);

  // Create thumbnail previews for image files
  useEffect(() => {
    const urls: Record<string, string> = {};
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.type.startsWith('image/')) {
        urls[`${f.name}-${f.size}-${i}`] = URL.createObjectURL(f);
      }
    }
    setFileThumbUrls(urls);
    return () => {
      Object.values(urls).forEach(u => {
        try { URL.revokeObjectURL(u); } catch { }
      });
    };
  }, [files]);

  useEffect(() => {
    if (!result || !result.mimeType.startsWith('image/')) {
      setResultPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(result.blob);
    setResultPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  // Render live interactive PDF preview for visual PDF tools
  useEffect(() => {
    if (!PDF_VISUAL_TOOLS.has(tool.id) || files.length === 0) {
      setPdfPreviewDataUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { getPdfJs } = await import('../../utils/pdfjsSetup');
        const pdfjsLib = getPdfJs();
        const bytes = new Uint8Array(await files[0].arrayBuffer());
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
        if (cancelled) return;
        setTotalPdfPages(pdf.numPages);
        const clampedPage = Math.max(1, Math.min(pdf.numPages, targetPageNum));
        const page = await pdf.getPage(clampedPage);
        const vp = page.getViewport({ scale: 1.0 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
          if (!cancelled) setPdfPreviewDataUrl(canvas.toDataURL('image/png'));
        }
      } catch {
        if (!cancelled) setPdfPreviewDataUrl(null);
      }
    })();
    return () => { cancelled = true; };
  }, [files, tool.id, targetPageNum]);

  // Auto-prefill existing EXIF / video / audio tags on file upload
  useEffect(() => {
    if (files.length === 0) return;
    const primary = files[0];
    let cancelled = false;

    if (tool.engine === 'photo-meta' && ['photo-metadata-editor', 'edit-image-gps', 'batch-photo-metadata-editor'].includes(tool.id)) {
      setIsPrefillingMeta(true);
      import('../../services/metadata/photoMetadataDispatcherHelper')
        .then(m => m.parsePhotoMetadataFullOrFallback(primary))
        .then(meta => {
          if (cancelled) return;
          setMetaTitle(meta.title || '');
          setMetaAuthor(meta.author || meta.creator || '');
          setMetaCopyright(meta.copyright || '');
          setMetaDesc(meta.description || '');
          setMetaKeywords(meta.keywords?.join(', ') || '');
          setMetaDate(meta.dateCreated || '');
          setMetaLat(meta.gps?.latitude !== undefined ? String(Number(meta.gps.latitude.toFixed(6))) : '');
          setMetaLon(meta.gps?.longitude !== undefined ? String(Number(meta.gps.longitude.toFixed(6))) : '');
        })
        .catch(() => { })
        .finally(() => { if (!cancelled) setIsPrefillingMeta(false); });
    } else if ((tool.engine === 'video-meta' && tool.id === 'video-metadata-editor') || tool.id === 'audio-metadata-editor') {
      setIsPrefillingMeta(true);
      import('../../services/media/ffmpegEngine')
        .then(m => m.probeMediaFile(primary))
        .then(info => {
          if (cancelled) return;
          setMetaTitle(info.tags.title || '');
          setMetaAuthor(info.tags.artist || info.tags.album_artist || '');
          setMetaAlbum(info.tags.album || '');
          setMetaGenre(info.tags.genre || '');
          setMetaCopyright(info.tags.copyright || '');
          setMetaDesc(info.tags.description || info.tags.comment || '');
          setMetaDate(info.tags.creation_time || info.tags.date || '');
        })
        .catch(() => { })
        .finally(() => { if (!cancelled) setIsPrefillingMeta(false); });
    }
    return () => { cancelled = true; };
  }, [files, tool.id, tool.engine]);

  const handleIncomingFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;
    setFiles(tool.multiple ? prev => [...prev, ...arr] : [arr[0]]);
    setResult(null);
    setFriendlyError(null);
    const ext = arr[0].name.split('.').pop()?.toLowerCase();
    trackToolEvent('file_uploaded', {
      toolId: tool.id,
      category: tool.category,
      fileExt: ext,
      fileCount: arr.length,
    });
  };

  const removeSingleFile = (idx: number) => {
    setFiles(prev => prev.filter((_, i) => i !== idx));
    setResult(null);
    setFriendlyError(null);
  };

  const resetAll = () => {
    setFiles([]);
    setResult(null);
    setFriendlyError(null);
    setProgressPct(0);
    setProgressPhase('');
  };

  // Signature pad handlers
  const clearSignaturePad = () => {
    const c = sigCanvasRef.current;
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    setSignatureDataUrl(undefined);
  };

  const handleSigPointer = (e: React.PointerEvent<HTMLCanvasElement>, phase: 'down' | 'move' | 'up') => {
    const c = sigCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    if (phase === 'down') {
      isDrawingSigRef.current = true;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (phase === 'move' && isDrawingSigRef.current) {
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (phase === 'up' && isDrawingSigRef.current) {
      isDrawingSigRef.current = false;
      setSignatureDataUrl(c.toDataURL('image/png'));
    }
  };

  const executeWithToolAndPlan = async (
    overrideToolId?: string,
    editorPlan?: PdfEditorPlan,
    customSummaryPrefix?: string,
    extraOverrides?: {
      toolOverride?: PlatformTool;
      photoMeta?: Record<string, any>;
      mediaMeta?: Record<string, any>;
      targetFormat?: string;
    }
  ) => {
    setIsRunning(true);
    setFriendlyError(null);
    setResult(null);
    setProgressPct(10);
    setProgressPhase('Preparing your file...');
    const t0 = performance.now();

    const baseTool = extraOverrides?.toolOverride || tool;
    const effectiveId = overrideToolId || (baseTool.id === 'jpg-to-pdf' && files.length > 1 ? 'multiple-images-to-pdf' : studioSubTool || baseTool.id);
    const effectiveTool: PlatformTool = {
      ...baseTool,
      id: effectiveId,
      conversionId:
        effectiveId === 'multiple-images-to-pdf'
          ? 'images-to-pdf'
          : effectiveId === 'pdf-to-png'
            ? 'pdf-to-png'
            : effectiveId === 'pdf-to-html'
              ? 'pdf-to-html'
              : effectiveId === 'pdf-to-markdown'
                ? 'pdf-to-markdown'
                : effectiveId === 'xls-to-pdf'
                  ? 'xls-to-pdf'
                  : baseTool.conversionId,
    };

    trackToolEvent('conversion_started', {
      toolId: effectiveId,
      category: baseTool.category,
      fileCount: files.length,
    });

    try {
      const opts: UnifiedJobOptions = {
        pdf: {
          pageRanges,
          rotateDegrees: rotateDeg,
          pageIndex: targetPageNum,
          xRatio: posXRatio,
          yRatio: posYRatio,
          wRatio: boxWRatio,
          hRatio: boxHRatio,
          shapeType,
          colorHex: overlayColor,
          text: textOverlay,
          watermarkText,
          headerText,
          footerText,
          cropMarginPt,
          blankInsertAt,
          compressionMode: pdfCompressMode,
          ocrLanguage,
          pageSize: pdfPageSize,
          orientation: pdfOrientation,
          userPassword,
          ownerPassword,
          allowPrinting: allowPrint,
          allowCopying: allowCopy,
          imageFile: overlayImageFile || undefined,
          signatureDataUrl,
          editorPlan,
          redactRegions: effectiveId === 'redact-pdf'
            ? [{ pageIndex: targetPageNum - 1, xRatio: posXRatio, yRatio: posYRatio, wRatio: boxWRatio, hRatio: boxHRatio }]
            : undefined,
          quality: qualityPct / 100,
        },
        photoMeta: extraOverrides?.photoMeta || {
          title: metaTitle || undefined,
          author: metaAuthor || undefined,
          copyright: metaCopyright || undefined,
          description: metaDesc || undefined,
          keywords: metaKeywords || undefined,
          dateCreated: metaDate || undefined,
          latitude: metaLat !== '' ? Number(metaLat) : '',
          longitude: metaLon !== '' ? Number(metaLon) : '',
        },
        mediaMeta: extraOverrides?.mediaMeta || {
          title: metaTitle || undefined,
          artist: metaAuthor || undefined,
          album: metaAlbum || undefined,
          genre: metaGenre || undefined,
          copyright: metaCopyright || undefined,
          description: metaDesc || undefined,
          comment: metaKeywords || undefined,
          creationTime: metaDate || undefined,
        },
        video: {
          targetFormat: (extraOverrides?.targetFormat || mediaTargetFmt) as any,
          startSec: mediaStart,
          endSec: mediaEnd,
          width: mediaWidth,
          crf: mediaCrf,
          fps: mediaFps,
          rotateDeg,
          speedMultiplier: mediaSpeed,
          cropSpec: `${cropW}:${cropH}:${cropX}:${cropY}`,
          extractFrameTimeSec: effectiveId === 'extract-frames' ? frameIntervalSec : mediaStart,
        },
        audio: {
          targetFormat: ((extraOverrides?.targetFormat || mediaTargetFmt) === 'mp4' ? 'mp3' : (extraOverrides?.targetFormat || mediaTargetFmt)) as any,
          bitrateKbps: audioBitrate,
          channels: audioChannels,
          volumeGain: audioVolume,
          speed: mediaSpeed,
          startSec: mediaStart,
          endSec: mediaEnd,
        },
        textInput,
        expectedHash,
        targetFormat: (extraOverrides?.targetFormat as any) || imgTargetFmt,
        aspectRatio,
        aspectMode,
        dpi: dpiVal,
        quality: qualityPct / 100,
        width: imgWidth > 0 ? imgWidth : undefined,
        height: imgHeight > 0 ? imgHeight : undefined,
        borderPx,
        borderColor,
        renamePattern: {
          prefix: renamePrefix,
          suffix: renameSuffix,
          replaceFrom: renameReplaceFrom || undefined,
          replaceTo: renameReplaceTo || undefined,
        },
      };

      const output = await executePlatformTool(effectiveTool, files, opts, (pct, phase) => {
        setProgressPct(pct);
        setProgressPhase(phase);
      });

      if (customSummaryPrefix) {
        output.summary = `${customSummaryPrefix} (${output.filename})`;
      }

      setProgressPct(100);
      setProgressPhase('Complete');
      setResult(output);
      trackToolEvent('conversion_completed', {
        toolId: effectiveId,
        category: tool.category,
        fileCount: files.length,
        durationMs: Math.round(performance.now() - t0),
      });
    } catch (err: unknown) {
      setFriendlyError(toFriendlyErrorMessage(err));
      trackToolEvent('conversion_failed', {
        toolId: effectiveId,
        category: tool.category,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleRun = () => executeWithToolAndPlan();

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    trackToolEvent('file_downloaded', { toolId: tool.id, category: tool.category });
  };

  const activeActionId = studioSubTool || tool.id;
  const isInteractivePdfSuite = (tool.id === 'pdf-editor' || tool.id === 'pdf-organizer') && files.length > 0;
  const isInteractiveMediaSuite = (tool.id === 'video-editor' || tool.id === 'audio-editor') && files.length > 0;
  const isPhotoMetaTool = tool.engine === 'photo-meta' || tool.category === 'photo-metadata-tools' || tool.id.includes('photo') || tool.id.includes('exif');
  const isVideoMetaTool = tool.engine === 'video-meta' || tool.category === 'video-metadata-tools' || tool.id.includes('video-meta') || tool.id.includes('audio-meta');
  const isInteractiveMetadataSuite = (isPhotoMetaTool || isVideoMetaTool) && files.length > 0;
  const isInteractiveConverterCenter = tool.id === 'file-converter' && files.length > 0;
  const isTextUtility = ['json-formatter', 'xml-formatter', 'csv-formatter', 'srt-to-vtt', 'vtt-to-srt'].includes(activeActionId);
  const hasToolAccess = isUtilityUnlocked(tool.id);
  const toolRequiredTier = getToolRequiredPlan(tool.id);
  const canStartAction = hasToolAccess && !isRunning && (isTextUtility ? textInput.trim().length > 0 || files.length > 0 : files.length > 0);
  const showStickyMobileAction = canStartAction && !result && !isInteractivePdfSuite && !isInteractiveMediaSuite && !isInteractiveMetadataSuite && !isInteractiveConverterCenter;

  const hasAdvancedSection =
    !isInteractivePdfSuite &&
    !isInteractiveMediaSuite &&
    (['compress-pdf', 'protect-pdf', 'image-converter', 'image-resizer', 'image-aspect-ratio', 'video-converter', 'video-compressor', 'audio-compressor', 'batch-file-renamer'].includes(tool.id) ||
      ((tool.engine === 'photo-meta' || tool.engine === 'video-meta' || tool.id === 'audio-metadata-editor') &&
        ['photo-metadata-editor', 'video-metadata-editor', 'audio-metadata-editor', 'edit-image-gps', 'batch-photo-metadata-editor', 'batch-video-metadata'].includes(activeActionId)));

  const groupedModeTabs: Array<{ id: string; label: string }> =
    tool.id === 'image-resizer'
      ? [
        { id: 'image-resolution-changer', label: 'Resize Pixels' },
        { id: 'image-aspect-ratio', label: 'Aspect Ratio (16:9 / 1:1)' },
        { id: 'image-dpi-changer', label: 'Print DPI' },
      ]
      : tool.id === 'pdf-to-jpg'
        ? [
          { id: 'pdf-to-jpg', label: 'Save as JPG' },
          { id: 'pdf-to-png', label: 'Save as PNG' },
        ]
        : tool.id === 'pdf-ocr'
          ? [
            { id: 'pdf-ocr', label: 'Save as Text (.txt)' },
            { id: 'ocr-searchable-pdf', label: 'Save Searchable PDF' },
          ]
          : tool.id === 'flatten-pdf'
            ? [
              { id: 'flatten-pdf', label: 'Flatten Form Fields' },
              { id: 'clean-pdf-objects', label: 'Remove Hidden Info' },
            ]
            : tool.id === 'remove-image-metadata'
              ? [
                { id: 'remove-image-metadata', label: 'Remove All Photo Info' },
                { id: 'remove-image-gps', label: 'Remove GPS Location Only' },
              ]
              : tool.id === 'photo-metadata-editor'
                ? [
                  { id: 'photo-metadata-editor', label: 'Edit Tags & GPS' },
                  { id: 'image-exif-viewer', label: 'View EXIF Details' },
                  { id: 'remove-image-gps', label: 'Remove GPS Only' },
                  { id: 'remove-image-metadata', label: 'Strip All Info' },
                ]
                : tool.id === 'video-metadata-editor'
                  ? [
                    { id: 'video-metadata-editor', label: 'Edit Video Tags' },
                    { id: 'edit-video-camera', label: 'Edit Camera Details' },
                    { id: 'video-metadata-viewer', label: 'View Streams & Tags' },
                    { id: 'video-metadata-remover', label: 'Remove Video Info' },
                  ]
                  : tool.id === 'audio-metadata-editor'
                    ? [
                      { id: 'audio-metadata-editor', label: 'Edit ID3 Tags' },
                      { id: 'audio-metadata-viewer', label: 'View Audio Details' },
                      { id: 'audio-metadata-remover', label: 'Remove ID3 Tags' },
                    ]
                    : tool.id === 'zip-extractor'
                      ? [
                        { id: 'zip-extractor', label: 'Unzip .ZIP' },
                        { id: 'zip-creator', label: 'Create .ZIP' },
                        { id: 'tar-extractor', label: 'Extract .TAR' },
                        { id: 'targz-extractor', label: 'Extract .TAR.GZ' },
                      ]
                      : tool.id === 'file-hash-generator'
                        ? [
                          { id: 'file-hash-generator', label: 'Generate Hashes' },
                          { id: 'checksum-verifier', label: 'Verify Checksum' },
                        ]
                        : tool.id === 'json-formatter'
                          ? [
                            { id: 'json-formatter', label: 'JSON' },
                            { id: 'xml-formatter', label: 'XML' },
                            { id: 'csv-formatter', label: 'CSV' },
                          ]
                          : tool.id === 'srt-to-vtt'
                            ? [
                              { id: 'srt-to-vtt', label: 'SRT to WebVTT' },
                              { id: 'vtt-to-srt', label: 'WebVTT to SRT' },
                            ]
                            : tool.id === 'pdf-to-txt'
                              ? [
                                { id: 'pdf-to-txt', label: 'Plain Text (.txt)' },
                                { id: 'pdf-to-markdown', label: 'Markdown (.md)' },
                                { id: 'pdf-to-html', label: 'Web HTML (.html)' },
                              ]
                              : tool.id === 'video-thumbnail'
                                ? [
                                  { id: 'video-thumbnail', label: 'Single Frame Snapshot' },
                                  { id: 'extract-frames', label: 'Interval Snapshots (ZIP)' },
                                ]
                                : [];

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none min-h-[44px]';
  const labelClass = 'text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5';

  return (
    <PageContainer maxWidth="lg" className={`py-4 sm:py-8 space-y-6 animate-in fade-in duration-150 ${showStickyMobileAction ? 'pb-24 md:pb-8' : ''}`}>
      {/* 5.1 Unified Breadcrumb */}
      <BreadcrumbNav
        items={[
          { label: 'All Tools', onClick: onBackToStudio },
          { label: categoryMeta?.label || 'Tools', onClick: onBackToStudio },
          { label: tool.name },
        ]}
        rightBadge={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openHelpGuide(tool.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>User Guide</span>
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Private &middot; On Your Device</span>
            </span>
          </div>
        }
      />

      {/* Main Tool Workspace Card */}
      <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm p-4 sm:p-8 space-y-6">
        {/* 5.2 Clean Title & Plain Explanation */}
        <header className="space-y-2 border-b border-neutral-100 dark:border-neutral-800 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <ToolCategoryIcon toolOrCat={tool} className="w-6 h-6" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight font-display">
                {tool.name}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${toolRequiredTier === 'free'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-blue-50 border-blue-200 text-blue-700'
                  }`}
              >
                {!hasToolAccess && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span>
                  Included in {SUBSCRIPTION_PLANS[toolRequiredTier].name} Plan ({SUBSCRIPTION_PLANS[toolRequiredTier].priceLabel})
                </span>
              </span>
              <span className="px-3 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-mono font-medium">
                Saves as {tool.outputLabel}
              </span>
            </div>
          </div>
          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-3xl">
            {tool.shortDesc}
          </p>

          {/* Beginner 3-Step Status Bar */}
          <div className="pt-2 flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
            {[
              { n: 1, label: 'Add File', done: files.length > 0 || textInput.trim().length > 0, active: files.length === 0 && !result },
              { n: 2, label: 'Run Tool', done: Boolean(result), active: (files.length > 0 || textInput.trim().length > 0) && !result },
              { n: 3, label: 'Download Result', done: Boolean(result), active: Boolean(result) },
            ].map((s, idx) => (
              <React.Fragment key={s.n}>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium transition ${s.done
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : s.active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-semibold'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400'
                    }`}
                >
                  <span className="w-4 h-4 rounded-full bg-current/15 flex items-center justify-center text-[10px] font-bold">
                    {s.n}
                  </span>
                  <span>{s.label}</span>
                </span>
                {idx < 2 && <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0 hidden sm:inline" />}
              </React.Fragment>
            ))}
          </div>
        </header>

        {/* Plan Access Notice if Locked / Unauthenticated */}
        {!hasToolAccess && !isAuthInitializing && (
          <div className="p-4 sm:p-6 rounded-2xl bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-50 text-blue-950 border border-blue-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-lg font-extrabold flex items-center gap-2 text-blue-950">
                <Lock className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Included in {SUBSCRIPTION_PLANS[toolRequiredTier].name} Plan ({SUBSCRIPTION_PLANS[toolRequiredTier].priceLabel})</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] sm:text-xs font-extrabold">
                ₹0 payable now &middot; No payment collected
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-800 leading-relaxed">
              <strong>Login with Google to continue for free</strong> — enter your real name and mobile phone number, and confirm the{' '}
              <strong>{SUBSCRIPTION_PLANS[toolRequiredTier].name}</strong> plan to use <strong>{tool.name}</strong>.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => startPlanSelection(toolRequiredTier)}
                className="w-full sm:w-auto justify-center px-4 sm:px-5 py-2.5 rounded-xl bg-white hover:bg-blue-100/70 text-blue-800 border border-blue-300 text-xs sm:text-sm font-extrabold cursor-pointer min-h-[42px] inline-flex items-center gap-2 shadow-xs transition"
              >
                <GoogleLogoSvg className="w-4 h-4" />
                <span>Login with Google &middot; {SUBSCRIPTION_PLANS[toolRequiredTier].name}</span>
              </button>
              <button
                type="button"
                onClick={onBackToStudio}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-white hover:bg-neutral-100 border border-neutral-200 text-xs font-semibold text-neutral-700 cursor-pointer min-h-[40px] inline-flex items-center transition"
              >
                Back to Home
              </button>
            </div>
          </div>
        )}

        {/* Hidden Primary Input */}
        <input
          ref={inputRef}
          type="file"
          accept={tool.accepts}
          multiple={Boolean(tool.multiple)}
          onChange={(e) => {
            if (e.target.files) handleIncomingFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        {/* 5.3 Upload Area (Shown when user is authenticated & unlocked) */}
        {!hasToolAccess ? null : files.length === 0 ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragOver(false); }}
            onDrop={(e) => { e.preventDefault(); setIsDragOver(false); handleIncomingFiles(e.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
            aria-label={`Choose files for ${tool.name}`}
            className={`rounded-2xl border-2 border-dashed p-5 sm:p-10 text-center cursor-pointer transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${isDragOver
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-neutral-300 dark:border-neutral-700 hover:border-blue-500 bg-neutral-50/50 dark:bg-neutral-950/50'
              }`}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-3 sm:mb-4 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <UploadCloud className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100">
              Choose your files
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1 mb-4 sm:mb-5">
              Drag and drop your {tool.multiple ? 'files' : 'file'} here, or browse your device.
            </p>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-sm cursor-pointer min-h-[44px]"
            >
              Browse Files
            </button>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-4">
              Supported formats: {tool.accepts === '*/*' ? 'Any file type' : tool.accepts} &bull; {tool.multiple ? 'Multiple files allowed' : 'Up to 100 MB per file'} &bull; Stays private on your device
            </p>
          </div>
        ) : (
          <div className="space-y-3 p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Selected {files.length === 1 ? 'File' : `Files (${files.length})`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:border-blue-500 text-xs font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer min-h-[40px]"
                >
                  {tool.multiple ? <Plus className="w-3.5 h-3.5 text-blue-600" /> : <RefreshCw className="w-3.5 h-3.5 text-blue-600" />}
                  <span>{tool.multiple ? 'Add More' : 'Replace File'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer min-h-[40px]"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {files.map((f, idx) => {
                const thumbUrl = fileThumbUrls[`${f.name}-${f.size}-${idx}`];
                const extBadge = f.name.split('.').pop()?.toUpperCase() || 'FILE';
                return (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {thumbUrl ? (
                        <img src={thumbUrl} alt={f.name} className="w-10 h-10 rounded-lg object-cover border border-neutral-200 dark:border-neutral-700 shrink-0" />
                      ) : (
                        <span className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <ToolCategoryIcon toolOrCat={tool} className="w-5 h-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">{f.name}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {extBadge} &middot; {formatBytes(f.size)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeSingleFile(idx)}
                      aria-label={`Remove ${f.name}`}
                      className="p-2 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Helpful Plain Summary for Removal Tools */}
        {activeActionId === 'remove-image-gps' && (
          <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs sm:text-sm text-blue-950 dark:text-blue-100">
            <strong>What gets removed:</strong> GPS latitude, longitude, and map coordinates. Your photo quality, camera details, and copyright remain intact.
          </div>
        )}
        {activeActionId === 'remove-image-metadata' && (
          <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs sm:text-sm text-blue-950 dark:text-blue-100">
            <strong>What gets removed:</strong> Location (GPS), camera model, software, dates, and author details without changing image pixels.
          </div>
        )}

        {/* Grouped Sub-Feature Mode Switcher */}
        {!isInteractiveMetadataSuite && groupedModeTabs.length > 0 && (
          <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap mobile-scroll-rail items-center gap-1.5 p-2 rounded-2xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
            {groupedModeTabs.map(tab => {
              const active = activeActionId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStudioSubTool(tab.id);
                    setResult(null);
                    setFriendlyError(null);
                  }}
                  className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer min-h-[38px] shrink-0 whitespace-nowrap transition ${active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Interactive In-App Visual PDF Editor / Organizer OR Media Player Studio */}
        {isInteractivePdfSuite ? (
          <PdfVisualEditor
            files={files}
            initialMode={
              tool.id === 'pdf-organizer'
                ? 'organize'
                : (['organize', 'text', 'image', 'signature', 'redact', 'design'].includes(preset || '')
                  ? (preset as PdfEditorMode)
                  : 'text')
            }
            isRunning={isRunning}
            onAddMorePdfFiles={incoming => handleIncomingFiles(incoming)}
            onSavePlan={(plan, summaryLabel) => executeWithToolAndPlan(tool.id, plan, summaryLabel)}
          />
        ) : isInteractiveMediaSuite ? (
          <MediaVisualEditor
            kind={tool.id === 'video-editor' ? 'video' : 'audio'}
            file={files[0]}
            activeAction={activeActionId}
            onChangeAction={act => {
              setStudioSubTool(act);
              setResult(null);
              setFriendlyError(null);
            }}
            startSec={mediaStart}
            endSec={mediaEnd}
            onChangeStart={setMediaStart}
            onChangeEnd={setMediaEnd}
            rotateDeg={rotateDeg}
            onChangeRotate={setRotateDeg}
            mediaTargetFmt={mediaTargetFmt}
            onChangeTargetFmt={setMediaTargetFmt}
            mediaWidth={mediaWidth}
            onChangeWidth={setMediaWidth}
            mediaSpeed={mediaSpeed}
            onChangeSpeed={setMediaSpeed}
            mediaFps={mediaFps}
            onChangeFps={setMediaFps}
            mediaCrf={mediaCrf}
            onChangeCrf={setMediaCrf}
            audioBitrate={audioBitrate}
            onChangeAudioBitrate={setAudioBitrate}
            audioChannels={audioChannels}
            onChangeAudioChannels={setAudioChannels}
            audioVolume={audioVolume}
            onChangeAudioVolume={setAudioVolume}
            isRunning={isRunning}
            onRun={() => executeWithToolAndPlan(activeActionId)}
          />
        ) : isInteractiveMetadataSuite ? (
          <MetadataVisualEditor
            mode={isPhotoMetaTool ? 'photo' : 'video'}
            file={files[0]}
            initialTab={
              preset === 'gps' || activeActionId === 'edit-image-gps'
                ? 'location'
                : preset === 'camera' || activeActionId === 'edit-video-camera'
                ? 'camera'
                : preset === 'view' || activeActionId === 'image-exif-viewer' || activeActionId === 'video-metadata-viewer'
                ? 'all'
                : 'all-fields'
            }
            isRunning={isRunning}
            result={result}
            onSavePhoto={(fields, overrideId) =>
              executeWithToolAndPlan(
                overrideId || (tool.id === 'batch-photo-metadata-editor' ? 'batch-photo-metadata-editor' : 'photo-metadata-editor'),
                undefined,
                undefined,
                { photoMeta: fields }
              )
            }
            onSaveVideo={(fields, stripAll) =>
              executeWithToolAndPlan(
                stripAll ? 'video-metadata-remover' : tool.id === 'batch-video-metadata' ? 'batch-video-metadata' : 'video-metadata-editor',
                undefined,
                undefined,
                { mediaMeta: fields }
              )
            }
            onDownload={triggerDownload}
          />
        ) : isInteractiveConverterCenter ? (
          <FileConverterCenter
            files={files}
            isRunning={isRunning}
            onConvert={(targetTool, overrideId, targetFmt) =>
              executeWithToolAndPlan(overrideId, undefined, undefined, {
                toolOverride: targetTool,
                targetFormat: targetFmt,
              })
            }
          />
        ) : (
          <div className="space-y-6">
            {/* Essential Simple Settings + Collapsible Advanced Settings */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {['extract-pdf-pages', 'delete-pdf-pages', 'duplicate-pdf-pages', 'rearrange-pdf-pages', 'rotate-pdf'].includes(tool.id) && (
                  <div>
                    <label className={labelClass}>
                      {tool.id === 'rearrange-pdf-pages' ? 'New Page Order (e.g. 3, 1, 2)' : 'Which Pages? (e.g. 1-3, 5)'}
                    </label>
                    <input value={pageRanges} onChange={e => setPageRanges(e.target.value)} className={inputClass} />
                  </div>
                )}

                {['rotate-pdf', 'video-rotator'].includes(tool.id) && (
                  <div>
                    <label className={labelClass}>Rotation Angle</label>
                    <select value={rotateDeg} onChange={e => setRotateDeg(Number(e.target.value) as any)} className={inputClass}>
                      <option value={90}>90° Right (Clockwise)</option>
                      <option value={180}>180° Upside Down</option>
                      <option value={270}>90° Left (Counter-Clockwise)</option>
                    </select>
                  </div>
                )}

                {['add-text-to-pdf', 'sign-pdf'].includes(tool.id) && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>{tool.id === 'sign-pdf' ? 'Signer Name' : 'Text to Add'}</label>
                    <input value={textOverlay} onChange={e => setTextOverlay(e.target.value)} className={inputClass} />
                  </div>
                )}

                {tool.id === 'add-image-to-pdf' && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Picture to Place on PDF (PNG or JPG)</label>
                    <input
                      ref={overlayImgInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={e => setOverlayImageFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => overlayImgInputRef.current?.click()}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm font-medium text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-2 cursor-pointer min-h-[44px]"
                    >
                      <ImagePlus className="w-4 h-4 text-blue-600" />
                      <span>{overlayImageFile ? overlayImageFile.name : 'Choose Picture...'}</span>
                    </button>
                  </div>
                )}

                {tool.id === 'sign-pdf' && (
                  <div className="sm:col-span-2 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className={labelClass + ' mb-0 flex items-center gap-1.5'}>
                        <PenTool className="w-4 h-4 text-blue-600" />
                        <span>Draw Signature Below</span>
                      </label>
                      <button type="button" onClick={clearSignaturePad} className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer">
                        Clear Drawing
                      </button>
                    </div>
                    <canvas
                      ref={sigCanvasRef}
                      width={480}
                      height={120}
                      onPointerDown={e => handleSigPointer(e, 'down')}
                      onPointerMove={e => handleSigPointer(e, 'move')}
                      onPointerUp={e => handleSigPointer(e, 'up')}
                      onPointerLeave={e => handleSigPointer(e, 'up')}
                      className="w-full h-28 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white touch-none cursor-crosshair"
                    />
                  </div>
                )}

                {tool.id === 'add-pdf-watermark' && (
                  <div>
                    <label className={labelClass}>Watermark Text</label>
                    <input value={watermarkText} onChange={e => setWatermarkText(e.target.value)} className={inputClass} />
                  </div>
                )}

                {tool.id === 'crop-pdf' && (
                  <div>
                    <label className={labelClass}>Edge Trim Amount ({cropMarginPt} pt)</label>
                    <input type="range" min={10} max={150} value={cropMarginPt} onChange={e => setCropMarginPt(Number(e.target.value))} className="w-full accent-blue-600" />
                  </div>
                )}

                {tool.id === 'add-blank-pages' && (
                  <div>
                    <label className={labelClass}>Insert Blank Page After Page # (0 = Start)</label>
                    <input type="number" min={0} value={blankInsertAt} onChange={e => setBlankInsertAt(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
                  </div>
                )}

                {tool.id === 'add-headers-footers' && (
                  <>
                    <div>
                      <label className={labelClass}>Top Header Text</label>
                      <input value={headerText} onChange={e => setHeaderText(e.target.value)} placeholder="Optional header" className={inputClass} />
                    </div>
                    <div>
                      <label className={labelClass}>Bottom Footer Text</label>
                      <input value={footerText} onChange={e => setFooterText(e.target.value)} placeholder="Optional footer" className={inputClass} />
                    </div>
                  </>
                )}

                {(tool.id === 'pdf-ocr' || tool.id === 'ocr-searchable-pdf') && (
                  <div>
                    <label className={labelClass}>Document Language</label>
                    <select value={ocrLanguage} onChange={e => setOcrLanguage(e.target.value)} className={inputClass}>
                      <option value="eng">English</option>
                      <option value="spa">Spanish</option>
                      <option value="fra">French</option>
                      <option value="deu">German</option>
                      <option value="ita">Italian</option>
                      <option value="por">Portuguese</option>
                    </select>
                  </div>
                )}

                {['change-pdf-page-size', 'change-pdf-orientation'].includes(tool.id) && (
                  <>
                    {tool.id === 'change-pdf-page-size' && (
                      <div>
                        <label className={labelClass}>Paper Size</label>
                        <select value={pdfPageSize} onChange={e => setPdfPageSize(e.target.value as any)} className={inputClass}>
                          <option value="A4">A4 (International Standard)</option>
                          <option value="Letter">US Letter</option>
                          <option value="Legal">US Legal</option>
                          <option value="A3">A3 Large Poster</option>
                        </select>
                      </div>
                    )}
                    <div>
                      <label className={labelClass}>Page Direction</label>
                      <select value={pdfOrientation} onChange={e => setPdfOrientation(e.target.value as any)} className={inputClass}>
                        <option value="portrait">Portrait (Tall)</option>
                        <option value="landscape">Landscape (Wide)</option>
                      </select>
                    </div>
                  </>
                )}

                {['protect-pdf', 'unlock-pdf', 'add-pdf-permissions'].includes(tool.id) && (
                  <div>
                    <label className={labelClass}>
                      {tool.id === 'unlock-pdf' ? 'Current Document Password' : 'Create Document Password'}
                    </label>
                    <input type="password" value={userPassword} onChange={e => setUserPassword(e.target.value)} placeholder="Enter password..." className={inputClass} />
                  </div>
                )}

                {tool.id === 'image-converter' && (
                  <div>
                    <label className={labelClass}>Convert Picture To</label>
                    <select value={imgTargetFmt} onChange={e => setImgTargetFmt(e.target.value as any)} className={inputClass}>
                      <option value="jpg">JPG (Best for Photos)</option>
                      <option value="png">PNG (Best for Graphics)</option>
                      <option value="webp">WebP (Smallest Web Size)</option>
                    </select>
                  </div>
                )}

                {activeActionId === 'image-resolution-changer' && (
                  <>
                    <div>
                      <label className={labelClass}>New Width (px)</label>
                      <input type="number" min={16} max={8192} value={imgWidth} onChange={e => setImgWidth(Number(e.target.value) || 0)} className={inputClass} />
                    </div>
                    <div>
                      <label className={labelClass}>New Height (0 = Auto Keep Shape)</label>
                      <input type="number" min={0} max={8192} value={imgHeight} onChange={e => setImgHeight(Number(e.target.value) || 0)} className={inputClass} />
                    </div>
                  </>
                )}

                {activeActionId === 'image-aspect-ratio' && (
                  <div>
                    <label className={labelClass}>Target Frame Shape</label>
                    <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)} className={inputClass}>
                      <option value="16:9">16:9 (Widescreen / YouTube)</option>
                      <option value="4:3">4:3 (Classic Photo)</option>
                      <option value="1:1">1:1 (Square)</option>
                      <option value="9:16">9:16 (Vertical Phone / Reels)</option>
                      <option value="4:5">4:5 (Instagram Portrait)</option>
                    </select>
                  </div>
                )}

                {activeActionId === 'image-dpi-changer' && (
                  <div>
                    <label className={labelClass}>Print Resolution (DPI)</label>
                    <select value={dpiVal} onChange={e => setDpiVal(Number(e.target.value))} className={inputClass}>
                      <option value={72}>72 DPI (Screen Viewing)</option>
                      <option value={150}>150 DPI (Standard Document)</option>
                      <option value={300}>300 DPI (High-Quality Print)</option>
                      <option value={600}>600 DPI (Studio Archival)</option>
                    </select>
                  </div>
                )}

                {/* Primary Title/Author fields for Metadata Editors upfront for quick edits */}
                {['photo-metadata-editor', 'video-metadata-editor', 'audio-metadata-editor', 'batch-photo-metadata-editor', 'batch-video-metadata'].includes(activeActionId) && (
                  <>
                    {isPrefillingMeta && (
                      <p className="sm:col-span-2 text-xs text-blue-700 dark:text-blue-400 font-medium">
                        Reading current file details...
                      </p>
                    )}
                    <div>
                      <label className={labelClass}>Title</label>
                      <input value={metaTitle} onChange={e => setMetaTitle(e.target.value)} placeholder="File title" className={inputClass} />
                    </div>
                    <div>
                      <label className={labelClass}>Author / Creator</label>
                      <input value={metaAuthor} onChange={e => setMetaAuthor(e.target.value)} placeholder="Author or artist name" className={inputClass} />
                    </div>
                  </>
                )}

                {(activeActionId === 'edit-image-gps' || tool.id === 'photo-metadata-editor' && activeActionId === 'photo-metadata-editor') && (
                  <>
                    <div>
                      <label className={labelClass}>Latitude (e.g. 37.7749)</label>
                      <input type="number" step="any" value={metaLat} onChange={e => setMetaLat(e.target.value)} placeholder="37.7749" className={inputClass + ' font-mono'} />
                    </div>
                    <div>
                      <label className={labelClass}>Longitude (e.g. -122.4194)</label>
                      <input type="number" step="any" value={metaLon} onChange={e => setMetaLon(e.target.value)} placeholder="-122.4194" className={inputClass + ' font-mono'} />
                    </div>
                  </>
                )}

                {(tool.id === 'video-converter' || tool.id === 'audio-converter') && (
                  <div>
                    <label className={labelClass}>Convert To Format</label>
                    <select value={mediaTargetFmt} onChange={e => setMediaTargetFmt(e.target.value)} className={inputClass}>
                      {tool.id === 'video-converter' ? (
                        <>
                          <option value="mp4">MP4 (Most Compatible)</option>
                          <option value="mov">MOV (Apple QuickTime)</option>
                          <option value="webm">WebM (Web Video)</option>
                          <option value="mkv">MKV</option>
                          <option value="gif">Animated GIF</option>
                        </>
                      ) : (
                        <>
                          <option value="mp3">MP3 (Standard Audio)</option>
                          <option value="wav">WAV (Uncompressed)</option>
                          <option value="flac">FLAC (Lossless)</option>
                          <option value="aac">AAC</option>
                          <option value="ogg">OGG</option>
                          <option value="m4a">M4A</option>
                        </>
                      )}
                    </select>
                  </div>
                )}

                {['video-trimmer', 'audio-trimmer', 'video-thumbnail'].includes(tool.id) && (
                  <>
                    <div>
                      <label className={labelClass}>Start Time (HH:MM:SS)</label>
                      <input value={mediaStart} onChange={e => setMediaStart(e.target.value)} className={inputClass + ' font-mono'} />
                    </div>
                    {['video-trimmer', 'audio-trimmer'].includes(tool.id) && (
                      <div>
                        <label className={labelClass}>End Time (HH:MM:SS)</label>
                        <input value={mediaEnd} onChange={e => setMediaEnd(e.target.value)} className={inputClass + ' font-mono'} />
                      </div>
                    )}
                  </>
                )}

                {activeActionId === 'extract-frames' && (
                  <div>
                    <label className={labelClass}>Take a Snapshot Every (Seconds)</label>
                    <input type="number" min={1} max={60} value={frameIntervalSec} onChange={e => setFrameIntervalSec(e.target.value)} className={inputClass} />
                  </div>
                )}

                {tool.id === 'video-fps' && (
                  <div>
                    <label className={labelClass}>Frame Rate</label>
                    <select value={mediaFps} onChange={e => setMediaFps(Number(e.target.value))} className={inputClass}>
                      <option value={24}>24 fps (Movie Look)</option>
                      <option value={30}>30 fps (Standard)</option>
                      <option value={60}>60 fps (Extra Smooth)</option>
                    </select>
                  </div>
                )}

                {tool.id === 'video-resizer' && (
                  <div>
                    <label className={labelClass}>Video Size</label>
                    <select value={mediaWidth} onChange={e => setMediaWidth(Number(e.target.value))} className={inputClass}>
                      <option value={1920}>Full HD (1080p)</option>
                      <option value={1280}>HD (720p)</option>
                      <option value={854}>Compact (480p)</option>
                      <option value={640}>Small Mobile (360p)</option>
                    </select>
                  </div>
                )}

                {['video-speed', 'audio-speed'].includes(tool.id) && (
                  <div>
                    <label className={labelClass}>Playback Speed ({mediaSpeed}x)</label>
                    <input type="range" min={0.5} max={2.0} step={0.1} value={mediaSpeed} onChange={e => setMediaSpeed(Number(e.target.value))} className="w-full accent-blue-600" />
                  </div>
                )}

                {tool.id === 'audio-volume' && (
                  <div>
                    <label className={labelClass}>Volume Level ({Math.round(audioVolume * 100)}%)</label>
                    <input type="range" min={0.25} max={3.0} step={0.15} value={audioVolume} onChange={e => setAudioVolume(Number(e.target.value))} className="w-full accent-blue-600" />
                  </div>
                )}

                {tool.id === 'audio-channels' && (
                  <div>
                    <label className={labelClass}>Sound Channels</label>
                    <select value={audioChannels} onChange={e => setAudioChannels(Number(e.target.value) as 1 | 2)} className={inputClass}>
                      <option value={1}>Mono (1 Channel)</option>
                      <option value={2}>Stereo (2 Channels)</option>
                    </select>
                  </div>
                )}

                {activeActionId === 'checksum-verifier' && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Expected Verification Code (SHA-256 / MD5)</label>
                    <input value={expectedHash} onChange={e => setExpectedHash(e.target.value)} placeholder="Paste the code to compare against..." className={inputClass + ' font-mono'} />
                  </div>
                )}

                {tool.id === 'batch-file-renamer' && (
                  <>
                    <div>
                      <label className={labelClass}>Add Before Name (Prefix)</label>
                      <input value={renamePrefix} onChange={e => setRenamePrefix(e.target.value)} placeholder="e.g. vacation_" className={inputClass} />
                    </div>
                    <div>
                      <label className={labelClass}>Add After Name (Suffix)</label>
                      <input value={renameSuffix} onChange={e => setRenameSuffix(e.target.value)} placeholder="e.g. final" className={inputClass} />
                    </div>
                  </>
                )}

                {isTextUtility && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Or Paste Your Text Below</label>
                    <textarea
                      rows={5}
                      value={textInput}
                      onChange={e => setTextInput(e.target.value)}
                      placeholder="Paste text here instead of uploading a file..."
                      className={inputClass + ' font-mono h-auto'}
                    />
                  </div>
                )}
              </div>

              {/* 5.5 Advanced Settings (Optional) — Collapsed by Default */}
              {hasAdvancedSection && (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(prev => !prev)}
                    aria-expanded={showAdvanced}
                    className="w-full px-4 py-3 flex items-center justify-between text-left text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100/70 dark:hover:bg-neutral-800/60 cursor-pointer min-h-[44px]"
                  >
                    <span className="flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                      <span>Advanced Settings (Optional)</span>
                    </span>
                    {showAdvanced ? <ChevronDown className="w-4 h-4 text-neutral-500" /> : <ChevronRight className="w-4 h-4 text-neutral-500" />}
                  </button>

                  {showAdvanced && (
                    <div className="p-4 pt-2 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {tool.id === 'compress-pdf' && (
                        <>
                          <div>
                            <label className={labelClass}>File Size Settings</label>
                            <select value={pdfCompressMode} onChange={e => setPdfCompressMode(e.target.value as any)} className={inputClass}>
                              <option value="lossless">Keep Text Crisp (Smallest Lossless)</option>
                              <option value="balanced">Balanced (Recommended)</option>
                              <option value="strong">Maximum Size Reduction</option>
                            </select>
                          </div>
                          <div>
                            <label className={labelClass}>Picture Quality ({qualityPct}%)</label>
                            <input type="range" min={30} max={95} value={qualityPct} onChange={e => setQualityPct(Number(e.target.value))} className="w-full accent-blue-600" />
                          </div>
                        </>
                      )}

                      {['protect-pdf', 'add-pdf-permissions'].includes(tool.id) && (
                        <>
                          <div>
                            <label className={labelClass}>Permissions Password (Optional)</label>
                            <input type="password" value={ownerPassword} onChange={e => setOwnerPassword(e.target.value)} placeholder="Owner key" className={inputClass} />
                          </div>
                          <div className="flex items-center gap-4 pt-4 text-sm text-neutral-700 dark:text-neutral-300">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input type="checkbox" checked={allowPrint} onChange={e => setAllowPrint(e.target.checked)} />
                              <span>Allow Printing</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input type="checkbox" checked={allowCopy} onChange={e => setAllowCopy(e.target.checked)} />
                              <span>Allow Text Copy</span>
                            </label>
                          </div>
                        </>
                      )}

                      {PDF_VISUAL_TOOLS.has(tool.id) && (
                        <>
                          <div>
                            <label className={labelClass}>Target Page Number</label>
                            <input type="number" min={1} max={Math.max(1, totalPdfPages)} value={targetPageNum} onChange={e => setTargetPageNum(Math.max(1, Number(e.target.value) || 1))} className={inputClass} />
                          </div>
                          {tool.id === 'redact-pdf' && (
                            <>
                              <div>
                                <label className={labelClass}>Box Width ({Math.round(boxWRatio * 100)}%)</label>
                                <input type="range" min={10} max={85} value={Math.round(boxWRatio * 100)} onChange={e => setBoxWRatio(Number(e.target.value) / 100)} className="w-full accent-blue-600" />
                              </div>
                              <div>
                                <label className={labelClass}>Box Height ({Math.round(boxHRatio * 100)}%)</label>
                                <input type="range" min={3} max={40} value={Math.round(boxHRatio * 100)} onChange={e => setBoxHRatio(Number(e.target.value) / 100)} className="w-full accent-blue-600" />
                              </div>
                            </>
                          )}
                          {tool.id === 'add-text-to-pdf' && (
                            <div>
                              <label className={labelClass}>Color</label>
                              <input type="color" value={overlayColor} onChange={e => setOverlayColor(e.target.value)} className="w-full h-11 rounded-xl border border-neutral-300 dark:border-neutral-700 p-1 bg-white dark:bg-neutral-900" />
                            </div>
                          )}
                          {tool.id === 'sign-pdf' && (
                            <div>
                              <label className={labelClass}>Or Upload Signature Image</label>
                              <input ref={overlayImgInputRef} type="file" accept="image/png,image/jpeg" onChange={e => setOverlayImageFile(e.target.files?.[0] || null)} className="hidden" />
                              <button type="button" onClick={() => overlayImgInputRef.current?.click()} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold cursor-pointer min-h-[40px]">
                                {overlayImageFile ? overlayImageFile.name : 'Choose Signature Image...'}
                              </button>
                            </div>
                          )}
                        </>
                      )}

                      {['image-converter', 'jpg-to-png', 'png-to-jpg', 'svg-to-jpg', 'bmp-to-jpg', 'gif-to-jpg'].includes(tool.id) && (
                        <div>
                          <label className={labelClass}>Picture Quality ({qualityPct}%)</label>
                          <input type="range" min={30} max={95} value={qualityPct} onChange={e => setQualityPct(Number(e.target.value))} className="w-full accent-blue-600" />
                        </div>
                      )}

                      {activeActionId === 'image-aspect-ratio' && (
                        <>
                          <div>
                            <label className={labelClass}>Fit Method</label>
                            <select value={aspectMode} onChange={e => setAspectMode(e.target.value as any)} className={inputClass}>
                              <option value="crop">Fill Frame (Center Crop)</option>
                              <option value="pad">Keep Full Picture (Add Borders)</option>
                            </select>
                          </div>
                          {aspectMode === 'pad' && (
                            <div>
                              <label className={labelClass}>Background Color</label>
                              <input type="color" value={borderColor} onChange={e => setBorderColor(e.target.value)} className="w-full h-11 rounded-xl border border-neutral-300 dark:border-neutral-700 p-1 bg-white dark:bg-neutral-900" />
                            </div>
                          )}
                        </>
                      )}

                      {tool.id === 'video-compressor' && (
                        <div>
                          <label className={labelClass}>Video Size vs Clarity</label>
                          <select value={mediaCrf} onChange={e => setMediaCrf(Number(e.target.value))} className={inputClass}>
                            <option value={21}>Best Quality (Larger File)</option>
                            <option value={26}>Balanced (Recommended)</option>
                            <option value={32}>Smallest File Size</option>
                          </select>
                        </div>
                      )}

                      {tool.id === 'audio-compressor' && (
                        <div>
                          <label className={labelClass}>Audio Quality (Bitrate)</label>
                          <select value={audioBitrate} onChange={e => setAudioBitrate(Number(e.target.value))} className={inputClass}>
                            <option value={96}>96 kbps (Compact)</option>
                            <option value={128}>128 kbps (Standard)</option>
                            <option value={192}>192 kbps (High Quality)</option>
                            <option value={320}>320 kbps (Maximum Quality)</option>
                          </select>
                        </div>
                      )}

                      {tool.id === 'batch-file-renamer' && (
                        <div>
                          <label className={labelClass}>Replace Word Inside Filenames</label>
                          <div className="flex gap-2">
                            <input value={renameReplaceFrom} onChange={e => setRenameReplaceFrom(e.target.value)} placeholder="Find word" className={inputClass} />
                            <input value={renameReplaceTo} onChange={e => setRenameReplaceTo(e.target.value)} placeholder="Replace with" className={inputClass} />
                          </div>
                        </div>
                      )}

                      {(tool.engine === 'photo-meta' || tool.engine === 'video-meta' || tool.id === 'audio-metadata-editor') &&
                        !['image-exif-viewer', 'remove-image-metadata', 'remove-image-gps', 'video-metadata-viewer', 'video-metadata-remover'].includes(tool.id) && (
                          <>
                            {tool.id === 'audio-metadata-editor' && (
                              <>
                                <div>
                                  <label className={labelClass}>Album</label>
                                  <input value={metaAlbum} onChange={e => setMetaAlbum(e.target.value)} placeholder="Album name" className={inputClass} />
                                </div>
                                <div>
                                  <label className={labelClass}>Genre</label>
                                  <input value={metaGenre} onChange={e => setMetaGenre(e.target.value)} placeholder="Music genre" className={inputClass} />
                                </div>
                              </>
                            )}
                            <div>
                              <label className={labelClass}>Copyright Notice</label>
                              <input value={metaCopyright} onChange={e => setMetaCopyright(e.target.value)} placeholder="© 2026 Your Name" className={inputClass} />
                            </div>
                            <div>
                              <label className={labelClass}>Description / Notes</label>
                              <input value={metaDesc} onChange={e => setMetaDesc(e.target.value)} placeholder="Notes about this file" className={inputClass} />
                            </div>
                            <div>
                              <label className={labelClass}>Creation Date</label>
                              <input value={metaDate} onChange={e => setMetaDate(e.target.value)} placeholder="2026-11-28" className={inputClass} />
                            </div>
                            {tool.engine === 'photo-meta' && tool.id !== 'edit-image-gps' && (
                              <>
                                <div>
                                  <label className={labelClass}>Location Latitude</label>
                                  <input type="number" step="any" value={metaLat} onChange={e => setMetaLat(e.target.value)} placeholder="37.7749" className={inputClass + ' font-mono'} />
                                </div>
                                <div>
                                  <label className={labelClass}>Location Longitude</label>
                                  <input type="number" step="any" value={metaLon} onChange={e => setMetaLon(e.target.value)} placeholder="-122.4194" className={inputClass + ' font-mono'} />
                                </div>
                              </>
                            )}
                          </>
                        )}
                    </div>
                  )}
                </div>
              )}

              {/* Single Prominent Primary Action Button */}
              {!result && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleRun}
                    disabled={!canStartAction}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[48px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isRunning ? `Working (${progressPct}%)...` : primaryCtaLabel}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5.6 Processing State */}
        {isRunning && <ProcessingBanner phase={progressPhase} percent={progressPct} />}

        {/* 5.8 Clear Friendly Error State */}
        {friendlyError && (
          <FriendlyErrorBanner
            title={friendlyError.title}
            detail={friendlyError.detail}
            onTryAgain={() => {
              setFriendlyError(null);
              inputRef.current?.click();
            }}
          />
        )}

        {/* 5.7 Completed Result */}
        {result && (
          <SuccessResultBanner
            filename={result.filename}
            sizeBytes={result.blob.size}
            outputLabel={tool.outputLabel}
            summary={result.summary}
            onDownload={() => triggerDownload(result.blob, result.filename)}
            onReset={resetAll}
          >
            {resultPreviewUrl && (
              <div className="rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-neutral-950 p-3 max-w-md">
                <img src={resultPreviewUrl} alt={result.filename} className="max-h-64 w-auto mx-auto rounded-lg" />
              </div>
            )}

            {result.extraItems && result.extraItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-3 border-t border-emerald-200/80 dark:border-emerald-800">
                {result.extraItems.slice(0, 12).map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => triggerDownload(item.blob, item.name)}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-800 hover:border-emerald-500 text-xs sm:text-sm cursor-pointer min-h-[44px]"
                  >
                    <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">{item.name}</span>
                    <Download className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                  </button>
                ))}
              </div>
            )}

            {result.reportData && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowReportDetails(v => !v)}
                  className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:underline cursor-pointer"
                >
                  {showReportDetails ? 'Hide Detailed Report' : 'View Detailed Report'}
                </button>
                {showReportDetails && (
                  <pre className="mt-2 p-3 rounded-xl bg-neutral-900 text-emerald-300 text-xs font-mono overflow-x-auto max-h-64">
                    {JSON.stringify(result.reportData, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </SuccessResultBanner>
        )}
      </section>

      {/* Instructions & Related Tools */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>How to Use {tool.name}</span>
          </h2>
          <ol className="list-decimal list-inside text-sm text-neutral-600 dark:text-neutral-400 space-y-2 leading-relaxed">
            <li>Click <strong>Browse Files</strong> (or drag a file into the box above).</li>
            <li>Adjust any settings you want, or leave them as-is.</li>
            <li>Click <strong>{primaryCtaLabel}</strong> — everything runs privately in your browser.</li>
            <li>Click <strong>Download File</strong> to save your finished file.</li>
          </ol>
        </div>

        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">Related Tools</h2>
            <div className="flex items-center gap-3 text-xs font-semibold text-blue-600 dark:text-blue-400">
              {categoryMeta && (
                <a href={categoryMeta.url} className="hover:underline">
                  All {categoryMeta.label}
                </a>
              )}
              <a href="/tools" className="hover:underline">
                All Tools
              </a>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {related.map(rel => (
              <a
                key={rel.id}
                href={`/${rel.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  if (!isUtilityUnlocked(rel.id)) {
                    startPlanSelection(getRequiredPlanForTool(rel.id));
                    return;
                  }
                  onSelectTool(rel.id);
                }}
                className="px-3 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 hover:bg-blue-50 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:border-blue-400 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 transition flex items-center justify-between gap-2 min-h-[44px]"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <ToolCategoryIcon toolOrCat={rel} className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="truncate">{rel.name}</span>
                </span>
                <FeaturePlanBadge toolId={rel.id} compact />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* AEO / GEO Quick Reference Specifications & FAQ */}
      <section className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
          {tool.name} &mdash; Quick Facts &amp; FAQ
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
          <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200/70 dark:border-neutral-800">
            <div className="text-xs font-semibold text-neutral-500">Accepted Input Formats</div>
            <div className="font-mono font-medium text-neutral-900 dark:text-neutral-100 mt-1">{tool.accepts === '*/*' ? 'All file types' : tool.accepts}</div>
          </div>
          <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200/70 dark:border-neutral-800">
            <div className="text-xs font-semibold text-neutral-500">Output Format</div>
            <div className="font-mono font-medium text-neutral-900 dark:text-neutral-100 mt-1">{tool.outputLabel}</div>
          </div>
          <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200/70 dark:border-neutral-800">
            <div className="text-xs font-semibold text-neutral-500">Privacy &amp; Processing</div>
            <div className="font-medium text-neutral-900 dark:text-neutral-100 mt-1">Local browser WASM (no cloud storage)</div>
          </div>
        </div>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm pt-2">
          <div>
            <dt className="font-semibold text-neutral-900 dark:text-neutral-100">Are my files kept private when using {tool.name}?</dt>
            <dd className="text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
              Yes. {tool.name} runs directly inside your browser memory using client-side WebAssembly, so your files stay on your device.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-neutral-900 dark:text-neutral-100">Does {tool.name} work on mobile devices?</dt>
            <dd className="text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
              Yes. You can use {tool.name} directly on iPhone, Android smartphones, tablets, laptops, and desktop browsers with no installation.
            </dd>
          </div>
        </dl>
      </section>

      {/* 7.5 Mobile Sticky Bottom Action Bar (Only when file is ready & user can act) */}
      {showStickyMobileAction && (
        <div
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 px-4 py-3 shadow-lg"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <button
            type="button"
            onClick={handleRun}
            className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer min-h-[48px] shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>{primaryCtaLabel}</span>
          </button>
        </div>
      )}
    </PageContainer>
  );
};
