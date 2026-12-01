import { PLATFORM_TOOLS, PlatformTool, resolvePlatformTool } from './platformTools';

export type SubscriptionPlanId = 'free' | 'starter' | 'professional' | 'full_access';
export type UserAccessTier = 'free' | SubscriptionPlanId;
export type SubscriptionStatus = 'none' | 'active' | 'expired' | 'cancelled';
export type CancellationMode = 'none' | 'immediate' | 'at_expiry';

export interface SubscriptionPlanDefinition {
  id: SubscriptionPlanId;
  name: string;
  monthlyPriceInr: number;
  priceLabel: string;
  tagline: string;
  badge?: string;
  ctaLabel: string;
  noPaymentNote: string;
  highlights: string[];
  exclusiveToolIds: string[];
  featureIds: string[];
}

/**
 * 10 Free Forever features included in the ₹0 Free Forever plan (authentication required):
 * Useful everyday tools (`merge-pdf`, `split-pdf`, `image-compressor`) + 7 basic converter utilities.
 * Subtitle Converter (`srt-to-vtt`) is excluded from Free Forever (included in Zailo Premium).
 */
export const FREE_FEATURE_IDS: string[] = [
  'merge-pdf',
  'split-pdf',
  'image-compressor',
  'docx-to-rtf',
  'rtf-to-pdf',
  'csv-to-xls',
  'xlsx-to-xls',
  'excel-to-ods',
  'ods-to-excel',
  'image-to-base64',
];

const FREE_LEGACY_UTILITY_IDS: string[] = [
  'compression',
  'image-to-base64',
];

const STARTER_EXTRA_TOOL_IDS: string[] = [
  'flatten-pdf',
  'extract-pdf-text',
  'extract-pdf-images',
  'pdf-to-jpg',
  'word-to-txt',
  'txt-to-word',
  'rtf-to-docx',
  'txt-to-pdf',
  'pdf-to-txt',
  'image-cropper',
  'image-rotator',
  'sharpen-enhance',
  'meme-generator',
  'base64-to-image',
  'excel-to-pdf',
  'csv-to-pdf',
  'csv-to-excel',
  'excel-to-csv',
  'xls-to-xlsx',
  'zip-extractor',
  'pptx-to-images',
  'extract-pptx-images',
  'extract-pptx-text',
];

const PROFESSIONAL_EXTRA_TOOL_IDS: string[] = [
  'pdf-organizer',
  'protect-pdf',
  'unlock-pdf',
  'pdf-to-excel',
  'extract-pdf-tables',
  'odt-to-pdf',
  'odt-to-docx',
  'html-to-pdf',
  'html-to-docx',
  'markdown-to-pdf',
  'markdown-to-docx',
  'epub-to-pdf',
  'image-watermark',
  'collage-maker',
  'social-presets',
  'passport-photo',
  'image-splitter',
  'favicon-studio',
  'video-converter',
  'video-compressor',
  'video-merger',
  'video-to-mp3',
  'video-thumbnail',
  'audio-editor',
  'audio-merger',
  'audio-normalizer',
  'srt-to-vtt',
  'pptx-to-pdf',
  'pdf-to-powerpoint',
  'file-hash-generator',
  'batch-file-renamer',
  'json-formatter',
];

const STARTER_FEATURE_IDS = Array.from(new Set([...FREE_FEATURE_IDS, ...STARTER_EXTRA_TOOL_IDS]));
const PROFESSIONAL_FEATURE_IDS = Array.from(
  new Set([...STARTER_FEATURE_IDS, ...PROFESSIONAL_EXTRA_TOOL_IDS])
);
const FULL_ACCESS_EXTRA_IDS = PLATFORM_TOOLS.map(t => t.id).filter(
  id => !PROFESSIONAL_FEATURE_IDS.includes(id)
);
const FULL_ACCESS_FEATURE_IDS = Array.from(
  new Set([...PROFESSIONAL_FEATURE_IDS, ...PLATFORM_TOOLS.map(t => t.id)])
);

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, SubscriptionPlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free Forever',
    monthlyPriceInr: 0,
    priceLabel: '₹0 / forever',
    badge: '₹0 Plan',
    tagline: 'Includes Merge PDF, Split PDF & Image Compressor plus 7 basic utility converters free forever after Google login.',
    ctaLabel: 'Choose Free Forever',
    noPaymentNote: '₹0 forever — No payment ever collected.',
    highlights: [
      'Core Tools Included: Merge PDF, Split PDF & Image Compressor',
      'Document Converters: DOCX to RTF & RTF to PDF',
      'Spreadsheet & Image Helpers: XLSX to XLS, CSV to XLS, Excel ↔ ODS & Base64',
      'Synced across your devices via Firebase (₹0 forever)',
    ],
    exclusiveToolIds: FREE_FEATURE_IDS,
    featureIds: FREE_FEATURE_IDS,
  },
  starter: {
    id: 'starter',
    name: 'Zailo Plus',
    monthlyPriceInr: 299,
    priceLabel: '₹299 / month',
    tagline: 'Ideal for everyday text/RTF/CSV formatting, cropping, memes & PowerPoint extraction.',
    ctaLabel: 'Choose Zailo Plus',
    noPaymentNote: '₹0 payable now — No payment collected.',
    highlights: [
      'All 10 Free Forever tools included',
      'PDF Extract Text/Images, Flatten & PDF to JPG',
      'Image Crop, Rotate, Filters, Memes & Base64 to Image',
      'RTF/TXT/Excel/CSV converters, Slide Extractors & ZIP Manager',
    ],
    exclusiveToolIds: STARTER_EXTRA_TOOL_IDS,
    featureIds: STARTER_FEATURE_IDS,
  },
  professional: {
    id: 'professional',
    name: 'Zailo Premium',
    monthlyPriceInr: 599,
    priceLabel: '₹599 / month',
    tagline: 'For creators handling multi-page PDFs, video, audio, presentations & markup documents.',
    ctaLabel: 'Choose Zailo Premium',
    noPaymentNote: '₹0 payable now — No payment collected.',
    highlights: [
      'Everything in Zailo Plus plan included (33 tools)',
      'Visual PDF Organizer, Password Lock/Unlock & PDF Tables to Excel',
      'Watermark, Collage, Passports, Social & Favicon Studios',
      'Video Converter/Compressor/Merger & Audio Studio (65 tools total)',
      'ODT, HTML, Markdown, EPUB, PowerPoint & JSON/Hash converters',
    ],
    exclusiveToolIds: PROFESSIONAL_EXTRA_TOOL_IDS,
    featureIds: PROFESSIONAL_FEATURE_IDS,
  },
  full_access: {
    id: 'full_access',
    name: 'Zailo Pro',
    monthlyPriceInr: 999,
    priceLabel: '₹999 / month',
    badge: 'Full Access',
    tagline: 'Complete access to the most-used PDF, Word, Image conversion, Video & EXIF Metadata suites.',
    ctaLabel: 'Choose Zailo Pro',
    noPaymentNote: '₹0 payable now — No payment collected.',
    highlights: [
      'Everything in Free Forever, Plus & Premium included (88 tools)',
      'Core High-Demand Tools: PDF to Word, Word to PDF & Compress PDF',
      'Images to PDF, Universal Image Converter, Image Resizer & Audio Converter',
      'Photo & Video Camera EXIF Metadata Studios, PDF Editor, OCR & Camera RAW Studio',
      'Interactive Video Studio, Universal File Center & Privacy Risk Scanner',
    ],
    exclusiveToolIds: FULL_ACCESS_EXTRA_IDS,
    featureIds: FULL_ACCESS_FEATURE_IDS,
  },
};

export const SUBSCRIPTION_PLAN_LIST: SubscriptionPlanDefinition[] = [
  SUBSCRIPTION_PLANS.free,
  SUBSCRIPTION_PLANS.starter,
  SUBSCRIPTION_PLANS.professional,
  SUBSCRIPTION_PLANS.full_access,
];

/**
 * Adds exactly 1 calendar month using deterministic end-of-month clamping:
 * - Jan 10 -> Feb 10
 * - Jan 31 -> Feb 28 (or Feb 29 in leap years)
 */
export function addOneCalendarMonth(activationDate: Date): Date {
  const year = activationDate.getUTCFullYear();
  const month = activationDate.getUTCMonth();
  const day = activationDate.getUTCDate();
  const hours = activationDate.getUTCHours();
  const mins = activationDate.getUTCMinutes();
  const secs = activationDate.getUTCSeconds();
  const ms = activationDate.getUTCMilliseconds();

  const targetMonthIndex = month + 1;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = targetMonthIndex % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, normalizedMonth, clampedDay, hours, mins, secs, ms));
}

export function isFreeFeature(toolOrAliasId: string): boolean {
  if (FREE_FEATURE_IDS.includes(toolOrAliasId) || FREE_LEGACY_UTILITY_IDS.includes(toolOrAliasId)) {
    return true;
  }
  const resolved = resolvePlatformTool(toolOrAliasId);
  return Boolean(resolved.tool && FREE_FEATURE_IDS.includes(resolved.tool.id));
}

export function getRequiredPlanForTool(toolOrAliasId: string): SubscriptionPlanId {
  if (isFreeFeature(toolOrAliasId)) return 'free';
  const resolved = resolvePlatformTool(toolOrAliasId);
  const canonicalId = resolved.tool?.id || toolOrAliasId;
  const matchedByLegacy = PLATFORM_TOOLS.find(t => t.legacyUtilityId === toolOrAliasId)?.id;
  const idToCheck = matchedByLegacy || canonicalId;

  if (SUBSCRIPTION_PLANS.starter.featureIds.includes(idToCheck)) return 'starter';
  if (SUBSCRIPTION_PLANS.professional.featureIds.includes(idToCheck)) return 'professional';
  return 'full_access';
}

export function isPlanCurrentlyActive(params: {
  planId?: SubscriptionPlanId | null;
  status?: SubscriptionStatus | null;
  expiresAt?: string | null;
  nowMs?: number;
}): boolean {
  if (!params.planId || params.status !== 'active') return false;
  if (params.planId === 'free') return true;
  if (!params.expiresAt) return false;
  const expMs = new Date(params.expiresAt).getTime();
  if (!Number.isFinite(expMs)) return false;
  const now = params.nowMs ?? Date.now();
  return expMs > now;
}

/**
 * Authenticated-only platform feature gate:
 * - Unauthenticated guests cannot use any feature (even the 10 Free Forever tools).
 * - Authenticated users with completed profile get at least the 10 Free Forever tools,
 *   plus any higher active plan (`starter` / `professional` / `full_access`).
 */
export function canAccessPlatformFeature(params: {
  toolId: string;
  isAuthenticated?: boolean;
  planId?: SubscriptionPlanId | null;
  status?: SubscriptionStatus | null;
  expiresAt?: string | null;
  nowMs?: number;
}): boolean {
  if (!params.isAuthenticated) return false;

  const required = getRequiredPlanForTool(params.toolId);
  if (required === 'free') return true;

  if (!isPlanCurrentlyActive(params)) return false;
  if (params.planId === 'full_access') return true;
  if (params.planId === 'professional') {
    return required === 'starter' || required === 'professional';
  }
  if (params.planId === 'starter') {
    return required === 'starter';
  }
  return false;
}

export function getFreeToolsList(): PlatformTool[] {
  return FREE_FEATURE_IDS
    .map(id => PLATFORM_TOOLS.find(t => t.id === id))
    .filter((t): t is PlatformTool => Boolean(t));
}

export function getToolsForPlan(planId: SubscriptionPlanId): PlatformTool[] {
  const plan = SUBSCRIPTION_PLANS[planId];
  if (!plan) return [];
  return plan.featureIds
    .map(id => PLATFORM_TOOLS.find(t => t.id === id))
    .filter((t): t is PlatformTool => Boolean(t));
}

export type SubscriptionFilterOption = 'all' | SubscriptionPlanId;

export interface ToolPlanDisplayMeta {
  tier: SubscriptionPlanId;
  shortName: 'Free' | 'Plus' | 'Premium' | 'Pro';
  fullName: string;
  includedInLabel: string;
  priceLabel: string;
  badgeCls: string;
}

export function getToolPlanDisplayMeta(toolOrAliasId: string): ToolPlanDisplayMeta {
  const tier = getRequiredPlanForTool(toolOrAliasId);
  switch (tier) {
    case 'free':
      return {
        tier: 'free',
        shortName: 'Free',
        fullName: 'Free Forever',
        includedInLabel: 'Free Forever (₹0)',
        priceLabel: '₹0 / forever',
        badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'starter':
      return {
        tier: 'starter',
        shortName: 'Plus',
        fullName: 'Zailo Plus',
        includedInLabel: 'Included in Plus',
        priceLabel: '₹299/mo',
        badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'professional':
      return {
        tier: 'professional',
        shortName: 'Premium',
        fullName: 'Zailo Premium',
        includedInLabel: 'Included in Premium',
        priceLabel: '₹599/mo',
        badgeCls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    case 'full_access':
    default:
      return {
        tier: 'full_access',
        shortName: 'Pro',
        fullName: 'Zailo Pro',
        includedInLabel: 'Included in Pro',
        priceLabel: '₹999/mo',
        badgeCls: 'bg-blue-50 text-blue-800 border-blue-200',
      };
  }
}

export function doesToolMatchSubscriptionFilter(
  toolOrAliasId: string,
  filter: SubscriptionFilterOption
): boolean {
  if (filter === 'all') return true;
  if (filter === 'free') return isFreeFeature(toolOrAliasId);
  const resolved = resolvePlatformTool(toolOrAliasId);
  const canonicalId = resolved.tool?.id || toolOrAliasId;
  return SUBSCRIPTION_PLANS[filter].featureIds.includes(canonicalId);
}
