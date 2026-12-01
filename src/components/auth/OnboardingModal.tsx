import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { sanitizeDisplayName } from '../../services/profile';
import { COUNTRY_CODES, normalizePhoneE164 } from '../../services/subscriptionService';
import { SUBSCRIPTION_PLANS } from '../../data/subscriptionPlans';
import {
  User as UserIcon,
  ShieldCheck,
  Phone,
  ArrowRight,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';

export const OnboardingModal: React.FC = () => {
  const {
    isOnboardingOpen,
    user,
    pendingPlanId,
    saveRealNameAndPhone,
    logout,
  } = useAuth();

  const [realName, setRealName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [localPhone, setLocalPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user && isOnboardingOpen) {
      setRealName(user.realName || user.google_name || '');
      if (user.phoneNumber) {
        const matched = COUNTRY_CODES.find(c => user.phoneNumber!.startsWith(c.code));
        if (matched) {
          setCountryCode(matched.code);
          setLocalPhone(user.phoneNumber.slice(matched.code.length));
        } else {
          setLocalPhone(user.phoneNumber.replace(/^\+/, ''));
        }
      } else {
        setLocalPhone('');
      }
      setErrorMsg(null);
    }
  }, [user, isOnboardingOpen]);

  if (!isOnboardingOpen || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const nameCheck = sanitizeDisplayName(realName);
    if (!nameCheck.isValid) {
      setErrorMsg(nameCheck.error || 'Please enter your full real name.');
      return;
    }

    const phoneCheck = normalizePhoneE164(countryCode, localPhone);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error || 'Please enter a valid mobile number.');
      return;
    }

    setIsSaving(true);
    try {
      await saveRealNameAndPhone({
        realName: nameCheck.sanitized,
        e164Phone: phoneCheck.e164,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save your profile details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-neutral-200 overflow-hidden my-auto">
        <div className="h-1.5 w-full bg-blue-600" />

        <div className="p-5 sm:p-7 space-y-5">
          {/* Header */}
          <div className="space-y-1.5 text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Profile Details Required</span>
            </span>
            <h2 id="onboarding-title" className="text-xl sm:text-2xl font-bold text-neutral-900 font-display">
              Complete Your Zailo Graph Profile
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              Signed in as <strong className="text-neutral-900">{user.email}</strong>
            </p>
          </div>

          {/* Mandatory Notice */}
          {pendingPlanId && SUBSCRIPTION_PLANS[pendingPlanId] && (
            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs text-blue-950">
              <div className="flex items-center gap-2 font-semibold">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  Continuing to: <strong>{SUBSCRIPTION_PLANS[pendingPlanId].name}</strong> ({SUBSCRIPTION_PLANS[pendingPlanId].priceLabel})
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] shrink-0">
                ₹0 now
              </span>
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-xs text-amber-950 leading-relaxed">
            Please enter your real name and an active phone number that belongs to you. Your phone number is required for account-related communication.
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Real Name */}
            <div className="space-y-1.5">
              <label htmlFor="onboarding-real-name" className="text-xs font-bold text-neutral-700 flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-blue-600" />
                <span>Full Real Name *</span>
              </label>
              <input
                id="onboarding-real-name"
                type="text"
                required
                value={realName}
                onChange={e => setRealName(e.target.value)}
                placeholder="Enter your full real name"
                maxLength={50}
                disabled={isSaving}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 text-sm text-neutral-900 outline-none min-h-[44px]"
              />
            </div>

            {/* Mobile Phone Number */}
            <div className="space-y-1.5">
              <label htmlFor="onboarding-phone" className="text-xs font-bold text-neutral-700 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-blue-600" />
                <span>Mobile Phone Number *</span>
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={e => setCountryCode(e.target.value)}
                  disabled={isSaving}
                  className="px-2.5 py-2.5 rounded-xl border border-neutral-300 bg-neutral-50 text-xs sm:text-sm font-medium text-neutral-900 min-h-[44px] max-w-[140px]"
                >
                  {COUNTRY_CODES.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  id="onboarding-phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={localPhone}
                  onChange={e => setLocalPhone(e.target.value)}
                  placeholder={countryCode === '+91' ? '9876543210' : 'Mobile number'}
                  disabled={isSaving}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 text-sm font-mono text-neutral-900 outline-none min-h-[44px]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving || !realName.trim() || !localPhone.trim()}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 min-h-[46px]"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <span>
                    {pendingPlanId && SUBSCRIPTION_PLANS[pendingPlanId]
                      ? `Save & Continue to ${SUBSCRIPTION_PLANS[pendingPlanId].name}`
                      : 'Save & Continue'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Privacy Notice & Sign Out */}
          <div className="pt-3 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-neutral-500">
            <span>
              Your phone number is stored securely in Firebase and is never shown publicly.
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="text-neutral-600 hover:text-neutral-900 font-semibold underline shrink-0 text-left sm:text-right cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
