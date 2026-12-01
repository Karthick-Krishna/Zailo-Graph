import { User as FirebaseUser } from 'firebase/auth';
import { PlanHistoryRecord, User, UserProfile } from '../types/auth';
import type { SubscriptionPlanId } from '../data/subscriptionPlans';
import {
  buildCancellationTransition,
  buildPlanActivationTransition,
} from '../../server/subscriptionEngine';

const LEGACY_KEYS_TO_CLEAR = [
  'zailograph_user_session',
  'imazora_user_session',
  'zailo_graph_user_session',
];

export const clearLegacyLocalAccountStorage = (uid?: string): void => {
  try {
    for (const k of LEGACY_KEYS_TO_CLEAR) {
      localStorage.removeItem(k);
    }
    if (uid) {
      localStorage.removeItem(`zailograph_profile_${uid}`);
      localStorage.removeItem(`imazora_profile_${uid}`);
      localStorage.removeItem(`zailograph_plan_history_${uid}`);
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith('zailograph_profile_') ||
          key.startsWith('imazora_profile_') ||
          key.startsWith('zailograph_plan_history_'))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch {}
};

export const sanitizeDisplayName = (name: string): { isValid: boolean; sanitized: string; error?: string } => {
  const trimmed = name.trim();
  if (!trimmed) {
    return { isValid: false, sanitized: '', error: 'Full real name cannot be empty.' };
  }
  if (trimmed.length < 2) {
    return { isValid: false, sanitized: trimmed, error: 'Please enter your full real name (at least 2 characters).' };
  }
  if (trimmed.length > 50) {
    return { isValid: false, sanitized: trimmed.slice(0, 50), error: 'Display name cannot exceed 50 characters.' };
  }
  const sanitized = trimmed.replace(/[<>]/g, '');
  if (!sanitized) {
    return { isValid: false, sanitized: '', error: 'Name contains invalid characters.' };
  }
  return { isValid: true, sanitized };
};

export const mapProfileToUser = (profile: UserProfile): User => {
  const effectiveStatus = profile.currentPlanStatus || 'none';
  const effectivePlanId = profile.currentPlanId || null;
  const activeTier =
    effectiveStatus === 'active' && effectivePlanId
      ? effectivePlanId
      : 'free';

  return {
    id: profile.id,
    email: profile.email || profile.googleEmail || '',
    name: profile.realName || profile.display_name || profile.google_name || '',
    realName: profile.realName || '',
    display_name: profile.display_name || profile.realName || profile.google_name || '',
    google_name: profile.google_name,
    avatarUrl: profile.avatar_url,
    phoneNumber: profile.phoneNumber || '',
    phoneVerified: Boolean(profile.phoneVerified),
    profileCompleted: Boolean(profile.profileCompleted && profile.realName?.trim() && profile.phoneNumber?.trim()),
    onboarding_completed: Boolean(profile.onboarding_completed && profile.realName?.trim() && profile.phoneNumber?.trim()),
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
    lastLoginAt: profile.lastLoginAt,
    tier: activeTier,
    currentPlanId: effectivePlanId,
    currentPlanName: profile.currentPlanName || 'Free Plan (10 Permanent Tools)',
    currentPlanPrice: profile.currentPlanPrice || 0,
    currentPlanStatus: effectiveStatus,
    currentPlanStartedAt: profile.currentPlanStartedAt || null,
    currentPlanExpiresAt: profile.currentPlanExpiresAt || null,
    currentPlanMonthNumber: profile.currentPlanMonthNumber || 0,
    cancellationMode: profile.cancellationMode || 'none',
    cancellationRequestedAt: profile.cancellationRequestedAt || null,
    cancellationReason: profile.cancellationReason || null,
    totalPlanSelections: profile.totalPlanSelections || 0,
    totalAccountMonths: profile.totalAccountMonths || 0,
    isAdmin: Boolean(profile.isAdmin),
  };
};

/**
 * Builds or merges a complete UserProfile solely from Firebase Auth + remote Firebase DB record.
 */
export const mergeFirebaseAuthAndRemoteProfile = (
  fbUser: FirebaseUser,
  remoteProfile: UserProfile | null
): { profile: UserProfile; isNewAccount: boolean } => {
  const now = new Date().toISOString();
  const googleName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Google User';
  const realEmail = fbUser.email || remoteProfile?.email || '';
  const photoUrl = fbUser.photoURL || remoteProfile?.avatar_url || '';

  if (remoteProfile) {
    const resolvedPhone = fbUser.phoneNumber || remoteProfile.phoneNumber || '';
    const resolvedRealName = (remoteProfile.realName || '').trim();
    const isCompleted = Boolean(resolvedRealName && resolvedPhone.trim());

    const merged: UserProfile = {
      ...remoteProfile,
      id: fbUser.uid,
      uid: fbUser.uid,
      email: realEmail,
      googleEmail: realEmail || remoteProfile.googleEmail || '',
      google_name: googleName,
      avatar_url: photoUrl,
      realName: resolvedRealName,
      display_name: resolvedRealName || remoteProfile.display_name || googleName,
      phoneNumber: resolvedPhone,
      phoneVerified: Boolean(fbUser.phoneNumber || remoteProfile.phoneVerified),
      profileCompleted: isCompleted,
      onboarding_completed: isCompleted,
      created_at: remoteProfile.created_at || fbUser.metadata?.creationTime || now,
      lastLoginAt: now,
      updated_at: now,
      currentPlanId: remoteProfile.currentPlanId || null,
      currentPlanName: remoteProfile.currentPlanName || 'Free Plan (10 Permanent Tools)',
      currentPlanPrice: remoteProfile.currentPlanPrice || 0,
      currentPlanStatus: remoteProfile.currentPlanStatus || 'none',
      currentPlanStartedAt: remoteProfile.currentPlanStartedAt || null,
      currentPlanExpiresAt: remoteProfile.currentPlanExpiresAt || null,
      currentPlanMonthNumber: remoteProfile.currentPlanMonthNumber || 0,
      cancellationMode: remoteProfile.cancellationMode || 'none',
      cancellationRequestedAt: remoteProfile.cancellationRequestedAt || null,
      cancellationReason: remoteProfile.cancellationReason || null,
      totalPlanSelections: remoteProfile.totalPlanSelections || 0,
      totalAccountMonths: remoteProfile.totalAccountMonths || 0,
    };
    return { profile: merged, isNewAccount: false };
  }

  const initialProfile: UserProfile = {
    id: fbUser.uid,
    uid: fbUser.uid,
    email: realEmail,
    googleEmail: realEmail,
    google_name: googleName,
    avatar_url: photoUrl,
    display_name: googleName,
    realName: '',
    phoneNumber: fbUser.phoneNumber || '',
    phoneVerified: Boolean(fbUser.phoneNumber),
    profileCompleted: false,
    onboarding_completed: false,
    created_at: fbUser.metadata?.creationTime || now,
    updated_at: now,
    lastLoginAt: now,
    currentPlanId: null,
    currentPlanName: 'Free Plan (10 Permanent Tools)',
    currentPlanPrice: 0,
    currentPlanStatus: 'none',
    currentPlanStartedAt: null,
    currentPlanExpiresAt: null,
    currentPlanMonthNumber: 0,
    cancellationMode: 'none',
    cancellationRequestedAt: null,
    cancellationReason: null,
    totalPlanSelections: 0,
    totalAccountMonths: 0,
  };

  return { profile: initialProfile, isNewAccount: true };
};

export const applyIdentityToProfile = (
  base: UserProfile,
  params: {
    email?: string;
    googleName?: string;
    avatarUrl?: string;
    realName: string;
    phoneNumber: string;
  }
): UserProfile => {
  const now = new Date().toISOString();
  return {
    ...base,
    email: params.email || base.email,
    googleEmail: params.email || base.googleEmail || base.email,
    google_name: params.googleName || base.google_name,
    avatar_url: params.avatarUrl ?? base.avatar_url,
    realName: params.realName,
    display_name: params.realName,
    phoneNumber: params.phoneNumber,
    profileCompleted: Boolean(params.realName.trim() && params.phoneNumber.trim()),
    onboarding_completed: Boolean(params.realName.trim() && params.phoneNumber.trim()),
    lastLoginAt: now,
    updated_at: now,
  };
};

export const computePlanActivationState = (
  existingProfile: UserProfile,
  existingHistory: PlanHistoryRecord[],
  planId: SubscriptionPlanId
): {
  profile: UserProfile;
  history: PlanHistoryRecord[];
  newHistoryRecord: PlanHistoryRecord;
  supersededPreviousRecordId?: string;
} => {
  const activeRec =
    existingHistory.find(h => h.status === 'active' || h.status === 'scheduled_cancel') || null;
  const newRecordId = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const transition = buildPlanActivationTransition({
    userProfile: existingProfile,
    planId,
    now: new Date(),
    activeHistoryRecord: activeRec,
    newRecordId,
  });

  const nextProfile: UserProfile = {
    ...existingProfile,
    ...transition.updatedUserFields,
  };

  const nextHistory: PlanHistoryRecord[] = [
    transition.newHistoryRecord,
    ...existingHistory.map(item =>
      item.id === transition.supersededPreviousRecordId
        ? {
            ...item,
            status: 'superseded' as const,
            cancellationDate: transition.newHistoryRecord.activationDate,
            cancellationReason: `Switched immediately to ${transition.newHistoryRecord.planName}`,
          }
        : item
    ),
  ];

  return {
    profile: nextProfile,
    history: nextHistory,
    newHistoryRecord: transition.newHistoryRecord,
    supersededPreviousRecordId: transition.supersededPreviousRecordId,
  };
};

export const computePlanCancellationState = (
  existingProfile: UserProfile,
  existingHistory: PlanHistoryRecord[],
  mode: 'immediate' | 'at_expiry',
  reason?: string
): {
  profile: UserProfile;
  history: PlanHistoryRecord[];
  recordIdToUpdate?: string;
  updatedHistoryPatch?: Partial<PlanHistoryRecord>;
} => {
  const activeRec =
    existingHistory.find(h => h.status === 'active' || h.status === 'scheduled_cancel') || null;

  const cancelTx = buildCancellationTransition({
    userProfile: existingProfile,
    mode,
    reason,
    now: new Date(),
    activeHistoryRecord: activeRec,
  });

  const nextProfile: UserProfile = {
    ...existingProfile,
    ...cancelTx.updatedUserFields,
  };
  const nextHistory: PlanHistoryRecord[] = existingHistory.map(item =>
    item.id === cancelTx.recordIdToUpdate
      ? { ...item, ...cancelTx.updatedHistoryPatch }
      : item
  );

  return {
    profile: nextProfile,
    history: nextHistory,
    recordIdToUpdate: cancelTx.recordIdToUpdate,
    updatedHistoryPatch: cancelTx.updatedHistoryPatch,
  };
};
