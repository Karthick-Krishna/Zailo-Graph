import React, { useRef, useState } from 'react';
import { useSession } from '../../context/SessionContext';
import { useAuth } from '../../context/AuthContext';
import { UTILITIES } from '../../types/utility';
import { POPULAR_PLATFORM_TOOLS, PLATFORM_CATEGORIES, PLATFORM_TOOLS } from '../../data/platformTools';
import { UniversalSearchBar } from '../studio/UniversalSearchBar';
import { CategoryFolderExplorer } from '../studio/CategoryFolderExplorer';
import { Base64Controls } from '../utilities/Base64Controls';
import { GatedFeatureCard } from '../auth/GatedFeatureCard';
import { ICON_MAP } from './ToolSidebar';
import { ToolCategoryIcon, PageContainer } from '../ui/DesignSystem';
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

  const { isUtilityUnlocked } = useAuth();
  const [isDragOver, setIsDragOver] = useState(false);
  const [showBase64Modal, setShowBase64Modal] = useState(false);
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
    <div className="w-full max-w-full flex-1 overflow-x-hidden overflow-y-auto py-6 sm:py-10 flex flex-col items-center">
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

      <PageContainer maxWidth="xl" className="space-y-8 sm:space-y-12 flex flex-col items-center">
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
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center cursor-pointer transition bg-white dark:bg-neutral-900 ${
                isDragOver ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30' : 'border-neutral-300 dark:border-neutral-700 hover:border-blue-500'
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
            {/* SECTION B: COMPACT HIGH-IMPACT HERO INTRO */}
            <section className="w-full max-w-3xl text-center space-y-5 pt-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Your All-in-One Digital Workspace &middot; 100% Ad-Free Experience</span>
              </div>

              <h1 className="text-[28px] min-[360px]:text-[34px] sm:text-5xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight leading-[1.12] font-display">
                Everything You Need. One Powerful Platform.
              </h1>

              <div className="space-y-2 max-w-2xl mx-auto">
                <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Zailo Graph brings your essential file editing, document management, image, video, audio, conversion, and productivity tools together in one simple, easy-to-use workspace.
                </p>
                <p className="text-xs sm:text-sm font-medium text-neutral-500 dark:text-neutral-400">
                  Edit, convert, organize, and manage your files online &mdash; without needing complicated software.
                </p>
              </div>

              {/* Universal Search with Natural-Language Synonyms */}
              <div className="pt-1 space-y-2.5">
                <UniversalSearchBar
                  onSelectTool={(t) => selectPlatformTool(t)}
                  placeholder='Try "add text to PDF", "make image smaller", or "edit photo date"...'
                />
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-neutral-500">
                  <span>Popular searches:</span>
                  {[
                    { label: 'Add Text to PDF', id: 'add-text-to-pdf' },
                    { label: 'Merge PDF', id: 'merge-pdf' },
                    { label: 'Word to PDF', id: 'word-to-pdf' },
                    { label: 'Edit Photo Metadata', id: 'photo-metadata-editor' },
                  ].map(chip => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => selectPlatformTool(chip.id)}
                      className="px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-blue-50 text-neutral-700 hover:text-blue-700 border border-neutral-200/80 transition cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Primary & Secondary Hero Actions */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm pt-1">
                <a
                  href="#explore-features"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById('explore-features')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] shadow-xs transition"
                >
                  <span>Explore All Features</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </a>
                <a
                  href="#how-it-works"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-4 py-2.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-blue-500 text-neutral-800 dark:text-neutral-200 font-semibold transition min-h-[42px] inline-flex items-center gap-1.5"
                >
                  <span>How It Works</span>
                </a>
                <button
                  type="button"
                  onClick={() => openHelpGuide()}
                  className="px-4 py-2.5 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] transition"
                >
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>Help Centre</span>
                </button>
              </div>
            </section>

            {/* SECTION C: ONE PLATFORM. MANY POSSIBILITIES. */}
            <section aria-labelledby="possibilities-heading" className="w-full space-y-4">
              <div className="text-center space-y-1">
                <h2 id="possibilities-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 font-display">
                  One Platform. Many Possibilities.
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                  Every essential document, media, image, and metadata task in one clear place.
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
                    desc: 'Add text, images, handwritten signatures, page numbers, watermarks, and collages.',
                  },
                  {
                    icon: Lock,
                    title: 'Protect',
                    desc: 'Lock PDFs with passwords, redact sensitive details, blur photo info, and erase GPS tags.',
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
                      className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-neutral-900 dark:text-neutral-100">
                        <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span>{card.title}</span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SECTION D & E: WHY USE ZAILO GRAPH? */}
            <section aria-labelledby="why-zailo-heading" className="w-full space-y-4">
              <div className="text-center space-y-1">
                <h2 id="why-zailo-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 font-display">
                  Why Use Zailo Graph?
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                  A powerful all-in-one editing platform designed for clarity, speed, and privacy.
                </p>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { icon: Layers, title: 'All-in-One Workspace', desc: `${PLATFORM_TOOLS.length}+ file tools organized across 10 clean studios.` },
                  { icon: Ban, title: '100% Ad-Free App', desc: 'Zero banner ads, pop-ups, countdowns, or fake buttons.' },
                  { icon: ShieldCheck, title: 'Runs Privately on Device', desc: 'Browser WebAssembly processing with zero remote storage.' },
                  { icon: Smartphone, title: 'Mobile & Desktop Ready', desc: 'Built cleanly for smartphones, tablets, and desktops.' },
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-neutral-900 dark:text-neutral-100">
                        <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SECTION F: EXPLORE EVERYTHING YOU CAN DO (COLLAPSED EXPANDABLE ACCORDIONS) */}
            <section id="explore-features" aria-labelledby="explorer-heading" className="w-full space-y-4 scroll-mt-16">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="space-y-1">
                  <h2 id="explorer-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 font-display">
                    Explore Everything You Can Do
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    Choose a category to discover the tools and editors available in Zailo Graph.
                  </p>
                </div>
                <a
                  href="/tools"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsDirectoryOpen(true);
                    try { window.history.pushState(null, '', '/tools'); } catch {}
                  }}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-blue-500 text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 shrink-0 min-h-[40px]"
                >
                  <span>View All {PLATFORM_TOOLS.length} Features</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              <CategoryFolderExplorer
                defaultCollapsed={true}
                onSelectTool={(tool) => selectPlatformTool(tool)}
                onSelectCategoryPage={(catId) => selectPlatformCategory(catId)}
              />
            </section>

            {/* SECTION G: POPULAR TOOLS (CURATED WORKING SET) */}
            <section aria-labelledby="popular-heading" className="w-full space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 id="popular-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 font-display">
                    Popular Tools
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                    Jump straight into our most-used editors and converters.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {POPULAR_PLATFORM_TOOLS.slice(0, 6).map(tool => {
                  const cat = PLATFORM_CATEGORIES.find(c => c.id === tool.category);
                  return (
                    <a
                      key={tool.id}
                      href={tool.url}
                      onClick={(e) => {
                        e.preventDefault();
                        selectPlatformTool(tool);
                      }}
                      className="group p-4 sm:p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-blue-500 dark:hover:border-blue-500 transition flex flex-col justify-between gap-4 shadow-2xs h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <ToolCategoryIcon toolOrCat={tool} className="w-5 h-5" />
                          </span>
                          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 truncate">
                            {cat?.label}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {tool.name}
                          </h3>
                          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                            {tool.shortDesc}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1">
                        <span>Open Tool</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>

            {/* SECTION H: HOW IT WORKS (3-STEP VISUAL GUIDE + HELP CENTRE CTA) */}
            <section id="how-it-works" aria-labelledby="how-heading" className="w-full space-y-4 scroll-mt-16">
              <div className="text-center space-y-1">
                <h2 id="how-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 font-display">
                  How It Works
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                  Zero learning curve &mdash; three simple steps from upload to finished download.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    step: '1',
                    icon: MousePointerClick,
                    title: 'Choose a tool',
                    desc: 'Search in everyday English or expand any studio category above to pick what you need.',
                  },
                  {
                    step: '2',
                    icon: UploadCloud,
                    title: 'Choose your file',
                    desc: 'Select or drag and drop a supported file from your phone, tablet, or computer.',
                  },
                  {
                    step: '3',
                    icon: Download,
                    title: 'Complete your task',
                    desc: 'Edit, convert, or organize directly in your browser and download the finished result.',
                  },
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.step}
                      className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </span>
                        <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                          Step {item.step}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="w-full bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Need Step-by-Step Instructions?</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                    Read dedicated user guides, supported formats, FAQs, and troubleshooting for all {PLATFORM_TOOLS.length} tools in our Help Centre.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openHelpGuide()}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 min-h-[42px]"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Open Help &amp; User Guide</span>
                </button>
              </div>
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
          try { window.history.pushState(null, '', '/tools'); } catch {}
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
