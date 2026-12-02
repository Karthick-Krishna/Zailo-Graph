import React, { useRef, useState } from 'react';
import { useSession } from '../../context/SessionContext';
import { useAuth } from '../../context/AuthContext';
import { UTILITIES } from '../../types/utility';
import { PLATFORM_CATEGORIES, PLATFORM_TOOLS, getPlatformToolsByCategory } from '../../data/platformTools';
import { getFreeToolsList, SubscriptionFilterOption } from '../../data/subscriptionPlans';
import { UniversalSearchBar } from '../studio/UniversalSearchBar';
import { CategoryFolderExplorer } from '../studio/CategoryFolderExplorer';
import { HomeImageCompressor } from '../studio/HomeImageCompressor';
import { SubscriptionPlansSection } from '../account/SubscriptionPlansSection';
import { Base64Controls } from '../utilities/Base64Controls';
import { GatedFeatureCard } from '../auth/GatedFeatureCard';
import { ICON_MAP } from './ToolSidebar';
import { ToolCategoryIcon, PageContainer, SubscriptionFilterBar, FeaturePlanBadge, GoogleFreeLoginCallout } from '../ui/DesignSystem';
import { Footer } from './Footer';
import {
  UploadCloud,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Layers,
  Camera,
  X,
  Smartphone,
  CheckCircle2,
  FolderOpen,
  FileCode2,
  HelpCircle,
  Ban,
  Edit3,
  Repeat,
  Lock,
  SlidersHorizontal,
  Wand2,
  FolderKanban,
  MousePointerClick,
  Download,
} from 'lucide-react';

const DocumentConversionPanel = React.lazy(() =>
  import('../converter/DocumentConversionPanel').then(m => ({ default: m.DocumentConversionPanel }))
);

export const LandingWorkspace: React.FC = () => {
  const {
    addImages,
    activeUtilityId,
    setActiveUtilityId,
    selectPlatformTool,
    selectPlatformCategory,
    setIsDirectoryOpen,
    setIsAboutOpen,
    savedSessionCount,
    restoreSavedSession,
    clearSavedSession,
    setIsMobileToolsOpen,
    openHelpGuide,
    isHomeLanding,
    goHome,
  } = useSession();

  const { user, isAuthInitializing, isUtilityUnlocked, startPlanSelection } = useAuth();
  const [isDragOver, setIsDragOver] = useState(false);
  const [showBase64Modal, setShowBase64Modal] = useState(false);
  const [subscriptionFilter, setSubscriptionFilter] = useState<SubscriptionFilterOption>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const activeUtility = UTILITIES.find(u => u.id === activeUtilityId) || UTILITIES[0];
  const isUnlocked = isUtilityUnlocked(activeUtility.id);
  const ActiveIcon = ICON_MAP[activeUtility.icon] || Sparkles;
  const isDefaultLanding = isHomeLanding;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files?.length > 0) {
      await addImages(Array.from(e.dataTransfer.files));
    }
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      await addImages(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  return (
    <div className="w-full max-w-full flex-1 overflow-x-hidden overflow-y-auto pt-4 pb-20 sm:py-10 flex flex-col items-center">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif,.cr2,.cr3,.nef,.arw,.dng,.svg"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      <PageContainer maxWidth="xl" className="space-y-6 sm:space-y-12 flex flex-col items-center">
        {/* Session Recovery Banner */}
        {savedSessionCount > 0 && (
          <div className="w-full max-w-2xl p-4 rounded-2xl bg-neutral-900 border border-blue-500/40 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <Layers className="w-5 h-5 text-blue-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold">
                  Restore your previous images ({savedSessionCount} {savedSessionCount === 1 ? 'file' : 'files'})
                </p>
                <p className="text-xs text-neutral-400">Saved privately on your browser.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearSavedSession}
                className="text-xs text-neutral-400 hover:text-white px-3 py-2 cursor-pointer min-h-[40px]"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={restoreSavedSession}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer min-h-[40px]"
              >
                Restore Files
              </button>
            </div>
          </div>
        )}

        {/* Active Image Tool Selection Mode */}
        {!isUnlocked && !isDefaultLanding ? (
          <div className="w-full max-w-xl mx-auto">
            <GatedFeatureCard utility={activeUtility} />
          </div>
        ) : activeUtilityId === 'document-converter' ? (
          <div className="w-full max-w-5xl">
            <React.Suspense fallback={<div className="p-8 text-center text-sm text-neutral-500">Loading Document Tools...</div>}>
              <DocumentConversionPanel />
            </React.Suspense>
          </div>
        ) : !isDefaultLanding ? (
          <section className="w-full max-w-3xl space-y-6">
            <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-blue-500 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={goHome}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileToolsOpen(true)}
                  className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer min-h-[44px]"
                >
                  <Layers className="w-4 h-4" />
                  <span>Switch Tool</span>
                </button>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <ActiveIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                    {activeUtility.name}
                  </h1>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                    {activeUtility.description}
                  </p>
                </div>
              </div>
            </div>

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center cursor-pointer transition bg-white dark:bg-neutral-900 ${isDragOver ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30' : 'border-neutral-300 dark:border-neutral-700 hover:border-blue-500'
                }`}
            >
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <UploadCloud className="w-7 h-7" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100">
                Choose your files
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 mb-5">
                Drag and drop your image here, or browse your device.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3" onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm min-h-[44px] cursor-pointer"
                >
                  Browse Files
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-4 py-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-medium text-sm min-h-[44px] flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-blue-600" />
                  <span>Take Photo</span>
                </button>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-4">
                Supports: {activeUtility.inputFormats.slice(0, 6).join(', ')} &bull; Stays private on your device
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* SECTION 1: EXPLORE ALL FEATURES HEADER & SEARCH, FREE IMAGE COMPRESSOR, AND CATEGORY FILTER */}
            <section id="explore-features" aria-labelledby="explorer-heading" className="w-full space-y-5 pt-1 scroll-mt-16">
              <div className="text-center max-w-3xl mx-auto space-y-2.5 sm:space-y-3">
                <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 sm:py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] sm:text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Your All-in-One Digital Workspace &middot; 100% Ad-Free Experience</span>
                </div>
                <h1 id="explorer-heading" className="text-[24px] min-[360px]:text-[28px] sm:text-5xl font-bold text-neutral-900 tracking-tight leading-[1.14] font-display">
                  Explore All Features
                </h1>
                <p className="text-xs sm:text-base text-neutral-600 max-w-2xl mx-auto leading-relaxed">
                  Discover everything you can do with Zailo Graph. Find the right editor, converter, or utility for your task.
                </p>

                <div className="pt-0.5 sm:pt-1">
                  <UniversalSearchBar
                    onSelectTool={(t) => selectPlatformTool(t)}
                    placeholder='Search tools (e.g. "PDF to Word", "compress")...'
                  />
                </div>
              </div>

              <HomeImageCompressor onOpenFullStudio={() => selectPlatformTool('image-compressor')} />

              <GoogleFreeLoginCallout variant="banner" />

              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm text-neutral-600">
                    Expand any category folder below or filter features by subscription plan.
                  </p>
                  <a
                    href="/features"
                    onClick={(e) => {
                      e.preventDefault();
                      setIsDirectoryOpen(true);
                      try { window.history.pushState(null, '', '/features'); } catch { }
                    }}
                    className="px-4 py-2 rounded-xl bg-white border border-neutral-200 hover:border-blue-500 text-xs sm:text-sm font-semibold text-blue-600 inline-flex items-center gap-1.5 shrink-0 min-h-[40px]"
                  >
                    <span>View All Features ({PLATFORM_TOOLS.length})</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>

                <SubscriptionFilterBar value={subscriptionFilter} onChange={setSubscriptionFilter} />
              </div>

              <CategoryFolderExplorer
                defaultCollapsed={true}
                subscriptionFilter={subscriptionFilter}
                onSelectTool={(tool) => selectPlatformTool(tool)}
                onSelectCategoryPage={(catId) => selectPlatformCategory(catId)}
              />
            </section>

            {/* SECTION 3: ONE PLATFORM. MANY POSSIBILITIES. */}
            <section aria-labelledby="possibilities-heading" className="w-full space-y-4">
              <div className="text-center space-y-1">
                <h2 id="possibilities-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 font-display">
                  One Platform. Many Possibilities.
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600">
                  Edit, convert, organize, create, protect, and manage your everyday files without complicated software.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  {
                    icon: Edit3,
                    title: 'Edit',
                    desc: 'Modify documents, images, PDFs, videos, and audio clips directly in your browser.',
                  },
                  {
                    icon: Repeat,
                    title: 'Convert',
                    desc: 'Convert files between PDF, Word, Excel, PowerPoint, images, video, and audio formats.',
                  },
                  {
                    icon: FolderKanban,
                    title: 'Organize',
                    desc: 'Merge, split, rearrange PDF pages, compress files, and create or extract ZIP archives.',
                  },
                  {
                    icon: Wand2,
                    title: 'Create',
                    desc: 'Add text, images, handwritten signatures, page numbers, watermarks, and photo collages.',
                  },
                  {
                    icon: Lock,
                    title: 'Protect',
                    desc: 'Lock PDFs with passwords, redact sensitive details, blur photo regions, and erase GPS tags.',
                  },
                  {
                    icon: SlidersHorizontal,
                    title: 'Manage',
                    desc: 'Inspect file properties, photo/video/audio metadata tags, hashes, and JSON/CSV data.',
                  },
                ].map(card => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-neutral-900">
                        <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span>{card.title}</span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed">{card.desc}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SECTION 4: WHY ZAILO GRAPH? */}
            <section aria-labelledby="why-zailo-heading" className="w-full space-y-4">
              <div className="text-center space-y-1">
                <h2 id="why-zailo-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 font-display">
                  Why Zailo Graph?
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600">
                  Built for speed, clarity, and convenient browser workflows on both mobile and desktop.
                </p>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { icon: Layers, title: 'All-in-One Workspace', desc: `${PLATFORM_TOOLS.length}+ working tools across unified editors & converters.` },
                  { icon: Ban, title: 'Ad-Free Experience', desc: 'Zero banner ads, pop-ups, fake download buttons, or wait timers.' },
                  { icon: ShieldCheck, title: 'Easy-to-Use Editors', desc: 'Visual PDF, image, video, audio & metadata studios in your browser.' },
                  { icon: Smartphone, title: 'Mobile & Desktop', desc: 'Works cleanly from 320px smartphones up to widescreen displays.' },
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-3.5 sm:p-4 rounded-2xl bg-white border border-neutral-200 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-neutral-900">
                        <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-neutral-600 leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SECTION 5: TRY FREE FEATURES (EXACTLY 10 PERMANENT FREE FEATURES) */}
            <section
              id="free-features"
              aria-labelledby="free-features-heading"
              className="w-full rounded-3xl border border-emerald-200 bg-emerald-50/40 p-5 sm:p-7 space-y-5 scroll-mt-16"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Free Forever Plan (₹0) &middot; 10 Starter Utilities</span>
                  </span>
                  <h2 id="free-features-heading" className="text-xl sm:text-3xl font-bold text-neutral-900 font-display">
                    Try Free Features
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-700">
                    {user || isAuthInitializing
                      ? 'Your 10 Free Forever tools (₹0) are ready below — including Merge PDF, Split PDF & Image Compressor plus 7 utility converters.'
                      : 'Login with Google to continue for free and unlock the 10 Free Forever tools under the ₹0 plan (Merge PDF, Split PDF, Image Compressor & more).'}
                  </p>
                </div>
                <GoogleFreeLoginCallout variant="compact" className="sm:w-auto sm:max-w-sm shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {getFreeToolsList().map(tool => (
                  <a
                    key={tool.id}
                    href={tool.url}
                    onClick={(e) => {
                      e.preventDefault();
                      if (!isUtilityUnlocked(tool.id)) {
                        startPlanSelection('free');
                        return;
                      }
                      selectPlatformTool(tool);
                    }}
                    className="group p-4 rounded-2xl bg-white border border-emerald-200/80 hover:border-emerald-500 transition flex flex-col justify-between gap-3 shadow-2xs h-full"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                          <ToolCategoryIcon toolOrCat={tool} className="w-4 h-4" />
                        </span>
                        <FeaturePlanBadge toolId={tool.id} compact />
                      </div>
                      <h3 className="text-sm font-bold text-neutral-900 group-hover:text-emerald-700">
                        {tool.name}
                      </h3>
                      <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                        {tool.shortDesc}
                      </p>
                    </div>

                    <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 pt-1">
                      <span>Open Tool</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </a>
                ))}
              </div>
            </section>

            {/* SECTION 6: SUBSCRIPTION PLANS (₹299 / ₹599 / ₹999 — NO PAYMENT COLLECTED NOW) */}
            <SubscriptionPlansSection />

            {/* SECTION 7: HOW IT WORKS (5-STEP PLAN SELECTION + HELP CENTRE) */}
            <section id="how-it-works" aria-labelledby="how-heading" className="w-full space-y-4 scroll-mt-16">
              <div className="text-center space-y-1">
                <h2 id="how-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 font-display">
                  How It Works
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600">
                  Simple 5-step access setup. No payment is collected during the current plan-selection process.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  { step: '1', title: 'Choose your plan', desc: 'Pick Free Forever (₹0), Zailo Plus (₹299), Zailo Premium (₹599), or Zailo Pro (₹999).' },
                  { step: '2', title: 'Sign in using Google', desc: 'Authenticate once with your existing Google account for cross-device sync.' },
                  { step: '3', title: 'Enter name & number', desc: 'Provide your full real name and active mobile phone number.' },
                  { step: '4', title: 'Confirm plan selection', desc: 'Review your ₹0 payable now summary and confirm your access plan.' },
                  { step: '5', title: 'Continue using tools', desc: 'Enjoy unified studios and synced plan history across your devices.' },
                ].map(item => (
                  <div key={item.step} className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-2">
                    <span className="inline-block text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                      Step {item.step}
                    </span>
                    <h3 className="text-sm font-bold text-neutral-900">{item.title}</h3>
                    <p className="text-xs text-neutral-600 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="w-full bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-bold text-neutral-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Need Step-by-Step Instructions?</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600">
                    Read dedicated user guides, supported formats, FAQs, and troubleshooting for all {PLATFORM_TOOLS.length} tools in our Help Centre.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openHelpGuide()}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 min-h-[42px]"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Open Help &amp; User Guide</span>
                </button>
              </div>
            </section>

            {/* SECTION 8: CRAWLABLE COMPLETE INDEX OF ALL 88 SEPARATE FEATURE PAGES */}
            <section
              id="all-88-tools-index"
              aria-labelledby="all-tools-index-heading"
              className="w-full rounded-3xl bg-white border border-neutral-200 p-5 sm:p-7 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-4">
                <div>
                  <h2 id="all-tools-index-heading" className="text-lg sm:text-xl font-bold text-neutral-900 font-display">
                    Complete Index of All {PLATFORM_TOOLS.length} Feature Pages
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-600 mt-0.5">
                    Every Zailo Graph tool has its own dedicated page across {PLATFORM_CATEGORIES.length} studios.
                  </p>
                </div>
                <a
                  href="/tools"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsDirectoryOpen(true);
                    try { window.history.pushState(null, '', '/tools'); } catch { }
                  }}
                  className="text-xs sm:text-sm font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <span>Directory View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>

              <nav aria-label="Complete catalog of all 88 features" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {PLATFORM_CATEGORIES.map(cat => {
                  const catTools = getPlatformToolsByCategory(cat.id);
                  return (
                    <div key={cat.id} className="space-y-2 min-w-0">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900">
                        <a
                          href={cat.url}
                          onClick={(e) => {
                            e.preventDefault();
                            selectPlatformCategory(cat.id);
                          }}
                          className="hover:text-blue-600 transition"
                        >
                          {cat.label} ({catTools.length})
                        </a>
                      </h3>
                      <ul className="space-y-1 text-xs text-neutral-600">
                        {catTools.map(tool => (
                          <li key={tool.id} className="min-w-0">
                            <a
                              href={tool.url}
                              onClick={(e) => {
                                e.preventDefault();
                                selectPlatformTool(tool);
                              }}
                              className="block truncate hover:text-blue-600 hover:underline transition py-0.5"
                            >
                              {tool.name}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </nav>
            </section>
          </>
        )}
      </PageContainer>

      {/* SECTION I: WORKING FOOTER */}
      <Footer
        onSelectTool={(t) => selectPlatformTool(t)}
        onSelectCategory={(c) => selectPlatformCategory(c)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenHelp={(tab) => openHelpGuide(undefined, tab)}
        onExploreFeatures={() => {
          setIsDirectoryOpen(true);
          try { window.history.pushState(null, '', '/tools'); } catch { }
        }}
      />

      {/* Base64 to Image Modal */}
      {(showBase64Modal || activeUtilityId === 'base64-to-image') && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Base64 to Image Decoder"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => {
            setShowBase64Modal(false);
            if (activeUtilityId === 'base64-to-image') goHome();
          }}
        >
          <div
            className="relative w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">Base64 to Image</h3>
              <button
                type="button"
                onClick={() => {
                  setShowBase64Modal(false);
                  if (activeUtilityId === 'base64-to-image') goHome();
                }}
                aria-label="Close modal"
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <Base64Controls />
          </div>
        </div>
      )}
    </div>
  );
};
