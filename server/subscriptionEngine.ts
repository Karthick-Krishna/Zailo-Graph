import {
  SUBSCRIPTION_PLANS,
  SubscriptionPlanId,
  addOneCalendarMonth,
} from '../src/data/subscriptionPlans';
import type { PlanHistoryRecord, UserProfile } from '../src/types/auth';

export interface ActivationResult {
  updatedUserFields: Partial<UserProfile>;
  newHistoryRecord: PlanHistoryRecord;
  supersededPreviousRecordId?: string;
}

export interface ExpiryTransitionResult {
  expiredNow: boolean;
  shouldRevokeRefreshTokens: boolean;
  updatedUserFields: Partial<UserProfile>;
  expiredRecordId?: string;
}

export interface CancellationTransitionResult {
  updatedUserFields: Partial<UserProfile>;
  updatedHistoryPatch: Partial<PlanHistoryRecord>;
  recordIdToUpdate?: string;
}

/**
 * Pure server-side state machine for plan activation.
 * Uses authoritative server `now` timestamp and server `SUBSCRIPTION_PLANS` pricing —
 * completely ignores any client-supplied prices, expiry dates, or month counters.
 */
export function buildPlanActivationTransition(params: {
  userProfile: UserProfile;
  planId: SubscriptionPlanId;
  now: Date;
  activeHistoryRecord?: PlanHistoryRecord | null;
  newRecordId: string;
}): ActivationResult {
  const plan = SUBSCRIPTION_PLANS[params.planId];
  if (!plan) {
    throw new Error(`Invalid subscription plan: ${params.planId}`);
  }
  if (!params.userProfile.realName?.trim()) {
    throw new Error('Full real name is required before selecting a plan.');
  }
  if (!params.userProfile.phoneNumber?.trim()) {
    throw new Error('Mobile phone number is required before selecting a plan.');
  }

  const nowIso = params.now.toISOString();
  const isForeverFree = plan.id === 'free';
  const expiryDate = isForeverFree ? new Date('2099-12-31T23:59:59.000Z') : addOneCalendarMonth(params.now);
  const expiryIso = expiryDate.toISOString();

  // Continuous month counter across the account lifetime (1, 2, 3, ... no ceiling)
  const nextMonthNumber = (params.userProfile.totalAccountMonths || 0) + 1;
  const nextSelections = (params.userProfile.totalPlanSelections || 0) + 1;

  const newHistoryRecord: PlanHistoryRecord = {
    id: params.newRecordId,
    planId: plan.id,
    planName: plan.name,
    monthlyDisplayPrice: plan.monthlyPriceInr,
    amountCollected: 0,
    paymentStatus: 'not_collected',
    selectionStatus: params.activeHistoryRecord ? 'switched' : 'confirmed',
    activationDate: nowIso,
    expiryDate: expiryIso,
    monthNumber: nextMonthNumber,
    cancellationDate: null,
    cancellationReason: null,
    cancellationMode: 'none',
    status: 'active',
    featureAccessSnapshot: [...plan.featureIds],
  };

  return {
    updatedUserFields: {
      currentPlanId: plan.id,
      currentPlanName: plan.name,
      currentPlanPrice: plan.monthlyPriceInr,
      currentPlanStatus: 'active',
      currentPlanStartedAt: nowIso,
      currentPlanExpiresAt: expiryIso,
      currentPlanMonthNumber: nextMonthNumber,
      cancellationMode: 'none',
      cancellationRequestedAt: null,
      cancellationReason: null,
      sessionRevokedForExpiryAt: null,
      totalPlanSelections: nextSelections,
      totalAccountMonths: nextMonthNumber,
      updated_at: nowIso,
    },
    newHistoryRecord,
    supersededPreviousRecordId: params.activeHistoryRecord?.id,
  };
}

/**
 * Checks whether an active plan has reached/passed its server expiry timestamp.
 * Marks status `'expired'` and flags session revocation when transitioning to expired.
 */
export function evaluatePlanExpiryTransition(params: {
  userProfile: UserProfile;
  now: Date;
  activeHistoryRecord?: PlanHistoryRecord | null;
}): ExpiryTransitionResult {
  const { userProfile, now, activeHistoryRecord } = params;
  if (
    userProfile.currentPlanStatus !== 'active' ||
    userProfile.currentPlanId === 'free' ||
    !userProfile.currentPlanExpiresAt
  ) {
    return {
      expiredNow: false,
      shouldRevokeRefreshTokens: false,
      updatedUserFields: {},
    };
  }

  const expiryMs = new Date(userProfile.currentPlanExpiresAt).getTime();
  if (!Number.isFinite(expiryMs) || now.getTime() < expiryMs) {
    return {
      expiredNow: false,
      shouldRevokeRefreshTokens: false,
      updatedUserFields: {},
    };
  }

  const nowIso = now.toISOString();
  return {
    expiredNow: true,
    shouldRevokeRefreshTokens: true,
    updatedUserFields: {
      currentPlanStatus: 'expired',
      cancellationMode: userProfile.cancellationMode === 'at_expiry' ? 'at_expiry' : 'none',
      sessionRevokedForExpiryAt: nowIso,
      updated_at: nowIso,
    },
    expiredRecordId: activeHistoryRecord?.id,
  };
}

/**
 * Transitions cancellation immediately or scheduled at current expiry date.
 */
export function buildCancellationTransition(params: {
  userProfile: UserProfile;
  mode: 'immediate' | 'at_expiry';
  reason?: string;
  now: Date;
  activeHistoryRecord?: PlanHistoryRecord | null;
}): CancellationTransitionResult {
  if (params.userProfile.currentPlanStatus !== 'active') {
    throw new Error('Only an active subscription plan can be cancelled.');
  }

  const nowIso = params.now.toISOString();
  const cleanReason = params.reason?.trim().slice(0, 300) || null;

  if (params.mode === 'immediate') {
    return {
      updatedUserFields: {
        currentPlanStatus: 'cancelled',
        cancellationMode: 'immediate',
        cancellationRequestedAt: nowIso,
        cancellationReason: cleanReason,
        updated_at: nowIso,
      },
      updatedHistoryPatch: {
        status: 'cancelled',
        cancellationMode: 'immediate',
        cancellationDate: nowIso,
        cancellationReason: cleanReason,
      },
      recordIdToUpdate: params.activeHistoryRecord?.id,
    };
  }

  return {
    updatedUserFields: {
      cancellationMode: 'at_expiry',
      cancellationRequestedAt: nowIso,
      cancellationReason: cleanReason,
      updated_at: nowIso,
    },
    updatedHistoryPatch: {
      status: 'scheduled_cancel',
      cancellationMode: 'at_expiry',
      cancellationDate: nowIso,
      cancellationReason: cleanReason,
    },
    recordIdToUpdate: params.activeHistoryRecord?.id,
  };
}
