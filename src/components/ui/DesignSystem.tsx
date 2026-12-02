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
  Lock,
  Unlock,
} from 'lucide-react';
import { SemanticIconKind, getSemanticIconKind } from '../../utils/friendlyUi';
import { formatBytes } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import {
  SUBSCRIPTION_PLANS,
  SubscriptionFilterOption,
  SubscriptionPlanId,
  getToolPlanDisplayMeta,
} from '../../data/subscriptionPlans';
import { PLATFORM_TOOLS } from '../../data/platformTools';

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
    <div className={`w-full ${mw} mx-auto px-3 sm:px-6 ${className}`}>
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

export const FeaturePlanBadge: React.FC<{
  toolId: string;
  compact?: boolean;
}> = ({ toolId, compact = false }) => {
  const { isUtilityUnlocked, isAuthInitializing } = useAuth();
  const meta = getToolPlanDisplayMeta(toolId);
  const unlocked = isUtilityUnlocked(toolId);

  if (isAuthInitializing && !unlocked) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-semibold shrink-0 ${meta.badgeCls}`}
      >
        <span>{compact ? meta.shortName : meta.includedInLabel}</span>
      </span>
    );
  }

  if (meta.tier === 'free') {
    if (unlocked) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
          <Unlock className="w-2.5 h-2.5 shrink-0" />
          <span>Free</span>
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-semibold bg-emerald-50 text-emerald-800 border-emerald-200 shrink-0"
        title="Sign in with Google for Free Forever (₹0)"
      >
        <Lock className="w-2.5 h-2.5 shrink-0" />
        <span>{compact ? 'Free' : 'Free Forever (₹0)'}</span>
      </span>
    );
  }

  if (unlocked) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
        <Unlock className="w-2.5 h-2.5 shrink-0" />
        <span>{compact ? meta.shortName : meta.includedInLabel}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-semibold shrink-0 ${meta.badgeCls}`}
      title={`Locked — Included in ${meta.fullName} (${meta.priceLabel})`}
    >
      <Lock className="w-2.5 h-2.5 shrink-0" />
      <span>{compact ? meta.shortName : meta.includedInLabel}</span>
    </span>
  );
};

export const SubscriptionFilterBar: React.FC<{
  value: SubscriptionFilterOption;
  onChange: (next: SubscriptionFilterOption) => void;
  className?: string;
}> = ({ value, onChange, className = '' }) => {
  const options: Array<{ id: SubscriptionFilterOption; label: string; count: number; badge?: string }> = [
    { id: 'all', label: 'All Features', count: PLATFORM_TOOLS.length },
    {
      id: 'free',
      label: SUBSCRIPTION_PLANS.free.name,
      count: SUBSCRIPTION_PLANS.free.featureIds.length,
      badge: '₹0',
    },
    {
      id: 'starter',
      label: SUBSCRIPTION_PLANS.starter.name,
      count: SUBSCRIPTION_PLANS.starter.featureIds.length,
      badge: '₹299',
    },
    {
      id: 'professional',
      label: SUBSCRIPTION_PLANS.professional.name,
      count: SUBSCRIPTION_PLANS.professional.featureIds.length,
      badge: '₹599',
    },
    {
      id: 'full_access',
      label: SUBSCRIPTION_PLANS.full_access.name,
      count: SUBSCRIPTION_PLANS.full_access.featureIds.length,
      badge: '₹999',
    },
  ];

  return (
    <div
      role="tablist"
      aria-label="Filter features by subscription plan"
      className={`flex flex-nowrap overflow-x-auto sm:flex-wrap mobile-scroll-rail items-center gap-1.5 sm:gap-2 pb-1 sm:pb-0 ${className}`}
    >
      {options.map(opt => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition min-h-[36px] border shrink-0 whitespace-nowrap ${
              active
                ? opt.id === 'free'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-white text-neutral-700 border-neutral-200 hover:border-blue-400 hover:bg-neutral-50'
            }`}
          >
            <span>{opt.label}</span>
            {opt.badge && (
              <span className={`text-[10px] font-mono ${active ? 'text-blue-100' : 'text-neutral-500'}`}>
                {opt.badge}
              </span>
            )}
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                active ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-600'
              }`}
            >
              {opt.count}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export const GoogleLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
  </svg>
);

export const GoogleFreeLoginCallout: React.FC<{
  variant?: 'strip' | 'banner' | 'compact' | 'pill';
  planId?: SubscriptionPlanId;
  subtitle?: string;
  hideOnMobile?: boolean;
  className?: string;
}> = ({
  variant = 'banner',
  planId = 'free',
  subtitle,
  hideOnMobile = false,
  className = '',
}) => {
  const { user, isAuthInitializing, startPlanSelection } = useAuth();
  if (user || isAuthInitializing) return null;

  if (variant === 'pill') {
    const displayCls = hideOnMobile ? 'hidden sm:inline-flex' : 'inline-flex';
    return (
      <button
        type="button"
        onClick={() => startPlanSelection(planId)}
        className={`${displayCls} items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100/80 text-blue-800 text-xs font-bold border border-blue-200 ring-1 ring-blue-200/70 shadow-xs transition cursor-pointer min-h-[38px] sm:min-h-[40px] shrink-0 whitespace-nowrap ${className}`}
      >
        <span className="w-5 h-5 rounded-full bg-white border border-blue-200 flex items-center justify-center shrink-0">
          <GoogleLogoSvg className="w-3.5 h-3.5" />
        </span>
        <span className="hidden min-[1680px]:inline">Login with Google to continue for free</span>
        <span className="min-[1680px]:hidden">Login with Google &middot; ₹0</span>
      </button>
    );
  }

  if (variant === 'strip') {
    return (
      <div className={`relative z-20 w-full bg-gradient-to-r from-blue-50 via-sky-50 to-indigo-50 text-blue-950 border-b border-blue-200 shadow-xs px-3 sm:px-6 py-2 sm:py-2.5 ${className}`}>
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white border border-blue-200 flex items-center justify-center shrink-0 shadow-xs">
              <GoogleLogoSvg className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
            <p className="text-[11px] sm:text-sm font-bold tracking-tight leading-snug text-blue-950">
              <span className="min-[390px]:hidden">Free Forever &middot; Google Sign-In</span>
              <span className="hidden min-[390px]:inline sm:hidden">Login with Google for free</span>
              <span className="hidden sm:inline">
                Login with Google to continue for free{' '}
                <span className="font-medium text-blue-700">
                  — ₹0 Free Forever for 10 starter tools, with ₹0 payable now across all plans.
                </span>
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => startPlanSelection(planId)}
            className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-white hover:bg-blue-100/70 text-blue-800 border border-blue-300 text-[11px] sm:text-xs font-extrabold shadow-xs inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 min-h-[36px] transition whitespace-nowrap"
          >
            <GoogleLogoSvg className="hidden sm:inline w-3.5 h-3.5" />
            <span className="sm:hidden">Sign in &middot; ₹0</span>
            <span className="hidden sm:inline">Login with Google &middot; ₹0 Free</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => startPlanSelection(planId)}
        className={`w-full px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-sky-50 hover:from-blue-100/80 hover:to-sky-100/80 text-blue-950 border border-blue-200 ring-1 ring-blue-200/60 shadow-xs transition cursor-pointer flex items-center justify-between gap-2 text-left ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded-full bg-white border border-blue-200 flex items-center justify-center shrink-0">
            <GoogleLogoSvg className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-bold leading-snug text-blue-950">
            Login with Google to continue for free
          </span>
        </div>
        <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
          ₹0 Free
        </span>
      </button>
    );
  }

  return (
    <div
      className={`w-full rounded-2xl bg-gradient-to-r from-blue-50 via-sky-50 to-indigo-50 text-blue-950 p-4 sm:p-5 border border-blue-200 ring-1 ring-blue-200/70 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-10 h-10 rounded-xl bg-white border border-blue-200 flex items-center justify-center shrink-0 shadow-xs">
          <GoogleLogoSvg className="w-5 h-5" />
        </span>
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm sm:text-base font-extrabold tracking-tight flex flex-wrap items-center gap-2 text-blue-950">
            <span>Login with Google to continue for free</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold uppercase tracking-wide">
              Free Forever · ₹0
            </span>
          </p>
          <p className="text-xs text-blue-700 leading-relaxed">
            {subtitle || 'Sign in once with Google to unlock the 10 Free Forever tools or any access plan across your devices.'}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => startPlanSelection(planId)}
        className="px-4 py-2.5 rounded-xl bg-white hover:bg-blue-100/70 text-blue-800 border border-blue-300 text-xs sm:text-sm font-extrabold shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 min-h-[42px] transition"
      >
        <GoogleLogoSvg className="w-4 h-4" />
        <span>Login with Google to continue for free</span>
      </button>
    </div>
  );
};
