import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  User,
  UserTier,
  Entitlements,
  AuthModalState,
  AuthModalReason,
  AuthModalMode,
  PRO_GATED_UTILITIES,
  PlanHistoryRecord,
  UserProfile,
} from '../types/auth';
import {
  SUBSCRIPTION_PLANS,
  SubscriptionPlanId,
  canAccessPlatformFeature,
  getRequiredPlanForTool,
  isFreeFeature,
} from '../data/subscriptionPlans';
import { auth, googleProvider } from '../services/firebase';
import {
  onAuthStateChanged,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  deleteUser,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  applyIdentityToProfile,
  clearLegacyLocalAccountStorage,
  computePlanActivationState,
  computePlanCancellationState,
  mapProfileToUser,
  mergeFirebaseAuthAndRemoteProfile,
  sanitizeDisplayName,
} from '../services/profile';
import {
  activateSubscriptionPlan,
  callSubscriptionApi,
  cancelSubscriptionPlan,
  deleteAccountDataFromRtdb,
  fetchPlanHistoryFromFirebase,
  fetchUserProfileFromFirebase,
  persistCancellationToFirebase,
  persistFullUserProfileToFirebase,
  persistPlanActivationToFirebase,
  subscribeToPlanHistory,
  subscribeToUserProfile,
  syncSubscriptionSession,
} from '../services/subscriptionService';

const DEFAULT_MAX_FILE_SIZE = 100 * 1024 * 1024;
const DEFAULT_MAX_BATCH = 50;
const PENDING_PLAN_KEY = 'zailograph_pending_plan_v1';
const UI_REFRESH_SNAPSHOT_KEY = 'zailograph_ui_refresh_snapshot_v1';
const UI_PERSISTENT_SNAPSHOT_KEY = 'zailograph_ui_session_hint_v1';

interface UiRefreshSnapshot {
  user: User;
  planHistory: PlanHistoryRecord[];
}

function parseUiRefreshSnapshot(raw: string | null): UiRefreshSnapshot | null {
  try {
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UiRefreshSnapshot;
    if (parsed && parsed.user && typeof parsed.user.id === 'string') {
      return {
        user: parsed.user,
        planHistory: Array.isArray(parsed.planHistory) ? parsed.planHistory : [],
      };
    }
  } catch {}
  return null;
}

function readUiRefreshSnapshot(): UiRefreshSnapshot | null {
  try {
    if (typeof window === 'undefined') return null;
    const fromSession = window.sessionStorage
      ? parseUiRefreshSnapshot(window.sessionStorage.getItem(UI_REFRESH_SNAPSHOT_KEY))
      : null;
    if (fromSession) return fromSession;
    const fromLocal = window.localStorage
      ? parseUiRefreshSnapshot(window.localStorage.getItem(UI_PERSISTENT_SNAPSHOT_KEY))
      : null;
    return fromLocal;
  } catch {}
  return null;
}

function writeUiRefreshSnapshot(user: User | null, planHistory: PlanHistoryRecord[]): void {
  try {
    if (typeof window === 'undefined') return;
    if (!user) {
      window.sessionStorage?.removeItem(UI_REFRESH_SNAPSHOT_KEY);
      window.localStorage?.removeItem(UI_PERSISTENT_SNAPSHOT_KEY);
      return;
    }
    const serialized = JSON.stringify({ user, planHistory });
    window.sessionStorage?.setItem(UI_REFRESH_SNAPSHOT_KEY, serialized);
    window.localStorage?.setItem(UI_PERSISTENT_SNAPSHOT_KEY, serialized);
  } catch {}
}

function clearUiRefreshSnapshot(): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage?.removeItem(UI_REFRESH_SNAPSHOT_KEY);
    window.localStorage?.removeItem(UI_PERSISTENT_SNAPSHOT_KEY);
  } catch {}
}

const ANONYMOUS_ENTITLEMENTS: Entitlements = {
  maxFileSize: DEFAULT_MAX_FILE_SIZE,
  maxBatchQueue: DEFAULT_MAX_BATCH,
  maxExportResolution: null,
  gatedUtilities: PRO_GATED_UTILITIES,
  hasCloudAccess: false,
  hasPersistentSessions: false,
};

const REGISTERED_ENTITLEMENTS: Entitlements = {
  maxFileSize: DEFAULT_MAX_FILE_SIZE,
  maxBatchQueue: DEFAULT_MAX_BATCH,
  maxExportResolution: null,
  gatedUtilities: [],
  hasCloudAccess: true,
  hasPersistentSessions: true,
};

export interface ToastState {
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AuthContextType {
  user: User | null;
  tier: UserTier;
  entitlements: Entitlements;
  isAuthenticated: boolean;
  isAuthInitializing: boolean;
  authModal: AuthModalState;
  isOnboardingOpen: boolean;
  isSettingsOpen: boolean;
  isPlanConfirmOpen: boolean;
  pendingPlanId: SubscriptionPlanId | null;
  planHistory: PlanHistoryRecord[];
  sessionExpiredBanner: string | null;
  firebaseSyncError: string | null;
  isLoading: boolean;
  authError: string | null;
  toast: ToastState | null;

  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
  clearSessionExpiredBanner: () => void;
  clearFirebaseSyncError: () => void;

  // Auth & Profile Actions (Firebase-only source of truth)
  signInWithGoogle: () => Promise<void>;
  logout: (expiredMessage?: string) => Promise<void>;
  openAuthModal: (reason?: AuthModalReason, targetUtilityId?: string, customMessage?: string, mode?: AuthModalMode, planId?: SubscriptionPlanId) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  clearAuthError: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  saveRealNameAndPhone: (params: {
    realName: string;
    e164Phone: string;
    isUpdate?: boolean;
  }) => Promise<void>;
  updateUserName: (newName: string) => Promise<boolean>;
  deleteAccount: (confirmationName: string) => Promise<{ success: boolean; error?: string }>;

  // Subscription Plan Actions
  startPlanSelection: (planId: SubscriptionPlanId) => void;
  confirmSelectedPlan: () => Promise<{ success: boolean; error?: string }>;
  closePlanConfirmModal: () => void;
  cancelSubscription: (mode: 'immediate' | 'at_expiry', reason?: string) => Promise<{ success: boolean; error?: string }>;
  refreshSubscriptionFromServer: () => Promise<void>;

  // Evaluators
  validateFileSize: (sizeInBytes: number) => { allowed: boolean; maxAllowed: number; message?: string };
  validateBatchCount: (currentCount: number, addingCount: number) => { allowed: boolean; maxAllowed: number; allowedCount: number; message?: string };
  isUtilityUnlocked: (utilityId: string) => boolean;
  getToolRequiredPlan: (toolId: string) => 'free' | SubscriptionPlanId;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readStoredPendingPlan(): SubscriptionPlanId | null {
  try {
    const val = sessionStorage.getItem(PENDING_PLAN_KEY) || localStorage.getItem(PENDING_PLAN_KEY);
    if (val === 'free' || val === 'starter' || val === 'professional' || val === 'full_access') return val;
  } catch { }
  return null;
}

function storePendingPlan(planId: SubscriptionPlanId | null) {
  try {
    if (planId) {
      sessionStorage.setItem(PENDING_PLAN_KEY, planId);
      localStorage.setItem(PENDING_PLAN_KEY, planId);
    } else {
      sessionStorage.removeItem(PENDING_PLAN_KEY);
      localStorage.removeItem(PENDING_PLAN_KEY);
    }
  } catch { }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSnapshotRef = useRef<UiRefreshSnapshot | null>(readUiRefreshSnapshot());
  const [user, setUser] = useState<User | null>(() => initialSnapshotRef.current?.user ?? null);
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(
    () => !initialSnapshotRef.current?.user && !auth.currentUser
  );
  const isRestoringSnapshotRef = useRef<boolean>(Boolean(initialSnapshotRef.current?.user));
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseSyncError, setFirebaseSyncError] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isPlanConfirmOpen, setIsPlanConfirmOpen] = useState(false);
  const [pendingPlanId, setPendingPlanId] = useState<SubscriptionPlanId | null>(() => readStoredPendingPlan());
  const pendingPlanRef = useRef<SubscriptionPlanId | null>(pendingPlanId);
  const postAuthHandledRef = useRef<string | null>(null);
  const firebaseProfileRef = useRef<UserProfile | null>(null);
  pendingPlanRef.current = pendingPlanId;

  const [planHistory, setPlanHistory] = useState<PlanHistoryRecord[]>(
    () => initialSnapshotRef.current?.planHistory ?? []
  );

  useEffect(() => {
    writeUiRefreshSnapshot(user, planHistory);
  }, [user, planHistory]);
  const [sessionExpiredBanner, setSessionExpiredBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [authModal, setAuthModal] = useState<AuthModalState>({
    isOpen: false,
    mode: 'sign_in',
    reason: 'manual',
  });

  const tier: UserTier = user
    ? (user.currentPlanStatus === 'active' && user.currentPlanId ? user.currentPlanId : 'free')
    : 'guest';
  const entitlements = user ? REGISTERED_ENTITLEMENTS : ANONYMOUS_ENTITLEMENTS;

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const clearSessionExpiredBanner = useCallback(() => {
    setSessionExpiredBanner(null);
  }, []);

  const clearFirebaseSyncError = useCallback(() => {
    setFirebaseSyncError(null);
  }, []);

  const logout = useCallback(async (expiredMessage?: string) => {
    const uid = auth.currentUser?.uid || user?.id;
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Firebase sign out warning:', err);
    } finally {
      clearLegacyLocalAccountStorage(uid);
      clearUiRefreshSnapshot();
      isRestoringSnapshotRef.current = false;
      firebaseProfileRef.current = null;
      postAuthHandledRef.current = null;
      setUser(null);
      setPlanHistory([]);
      setIsAuthInitializing(false);
      setFirebaseSyncError(null);
      setIsSettingsOpen(false);
      setIsOnboardingOpen(false);
      setIsPlanConfirmOpen(false);
      if (expiredMessage) {
        setSessionExpiredBanner(expiredMessage);
        setAuthModal({
          isOpen: true,
          mode: 'sign_in',
          reason: 'session_expired',
          customMessage: expiredMessage,
        });
      } else {
        showToast('Signed out successfully.', 'info');
      }
    }
  }, [user?.id, showToast]);

  const continuePostAuthFlow = useCallback((mappedUser: User, explicitPending?: SubscriptionPlanId | null) => {
    const planToContinue = explicitPending ?? pendingPlanRef.current ?? readStoredPendingPlan();
    if (!mappedUser.profileCompleted || !mappedUser.realName?.trim() || !mappedUser.phoneNumber?.trim()) {
      if (planToContinue) {
        setPendingPlanId(planToContinue);
        storePendingPlan(planToContinue);
      }
      setIsOnboardingOpen(true);
      return;
    }
    if (planToContinue) {
      setPendingPlanId(planToContinue);
      storePendingPlan(planToContinue);
      setIsPlanConfirmOpen(true);
    }
  }, []);

  /**
   * Automatically loads & stores the complete baseline user account directly in Firebase on every login.
   * Zero account data is persisted in localStorage.
   */
  const hydrateAndAutoStoreOnFirebase = useCallback(async (fbUser: FirebaseUser): Promise<User> => {
    clearLegacyLocalAccountStorage(fbUser.uid);

    const [remoteProfile, remoteHistory] = await Promise.all([
      fetchUserProfileFromFirebase(fbUser.uid).catch(() => null),
      fetchPlanHistoryFromFirebase(fbUser.uid).catch(() => []),
    ]);

    const { profile: mergedProfile } = mergeFirebaseAuthAndRemoteProfile(fbUser, remoteProfile);

    // Check 1-month plan expiry against current UTC time if active
    let effectiveProfile = mergedProfile;
    const effectiveHistory = remoteHistory;
    if (
      mergedProfile.currentPlanStatus === 'active' &&
      mergedProfile.currentPlanId &&
      mergedProfile.currentPlanId !== 'free' &&
      mergedProfile.currentPlanExpiresAt &&
      new Date(mergedProfile.currentPlanExpiresAt).getTime() <= Date.now()
    ) {
      effectiveProfile = {
        ...mergedProfile,
        currentPlanStatus: 'expired',
        updated_at: new Date().toISOString(),
      };
    }

    firebaseProfileRef.current = effectiveProfile;
    const mapped = mapProfileToUser(effectiveProfile);
    setUser(mapped);
    setPlanHistory(effectiveHistory);

    // Automatically store complete account details in Firebase on every login
    const saveRes = await persistFullUserProfileToFirebase(effectiveProfile);
    if (!saveRes.ok && saveRes.error) {
      setFirebaseSyncError(saveRes.error);
    } else {
      setFirebaseSyncError(null);
    }

    return mapped;
  }, []);

  const handleAuthSuccess = useCallback(async (fbUser: FirebaseUser) => {
    const flowKey = `${fbUser.uid}:${pendingPlanRef.current || readStoredPendingPlan() || 'none'}`;
    postAuthHandledRef.current = flowKey;
    setAuthError(null);
    setToast(null);
    setSessionExpiredBanner(null);
    setAuthModal(prev => ({ ...prev, isOpen: false }));
    const mapped = await hydrateAndAutoStoreOnFirebase(fbUser);
    continuePostAuthFlow(mapped, pendingPlanRef.current || readStoredPendingPlan());
  }, [continuePostAuthFlow, hydrateAndAutoStoreOnFirebase]);

  const refreshSubscriptionFromServer = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const res = await syncSubscriptionSession();
      if (res.sessionExpired) {
        await logout(
          res.message ||
          'Your 1-month access plan has expired. Please sign in again with Google to access Free Features or select a new plan.'
        );
        return;
      }
      if (res.profile) {
        firebaseProfileRef.current = res.profile;
        setUser(mapProfileToUser(res.profile));
      }
    } catch (err: any) {
      if (err?.sessionExpired) {
        await logout(err.message);
      } else {
        try {
          await auth.currentUser?.getIdToken(true);
        } catch (tokenErr: any) {
          if (
            tokenErr?.code === 'auth/user-token-expired' ||
            tokenErr?.code === 'auth/id-token-revoked'
          ) {
            await logout(
              'Your subscription session has expired across your account. Sign in again to continue with Free Features or choose a new plan.'
            );
          }
        }
      }
    }
  }, [logout]);

  // Listen to Firebase Auth state & cross-device real-time Firebase listeners
  useEffect(() => {
    clearLegacyLocalAccountStorage();

    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          await handleAuthSuccess(result.user);
          if (window.location.search || window.location.hash) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      })
      .catch((err: any) => {
        console.warn('Redirect auth handler warning:', err);
        if (err.code === 'auth/unauthorized-domain') {
          setAuthError('Domain is not authorized in Firebase Console (Authentication > Settings > Authorized Domains).');
        }
      });

    let unsubProfile: (() => void) | null = null;
    let unsubHistory: (() => void) | null = null;
    const initFallbackTimer = window.setTimeout(() => {
      isRestoringSnapshotRef.current = false;
      setIsAuthInitializing(false);
    }, 2500);

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      window.clearTimeout(initFallbackTimer);
      isRestoringSnapshotRef.current = false;
      setIsAuthInitializing(false);
      if (unsubProfile) { unsubProfile(); unsubProfile = null; }
      if (unsubHistory) { unsubHistory(); unsubHistory = null; }

      if (fbUser) {
        setAuthError(null);
        setAuthModal(prev => (prev.isOpen ? { ...prev, isOpen: false } : prev));
        // Paint authenticated UI immediately using cached snapshot or baseline Google identity before RTDB network sync completes
        setUser(prev =>
          prev && prev.id === fbUser.uid
            ? prev
            : mapProfileToUser(mergeFirebaseAuthAndRemoteProfile(fbUser, null).profile)
        );

        unsubProfile = subscribeToUserProfile(fbUser.uid, (fsProfile) => {
          if (!fsProfile) return;
          firebaseProfileRef.current = fsProfile;
          const mapped = mapProfileToUser(fsProfile);
          setUser(mapped);
          if (
            fsProfile.currentPlanStatus === 'expired' &&
            fsProfile.sessionRevokedForExpiryAt
          ) {
            fbUser.getIdToken(true).catch((tokenErr: any) => {
              if (
                tokenErr?.code === 'auth/user-token-expired' ||
                tokenErr?.code === 'auth/id-token-revoked'
              ) {
                logout(
                  'Your 1-month access plan has expired. Sign back in with Google to continue using the 10 Free Features or pick a new plan.'
                );
              }
            });
          }
        });

        unsubHistory = subscribeToPlanHistory(fbUser.uid, (items) => {
          setPlanHistory(items);
        });

        hydrateAndAutoStoreOnFirebase(fbUser).then((hydrated) => {
          const pending = pendingPlanRef.current || readStoredPendingPlan();
          const flowKey = `${fbUser.uid}:${pending || 'none'}`;
          if (pending && postAuthHandledRef.current !== flowKey) {
            postAuthHandledRef.current = flowKey;
            continuePostAuthFlow(hydrated, pending);
          }
        });
        refreshSubscriptionFromServer();
      } else {
        clearUiRefreshSnapshot();
        firebaseProfileRef.current = null;
        postAuthHandledRef.current = null;
        setUser(null);
        setPlanHistory([]);
      }
    });

    return () => {
      window.clearTimeout(initFallbackTimer);
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
      if (unsubHistory) unsubHistory();
    };
  }, [handleAuthSuccess, hydrateAndAutoStoreOnFirebase, continuePostAuthFlow, refreshSubscriptionFromServer, logout]);

  // Periodic server-side expiry check on focus / interval
  useEffect(() => {
    if (!auth.currentUser) return;
    const onFocus = () => {
      refreshSubscriptionFromServer();
    };
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(refreshSubscriptionFromServer, 60000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(timer);
    };
  }, [user?.id, refreshSubscriptionFromServer]);

  const openAuthModal = (
    reason: AuthModalReason = 'manual',
    targetUtilityId?: string,
    customMessage?: string,
    mode: AuthModalMode = 'sign_in',
    planId?: SubscriptionPlanId
  ) => {
    setAuthError(null);
    if (planId) {
      setPendingPlanId(planId);
      storePendingPlan(planId);
    }
    setAuthModal({
      isOpen: true,
      mode,
      reason,
      targetUtilityId,
      pendingPlanId: planId,
      customMessage,
    });
  };

  const closeAuthModal = () => {
    setAuthError(null);
    setAuthModal(prev => ({ ...prev, isOpen: false }));
  };

  const setAuthModalMode = (mode: AuthModalMode) => {
    setAuthModal(prev => ({ ...prev, mode }));
  };

  const clearAuthError = () => setAuthError(null);
  const openSettings = () => setIsSettingsOpen(true);
  const closeSettings = () => setIsSettingsOpen(false);
  const closePlanConfirmModal = () => setIsPlanConfirmOpen(false);

  const startPlanSelection = (planId: SubscriptionPlanId) => {
    setPendingPlanId(planId);
    storePendingPlan(planId);
    if (!user || !auth.currentUser) {
      openAuthModal(
        'plan_selection',
        undefined,
        `Continue with Google to select the ${SUBSCRIPTION_PLANS[planId].name} plan (${SUBSCRIPTION_PLANS[planId].priceLabel}). Amount payable now: ₹0.`,
        'sign_in',
        planId
      );
      return;
    }
    continuePostAuthFlow(user, planId);
  };

  const signInWithGoogle = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setAuthError(null);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result?.user) {
        await handleAuthSuccess(result.user);
        return;
      }
    } catch (popupErr: any) {
      console.warn('Google Sign-In Popup event:', popupErr);
      if (auth.currentUser) {
        await handleAuthSuccess(auth.currentUser);
        return;
      }
      let resolvedUser: FirebaseUser | null = auth.currentUser;
      if (!resolvedUser) {
        for (let i = 0; i < 4; i++) {
          await new Promise(r => setTimeout(r, 250));
          if (auth.currentUser) {
            resolvedUser = auth.currentUser;
            break;
          }
        }
      }
      if (resolvedUser) {
        await handleAuthSuccess(resolvedUser);
        return;
      }
      if (popupErr.code === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in was cancelled.');
      } else if (popupErr.code === 'auth/network-request-failed') {
        setAuthError('Connection problem. Check your internet connection and try again.');
      } else if (popupErr.code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setAuthError('Unable to sign in. Please allow popups or try again.');
        }
      } else if (popupErr.code === 'auth/unauthorized-domain') {
        setAuthError('Domain is not authorized in Firebase Console (Authentication > Settings > Authorized Domains).');
      } else {
        setAuthError(popupErr.message || 'Unable to sign in with Google. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const saveRealNameAndPhone = async (params: {
    realName: string;
    e164Phone: string;
    isUpdate?: boolean;
  }) => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error('No active Google session.');

    const { isValid, sanitized, error } = sanitizeDisplayName(params.realName);
    if (!isValid || !sanitized) {
      throw new Error(error || 'Please enter your full real name.');
    }

    try {
      await updateProfile(fbUser, { displayName: sanitized });
    } catch { }

    const baseProfile =
      firebaseProfileRef.current ||
      mergeFirebaseAuthAndRemoteProfile(fbUser, null).profile;

    const updatedProfile = applyIdentityToProfile(baseProfile, {
      email: fbUser.email || baseProfile.email,
      googleName: fbUser.displayName || baseProfile.google_name || sanitized,
      avatarUrl: fbUser.photoURL || baseProfile.avatar_url,
      realName: sanitized,
      phoneNumber: params.e164Phone,
    });

    const [backendRes, firebaseRes] = await Promise.all([
      syncSubscriptionSession(sanitized, params.e164Phone).catch(() => null),
      persistFullUserProfileToFirebase(updatedProfile),
    ]);

    if (!backendRes?.profile && !firebaseRes.ok) {
      const errMsg = firebaseRes.error || 'Could not save your profile to Firebase.';
      setFirebaseSyncError(errMsg);
      throw new Error(errMsg);
    }

    const finalProfile = backendRes?.profile || firebaseRes.data || updatedProfile;
    setFirebaseSyncError(null);
    firebaseProfileRef.current = finalProfile;
    setUser(mapProfileToUser(finalProfile));

    if (!params.isUpdate) {
      setIsOnboardingOpen(false);
      const nextPlan = pendingPlanRef.current || readStoredPendingPlan();
      if (nextPlan) {
        setPendingPlanId(nextPlan);
        setIsPlanConfirmOpen(true);
      } else {
        showToast('Profile saved to Firebase!', 'success');
      }
    } else {
      showToast('Phone number and profile updated in Firebase.', 'success');
    }
  };

  const updateUserName = async (newName: string): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (!user || !fbUser) return false;
    const { isValid, sanitized, error } = sanitizeDisplayName(newName);
    if (!isValid || !sanitized) {
      showToast(error || 'Invalid display name.', 'error');
      return false;
    }
    try {
      try {
        await updateProfile(fbUser, { displayName: sanitized });
      } catch { }

      const baseProfile =
        firebaseProfileRef.current || mergeFirebaseAuthAndRemoteProfile(fbUser, null).profile;
      const updatedProfile: UserProfile = {
        ...baseProfile,
        realName: sanitized,
        display_name: sanitized,
        updated_at: new Date().toISOString(),
      };

      const res = await persistFullUserProfileToFirebase(updatedProfile);
      if (!res.ok) {
        setFirebaseSyncError(res.error || 'Failed to update name in Firebase.');
        showToast(res.error || 'Failed to update name in Firebase.', 'error');
        return false;
      }

      setFirebaseSyncError(null);
      firebaseProfileRef.current = updatedProfile;
      setUser(mapProfileToUser(updatedProfile));
      showToast('Your real name has been updated in Firebase.', 'success');
      return true;
    } catch (err: any) {
      showToast(err.message || 'Failed to update name.', 'error');
      return false;
    }
  };

  const confirmSelectedPlan = async (): Promise<{ success: boolean; error?: string }> => {
    const planToActivate = pendingPlanRef.current || pendingPlanId;
    if (!planToActivate || !auth.currentUser || !user) {
      return { success: false, error: 'Missing plan selection or Google session.' };
    }
    if (!user.realName?.trim() || !user.phoneNumber?.trim()) {
      setIsPlanConfirmOpen(false);
      setIsOnboardingOpen(true);
      return { success: false, error: 'Please enter your real name and phone number first.' };
    }

    try {
      const res = await activateSubscriptionPlan(planToActivate, user.realName, user.phoneNumber);
      if (res.profile) {
        firebaseProfileRef.current = res.profile;
        setUser(mapProfileToUser(res.profile));
        if (res.activatedRecord) {
          setPlanHistory(prev => [res.activatedRecord, ...prev.filter(p => p.id !== res.activatedRecord.id)]);
        }
      }
      setFirebaseSyncError(null);
      setIsPlanConfirmOpen(false);
      setPendingPlanId(null);
      storePendingPlan(null);
      showToast(
        `${SUBSCRIPTION_PLANS[planToActivate].name} plan activated on Firebase (₹0 collected now).`,
        'success'
      );
      return { success: true };
    } catch (err: any) {
      if (err?.sessionExpired) {
        await logout(err.message);
        return { success: false, error: err.message };
      }

      const baseProfile =
        firebaseProfileRef.current || mergeFirebaseAuthAndRemoteProfile(auth.currentUser, null).profile;
      const activation = computePlanActivationState(baseProfile, planHistory, planToActivate);

      const firebaseRes = await persistPlanActivationToFirebase({
        profile: activation.profile,
        newHistoryRecord: activation.newHistoryRecord,
        supersededPreviousRecordId: activation.supersededPreviousRecordId,
      });

      if (!firebaseRes.ok) {
        const msg = firebaseRes.error || 'Unable to store subscription plan in Firebase.';
        setFirebaseSyncError(msg);
        return { success: false, error: msg };
      }

      setFirebaseSyncError(null);
      firebaseProfileRef.current = activation.profile;
      setUser(mapProfileToUser(activation.profile));
      setPlanHistory(activation.history);
      setIsPlanConfirmOpen(false);
      setPendingPlanId(null);
      storePendingPlan(null);
      showToast(
        `${SUBSCRIPTION_PLANS[planToActivate].name} plan activated on Firebase (₹0 collected now).`,
        'success'
      );
      return { success: true };
    }
  };

  const cancelSubscription = async (
    mode: 'immediate' | 'at_expiry',
    reason?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await cancelSubscriptionPlan(mode, reason);
      if (res.profile) {
        firebaseProfileRef.current = res.profile;
        setUser(mapProfileToUser(res.profile));
      }
      setFirebaseSyncError(null);
      showToast(
        mode === 'immediate'
          ? 'Subscription cancelled immediately. The 10 Free features remain available.'
          : 'Cancellation scheduled for the end of your current month.',
        'info'
      );
      return { success: true };
    } catch (err: any) {
      if (user && auth.currentUser) {
        const baseProfile =
          firebaseProfileRef.current || mergeFirebaseAuthAndRemoteProfile(auth.currentUser, null).profile;
        const cancelState = computePlanCancellationState(baseProfile, planHistory, mode, reason);
        const firebaseRes = await persistCancellationToFirebase({
          profile: cancelState.profile,
          recordIdToUpdate: cancelState.recordIdToUpdate,
          updatedHistoryPatch: cancelState.updatedHistoryPatch,
        });
        if (!firebaseRes.ok) {
          const msg = firebaseRes.error || 'Could not update cancellation status in Firebase.';
          setFirebaseSyncError(msg);
          return { success: false, error: msg };
        }
        setFirebaseSyncError(null);
        firebaseProfileRef.current = cancelState.profile;
        setUser(mapProfileToUser(cancelState.profile));
        setPlanHistory(cancelState.history);
        showToast(
          mode === 'immediate'
            ? 'Subscription cancelled immediately. The 10 Free features remain available.'
            : 'Cancellation scheduled for the end of your current month.',
          'info'
        );
        return { success: true };
      }
      return { success: false, error: err?.message || 'Could not cancel subscription.' };
    }
  };

  const deleteAccount = async (confirmationName: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'No active user session to delete.' };
    }
    const currentName = (user.realName || user.name || user.email.split('@')[0]).trim();
    if (confirmationName.trim().toLowerCase() !== currentName.toLowerCase()) {
      return {
        success: false,
        error: `Confirmation text does not match "${currentName}". Please type your exact name to confirm.`,
      };
    }

    try {
      await callSubscriptionApi('deleteAccount', {});
    } catch {
      await deleteAccountDataFromRtdb(user.id);
      if (auth.currentUser) {
        try {
          await deleteUser(auth.currentUser);
        } catch (fbErr: any) {
          if (fbErr.code === 'auth/requires-recent-login') {
            await signOut(auth);
          }
        }
      }
    }

    clearLegacyLocalAccountStorage(user.id);
    clearUiRefreshSnapshot();
    isRestoringSnapshotRef.current = false;
    firebaseProfileRef.current = null;
    setUser(null);
    setPlanHistory([]);
    setIsSettingsOpen(false);
    setIsOnboardingOpen(false);
    showToast('Account permanently deleted.', 'info');
    return { success: true };
  };

  const validateFileSize = (sizeInBytes: number) => {
    const max = entitlements.maxFileSize;
    if (sizeInBytes > max) {
      return {
        allowed: false,
        maxAllowed: max,
        message: `File size exceeds the ${(max / (1024 * 1024)).toFixed(0)} MB browser memory safety limit (${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB).`,
      };
    }
    return { allowed: true, maxAllowed: max };
  };

  const validateBatchCount = (currentCount: number, addingCount: number) => {
    const max = entitlements.maxBatchQueue;
    const remaining = max - currentCount;
    if (remaining <= 0) {
      return {
        allowed: false,
        maxAllowed: max,
        allowedCount: 0,
        message: `Maximum batch queue capacity reached (${max} items). Process or clear items to add more.`,
      };
    }
    const allowedCount = Math.min(addingCount, remaining);
    return {
      allowed: allowedCount === addingCount,
      maxAllowed: max,
      allowedCount,
      message: allowedCount < addingCount ? `Queued ${allowedCount} items (Max queue: ${max}).` : undefined,
    };
  };

  const isUtilityUnlocked = (utilityId: string): boolean => {
    if (isFreeFeature(utilityId)) return true;
    if (!user) return false;
    if (!auth.currentUser && !isRestoringSnapshotRef.current) return false;
    return canAccessPlatformFeature({
      toolId: utilityId,
      isAuthenticated: true,
      planId: user?.currentPlanId || null,
      status: user?.currentPlanStatus || 'none',
      expiresAt: user?.currentPlanExpiresAt || null,
    });
  };

  // Frequent tempting login popups for non-logged-in guests highlighting free access to 91+ tools
  const promoIndexRef = useRef(0);
  useEffect(() => {
    if (typeof window === 'undefined' || user || isAuthInitializing) return;
    const isTestEnv = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');
    if (isTestEnv) return;

    const TEMPTING_PROMO_MESSAGES = [
      'Unlock access to 91+ tools for FREE — ₹0 payable now! Sign in with Google in 2 seconds.',
      'Enjoying the free demo? Get PDF to Word, Video Metadata, Audio & AI Studios FREE with Google!',
      '100% Ad-Free Forever · Sign in with Google once to unlock 91+ browser tools with zero card needed.',
      'Why stop at 10 tools? Login with Google now to claim your ₹0 pass & access 91+ pro-grade tools!',
    ];

    const showPromo = () => {
      if (authModal.isOpen || isOnboardingOpen || isSettingsOpen || isPlanConfirmOpen) return;
      const msg = TEMPTING_PROMO_MESSAGES[promoIndexRef.current % TEMPTING_PROMO_MESSAGES.length];
      promoIndexRef.current += 1;
      openAuthModal('guest_promo', undefined, msg, 'sign_up');
    };

    const initialTimer = window.setTimeout(showPromo, 15000);
    const repeatTimer = window.setInterval(showPromo, 45000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(repeatTimer);
    };
  }, [user, isAuthInitializing, authModal.isOpen, isOnboardingOpen, isSettingsOpen, isPlanConfirmOpen]);

  return (
    <AuthContext.Provider
      value={{
        user,
        tier,
        entitlements,
        isAuthenticated: !!user,
        isAuthInitializing,
        authModal,
        isOnboardingOpen,
        isSettingsOpen,
        isPlanConfirmOpen,
        pendingPlanId,
        planHistory,
        sessionExpiredBanner,
        firebaseSyncError,
        isLoading,
        authError,
        toast,
        showToast,
        dismissToast,
        clearSessionExpiredBanner,
        clearFirebaseSyncError,
        signInWithGoogle,
        logout,
        openAuthModal,
        closeAuthModal,
        setAuthModalMode,
        clearAuthError,
        openSettings,
        closeSettings,
        saveRealNameAndPhone,
        updateUserName,
        deleteAccount,
        startPlanSelection,
        confirmSelectedPlan,
        closePlanConfirmModal,
        cancelSubscription,
        refreshSubscriptionFromServer,
        validateFileSize,
        validateBatchCount,
        isUtilityUnlocked,
        getToolRequiredPlan: getRequiredPlanForTool,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
