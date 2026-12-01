import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSession } from '../../context/SessionContext';
import { UtilityDefinition } from '../../types/utility';
import { Sparkles, Shield, Lock, CheckCircle2, ArrowLeft } from 'lucide-react';

interface GatedFeatureCardProps {
  utility: UtilityDefinition;
}

import { SUBSCRIPTION_PLANS, getRequiredPlanForTool } from '../../data/subscriptionPlans';
import { GoogleLogoSvg } from '../ui/DesignSystem';

export const GatedFeatureCard: React.FC<GatedFeatureCardProps> = ({ utility }) => {
  const { startPlanSelection } = useAuth();
  const { setActiveUtilityId } = useSession();
  const requiredPlanId = getRequiredPlanForTool(utility.id);
  const requiredPlan = SUBSCRIPTION_PLANS[requiredPlanId];

  return (
    <div className="w-full max-w-xl mx-auto my-6 sm:my-10 p-6 sm:p-8 bg-white rounded-3xl border border-neutral-200 shadow-xl shadow-neutral-100/80 flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-200">
      {/* Back Button */}
      <div className="w-full flex items-center justify-start mb-4">
        <button
          onClick={() => setActiveUtilityId('compression')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 hover:text-neutral-950 text-xs font-semibold transition cursor-pointer active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-neutral-600" />
          <span>Back to Free Tools</span>
        </button>
      </div>
      {/* Badge */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold mb-5 shadow-2xs">
        <Lock className="w-3.5 h-3.5 text-blue-600" />
        <span>Included in Subscription Plans &middot; ₹0 Payable Now</span>
      </div>

      {/* Title & Description */}
      <h2 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight mb-2 font-display">
        {utility.name}
      </h2>
      <p className="text-xs sm:text-sm text-neutral-500 max-w-md mb-6 leading-relaxed">
        {utility.description}
      </p>

      {/* Visual Showcase Box */}
      <div className="w-full p-5 rounded-2xl bg-neutral-50 border border-neutral-200/70 mb-6 text-left">
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-3 font-display">
          Unlocked with your Free Zailo Graph Account:
        </h4>
        <div className="space-y-2.5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs text-neutral-700">
              <strong className="text-neutral-900">All 14 Pro Studio Tools:</strong> AI Super-Res, BG Removal, 1-Click Recipes, Watermarking, RAW Studio, Biometric Passports, and more.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs text-neutral-700">
              <strong className="text-neutral-900">Unconstrained 100 MB Limit:</strong> Process massive high-resolution photo batches with 50-image queues.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs text-neutral-700">
              <strong className="text-neutral-900">100% Privacy-First:</strong> All image pixels remain on your device in browser memory.
            </p>
          </div>
        </div>
      </div>

      {/* CTA Button with Peak Highlighted Google Branding */}
      <button
        onClick={() => startPlanSelection(requiredPlanId)}
        className="w-full max-w-md py-3.5 px-6 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-sm transition-all shadow-lg shadow-blue-600/20 ring-2 ring-blue-300/60 flex items-center justify-center gap-3 cursor-pointer"
      >
        <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
          <GoogleLogoSvg className="w-4 h-4" />
        </span>
        <span>Login with Google to continue for free &middot; {requiredPlan.name} ({requiredPlan.priceLabel})</span>
      </button>

      <p className="text-xs text-neutral-500 mt-3.5 flex items-center gap-1.5">
        <Shield className="w-3.5 h-3.5 text-emerald-600" />
        <span>Amount payable now: ₹0 &bull; No payment details collected</span>
      </p>
    </div>
  );
};

