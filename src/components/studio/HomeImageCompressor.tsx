import React, { useEffect, useRef, useState } from 'react';
import {
  compressImageFile,
  createDemoSampleImageFile,
  ImageCompressionFormat,
  ImageCompressionResult,
} from '../../services/image/imageCompressionService';
import { formatBytes } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { GoogleLogoSvg } from '../ui/DesignSystem';
import {
  UploadCloud,
  Download,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Image as ImageIcon,
  Sliders,
  Target,
  Zap,
} from 'lucide-react';

interface HomeImageCompressorProps {
  onOpenFullStudio?: () => void;
}

export const HomeImageCompressor: React.FC<HomeImageCompressorProps> = ({
  onOpenFullStudio,
}) => {
  const { isAuthInitializing, isUtilityUnlocked, startPlanSelection } = useAuth();
  const canCompress = isUtilityUnlocked('image-compressor');
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [resultPreviewUrl, setResultPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDemoSample, setIsDemoSample] = useState(false);

  const [mode, setMode] = useState<'quality' | 'target_size'>('quality');
  const [format, setFormat] = useState<ImageCompressionFormat>('image/webp');
  const [quality, setQuality] = useState<number>(0.8);
  const [targetKb, setTargetKb] = useState<number>(150);
  const [pngColors, setPngColors] = useState<number>(128);

  const [isWorking, setIsWorking] = useState(false);
  const [result, setResult] = useState<ImageCompressionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Clean up object URLs on unmount or replacement
  useEffect(() => {
    return () => {
      if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    };
  }, [sourcePreviewUrl]);

  useEffect(() => {
    return () => {
      if (resultPreviewUrl) URL.revokeObjectURL(resultPreviewUrl);
    };
  }, [resultPreviewUrl]);

  const runCompression = async (
    targetFile: File,
    opts?: {
      format?: ImageCompressionFormat;
      quality?: number;
      mode?: 'quality' | 'target_size';
      targetKb?: number;
      pngColors?: number;
    }
  ) => {
    const activeFmt = opts?.format ?? format;
    const activeQ = opts?.quality ?? quality;
    const activeMode = opts?.mode ?? mode;
    const activeTargetKb = opts?.targetKb ?? targetKb;
    const activePngColors = opts?.pngColors ?? pngColors;

    setErrorMsg(null);
    setIsWorking(true);

    try {
      const res = await compressImageFile(targetFile, {
        format: activeFmt,
        quality: activeQ,
        targetKb: activeMode === 'target_size' && activeFmt !== 'image/png' ? activeTargetKb : undefined,
        pngColors: activeFmt === 'image/png' ? activePngColors : undefined,
      });
      setResult(res);
      setResultPreviewUrl(URL.createObjectURL(res.blob));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not compress this image. Please try another file.');
    } finally {
      setIsWorking(false);
    }
  };

  const loadImageFile = async (incoming: File, fromDemo = false) => {
    if (!canCompress) {
      startPlanSelection('free');
      return;
    }

    const validExt = /\.(jpe?g|png|webp|gif|bmp|svg|avif)$/i.test(incoming.name);
    if (!incoming.type.startsWith('image/') && !validExt) {
      setErrorMsg('Please choose a valid image file (JPG, PNG, WebP, GIF, BMP, AVIF, or SVG).');
      return;
    }

    if (incoming.size > 80 * 1024 * 1024) {
      setErrorMsg('File exceeds the 80 MB browser processing limit.');
      return;
    }

    setErrorMsg(null);
    setResult(null);
    setFile(incoming);
    setIsDemoSample(fromDemo);
    setSourcePreviewUrl(URL.createObjectURL(incoming));

    await runCompression(incoming);
  };

  const handleTryDemo = async () => {
    if (!canCompress) {
      startPlanSelection('free');
      return;
    }
    setErrorMsg(null);
    setIsWorking(true);
    try {
      const sampleFile = await createDemoSampleImageFile();
      await loadImageFile(sampleFile, true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run demo image compression.');
      setIsWorking(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const url = URL.createObjectURL(result.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  };

  return (
    <section
      id="image-compressor-home"
      aria-labelledby="home-image-compressor-heading"
      className="w-full bg-white rounded-2xl sm:rounded-3xl border border-blue-200/80 shadow-sm p-3.5 sm:p-7 space-y-4 sm:space-y-5 scroll-mt-16"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] sm:text-[11px] font-bold">
            {!canCompress && !isAuthInitializing ? (
              <Lock className="w-3 h-3 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
            )}
            <span>Free Forever Plan (₹0) &middot; Google Sign-In Required</span>
          </div>
          <h2
            id="home-image-compressor-heading"
            className="text-lg min-[360px]:text-xl sm:text-3xl font-bold text-neutral-900 font-display leading-snug"
          >
            Compress Images &mdash; Right Here
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 max-w-2xl leading-relaxed">
            Shrink JPG, PNG, WebP, and AVIF file sizes directly in your browser while keeping photos crisp &mdash; 100% Free Forever.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {(!isAuthInitializing || canCompress) && (
            <button
              type="button"
              onClick={handleTryDemo}
              disabled={isWorking}
              className={`w-full sm:w-auto px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0 min-h-[40px] sm:min-h-[42px] transition ${
                canCompress
                  ? 'bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700'
                  : 'bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 shadow-xs'
              }`}
            >
              {canCompress ? (
                <Sparkles className="w-4 h-4 shrink-0" />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white border border-blue-200 flex items-center justify-center shrink-0">
                  <GoogleLogoSvg className="w-3.5 h-3.5" />
                </span>
              )}
              <span>{canCompress ? 'Try Demo' : 'Login with Google · ₹0 Free'}</span>
            </button>
          )}

          {canCompress && onOpenFullStudio && (
            <button
              type="button"
              onClick={onOpenFullStudio}
              className="px-3.5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px]"
            >
              Batch Studio
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.svg"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) loadImageFile(picked, false);
          e.target.value = '';
        }}
      />

      {/* Gate OR Interactive Compressor */}
      {!canCompress && isAuthInitializing ? (
        <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-8 text-center animate-pulse min-h-[210px] flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
        </div>
      ) : !canCompress ? (
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-50 text-blue-950 p-4 sm:p-8 text-center space-y-3 shadow-sm">
          <div className="w-10 h-10 sm:w-12 sm:h-12 mx-auto rounded-2xl bg-white border border-blue-200 text-blue-600 flex items-center justify-center shadow-xs">
            <GoogleLogoSvg className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide">
            <CheckCircle2 className="w-3 h-3" />
            <span>Free Forever Plan &middot; ₹0</span>
          </div>
          <h3 className="text-base sm:text-xl font-extrabold text-blue-950">
            Login with Google to continue for free
          </h3>
          <p className="text-xs sm:text-sm text-blue-800 max-w-md mx-auto leading-relaxed">
            <strong>Image Compressor</strong> is part of the <strong>Free Forever (₹0)</strong> starter pack. Sign in once with Google to compress images cleanly right here.
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => startPlanSelection('free')}
              className="w-full sm:w-auto px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white hover:bg-blue-100/70 text-blue-800 border border-blue-300 text-xs sm:text-sm font-extrabold cursor-pointer min-h-[42px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 shadow-xs transition"
            >
              <GoogleLogoSvg className="w-4 h-4" />
              <span>Login with Google &middot; ₹0 Free</span>
            </button>
          </div>
        </div>
      ) : !file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) loadImageFile(dropped, false);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          aria-label="Upload image file for compression"
          className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition ${
            isDragOver
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-neutral-300 hover:border-blue-500 bg-neutral-50/60'
          }`}
        >
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm sm:text-base font-bold text-neutral-900">
            Drop your image to compress
          </p>
          <p className="text-xs sm:text-sm text-neutral-600 mt-1 mb-4">
            Supports JPG, PNG, WebP, GIF, AVIF, and SVG &bull; 100% browser-side
          </p>
          <div
            className="flex flex-wrap items-center justify-center gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] shadow-xs"
            >
              Choose Image
            </button>
            <button
              type="button"
              onClick={handleTryDemo}
              disabled={isWorking}
              className="px-4 py-2.5 rounded-xl bg-white border border-neutral-300 hover:border-blue-500 text-neutral-800 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px]"
            >
              Try Demo (Sample Image)
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start gap-5">
            {/* Thumbnail Preview */}
            <div className="w-full sm:w-44 h-36 rounded-xl border border-neutral-200 bg-white overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
              {resultPreviewUrl || sourcePreviewUrl ? (
                <img
                  src={resultPreviewUrl || sourcePreviewUrl || ''}
                  alt={`Preview of ${file.name}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <ImageIcon className="w-8 h-8 text-blue-600" />
              )}
            </div>

            {/* Settings & File Details */}
            <div className="flex-1 min-w-0 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm sm:text-base font-bold text-neutral-900 truncate">
                      {file.name}
                    </span>
                    {isDemoSample && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-semibold">
                        Sample Demo Image
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-600 font-mono mt-0.5">
                    Original: {formatBytes(file.size)}
                    {result ? ` • ${result.width} × ${result.height} px` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isWorking}
                  onClick={() => inputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-white border border-neutral-300 hover:border-blue-500 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer min-h-[38px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Choose Another</span>
                </button>
              </div>

              {/* Format & Mode Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Codec Picker */}
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-neutral-700">
                    Output Format
                  </span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-white border border-neutral-200 rounded-xl">
                    {(
                      [
                        { id: 'image/webp', label: 'WebP' },
                        { id: 'image/jpeg', label: 'JPG' },
                        { id: 'image/png', label: 'PNG' },
                        { id: 'image/avif', label: 'AVIF' },
                      ] as const
                    ).map((codec) => (
                      <button
                        key={codec.id}
                        type="button"
                        onClick={() => {
                          setFormat(codec.id);
                          runCompression(file, { format: codec.id });
                        }}
                        className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          format === codec.id
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        {codec.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Compression Mode Picker */}
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-neutral-700">
                    Compression Mode
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-neutral-200 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('quality');
                        runCompression(file, { mode: 'quality' });
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mode === 'quality'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Quality</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('target_size');
                        runCompression(file, { mode: 'target_size' });
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mode === 'target_size'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      <Target className="w-3.5 h-3.5" />
                      <span>Target KB</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Parameter Tuning */}
              {format === 'image/png' ? (
                <div className="p-3 rounded-xl bg-white border border-neutral-200 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
                    <span>PNG Palette Quantization</span>
                    <span className="font-mono text-blue-700 font-bold">{pngColors} Colors</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[64, 128, 256].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setPngColors(c);
                          runCompression(file, { pngColors: c });
                        }}
                        className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          pngColors === c
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                        }`}
                      >
                        {c === 256 ? 'Lossless PNG' : `${c} Colors`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : mode === 'quality' ? (
                <div className="p-3 rounded-xl bg-white border border-neutral-200 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
                    <span>Compression Quality</span>
                    <span className="font-mono text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {Math.round(quality * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.98"
                    step="0.02"
                    value={quality}
                    onChange={(e) => {
                      const nextQ = parseFloat(e.target.value);
                      setQuality(nextQ);
                      runCompression(file, { quality: nextQ });
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-500 font-mono">
                    <button
                      type="button"
                      onClick={() => {
                        setQuality(0.45);
                        runCompression(file, { quality: 0.45 });
                      }}
                      className="hover:text-blue-700 cursor-pointer"
                    >
                      Compact (45%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuality(0.8);
                        runCompression(file, { quality: 0.8 });
                      }}
                      className="hover:text-blue-700 cursor-pointer"
                    >
                      Balanced (80%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuality(0.92);
                        runCompression(file, { quality: 0.92 });
                      }}
                      className="hover:text-blue-700 cursor-pointer"
                    >
                      High Detail (92%)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-white border border-neutral-200 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
                    <span>Target Maximum File Size</span>
                    <span className="font-mono text-blue-700 font-bold">&le; {targetKb} KB</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[50, 150, 300, 500].map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => {
                          setTargetKb(kb);
                          runCompression(file, { targetKb: kb, mode: 'target_size' });
                        }}
                        className={`py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                          targetKb === kb
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                        }`}
                      >
                        {kb} KB
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isWorking && (
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center gap-2 font-medium">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
              <span>Compressing image right in your browser...</span>
            </div>
          )}

          {result && !isWorking && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold text-emerald-950 truncate">
                    Ready: {result.filename} ({formatBytes(result.compressedSize)})
                  </div>
                  <p className="text-xs text-emerald-800 flex flex-wrap items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>
                      {result.isSmaller
                        ? `Reduced from ${formatBytes(result.originalSize)} to ${formatBytes(result.compressedSize)} (-${result.savedPercent}% saved)`
                        : `Encoded as ${result.mimeType.replace('image/', '').toUpperCase()} (${formatBytes(result.compressedSize)})`}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 min-h-[42px] shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Download Compressed Image</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
