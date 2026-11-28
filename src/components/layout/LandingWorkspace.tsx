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
  } = useSession();

  const { isUtilityUnlocked } = useAuth();
  const [isDragOver, setIsDragOver] = useState(false);
  const [showBase64Modal, setShowBase64Modal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const activeUtility = UTILITIES.find(u => u.id === activeUtilityId) || UTILITIES[0];
  const isUnlocked = isUtilityUnlocked(activeUtility.id);
  const ActiveIcon = ICON_MAP[activeUtility.icon] || Sparkles;
  const isDefaultLanding = activeUtilityId === 'workflow-recipes';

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
                  onClick={() => setActiveUtilityId('workflow-recipes')}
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
            {/* 3.2 HERO SECTION */}
            <section className="w-full max-w-3xl text-center space-y-4 sm:space-y-6 pt-2">
              <h1 className="text-[28px] min-[360px]:text-[32px] sm:text-5xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight leading-[1.15] font-display">
                Everything You Need to Work With Files.
              </h1>

              <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto leading-relaxed">
                Convert, organize, optimize and manage your PDFs, documents, images, videos and files with simple online tools.
              </p>

              {/* Prominent Universal Search */}
              <div className="pt-2">
                <UniversalSearchBar onSelectTool={(t) => selectPlatformTool(t)} />
              </div>

              {/* Quick Suggestions Under Search */}
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm pt-1">
                <span className="text-neutral-500 dark:text-neutral-400">Popular:</span>
                {POPULAR_PLATFORM_TOOLS.slice(0, 4).map(t => (
                  <a
                    key={t.id}
                    href={t.url}
                    onClick={(e) => {
                      e.preventDefault();
                      selectPlatformTool(t);
                    }}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-blue-500 text-neutral-700 dark:text-neutral-300 font-medium transition min-h-[36px] inline-flex items-center"
                  >
                    {t.name}
                  </a>
                ))}
              </div>
            </section>

            {/* HOW IT WORKS: 3 EASY STEPS */}
            <section aria-label="How Zailo Graph works" className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { step: '1', title: 'Choose Any Tool', desc: 'Pick a category below or search what you need.' },
                { step: '2', title: 'Drop Your File', desc: 'Nothing is uploaded — files stay private on your device.' },
                { step: '3', title: 'Download Result', desc: 'Click once and save your converted or edited file.' },
              ].map(item => (
                <div
                  key={item.step}
                  className="flex items-start gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
                >
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{item.title}</h2>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </section>

            {/* 3.3 POPULAR TOOLS GRID */}
            <section aria-labelledby="popular-heading" className="w-full space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 id="popular-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                  Popular Tools
                </h2>
                <a
                  href="/tools"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsDirectoryOpen(true);
                    try { window.history.pushState(null, '', '/tools'); } catch {}
                  }}
                  className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 min-h-[40px]"
                >
                  <span>View All {PLATFORM_TOOLS.length} Tools</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {POPULAR_PLATFORM_TOOLS.map(tool => {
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
                        <span>Use Tool</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>

            {/* 3.4 ALL TOOLS CATEGORY DIRECTORY */}
            <section aria-labelledby="explorer-heading" className="w-full space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="space-y-1">
                  <h2 id="explorer-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                    All Tools by Category
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    Click any category to expand organized tool folders.
                  </p>
                </div>
              </div>

              <CategoryFolderExplorer
                onSelectTool={(tool) => selectPlatformTool(tool)}
                onSelectCategoryPage={(catId) => selectPlatformCategory(catId)}
              />
            </section>

            {/* SIMPLE EVERYDAY TRUST SECTION */}
            <section aria-labelledby="why-heading" className="w-full bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 space-y-6">
              <h2 id="why-heading" className="text-lg sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                Simple, Private, and Built for Everyone
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {[
                  {
                    icon: ShieldCheck,
                    title: 'Private on Your Device',
                    desc: 'Your files run right in your browser without waiting for slow server uploads or remote storage.',
                  },
                  {
                    icon: Smartphone,
                    title: 'Works on Phone & Computer',
                    desc: 'Use the exact same clean steps on iPhone, Android, iPad, laptop, or desktop.',
                  },
                  {
                    icon: FolderOpen,
                    title: 'Organized Tool Folders',
                    desc: 'Find every PDF, document, image, video, and audio tool neatly grouped by task.',
                  },
                  {
                    icon: FileCode2,
                    title: 'Everyday File Formats',
                    desc: 'Handle PDF, Word DOCX, Excel, PowerPoint, JPG, PNG, WebP, MP4, MP3, and ZIP files cleanly.',
                  },
                  {
                    icon: Layers,
                    title: 'Multiple Files at Once',
                    desc: 'Combine multiple PDFs, convert bulk photos, or bundle files into one download.',
                  },
                  {
                    icon: CheckCircle2,
                    title: 'Zero Learning Curve',
                    desc: 'Pick your file, adjust optional settings if needed, press one clear button, and download.',
                  },
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/70 dark:border-neutral-800 space-y-2">
                      <div className="flex items-center gap-2.5 font-semibold text-sm sm:text-base text-neutral-900 dark:text-neutral-100">
                        <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </PageContainer>

      {/* Footer */}
      <Footer
        onSelectTool={(t) => selectPlatformTool(t)}
        onSelectCategory={(c) => selectPlatformCategory(c)}
        onOpenAbout={() => setIsAboutOpen(true)}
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
            if (activeUtilityId === 'base64-to-image') setActiveUtilityId('workflow-recipes');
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
                  if (activeUtilityId === 'base64-to-image') setActiveUtilityId('workflow-recipes');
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
