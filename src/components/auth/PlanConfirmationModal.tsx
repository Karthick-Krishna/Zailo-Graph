import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { SUBSCRIPTION_PLANS, addOneCalendarMonth } from '../../data/subscriptionPlans';
import { CheckCircle2, ShieldCheck, AlertCircle, X, Loader2, ArrowLeft } from 'lucide-react';

export const PlanConfirmationModal: React.FC = () => {
  const {
    user,
    isPlanConfirmOpen,
    pendingPlanId,
    confirmSelectedPlan,
    closePlanConfirmModal,
  } = useAuth();

  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isPlanConfirmOpen || !pendingPlanId || !user) return null;

  const plan = SUBSCRIPTION_PLANS[pendingPlanId];
  const now = new Date();
  const previewExpiry = addOneCalendarMonth(now);
  const nextMonthNum = (user.totalAccountMonths || 0) + 1;
  const isSwitching = user.currentPlanStatus === 'active' && Boolean(user.currentPlanId);

  const handleConfirm = async () => {
    setIsConfirming(true);
    setErrorMsg(null);
    try {
      const res = await confirmSelectedPlan();
      if (!res.success) {
        setErrorMsg(res.error || 'Could not confirm plan selection.');
      }
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-plan-title"
      onClick={closePlanConfirmModal}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden my-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/70">
          <h2 id="confirm-plan-title" className="text-base sm:text-lg font-bold text-neutral-900">
            Your Selected Plan
          </h2>
          <button
            type="button"
            onClick={closePlanConfirmModal}
            aria-label="Go back"
            className="p-2 rounded-xl text-neutral-400 hover:text-neutral-800 hover:bg-neutral-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-bold text-neutral-900">{plan.name}</span>
              <span className="text-base font-extrabold text-blue-700 font-mono">
                {plan.priceLabel}
              </span>
            </div>
            <div className="text-sm font-bold text-emerald-700">
              Amount payable now: ₹0
            </div>
            <p className="text-xs text-neutral-700 leading-relaxed">
              No payment is collected. This is a plan selection and access registration process.
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-2 text-xs text-neutral-700">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Account Holder:</span>
              <strong className="text-neutral-900">{user.realName || user.name}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Mobile Phone:</span>
              <strong className="text-neutral-900 font-mono">{user.phoneNumber}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Account Month Number:</span>
              <strong className="text-neutral-900">Month {nextMonthNum}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Validity Duration:</span>
              <strong className="text-neutral-900">
                {pendingPlanId === 'free'
                  ? 'Free Forever (No Expiry)'
                  : `${now.toLocaleDateString()} → ${previewExpiry.toLocaleDateString()} (1 Month)`}
              </strong>
            </div>
          </div>

          {isSwitching && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              You currently have <strong>{user.currentPlanName}</strong> active. Confirming now switches immediately to <strong>{plan.name}</strong> and closes your previous record cleanly inside Plan History.
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-2">
            <button
              type="button"
              disabled={isConfirming}
              onClick={handleConfirm}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 min-h-[46px]"
            >
              {isConfirming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Selection to Firebase...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Plan</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isConfirming}
              onClick={closePlanConfirmModal}
              className="w-full py-2.5 px-4 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-neutral-700 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Go Back</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>No card, UPI, or bank details requested</span>
          </div>
        </div>
      </div>
    </div>
  );
};
