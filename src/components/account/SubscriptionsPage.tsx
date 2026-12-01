import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSession } from '../../context/SessionContext';
import { SUBSCRIPTION_PLAN_LIST, SUBSCRIPTION_PLANS, getToolsForPlan } from '../../data/subscriptionPlans';
import { BreadcrumbNav, GoogleFreeLoginCallout, PageContainer } from '../ui/DesignSystem';
import { SubscriptionPlansSection } from './SubscriptionPlansSection';
import { Footer } from '../layout/Footer';
import { CheckCircle2, ArrowRight, Sparkles, UserCheck } from 'lucide-react';

interface SubscriptionsPageProps {
  onBackHome: () => void;
  onExploreFreeTools: () => void;
}

export const SubscriptionsPage: React.FC<SubscriptionsPageProps> = ({
  onBackHome,
  onExploreFreeTools,
}) => {
  const { user, pendingPlanId, startPlanSelection } = useAuth();
  const { setActiveView, selectPlatformTool, selectPlatformCategory, openHelpGuide, setIsAboutOpen, setIsDirectoryOpen } = useSession();

  return (
    <div className="relative z-10 w-full">
      <PageContainer maxWidth="xl" className="py-2 sm:py-6 pb-20 sm:pb-12 space-y-8 animate-in fade-in duration-150">
        <BreadcrumbNav
          items={[
            { label: 'Home', onClick: onBackHome },
            { label: 'Subscriptions' },
          ]}
          rightBadge={
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 inline-block">
              ₹0 Payable Now &middot; No Payment Collected
            </span>
          }
        />

        {/* Single unified Hero Header */}
        <section className="rounded-3xl bg-white border border-neutral-200 shadow-xs p-6 sm:p-8 text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Access Plans &middot; ₹0 Payable Now</span>
          </span>
          <h1
            id="subscription-plans-heading"
            className="text-2xl sm:text-4xl font-bold text-neutral-900 font-display tracking-tight"
          >
            Zailo Graph Subscriptions
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-2xl mx-auto">
            Compare <strong className="text-emerald-700">Free Forever (₹0)</strong>,{' '}
            <strong className="text-neutral-900">Zailo Plus (₹299/mo)</strong>,{' '}
            <strong className="text-neutral-900">Zailo Premium (₹599/mo)</strong>, and{' '}
            <strong className="text-neutral-900">Zailo Pro (₹999/mo)</strong>. Login with Google and enter your name and mobile number to unlock tools cleanly with ₹0 collected now.
          </p>

          <GoogleFreeLoginCallout variant="banner" className="text-left mt-3" />

          {user && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-800 font-medium">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Signed in as <strong>{user.realName || user.email}</strong>
                  {user.currentPlanStatus === 'active' && user.currentPlanName
                    ? ` · Active: ${user.currentPlanName}`
                    : pendingPlanId && SUBSCRIPTION_PLANS[pendingPlanId]
                    ? ` · Selected: ${SUBSCRIPTION_PLANS[pendingPlanId].name} (Complete confirmation)`
                    : ' · Free Plan'}
                </span>
              </span>
              {pendingPlanId && SUBSCRIPTION_PLANS[pendingPlanId] && user.currentPlanId !== pendingPlanId && (
                <button
                  type="button"
                  onClick={() => startPlanSelection(pendingPlanId)}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer shadow-xs"
                >
                  Continue to Confirm {SUBSCRIPTION_PLANS[pendingPlanId].name}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveView('profile');
                  try { window.history.pushState(null, '', '/profile'); } catch {}
                }}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-semibold cursor-pointer"
              >
                View Profile &amp; Plan History
              </button>
            </div>
          )}
        </section>

        {/* Plan Cards */}
        <SubscriptionPlansSection hideHeader />

        {/* Quick Plan Comparison Summary */}
        <section className="rounded-3xl bg-white border border-neutral-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-neutral-900 font-display">
              Plan Comparison Overview
            </h2>
            <span className="text-xs font-medium text-neutral-500">
              Instant local browser processing &middot; Cancel anytime
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[560px]">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                  <th className="py-3 px-4 font-semibold">Feature Tier</th>
                  {SUBSCRIPTION_PLAN_LIST.map(plan => (
                    <th key={plan.id} className="py-3 px-4 font-bold text-neutral-900">
                      {plan.name}{' '}
                      <span className="font-mono text-xs text-blue-700 font-semibold">
                        ({plan.monthlyPriceInr === 0 ? '₹0' : `₹${plan.monthlyPriceInr}/mo`})
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-neutral-700">
                <tr>
                  <td className="py-3 px-4 font-medium text-neutral-900">Included Tools</td>
                  {SUBSCRIPTION_PLAN_LIST.map(plan => (
                    <td key={plan.id} className="py-3 px-4 font-mono font-semibold text-neutral-900">
                      {getToolsForPlan(plan.id).length} tools
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-neutral-900">10 Free Forever Features</td>
                  {SUBSCRIPTION_PLAN_LIST.map(plan => (
                    <td key={plan.id} className="py-3 px-4 text-emerald-700 font-semibold">
                      Included
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-neutral-900">Studios &amp; Editors</td>
                  <td className="py-3 px-4 text-neutral-600">10 Basic Starter Utilities</td>
                  <td className="py-3 px-4 text-neutral-600">Text, Crop &amp; Slide Tools</td>
                  <td className="py-3 px-4 text-neutral-700">Organizer, Video &amp; Audio</td>
                  <td className="py-3 px-4 text-blue-700 font-semibold">All 88 Tools, PDF↔Word, Compress &amp; OCR</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-neutral-900">Amount Payable Now</td>
                  {SUBSCRIPTION_PLAN_LIST.map(plan => (
                    <td key={plan.id} className="py-3 px-4 font-mono font-bold text-emerald-700">
                      {plan.monthlyPriceInr === 0 ? '₹0 (Free forever)' : '₹0 (No payment collected)'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Free tier banner */}
        <div className="p-5 sm:p-6 rounded-3xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-neutral-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Start free forever at ₹0</span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed">
              Sign in with Google and select Free Forever (₹0) to use 10 tools including 2 everyday favorites (Merge PDF &amp; Image Compressor) plus 8 utility converters (DOCX to RTF, RTF to PDF, XLSX to XLS, CSV to XLS, Excel ↔ ODS, Image to Base64 &amp; SRT ↔ VTT). Upgrade to Zailo Pro for PDF to Word, Split/Compress PDF, Images to PDF, Resizer &amp; EXIF Studios.
            </p>
          </div>
          <button
            type="button"
            onClick={onExploreFreeTools}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 min-h-[42px]"
          >
            <span>Try 10 Free Features</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </PageContainer>

      <Footer
        onSelectTool={(t) => {
          setActiveView('studio');
          selectPlatformTool(t);
        }}
        onSelectCategory={(c) => {
          setActiveView('studio');
          selectPlatformCategory(c);
        }}
        onOpenAbout={() => {
          setActiveView('studio');
          setIsAboutOpen(true);
        }}
        onOpenHelp={(tab) => openHelpGuide(undefined, tab)}
        onExploreFeatures={() => {
          setActiveView('studio');
          setIsDirectoryOpen(true);
          try { window.history.pushState(null, '', '/tools'); } catch {}
        }}
      />
    </div>
  );
};
