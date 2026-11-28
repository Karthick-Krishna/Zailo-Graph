import React from 'react';
import {
  FileText,
  FileCode2,
  Image as ImageIcon,
  Film,
  Music,
  Info,
  ArrowLeftRight,
  Minimize2,
  ShieldCheck,
  Table,
  Presentation,
  Wrench,
  ChevronRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  RefreshCw,
} from 'lucide-react';
import { SemanticIconKind, getSemanticIconKind } from '../../utils/friendlyUi';
import { formatBytes } from '../../utils/formatters';

export const ToolCategoryIcon: React.FC<{
  kind?: SemanticIconKind;
  toolOrCat?: { id: string; category?: any; subcategory?: string };
  className?: string;
}> = ({ kind, toolOrCat, className = 'w-4 h-4' }) => {
  const resolved = kind || (toolOrCat ? getSemanticIconKind(toolOrCat) : 'document');
  switch (resolved) {
    case 'pdf': return <FileText className={className} />;
    case 'document': return <FileCode2 className={className} />;
    case 'image': return <ImageIcon className={className} />;
    case 'video': return <Film className={className} />;
    case 'audio': return <Music className={className} />;
    case 'metadata': return <Info className={className} />;
    case 'convert': return <ArrowLeftRight className={className} />;
    case 'compress': return <Minimize2 className={className} />;
    case 'security': return <ShieldCheck className={className} />;
    case 'spreadsheet': return <Table className={className} />;
    case 'presentation': return <Presentation className={className} />;
    case 'utility':
    default: return <Wrench className={className} />;
  }
};

export const PageContainer: React.FC<{
  children: React.ReactNode;
  maxWidth?: 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ children, maxWidth = 'xl', className = '' }) => {
  const mw = maxWidth === 'md' ? 'max-w-4xl' : maxWidth === 'lg' ? 'max-w-5xl' : 'max-w-7xl';
  return (
    <div className={`w-full ${mw} mx-auto px-4 sm:px-6 ${className}`}>
      {children}
    </div>
  );
};

export const BreadcrumbNav: React.FC<{
  items: Array<{ label: string; href?: string; onClick?: () => void }>;
  rightBadge?: React.ReactNode;
}> = ({ items, rightBadge }) => (
  <nav
    aria-label="Breadcrumb"
    className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400"
  >
    <ol className="flex items-center gap-1.5 flex-wrap">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <li key={idx} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />}
            {isLast ? (
              <span className="font-semibold text-blue-700 dark:text-blue-400">{item.label}</span>
            ) : item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium cursor-pointer min-h-[36px]"
              >
                {idx === 0 && <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{item.label}</span>
              </button>
            ) : (
              <span className="font-medium text-neutral-700 dark:text-neutral-300">{item.label}</span>
            )}
          </li>
        );
      })}
    </ol>
    {rightBadge && <div className="shrink-0">{rightBadge}</div>}
  </nav>
);

export const ProcessingBanner: React.FC<{
  phase: string;
  percent: number;
}> = ({ phase, percent }) => (
  <div
    role="status"
    aria-live="polite"
    className="p-4 sm:p-6 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 space-y-3"
  >
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-sm font-semibold text-blue-950 dark:text-blue-100">
        <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
        <span>Your file is being processed...</span>
      </div>
      <span className="text-xs font-mono font-semibold text-blue-800 dark:text-blue-300">
        {Math.max(5, Math.min(99, percent))}%
      </span>
    </div>
    {phase && (
      <p className="text-xs sm:text-sm text-blue-800 dark:text-blue-300">{phase}</p>
    )}
    <div className="w-full h-2 rounded-full bg-blue-200 dark:bg-blue-900 overflow-hidden">
      <div
        className="h-full bg-blue-600 transition-all duration-200"
        style={{ width: `${Math.max(5, Math.min(99, percent))}%` }}
      />
    </div>
  </div>
);

export const SuccessResultBanner: React.FC<{
  filename: string;
  sizeBytes: number;
  outputLabel: string;
  summary: string;
  onDownload: () => void;
  onReset: () => void;
  children?: React.ReactNode;
}> = ({ filename, sizeBytes, outputLabel, summary, onDownload, onReset, children }) => (
  <div
    role="region"
    aria-label="Completed result"
    className="p-4 sm:p-6 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4"
  >
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold text-base">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Your file is ready!</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
          <span className="font-medium truncate max-w-xs">{filename}</span>
          <span className="px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-800 text-xs font-mono">
            {outputLabel} &bull; {formatBytes(sizeBytes)}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300">{summary}</p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onDownload}
          className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <Download className="w-4 h-4" />
          <span>Download File</span>
        </button>
        <button
          type="button"
          onClick={onReset}
          className="px-4 py-3 rounded-xl bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Convert Another File</span>
        </button>
      </div>
    </div>
    {children}
  </div>
);

export const FriendlyErrorBanner: React.FC<{
  title: string;
  detail: string;
  onTryAgain?: () => void;
}> = ({ title, detail, onTryAgain }) => (
  <div
    role="alert"
    className="p-4 sm:p-5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-red-900 dark:text-red-200">{title}</p>
        <p className="text-xs sm:text-sm text-red-800 dark:text-red-300">{detail}</p>
      </div>
    </div>
    {onTryAgain && (
      <button
        type="button"
        onClick={onTryAgain}
        className="px-4 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-red-200 dark:border-red-700 text-red-800 dark:text-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer min-h-[44px] shrink-0"
      >
        Try Another File
      </button>
    )}
  </div>
);
