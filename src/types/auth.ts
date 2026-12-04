import type { CancellationMode, SubscriptionPlanId, SubscriptionStatus } from '../data/subscriptionPlans';

export type UserTier = 'guest' | 'free_registered' | 'free' | SubscriptionPlanId;

export const PRO_GATED_UTILITIES: string[] = [
  'document-converter',
  'workflow-recipes',
  'svg-to-png',
  'png-to-svg',
  'camera-raw',
  'watermark',
  'collage-maker',
  'passport-photo',
  'exif-remover',
  'privacy-redact',
  'favicon-studio',
];

export interface PlanHistoryRecord {
  id: string;
  planId: SubscriptionPlanId;
  planName: string;
  monthlyDisplayPrice: number;
  amountCollected: 0;
  paymentStatus: 'not_collected';
  selectionStatus: string;
  activationDate: string;
  expiryDate: string;
  monthNumber: number;
  cancellationDate?: string | null;
  cancellationReason?: string | null;
  cancellationMode?: CancellationMode;
  status: 'active' | 'expired' | 'cancelled' | 'superseded' | 'scheduled_cancel';
  featureAccessSnapshot: string[];
}

export interface UserProfile {
  id: string;
  uid?: string;
  email: string;
  googleEmail?: string;
  google_name: string;
  avatar_url?: string;
  display_name: string;
  realName: string;
  phoneNumber: string;
  phoneVerified: boolean;
  profileCompleted: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
  lastLoginAt?: string;

  // Subscription state (authoritative from Firestore / backend)
  currentPlanId: SubscriptionPlanId | null;
  currentPlanName: string;
  currentPlanPrice: number;
  currentPlanStatus: SubscriptionStatus;
  currentPlanStartedAt: string | null;
  currentPlanExpiresAt: string | null;
  currentPlanMonthNumber: number;
  cancellationMode?: CancellationMode;
  cancellationRequestedAt?: string | null;
  cancellationReason?: string | null;
  sessionRevokedForExpiryAt?: string | null;
  totalPlanSelections: number;
  totalAccountMonths: number;
  isAdmin?: boolean;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  realName?: string;
  display_name?: string;
  google_name?: string;
  avatarUrl?: string;
  phoneNumber?: string;
  phoneVerified?: boolean;
  profileCompleted?: boolean;
  onboarding_completed: boolean;
  createdAt: string;
  updatedAt?: string;
  lastLoginAt?: string;
  tier: UserTier;
  currentPlanId?: SubscriptionPlanId | null;
  currentPlanName?: string;
  currentPlanPrice?: number;
  currentPlanStatus?: SubscriptionStatus;
  currentPlanStartedAt?: string | null;
  currentPlanExpiresAt?: string | null;
  currentPlanMonthNumber?: number;
  cancellationMode?: CancellationMode;
  cancellationRequestedAt?: string | null;
  cancellationReason?: string | null;
  totalPlanSelections?: number;
  totalAccountMonths?: number;
  isAdmin?: boolean;
}

export interface Entitlements {
  maxFileSize: number;
  maxBatchQueue: number;
  maxExportResolution: {
    width: number;
    height: number;
  } | null;
  gatedUtilities: string[];
  hasCloudAccess: boolean;
  hasPersistentSessions: boolean;
}

export type AuthModalReason =
  | 'size_limit'
  | 'batch_limit'
  | 'pro_feature'
  | 'resolution_limit'
  | 'plan_selection'
  | 'session_expired'
  | 'guest_promo'
  | 'manual';

export type AuthModalMode = 'sign_in' | 'sign_up';

export interface AuthModalState {
  isOpen: boolean;
  mode: AuthModalMode;
  reason: AuthModalReason;
  targetUtilityId?: string;
  pendingPlanId?: SubscriptionPlanId;
  customMessage?: string;
}
