import { describe, it, expect } from 'vitest';
import {
  FREE_FEATURE_IDS,
  SUBSCRIPTION_PLANS,
  addOneCalendarMonth,
  canAccessPlatformFeature,
  doesToolMatchSubscriptionFilter,
  getRequiredPlanForTool,
  getToolPlanDisplayMeta,
  isFreeFeature,
} from '../data/subscriptionPlans';
import { PLATFORM_TOOLS } from '../data/platformTools';
import {
  buildCancellationTransition,
  buildPlanActivationTransition,
  evaluatePlanExpiryTransition,
} from '../../server/subscriptionEngine';
import { createDemoSamplePdfFile } from '../utils/samplePdfGenerator';
import { convertPdfToWord } from '../services/conversion/documentConverter';
import {
  applyIdentityToProfile,
  computePlanActivationState,
  computePlanCancellationState,
  mergeFirebaseAuthAndRemoteProfile,
} from '../services/profile';
import type { UserProfile } from '../types/auth';

const baseVerifiedProfile: UserProfile = {
  id: 'uid_test_1',
  uid: 'uid_test_1',
  email: 'creator@example.com',
  googleEmail: 'creator@example.com',
  google_name: 'Creator User',
  display_name: 'Karthick Test',
  realName: 'Karthick Test',
  phoneNumber: '+919876543210',
  phoneVerified: false,
  profileCompleted: true,
  onboarding_completed: true,
  created_at: '2026-01-10T10:00:00.000Z',
  updated_at: '2026-01-10T10:00:00.000Z',
  currentPlanId: null,
  currentPlanName: 'Free Forever',
  currentPlanPrice: 0,
  currentPlanStatus: 'none',
  currentPlanStartedAt: null,
  currentPlanExpiresAt: null,
  currentPlanMonthNumber: 0,
  totalPlanSelections: 0,
  totalAccountMonths: 0,
};

describe('Subscription Plans (Free Forever ₹0 / Plus / Premium / Pro) & Authenticated-Only Access', () => {
  it('defines Free Forever (₹0, 10 tools) without QR Code Generator', () => {
    expect(PLATFORM_TOOLS.some(t => t.id === 'qr-code-generator')).toBe(false);
    expect(FREE_FEATURE_IDS).toHaveLength(10);
    expect(SUBSCRIPTION_PLANS.free.monthlyPriceInr).toBe(0);
    expect(SUBSCRIPTION_PLANS.free.featureIds).toHaveLength(10);

    for (const id of FREE_FEATURE_IDS) {
      expect(PLATFORM_TOOLS.some(t => t.id === id)).toBe(true);
      expect(isFreeFeature(id)).toBe(true);
      expect(getRequiredPlanForTool(id)).toBe('free');
    }
  });

  it('unlocks Free Forever tools & demo for guests without login, while keeping Plus/Premium/Pro tools gated until sign-in and active plan', () => {
    // Guests can use all 10 Free Forever tools without logging in
    expect(
      canAccessPlatformFeature({
        toolId: 'docx-to-rtf',
        isAuthenticated: false,
        planId: null,
        status: 'none',
      })
    ).toBe(true);
    expect(
      canAccessPlatformFeature({
        toolId: 'image-compressor',
        isAuthenticated: false,
        planId: null,
        status: 'none',
      })
    ).toBe(true);

    // Guests are strictly blocked from Plus / Premium / Pro tools
    expect(
      canAccessPlatformFeature({
        toolId: 'video-converter',
        isAuthenticated: false,
        planId: null,
        status: 'none',
      })
    ).toBe(false);
    expect(
      canAccessPlatformFeature({
        toolId: 'pdf-to-word',
        isAuthenticated: false,
        planId: null,
        status: 'none',
      })
    ).toBe(false);

    expect(
      canAccessPlatformFeature({
        toolId: 'docx-to-rtf',
        isAuthenticated: true,
        planId: 'free',
        status: 'active',
      })
    ).toBe(true);

    // Free Forever contains Merge PDF, Split PDF & Image Compressor + 7 utility converters;
    // Subtitle Converter (srt-to-vtt) is excluded from Free Forever (included in Zailo Premium);
    // Core heavy tools (pdf-to-word, compress-pdf, word-to-pdf, etc.) live in Zailo Pro.
    expect(isFreeFeature('merge-pdf')).toBe(true);
    expect(isFreeFeature('split-pdf')).toBe(true);
    expect(isFreeFeature('image-compressor')).toBe(true);
    expect(isFreeFeature('srt-to-vtt')).toBe(false);
    expect(getRequiredPlanForTool('srt-to-vtt')).toBe('professional');
    const proMovedTools = [
      'pdf-to-word',
      'compress-pdf',
      'word-to-pdf',
      'jpg-to-pdf',
      'image-resizer',
      'image-converter',
      'audio-converter',
    ];
    for (const id of proMovedTools) {
      expect(isFreeFeature(id)).toBe(false);
      expect(getRequiredPlanForTool(id)).toBe('full_access');
      expect(
        canAccessPlatformFeature({
          toolId: id,
          isAuthenticated: true,
          planId: 'free',
          status: 'active',
        })
      ).toBe(false);
      expect(
        canAccessPlatformFeature({
          toolId: id,
          isAuthenticated: true,
          planId: 'full_access',
          status: 'active',
          expiresAt: '2099-01-01T00:00:00.000Z',
        })
      ).toBe(true);
    }
  });

  it('maps Free Forever (10, ₹0), Zailo Plus (33, ₹299), Zailo Premium (65, ₹599), and Zailo Pro (88, ₹999) covering 100% of tools', () => {
    expect(SUBSCRIPTION_PLANS.free.monthlyPriceInr).toBe(0);
    expect(SUBSCRIPTION_PLANS.starter.monthlyPriceInr).toBe(299);
    expect(SUBSCRIPTION_PLANS.professional.monthlyPriceInr).toBe(599);
    expect(SUBSCRIPTION_PLANS.full_access.monthlyPriceInr).toBe(999);
    expect(SUBSCRIPTION_PLANS.starter.featureIds).toHaveLength(33);
    expect(SUBSCRIPTION_PLANS.professional.featureIds).toHaveLength(65);
    expect(SUBSCRIPTION_PLANS.full_access.featureIds).toHaveLength(PLATFORM_TOOLS.length);

    for (const id of FREE_FEATURE_IDS) {
      expect(SUBSCRIPTION_PLANS.starter.featureIds).toContain(id);
      expect(SUBSCRIPTION_PLANS.professional.featureIds).toContain(id);
      expect(SUBSCRIPTION_PLANS.full_access.featureIds).toContain(id);
    }

    for (const tool of PLATFORM_TOOLS) {
      expect(SUBSCRIPTION_PLANS.full_access.featureIds).toContain(tool.id);
    }
  });

  it('computes calendar month expiry cleanly including Jan 31 end-of-month clamping and never expires Free Forever', () => {
    expect(addOneCalendarMonth(new Date('2026-01-10T09:30:00.000Z')).toISOString()).toBe('2026-02-10T09:30:00.000Z');
    expect(addOneCalendarMonth(new Date('2026-01-31T08:00:00.000Z')).toISOString()).toBe('2026-02-28T08:00:00.000Z');
    expect(addOneCalendarMonth(new Date('2028-01-31T08:00:00.000Z')).toISOString()).toBe('2028-02-29T08:00:00.000Z');

    const freeAct = buildPlanActivationTransition({
      userProfile: baseVerifiedProfile,
      planId: 'free',
      now: new Date('2026-01-10T10:00:00.000Z'),
      newRecordId: 'rec_free_1',
    });
    expect(freeAct.newHistoryRecord.monthlyDisplayPrice).toBe(0);
    const freeProfile: UserProfile = { ...baseVerifiedProfile, ...freeAct.updatedUserFields };
    const freeExpCheck = evaluatePlanExpiryTransition({
      userProfile: freeProfile,
      now: new Date('2035-01-01T00:00:00.000Z'),
      activeHistoryRecord: freeAct.newHistoryRecord,
    });
    expect(freeExpCheck.expiredNow).toBe(false);
  });

  it('activates Plus -> switches to Premium -> expires cleanly while keeping Free tools unlocked for authenticated users', () => {
    const t0 = new Date('2026-01-10T10:00:00.000Z');
    const act1 = buildPlanActivationTransition({
      userProfile: baseVerifiedProfile,
      planId: 'starter',
      now: t0,
      newRecordId: 'rec_1',
    });
    expect(act1.newHistoryRecord.amountCollected).toBe(0);
    expect(act1.newHistoryRecord.monthNumber).toBe(1);

    const profileMonth1: UserProfile = { ...baseVerifiedProfile, ...act1.updatedUserFields };
    const tSwitch = new Date('2026-01-20T10:00:00.000Z');
    const act2 = buildPlanActivationTransition({
      userProfile: profileMonth1,
      planId: 'professional',
      now: tSwitch,
      activeHistoryRecord: act1.newHistoryRecord,
      newRecordId: 'rec_2',
    });
    expect(act2.supersededPreviousRecordId).toBe('rec_1');
    expect(act2.newHistoryRecord.monthlyDisplayPrice).toBe(599);

    const profileMonth2: UserProfile = { ...profileMonth1, ...act2.updatedUserFields };
    expect(
      canAccessPlatformFeature({
        toolId: 'video-converter',
        isAuthenticated: true,
        planId: profileMonth2.currentPlanId,
        status: profileMonth2.currentPlanStatus,
        expiresAt: profileMonth2.currentPlanExpiresAt,
        nowMs: new Date('2026-02-01T10:00:00.000Z').getTime(),
      })
    ).toBe(true);

    const tExpired = new Date('2026-02-20T10:00:01.000Z');
    const expCheck = evaluatePlanExpiryTransition({
      userProfile: profileMonth2,
      now: tExpired,
      activeHistoryRecord: act2.newHistoryRecord,
    });
    expect(expCheck.expiredNow).toBe(true);
    expect(expCheck.shouldRevokeRefreshTokens).toBe(true);

    expect(
      canAccessPlatformFeature({
        toolId: 'video-converter',
        isAuthenticated: true,
        planId: 'professional',
        status: 'expired',
        expiresAt: act2.newHistoryRecord.expiryDate,
        nowMs: tExpired.getTime(),
      })
    ).toBe(false);
    expect(
      canAccessPlatformFeature({
        toolId: 'docx-to-rtf',
        isAuthenticated: true,
        planId: 'professional',
        status: 'expired',
        expiresAt: act2.newHistoryRecord.expiryDate,
        nowMs: tExpired.getTime(),
      })
    ).toBe(true);
  });

  it('supports immediate and scheduled cancellation', () => {
    const act = buildPlanActivationTransition({
      userProfile: baseVerifiedProfile,
      planId: 'full_access',
      now: new Date('2026-04-01T10:00:00.000Z'),
      newRecordId: 'rec_c1',
    });
    const activeProfile: UserProfile = { ...baseVerifiedProfile, ...act.updatedUserFields };

    const sched = buildCancellationTransition({
      userProfile: activeProfile,
      mode: 'at_expiry',
      reason: 'Finish this month only',
      now: new Date('2026-04-10T10:00:00.000Z'),
      activeHistoryRecord: act.newHistoryRecord,
    });
    expect(sched.updatedUserFields.cancellationMode).toBe('at_expiry');
    expect(sched.updatedHistoryPatch.status).toBe('scheduled_cancel');

    const imm = buildCancellationTransition({
      userProfile: activeProfile,
      mode: 'immediate',
      now: new Date('2026-04-12T10:00:00.000Z'),
      activeHistoryRecord: act.newHistoryRecord,
    });
    expect(imm.updatedUserFields.currentPlanStatus).toBe('cancelled');
    expect(imm.updatedHistoryPatch.status).toBe('cancelled');
  });

  it('converts built-in demo PDF to valid DOCX and computes Firebase plan activation cleanly', async () => {
    const samplePdf = await createDemoSamplePdfFile();
    expect(samplePdf.size).toBeGreaterThan(500);
    const docxRes = await convertPdfToWord(samplePdf);
    const docxHead = new Uint8Array(await docxRes.primaryBlob.slice(0, 2).arrayBuffer());
    expect(Array.from(docxHead)).toEqual([0x50, 0x4b]);

    const fbUser = {
      uid: 'uid_firebase_only_test',
      email: 'firebase-test@example.com',
      displayName: 'Firebase Test',
    } as any;

    const { profile: initial } = mergeFirebaseAuthAndRemoteProfile(fbUser, null);
    const completed = applyIdentityToProfile(initial, {
      realName: 'Karthick Firebase',
      phoneNumber: '+919876543210',
    });
    const actFree = computePlanActivationState(completed, [], 'free');
    expect(actFree.profile.currentPlanId).toBe('free');
    expect(actFree.profile.currentPlanPrice).toBe(0);
    expect(actFree.profile.currentPlanStatus).toBe('active');

    const actPro = computePlanActivationState(actFree.profile, actFree.history, 'full_access');
    expect(actPro.profile.currentPlanId).toBe('full_access');
    expect(actPro.history).toHaveLength(2);
    expect(actPro.history[1].status).toBe('superseded');

    const cancelled = computePlanCancellationState(actPro.profile, actPro.history, 'immediate', 'Done');
    expect(cancelled.profile.currentPlanStatus).toBe('cancelled');
    expect(localStorage.getItem('zailograph_profile_uid_firebase_only_test')).toBeNull();
  });

  it('provides accurate plan badge labels (Free/Plus/Premium/Pro) and filters tools by subscription plan', () => {
    expect(getToolPlanDisplayMeta('merge-pdf').shortName).toBe('Free');
    expect(getToolPlanDisplayMeta('image-compressor').shortName).toBe('Free');
    expect(getToolPlanDisplayMeta('docx-to-rtf').shortName).toBe('Free');
    expect(getToolPlanDisplayMeta('jpg-to-pdf').shortName).toBe('Pro');
    expect(getToolPlanDisplayMeta('pdf-to-word').includedInLabel).toBe('Included in Pro');
    expect(getToolPlanDisplayMeta('flatten-pdf').includedInLabel).toBe('Included in Plus');
    expect(getToolPlanDisplayMeta('video-converter').includedInLabel).toBe('Included in Premium');
    expect(getToolPlanDisplayMeta('pdf-editor').includedInLabel).toBe('Included in Pro');

    expect(PLATFORM_TOOLS.filter(t => doesToolMatchSubscriptionFilter(t.id, 'free'))).toHaveLength(10);
    expect(PLATFORM_TOOLS.filter(t => doesToolMatchSubscriptionFilter(t.id, 'starter'))).toHaveLength(33);
    expect(PLATFORM_TOOLS.filter(t => doesToolMatchSubscriptionFilter(t.id, 'professional'))).toHaveLength(65);
    expect(PLATFORM_TOOLS.filter(t => doesToolMatchSubscriptionFilter(t.id, 'full_access'))).toHaveLength(PLATFORM_TOOLS.length);
  });
});
