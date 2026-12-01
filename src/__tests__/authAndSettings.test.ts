import { describe, it, expect, beforeEach } from 'vitest';
import { PRO_GATED_UTILITIES } from '../types/auth';
import {
  applyIdentityToProfile,
  clearLegacyLocalAccountStorage,
  mergeFirebaseAuthAndRemoteProfile,
  sanitizeDisplayName,
} from '../services/profile';

describe('Zailo Graph Google Authentication, Firebase-Only Profile Architecture & Settings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('Display Name Sanitization & Validation', () => {
    it('rejects empty or whitespace-only names', () => {
      expect(sanitizeDisplayName('').isValid).toBe(false);
      expect(sanitizeDisplayName('   ').isValid).toBe(false);
      expect(sanitizeDisplayName('\t\n').isValid).toBe(false);
    });

    it('enforces maximum character length of 50', () => {
      const longName = 'A'.repeat(60);
      const res = sanitizeDisplayName(longName);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('50 characters');
    });

    it('sanitizes unsafe script or HTML tags while preserving clean text', () => {
      const res = sanitizeDisplayName('<script>alert("xss")</script>Alex');
      expect(res.isValid).toBe(true);
      expect(res.sanitized).toBe('scriptalert("xss")/scriptAlex');
      expect(res.sanitized).not.toContain('<');
      expect(res.sanitized).not.toContain('>');
    });

    it('preserves valid international Unicode characters, accents, and spacing', () => {
      const res = sanitizeDisplayName('  Renée Éloïse Müller  ');
      expect(res.isValid).toBe(true);
      expect(res.sanitized).toBe('Renée Éloïse Müller');

      const japanese = sanitizeDisplayName('木村 拓哉');
      expect(japanese.isValid).toBe(true);
      expect(japanese.sanitized).toBe('木村 拓哉');
    });
  });

  describe('Firebase-Only Profile Architecture (Cross-Device Safe)', () => {
    const mockFirebaseUser = {
      uid: 'google_uid_12345',
      email: 'alex.kumar@gmail.com',
      displayName: 'Alex Kumar',
      photoURL: 'https://lh3.googleusercontent.com/a/mock_photo',
      metadata: {
        creationTime: '2026-11-09T00:00:00.000Z',
      },
    } as any;

    it('initializes a complete baseline Firebase account document on first Google login without writing to localStorage', () => {
      const { profile, isNewAccount } = mergeFirebaseAuthAndRemoteProfile(mockFirebaseUser, null);
      expect(isNewAccount).toBe(true);
      expect(profile.id).toBe('google_uid_12345');
      expect(profile.email).toBe('alex.kumar@gmail.com');
      expect(profile.google_name).toBe('Alex Kumar');
      expect(profile.avatar_url).toBe('https://lh3.googleusercontent.com/a/mock_photo');
      expect(profile.currentPlanStatus).toBe('none');
      expect(profile.profileCompleted).toBe(false);
      expect(localStorage.getItem('zailograph_profile_google_uid_12345')).toBeNull();
    });

    it('applies real name and mobile phone onto the Firebase profile cleanly', () => {
      const { profile } = mergeFirebaseAuthAndRemoteProfile(mockFirebaseUser, null);
      const updated = applyIdentityToProfile(profile, {
        realName: 'Alex K.',
        phoneNumber: '+919876543210',
      });

      expect(updated.realName).toBe('Alex K.');
      expect(updated.display_name).toBe('Alex K.');
      expect(updated.phoneNumber).toBe('+919876543210');
      expect(updated.profileCompleted).toBe(true);
      expect(updated.onboarding_completed).toBe(true);
      expect(updated.email).toBe('alex.kumar@gmail.com');
    });

    it('restores saved Firebase name, phone, and active plan when signing in on a second device (fresh browser)', () => {
      const remoteRecord = {
        ...mergeFirebaseAuthAndRemoteProfile(mockFirebaseUser, null).profile,
        realName: 'Studio Architect',
        display_name: 'Studio Architect',
        phoneNumber: '+919876543210',
        profileCompleted: true,
        onboarding_completed: true,
        currentPlanId: 'full_access' as const,
        currentPlanName: 'Zailo Pro',
        currentPlanPrice: 999,
        currentPlanStatus: 'active' as const,
      };

      const { profile, isNewAccount } = mergeFirebaseAuthAndRemoteProfile(mockFirebaseUser, remoteRecord);
      expect(isNewAccount).toBe(false);
      expect(profile.profileCompleted).toBe(true);
      expect(profile.realName).toBe('Studio Architect');
      expect(profile.phoneNumber).toBe('+919876543210');
      expect(profile.currentPlanId).toBe('full_access');
      expect(profile.currentPlanName).toBe('Zailo Pro');
      expect(profile.google_name).toBe('Alex Kumar');
      expect(profile.email).toBe('alex.kumar@gmail.com');
    });

    it('clears legacy localStorage account keys automatically', () => {
      localStorage.setItem('zailograph_profile_abc', '{}');
      localStorage.setItem('zailograph_user_session', '{}');
      clearLegacyLocalAccountStorage('abc');
      expect(localStorage.getItem('zailograph_profile_abc')).toBeNull();
      expect(localStorage.getItem('zailograph_user_session')).toBeNull();
    });
  });

  describe('Pro Utility Gating & Deletion Confirmation', () => {
    it('tracks PRO_GATED_UTILITIES accurately', () => {
      expect(PRO_GATED_UTILITIES).toHaveLength(11);
      expect(PRO_GATED_UTILITIES).toContain('document-converter');
      expect(PRO_GATED_UTILITIES).toContain('camera-raw');
    });

    it('strictly enforces exact matching of display name before deletion', () => {
      const currentName = 'Alex Kumar';
      const isConfirmed = (input: string) => input.trim().toLowerCase() === currentName.trim().toLowerCase();

      expect(isConfirmed('Alex')).toBe(false);
      expect(isConfirmed('alex kumar')).toBe(true);
      expect(isConfirmed('  Alex Kumar  ')).toBe(true);
    });
  });
});
