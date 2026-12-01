import {
  SUBSCRIPTION_PLANS,
  SubscriptionPlanId,
} from '../src/data/subscriptionPlans';
import type { PlanHistoryRecord, UserProfile } from '../src/types/auth';
import {
  buildCancellationTransition,
  buildPlanActivationTransition,
  evaluatePlanExpiryTransition,
} from './subscriptionEngine';

export interface BackendResponse {
  status: number;
  body: Record<string, any>;
}

const DEFAULT_ADMIN_EMAILS = ['karthickkrishna@coralgenz.com', 'zorquelz14@gmail.com'];

function getAdminEmails(): string[] {
  const fromEnv = (process.env.ZAILO_ADMIN_EMAILS || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]));
}

async function getAdminSdks() {
  const adminAppMod = await import('firebase-admin/app');
  const adminAuthMod = await import('firebase-admin/auth');
  const adminFsMod = await import('firebase-admin/firestore');

  if (adminAppMod.getApps().length === 0) {
    const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (rawSa) {
      const cred = JSON.parse(rawSa);
      adminAppMod.initializeApp({
        credential: adminAppMod.cert(cred),
        projectId: cred.project_id || 'zailograph',
      });
    } else {
      adminAppMod.initializeApp({ projectId: 'zailograph' });
    }
  }

  return {
    auth: adminAuthMod.getAuth(),
    db: adminFsMod.getFirestore(),
    FieldValue: adminFsMod.FieldValue,
  };
}

export async function handleSubscriptionRequest(params: {
  method: string;
  action: string;
  authHeader?: string;
  body?: Record<string, any>;
}): Promise<BackendResponse> {
  if (!params.authHeader?.startsWith('Bearer ')) {
    return { status: 401, body: { error: 'Missing Authorization Bearer Firebase ID token.' } };
  }

  const idToken = params.authHeader.slice(7).trim();
  const { auth, db, FieldValue } = await getAdminSdks();

  let decoded: any;
  try {
    decoded = await auth.verifyIdToken(idToken, true);
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/id-token-revoked' || code === 'auth/user-token-expired') {
      return {
        status: 401,
        body: { error: 'Session revoked or expired. Please sign in again.', sessionExpired: true },
      };
    }
    return { status: 401, body: { error: 'Invalid authentication token.' } };
  }

  const uid: string = decoded.uid;
  const email: string = decoded.email || '';
  const isAdmin = decoded.admin === true || getAdminEmails().includes(email.toLowerCase());
  const now = new Date();
  const nowIso = now.toISOString();
  const body = params.body || {};

  const userRef = db.collection('users').doc(uid);

  // Ensure baseline user document exists & evaluate server-side expiry on every call
  if (params.action === 'syncSession' || params.action === 'activatePlan' || params.action === 'cancelPlan') {
    const result = await db.runTransaction(async (tx: any) => {
      const userSnap = await tx.get(userRef);
      const historySnap = await tx.get(
        userRef.collection('planHistory').orderBy('monthNumber', 'desc').limit(1)
      );
      const latestRecord = historySnap.docs[0]
        ? ({ id: historySnap.docs[0].id, ...historySnap.docs[0].data() } as PlanHistoryRecord)
        : null;

      let profile: UserProfile;
      if (!userSnap.exists) {
        const fbUser = await auth.getUser(uid);
        profile = {
          id: uid,
          uid,
          email: fbUser.email || email,
          googleEmail: fbUser.email || email,
          google_name: fbUser.displayName || email.split('@')[0] || 'Zailo User',
          avatar_url: fbUser.photoURL || '',
          display_name: fbUser.displayName || email.split('@')[0] || 'Zailo User',
          realName: typeof body.realName === 'string' ? body.realName.trim().slice(0, 80) : '',
          phoneNumber: decoded.phone_number || '',
          phoneVerified: Boolean(decoded.phone_number),
          profileCompleted: false,
          onboarding_completed: false,
          created_at: fbUser.metadata.creationTime || nowIso,
          updated_at: nowIso,
          lastLoginAt: nowIso,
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
          isAdmin,
        };
        tx.set(userRef, profile);
      } else {
        profile = userSnap.data() as UserProfile;
      }

      // Sync phoneNumber from token or validated client payload
      const verifiedTokenPhone: string = decoded.phone_number || '';
      const cleanBodyPhone =
        typeof body.phoneNumber === 'string' && /^\+[1-9]\d{6,14}$/.test(body.phoneNumber.trim())
          ? body.phoneNumber.trim()
          : '';
      const nextPhone = verifiedTokenPhone || cleanBodyPhone || profile.phoneNumber || '';
      const nextPhoneVerified = Boolean(verifiedTokenPhone || (profile.phoneVerified && profile.phoneNumber === nextPhone));

      if (nextPhone && (nextPhone !== profile.phoneNumber || nextPhoneVerified !== profile.phoneVerified)) {
        profile = {
          ...profile,
          phoneNumber: nextPhone,
          phoneVerified: nextPhoneVerified,
        };
        tx.update(userRef, {
          phoneNumber: nextPhone,
          phoneVerified: nextPhoneVerified,
          updated_at: nowIso,
        });
      }

      // Always update non-privileged realName if supplied during profile completion
      if (typeof body.realName === 'string' && body.realName.trim()) {
        const cleanRealName = body.realName.trim().replace(/[<>]/g, '').slice(0, 80);
        const completed = Boolean(cleanRealName && nextPhone);
        profile = {
          ...profile,
          realName: cleanRealName,
          display_name: cleanRealName,
          profileCompleted: completed,
          onboarding_completed: completed,
        };
        tx.update(userRef, {
          realName: cleanRealName,
          display_name: cleanRealName,
          profileCompleted: completed,
          onboarding_completed: completed,
          lastLoginAt: nowIso,
          updated_at: nowIso,
        });
      } else {
        tx.update(userRef, { lastLoginAt: nowIso, isAdmin });
      }

      // 1. Check Expiry using Server Clock
      const expiryCheck = evaluatePlanExpiryTransition({
        userProfile: profile,
        now,
        activeHistoryRecord: latestRecord?.status === 'active' || latestRecord?.status === 'scheduled_cancel' ? latestRecord : null,
      });

      if (expiryCheck.expiredNow) {
        tx.update(userRef, expiryCheck.updatedUserFields);
        if (expiryCheck.expiredRecordId) {
          tx.update(userRef.collection('planHistory').doc(expiryCheck.expiredRecordId), {
            status: 'expired',
          });
        }
        return {
          expiredNow: true,
          shouldRevoke: expiryCheck.shouldRevokeRefreshTokens,
          profile: { ...profile, ...expiryCheck.updatedUserFields },
        };
      }

      // 2. Activate / Switch Plan
      if (params.action === 'activatePlan') {
        const planId = body.planId as SubscriptionPlanId;
        const activeRec =
          latestRecord && (latestRecord.status === 'active' || latestRecord.status === 'scheduled_cancel')
            ? latestRecord
            : null;
        const transition = buildPlanActivationTransition({
          userProfile: profile,
          planId,
          now,
          activeHistoryRecord: activeRec,
          newRecordId: db.collection('users').doc().id,
        });

        if (transition.supersededPreviousRecordId) {
          tx.update(userRef.collection('planHistory').doc(transition.supersededPreviousRecordId), {
            status: 'superseded',
            cancellationDate: nowIso,
            cancellationReason: `Switched immediately to ${SUBSCRIPTION_PLANS[planId].name}`,
          });
        }
        tx.set(
          userRef.collection('planHistory').doc(transition.newHistoryRecord.id),
          transition.newHistoryRecord
        );
        tx.update(userRef, transition.updatedUserFields);

        return {
          expiredNow: false,
          shouldRevoke: false,
          activatedRecord: transition.newHistoryRecord,
          profile: { ...profile, ...transition.updatedUserFields },
        };
      }

      // 3. Cancel Plan (immediate or at_expiry)
      if (params.action === 'cancelPlan') {
        const mode = body.mode === 'immediate' ? 'immediate' : 'at_expiry';
        const reason = typeof body.reason === 'string' ? body.reason : undefined;
        const activeRec =
          latestRecord && (latestRecord.status === 'active' || latestRecord.status === 'scheduled_cancel')
            ? latestRecord
            : null;
        const cancelTx = buildCancellationTransition({
          userProfile: profile,
          mode,
          reason,
          now,
          activeHistoryRecord: activeRec,
        });

        tx.update(userRef, cancelTx.updatedUserFields);
        if (cancelTx.recordIdToUpdate) {
          tx.update(userRef.collection('planHistory').doc(cancelTx.recordIdToUpdate), cancelTx.updatedHistoryPatch);
        }

        return {
          expiredNow: false,
          shouldRevoke: false,
          profile: { ...profile, ...cancelTx.updatedUserFields },
        };
      }

      return {
        expiredNow: false,
        shouldRevoke: false,
        profile,
      };
    });

    if (result.shouldRevoke) {
      await auth.revokeRefreshTokens(uid);
      return {
        status: 200,
        body: {
          sessionExpired: true,
          message: 'Your 1-month subscription plan has expired. Please sign in again to continue using Free Features or choose a new plan.',
          profile: result.profile,
        },
      };
    }

    return { status: 200, body: { ok: true, ...result } };
  }

  if (params.action === 'deleteAccount') {
    // Delete subcollections planHistory & usage, then user doc, then Firebase Auth user
    const historyDocs = await userRef.collection('planHistory').listDocuments();
    for (const d of historyDocs) await d.delete();
    const usageDocs = await userRef.collection('usage').listDocuments();
    for (const d of usageDocs) await d.delete();
    await userRef.delete();
    await auth.revokeRefreshTokens(uid);
    await auth.deleteUser(uid);
    return { status: 200, body: { ok: true, deleted: true } };
  }

  // Server-enforced Admin Endpoints
  if (params.action === 'adminListUsers') {
    if (!isAdmin) {
      return { status: 403, body: { error: 'Administrator privileges required.' } };
    }
    const snap = await db.collection('users').orderBy('updated_at', 'desc').limit(100).get();
    const users = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
    return { status: 200, body: { ok: true, users } };
  }

  if (params.action === 'adminGetUserDetail') {
    if (!isAdmin) {
      return { status: 403, body: { error: 'Administrator privileges required.' } };
    }
    const targetUid = String(body.targetUid || '');
    if (!targetUid) return { status: 400, body: { error: 'targetUid required' } };
    const uRef = db.collection('users').doc(targetUid);
    const [uDoc, hSnap] = await Promise.all([
      uRef.get(),
      uRef.collection('planHistory').orderBy('monthNumber', 'desc').get(),
    ]);
    return {
      status: 200,
      body: {
        ok: true,
        profile: uDoc.exists ? uDoc.data() : null,
        planHistory: hSnap.docs.map((d: any) => ({ id: d.id, ...d.data() })),
      },
    };
  }

  if (params.action === 'adminUpdatePlanConfig') {
    if (!isAdmin) {
      return { status: 403, body: { error: 'Administrator privileges required.' } };
    }
    const planId = body.planId as SubscriptionPlanId;
    if (!SUBSCRIPTION_PLANS[planId]) {
      return { status: 400, body: { error: 'Invalid planId' } };
    }
    await db.collection('subscriptionPlans').doc(planId).set(
      {
        id: planId,
        name: SUBSCRIPTION_PLANS[planId].name,
        monthlyDisplayPrice: SUBSCRIPTION_PLANS[planId].monthlyPriceInr,
        description: typeof body.description === 'string' ? body.description.slice(0, 300) : SUBSCRIPTION_PLANS[planId].tagline,
        featureIds: Array.isArray(body.featureIds) ? body.featureIds : SUBSCRIPTION_PLANS[planId].featureIds,
        active: body.active !== false,
        version: FieldValue.increment(1),
        updatedAt: nowIso,
        updatedBy: uid,
      },
      { merge: true }
    );
    return { status: 200, body: { ok: true } };
  }

  return { status: 400, body: { error: `Unknown action "${params.action}"` } };
}

/**
 * Scheduled batch expiry worker (for Firebase Cloud Scheduler / Cron):
 * Marks overdue active plans expired and revokes refresh tokens across all devices.
 */
export async function sweepExpiredSubscriptions(): Promise<{ expiredCount: number }> {
  const { auth, db } = await getAdminSdks();
  const now = new Date();
  const nowIso = now.toISOString();

  const activeSnap = await db
    .collection('users')
    .where('currentPlanStatus', '==', 'active')
    .where('currentPlanExpiresAt', '<=', nowIso)
    .get();

  let expiredCount = 0;
  for (const userDoc of activeSnap.docs) {
    const profile = userDoc.data() as UserProfile;
    const hSnap = await userDoc.ref.collection('planHistory').orderBy('monthNumber', 'desc').limit(1).get();
    const latestRecord = hSnap.docs[0]
      ? ({ id: hSnap.docs[0].id, ...hSnap.docs[0].data() } as PlanHistoryRecord)
      : null;
    const check = evaluatePlanExpiryTransition({
      userProfile: profile,
      now,
      activeHistoryRecord: latestRecord,
    });
    if (check.expiredNow) {
      await userDoc.ref.update(check.updatedUserFields);
      if (check.expiredRecordId) {
        await userDoc.ref.collection('planHistory').doc(check.expiredRecordId).update({
          status: 'expired',
        });
      }
      if (check.shouldRevokeRefreshTokens) {
        await auth.revokeRefreshTokens(userDoc.id);
      }
      expiredCount++;
    }
  }
  return { expiredCount };
}
