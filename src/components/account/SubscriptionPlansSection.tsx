import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  SUBSCRIPTION_PLAN_LIST,
  SubscriptionPlanId,
  getToolsForPlan,
} from '../../data/subscriptionPlans';
import { CheckCircle2, ChevronDown, ChevronRight, Sparkles, ShieldCheck, Layers } from 'lucide-react';
import { GoogleFreeLoginCallout, GoogleLogoSvg } from '../ui/DesignSystem';

interface SubscriptionPlansSectionProps {
  hideHeader?: boolean;
}

export const SubscriptionPlansSection: React.FC<SubscriptionPlansSectionProps> = ({
  hideHeader = false,
}) => {
  const { user, isAuthInitializing, pendingPlanId, startPlanSelection } = useAuth();
  const [expandedPlans, setExpandedPlans] = useState<Record<string, boolean>>({});

  const toggleExpand = (planId: SubscriptionPlanId) => {
    setExpandedPlans(prev => ({ ...prev, [planId]: !prev[planId] }));
  };

  return (
    <section
      id="pricing"
      aria-labelledby="subscription-plans-heading"
      className="relative z-10 w-full space-y-6 scroll-mt-16"
    >
      {!hideHeader && (
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Access Plans &middot; ₹0 Payable Now</span>
          </span>
          <h2
            id="subscription-plans-heading"
            className="text-xl sm:text-3xl font-bold text-neutral-900 font-display"
          >
            Choose Your Access Plan
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
            Choose the level of access that suits your work. No payment is collected during this plan selection process.
          </p>
          <GoogleFreeLoginCallout variant="banner" className="text-left mt-3" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
        {SUBSCRIPTION_PLAN_LIST.map(plan => {
          const allPlanTools = getToolsForPlan(plan.id);
          const isExpanded = Boolean(expandedPlans[plan.id]);
          const isCurrentActive =
            user?.currentPlanStatus === 'active' && user?.currentPlanId === plan.id;
          const isFullAccess = plan.id === 'full_access';
          const isFree = plan.id === 'free';
          const isPremium = plan.id === 'professional';

          return (
            <article
              key={plan.id}
              className={`relative z-10 rounded-2xl sm:rounded-3xl border bg-white p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 transition ${
                isFullAccess
                  ? 'border-blue-600 shadow-xl shadow-blue-900/5 ring-2 ring-blue-500/15'
                  : isFree
                  ? 'border-emerald-300 shadow-sm hover:shadow-md'
                  : isPremium
                  ? 'border-neutral-300 shadow-sm hover:shadow-md'
                  : 'border-neutral-200 shadow-sm hover:shadow-md'
              }`}
            >
              <div className="space-y-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="text-lg sm:text-xl font-bold text-neutral-900 font-display">
                      {plan.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                      <Layers className="w-3 h-3 text-blue-600" />
                      <span>{allPlanTools.length} tools included</span>
                    </span>
                  </div>
                  {isCurrentActive ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold shrink-0">
                      Active
                    </span>
                  ) : plan.badge ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-bold shrink-0">
                      {plan.badge}
                    </span>
                  ) : isPremium ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 text-[11px] font-semibold shrink-0">
                      Popular
                    </span>
                  ) : null}
                </div>

                <div className="pb-3 border-b border-neutral-100">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-4xl font-extrabold text-neutral-900 font-mono tracking-tight">
                      &#8377;{plan.monthlyPriceInr}
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-neutral-500">
                      {isFree ? '/ forever' : '/ month'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-emerald-700 mt-1.5">
                    {plan.noPaymentNote}
                  </p>
                </div>

                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed min-h-[2.75rem]">
                  {plan.tagline}
                </p>

                <ul className="space-y-2.5 flex-1">
                  {plan.highlights.map(h => (
                    <li key={h} className="flex items-start gap-2 text-xs text-neutral-700 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                {/* Expandable Full Feature List */}
                <div className="pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => toggleExpand(plan.id)}
                    aria-expanded={isExpanded}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer py-1"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>See all included features ({allPlanTools.length})</span>
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 max-h-52 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1.5">
                      {allPlanTools.map(tool => (
                        <div key={tool.id} className="text-[11px] text-neutral-700 flex items-center justify-between gap-2">
                          <span className="truncate font-medium">{tool.name}</span>
                          <span className="text-[10px] font-mono text-neutral-500 shrink-0">
                            {tool.outputLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-neutral-100">
                {!user && !isAuthInitializing && (
                  <button
                    type="button"
                    onClick={() => startPlanSelection(plan.id)}
                    className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-sky-50 hover:from-blue-100/80 hover:to-sky-100/80 text-blue-950 border border-blue-200 ring-1 ring-blue-200/70 shadow-xs text-left transition cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-5 h-5 rounded-full bg-white border border-blue-200 flex items-center justify-center shrink-0">
                        <GoogleLogoSvg className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[11px] sm:text-xs font-extrabold text-blue-950 leading-snug">
                        Login with Google to continue for free
                      </span>
                    </div>
                    <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                      ₹0 now
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => startPlanSelection(plan.id)}
                  className={`w-full py-3 px-4 rounded-xl text-sm font-semibold cursor-pointer min-h-[44px] transition ${
                    isCurrentActive
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : isFullAccess
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-white'
                  }`}
                >
                  {isCurrentActive
                    ? `Current Active Plan (${plan.name})`
                    : user && pendingPlanId === plan.id
                    ? `Continue to Confirm ${plan.name}`
                    : plan.ctaLabel}
                </button>
                <p className="text-[11px] text-center text-neutral-500">
                  {isFree
                    ? 'Forever free plan · Sign in with Google required'
                    : '1-month access selection · No usage quotas'}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-600 text-center">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          Displayed prices (₹0 Free Forever, ₹299, ₹599, ₹999) represent access tiers for selection only. No card, UPI, or bank details are collected now.
        </span>
      </div>
    </section>
  );
};
