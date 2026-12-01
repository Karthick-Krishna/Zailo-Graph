import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  get as rtdbGet,
  onValue as rtdbOnValue,
  ref as rtdbRef,
  remove as rtdbRemove,
  set as rtdbSet,
  update as rtdbUpdate,
} from 'firebase/database';
import { auth, db, rtdb } from './firebase';
import type { SubscriptionPlanId } from '../data/subscriptionPlans';
import type { PlanHistoryRecord, UserProfile } from '../types/auth';

export const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)', minDigits: 10, maxDigits: 10 },
  { code: '+1', label: 'USA / Canada (+1)', minDigits: 10, maxDigits: 10 },
  { code: '+44', label: 'United Kingdom (+44)', minDigits: 10, maxDigits: 10 },
  { code: '+971', label: 'UAE (+971)', minDigits: 9, maxDigits: 9 },
  { code: '+65', label: 'Singapore (+65)', minDigits: 8, maxDigits: 8 },
  { code: '+61', label: 'Australia (+61)', minDigits: 9, maxDigits: 9 },
  { code: '+49', label: 'Germany (+49)', minDigits: 10, maxDigits: 12 },
];

export interface FirebasePersistResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

export function normalizePhoneE164(countryCode: string, localInput: string): {
  valid: boolean;
  e164: string;
  error?: string;
} {
  const cleanCode = countryCode.startsWith('+') ? countryCode : `+${countryCode.replace(/\D/g, '')}`;
  let digits = localInput.replace(/\D/g, '');
  if (digits.startsWith('0') && cleanCode === '+91' && digits.length === 11) {
    digits = digits.slice(1);
  }
  const spec = COUNTRY_CODES.find(c => c.code === cleanCode);
  if (cleanCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        e164: '',
        error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      };
    }
    return { valid: true, e164: `+91${digits}` };
  }
  const min = spec?.minDigits ?? 7;
  const max = spec?.maxDigits ?? 15;
  if (digits.length < min || digits.length > max) {
    return {
      valid: false,
      e164: '',
      error: `Enter a valid ${min === max ? min : `${min}-${max}`}-digit phone number for ${cleanCode}.`,
    };
  }
  return { valid: true, e164: `${cleanCode}${digits}` };
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

function formatFirebaseWriteError(fsErr: any, rtdbErr: any): string {
  const msg = String(fsErr?.message || rtdbErr?.message || '').toLowerCase();
  const code = String(fsErr?.code || rtdbErr?.code || '').toLowerCase();
  if (code.includes('permission') || msg.includes('permission')) {
    return 'Firebase permission denied. Deploy firestore.rules and database.rules.json in Firebase Console so authenticated users can write their own account data.';
  }
  if (msg.includes('offline') || code === 'unavailable') {
    return 'Unable to reach Firebase. Check your internet connection or Firebase rules and try again.';
  }
  return fsErr?.message || rtdbErr?.message || 'Unable to save account data to Firebase.';
}

function getApiBaseUrl(): string {
  const custom = (import.meta as any).env?.VITE_SUBSCRIPTION_API_URL;
  return custom ? String(custom).replace(/\/$/, '') : '/api/subscription';
}

export async function callSubscriptionApi<T = any>(
  action: string,
  payload: Record<string, any> = {}
): Promise<T> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in with Google first.');
  }
  const token = await current.getIdToken();
  const base = getApiBaseUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${base}?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, ...payload }),
      signal: controller.signal,
    });

    const text = await res.text();
    let json: any = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Subscription backend endpoint (${base}) did not return JSON.`);
    }

    if (!res.ok) {
      const err = new Error(json?.error || `Request failed (${res.status})`) as any;
      if (json?.sessionExpired) err.sessionExpired = true;
      throw err;
    }

    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

function buildSanitizedFirebaseUserCreatePayload(profile: UserProfile): Record<string, any> {
  const now = new Date().toISOString();
  return {
    id: profile.id,
    uid: profile.uid || profile.id,
    email: profile.email || '',
    googleEmail: profile.googleEmail || profile.email || '',
    google_name: (profile.google_name || profile.realName || profile.display_name || 'Zailo User').slice(0, 120),
    avatar_url: profile.avatar_url || '',
    display_name: (profile.realName || profile.display_name || profile.google_name || 'Zailo User').slice(0, 80),
    realName: (profile.realName || '').slice(0, 80),
    phoneNumber: profile.phoneNumber || '',
    phoneVerified: Boolean(profile.phoneVerified),
    profileCompleted: Boolean(profile.profileCompleted && profile.realName && profile.phoneNumber),
    onboarding_completed: Boolean(profile.onboarding_completed && profile.realName && profile.phoneNumber),
    created_at: profile.created_at || now,
    updated_at: now,
    lastLoginAt: profile.lastLoginAt || now,
    currentPlanId: profile.currentPlanId || null,
    currentPlanName: profile.currentPlanName || 'Free Plan (10 Permanent Tools)',
    currentPlanPrice: Number(profile.currentPlanPrice || 0),
    currentPlanStatus: profile.currentPlanStatus || 'none',
    currentPlanStartedAt: profile.currentPlanStartedAt || null,
    currentPlanExpiresAt: profile.currentPlanExpiresAt || null,
    currentPlanMonthNumber: Number(profile.currentPlanMonthNumber || 0),
    cancellationMode: profile.cancellationMode || 'none',
    cancellationRequestedAt: profile.cancellationRequestedAt || null,
    cancellationReason: profile.cancellationReason || null,
    totalPlanSelections: Number(profile.totalPlanSelections || 0),
    totalAccountMonths: Number(profile.totalAccountMonths || 0),
  };
}

function buildSanitizedFirebaseUserUpdatePatch(profile: UserProfile): Record<string, any> {
  const full = buildSanitizedFirebaseUserCreatePayload(profile);
  delete full.id;
  delete full.uid;
  delete full.created_at;
  return full;
}

/**
 * Fetches full account profile strictly from Firebase (Cloud Firestore & Realtime Database).
 */
export async function fetchUserProfileFromFirebase(uid: string): Promise<UserProfile | null> {
  const fromRtdb = rtdb
    ? withTimeout(
        rtdbGet(rtdbRef(rtdb, `users/${uid}/profile`)).then((snap) =>
          snap.exists() ? ({ id: uid, ...snap.val() } as UserProfile) : null
        ),
        3500,
        null
      )
    : Promise.resolve(null);

  const fromFirestore = withTimeout(
    getDoc(doc(db, 'users', uid)).then((snap) =>
      snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : null
    ),
    3500,
    null
  );

  const [rtdbRes, fsRes] = await Promise.all([fromRtdb, fromFirestore]);
  return fsRes || rtdbRes;
}

/**
 * Fetches full chronological planHistory strictly from Firebase (Firestore & RTDB).
 */
export async function fetchPlanHistoryFromFirebase(uid: string): Promise<PlanHistoryRecord[]> {
  const fromRtdb = rtdb
    ? withTimeout(
        rtdbGet(rtdbRef(rtdb, `users/${uid}/planHistory`)).then((snap) => {
          if (!snap.exists()) return [] as PlanHistoryRecord[];
          const raw = snap.val() as Record<string, PlanHistoryRecord>;
          return Object.entries(raw || {})
            .map(([id, rec]) => ({ ...rec, id: rec.id || id }))
            .sort((a, b) => (b.monthNumber || 0) - (a.monthNumber || 0));
        }),
        3500,
        [] as PlanHistoryRecord[]
      )
    : Promise.resolve([] as PlanHistoryRecord[]);

  const fromFirestore = withTimeout(
    getDocs(query(collection(db, 'users', uid, 'planHistory'), orderBy('monthNumber', 'desc'))).then((snap) =>
      snap.docs.map(d => ({ id: d.id, ...d.data() } as PlanHistoryRecord))
    ),
    3500,
    [] as PlanHistoryRecord[]
  );

  const [rtdbItems, fsItems] = await Promise.all([fromRtdb, fromFirestore]);
  return fsItems.length >= rtdbItems.length ? fsItems : rtdbItems;
}

/**
 * Automatically writes complete account details to Firebase on login / update (Cloud Firestore + RTDB).
 */
export async function persistFullUserProfileToFirebase(
  profile: UserProfile
): Promise<FirebasePersistResult<UserProfile>> {
  let fsErr: any = null;
  let rtdbErr: any = null;

  const rtdbTask = rtdb
    ? withTimeout(
        rtdbSet(rtdbRef(rtdb, `users/${profile.id}/profile`), buildSanitizedFirebaseUserCreatePayload(profile))
          .then(() => true)
          .catch((e) => {
            rtdbErr = e;
            return false;
          }),
        4000,
        false
      )
    : Promise.resolve(false);

  const fsTask = withTimeout(
    (async () => {
      const ref = doc(db, 'users', profile.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, buildSanitizedFirebaseUserCreatePayload(profile));
      } else {
        await updateDoc(ref, buildSanitizedFirebaseUserUpdatePatch(profile));
      }
      return true;
    })().catch((e) => {
      fsErr = e;
      return false;
    }),
    4000,
    false
  );

  const [rtdbOk, fsOk] = await Promise.all([rtdbTask, fsTask]);
  if (rtdbOk || fsOk) {
    return { ok: true, data: profile };
  }
  return {
    ok: false,
    error: formatFirebaseWriteError(fsErr, rtdbErr),
  };
}

/**
 * Atomically saves plan activation + full user profile + PlanHistoryRecord to Firebase (Firestore + RTDB).
 */
export async function persistPlanActivationToFirebase(params: {
  profile: UserProfile;
  newHistoryRecord: PlanHistoryRecord;
  supersededPreviousRecordId?: string;
}): Promise<FirebasePersistResult<UserProfile>> {
  const uid = params.profile.id;
  let fsErr: any = null;
  let rtdbErr: any = null;

  const rtdbTask = rtdb
    ? withTimeout(
        (async () => {
          const updates: Record<string, any> = {
            [`users/${uid}/profile`]: buildSanitizedFirebaseUserCreatePayload(params.profile),
            [`users/${uid}/planHistory/${params.newHistoryRecord.id}`]: params.newHistoryRecord,
          };
          if (params.supersededPreviousRecordId) {
            updates[`users/${uid}/planHistory/${params.supersededPreviousRecordId}/status`] = 'superseded';
            updates[`users/${uid}/planHistory/${params.supersededPreviousRecordId}/cancellationDate`] =
              params.newHistoryRecord.activationDate;
            updates[`users/${uid}/planHistory/${params.supersededPreviousRecordId}/cancellationReason`] =
              `Switched immediately to ${params.newHistoryRecord.planName}`;
          }
          await rtdbUpdate(rtdbRef(rtdb), updates);
          return true;
        })().catch((e) => {
          rtdbErr = e;
          return false;
        }),
        4500,
        false
      )
    : Promise.resolve(false);

  const fsTask = withTimeout(
    (async () => {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      const batch = writeBatch(db);
      if (!snap.exists()) {
        batch.set(userRef, buildSanitizedFirebaseUserCreatePayload(params.profile));
      } else {
        batch.update(userRef, buildSanitizedFirebaseUserUpdatePatch(params.profile));
      }
      const histRef = doc(db, 'users', uid, 'planHistory', params.newHistoryRecord.id);
      batch.set(histRef, params.newHistoryRecord);
      if (params.supersededPreviousRecordId) {
        const prevRef = doc(db, 'users', uid, 'planHistory', params.supersededPreviousRecordId);
        batch.update(prevRef, {
          status: 'superseded',
          cancellationDate: params.newHistoryRecord.activationDate,
          cancellationReason: `Switched immediately to ${params.newHistoryRecord.planName}`,
        });
      }
      await batch.commit();
      return true;
    })().catch((e) => {
      fsErr = e;
      return false;
    }),
    4500,
    false
  );

  const [rtdbOk, fsOk] = await Promise.all([rtdbTask, fsTask]);
  if (rtdbOk || fsOk) {
    return { ok: true, data: params.profile };
  }
  return {
    ok: false,
    error: formatFirebaseWriteError(fsErr, rtdbErr),
  };
}

/**
 * Atomically saves subscription cancellation directly to Firebase (Firestore + RTDB).
 */
export async function persistCancellationToFirebase(params: {
  profile: UserProfile;
  recordIdToUpdate?: string;
  updatedHistoryPatch?: Partial<PlanHistoryRecord>;
}): Promise<FirebasePersistResult<UserProfile>> {
  const uid = params.profile.id;
  let fsErr: any = null;
  let rtdbErr: any = null;

  const rtdbTask = rtdb
    ? withTimeout(
        (async () => {
          const updates: Record<string, any> = {
            [`users/${uid}/profile`]: buildSanitizedFirebaseUserCreatePayload(params.profile),
          };
          if (params.recordIdToUpdate && params.updatedHistoryPatch) {
            Object.entries(params.updatedHistoryPatch).forEach(([k, v]) => {
              updates[`users/${uid}/planHistory/${params.recordIdToUpdate}/${k}`] = v;
            });
          }
          await rtdbUpdate(rtdbRef(rtdb), updates);
          return true;
        })().catch((e) => {
          rtdbErr = e;
          return false;
        }),
        4500,
        false
      )
    : Promise.resolve(false);

  const fsTask = withTimeout(
    (async () => {
      const userRef = doc(db, 'users', uid);
      const batch = writeBatch(db);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        batch.set(userRef, buildSanitizedFirebaseUserCreatePayload(params.profile));
      } else {
        batch.update(userRef, buildSanitizedFirebaseUserUpdatePatch(params.profile));
      }
      if (params.recordIdToUpdate && params.updatedHistoryPatch) {
        const histRef = doc(db, 'users', uid, 'planHistory', params.recordIdToUpdate);
        batch.update(histRef, params.updatedHistoryPatch as Record<string, any>);
      }
      await batch.commit();
      return true;
    })().catch((e) => {
      fsErr = e;
      return false;
    }),
    4500,
    false
  );

  const [rtdbOk, fsOk] = await Promise.all([rtdbTask, fsTask]);
  if (rtdbOk || fsOk) {
    return { ok: true, data: params.profile };
  }
  return {
    ok: false,
    error: formatFirebaseWriteError(fsErr, rtdbErr),
  };
}

/**
 * Deletes all Firebase account records in RTDB for the authenticated owner.
 */
export async function deleteAccountDataFromRtdb(uid: string): Promise<void> {
  if (!rtdb) return;
  try {
    await withTimeout(rtdbRemove(rtdbRef(rtdb, `users/${uid}`)), 3000, undefined);
  } catch {}
}

export function subscribeToUserProfile(
  uid: string,
  onProfile: (profile: UserProfile | null) => void
): () => void {
  const unsubFs = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      onProfile({ id: snap.id, ...snap.data() } as UserProfile);
    },
    () => {}
  );

  let unsubRtdb: (() => void) | null = null;
  if (rtdb) {
    unsubRtdb = rtdbOnValue(
      rtdbRef(rtdb, `users/${uid}/profile`),
      (snap) => {
        if (!snap.exists()) return;
        onProfile({ id: uid, ...snap.val() } as UserProfile);
      },
      () => {}
    );
  }

  return () => {
    unsubFs();
    if (unsubRtdb) unsubRtdb();
  };
}

export function subscribeToPlanHistory(
  uid: string,
  onHistory: (items: PlanHistoryRecord[]) => void
): () => void {
  const q = query(collection(db, 'users', uid, 'planHistory'), orderBy('monthNumber', 'desc'));
  const unsubFs = onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() } as PlanHistoryRecord));
      if (items.length > 0) onHistory(items);
    },
    () => {}
  );

  let unsubRtdb: (() => void) | null = null;
  if (rtdb) {
    unsubRtdb = rtdbOnValue(
      rtdbRef(rtdb, `users/${uid}/planHistory`),
      (snap) => {
        if (!snap.exists()) return;
        const raw = snap.val() as Record<string, PlanHistoryRecord>;
        const items = Object.entries(raw || {})
          .map(([id, rec]) => ({ ...rec, id: rec.id || id }))
          .sort((a, b) => (b.monthNumber || 0) - (a.monthNumber || 0));
        if (items.length > 0) onHistory(items);
      },
      () => {}
    );
  }

  return () => {
    unsubFs();
    if (unsubRtdb) unsubRtdb();
  };
}

export async function activateSubscriptionPlan(planId: SubscriptionPlanId, realName?: string, phoneNumber?: string) {
  return callSubscriptionApi<{
    ok: boolean;
    profile: UserProfile;
    activatedRecord: PlanHistoryRecord;
  }>('activatePlan', { planId, realName, phoneNumber });
}

export async function cancelSubscriptionPlan(mode: 'immediate' | 'at_expiry', reason?: string) {
  return callSubscriptionApi<{ ok: boolean; profile: UserProfile }>('cancelPlan', {
    mode,
    reason,
  });
}

export async function syncSubscriptionSession(realName?: string, phoneNumber?: string) {
  return callSubscriptionApi<{
    ok?: boolean;
    sessionExpired?: boolean;
    message?: string;
    profile?: UserProfile;
  }>('syncSession', { realName, phoneNumber });
}
