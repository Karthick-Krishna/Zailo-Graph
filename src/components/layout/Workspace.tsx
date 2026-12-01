import React, { useState, Suspense } from 'react';
import { useSession } from '../../context/SessionContext';
import { useAuth } from '../../context/AuthContext';
import { UTILITIES } from '../../types/utility';
import { LandingWorkspace } from './LandingWorkspace';
import { ComparisonSlider } from '../common/ComparisonSlider';
import { GatedFeatureCard } from '../auth/GatedFeatureCard';
import { ControlRack } from './ControlRack';
import { BatchDrawer } from './BatchDrawer';
import { ToolSidebar } from './ToolSidebar';
import { resolvePlatformTool } from '../../data/platformTools';
import { Sliders, Download, Layers, X } from 'lucide-react';

// Part 9: Lazy-load heavy engines only when active (keeps homepage lightweight)
const DocumentConversionPanel = React.lazy(() =>
  import('../converter/DocumentConversionPanel').then(m => ({ default: m.DocumentConversionPanel }))
);
const UniversalToolWorkspace = React.lazy(() =>
  import('../studio/UniversalToolWorkspace').then(m => ({ default: m.UniversalToolWorkspace }))
);
const PlatformDirectoryView = React.lazy(() =>
  import('../studio/PlatformDirectoryView').then(m => ({ default: m.PlatformDirectoryView }))
);
const AboutView = React.lazy(() =>
  import('../studio/AboutView').then(m => ({ default: m.AboutView }))
);

const LazyFallback = (
  <div className="w-full py-12 flex items-center justify-center text-xs font-mono text-neutral-500">
    Loading studio module...
  </div>
);

export const Workspace: React.FC = () => {
  const {
    images,
    activeImage,
    activeUtilityId,
    activePlatformToolId,
    activeCategoryView,
    isDirectoryOpen,
    isAboutOpen,
    setIsDirectoryOpen,
    setIsAboutOpen,
    selectPlatformTool,
    selectPlatformCategory,
    goHome,
    downloadImage,
    toastMessage,
    dismissToast,
    isMobileToolsOpen,
    setIsMobileToolsOpen,
  } = useSession();

  const { isUtilityUnlocked } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showMobileControls, setShowMobileControls] = useState(false);
  const [showMobileBatch, setShowMobileBatch] = useState(false);

  const activeUtility = UTILITIES.find(u => u.id === activeUtilityId) || UTILITIES[0];
  const resolvedPlatform = activePlatformToolId ? resolvePlatformTool(activePlatformToolId) : { tool: undefined, preset: undefined };
  const activePlatformTool = resolvedPlatform.tool || null;
  const platformToolPreset = resolvedPlatform.preset;
  const isUnlocked = isUtilityUnlocked(activeUtilityId);

  const inOverlayView = Boolean(
    isAboutOpen ||
      isDirectoryOpen ||
      activeCategoryView ||
      activePlatformTool ||
      activeUtilityId === 'document-converter'
  );

  return (
    <div className="flex-1 w-full max-w-full flex flex-col h-[calc(100dvh-56px)] overflow-x-hidden overflow-y-hidden bg-transparent">
      {toastMessage && (
        <div className="bg-neutral-900 text-white text-xs py-2 px-6 flex items-center justify-between z-30 border-b border-neutral-800 shrink-0">
          <span className="font-medium flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            {toastMessage}
          </span>
          <button onClick={dismissToast} className="text-neutral-400 hover:text-white font-bold ml-4 cursor-pointer text-sm">
            &times;
          </button>
        </div>
      )}

      <div className="flex-1 w-full max-w-full flex overflow-x-hidden overflow-y-hidden">
        {images.length > 0 && activeImage && !inOverlayView && (
          <ToolSidebar
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
          />
        )}

        <main
          className={`flex-1 w-full max-w-full flex flex-col items-center justify-center overflow-x-hidden bg-transparent relative z-10 p-1.5 sm:p-4 ${
            images.length > 0 && !inOverlayView ? 'pb-20 sm:pb-4' : ''
          }`}
        >
          {isAboutOpen ? (
            <div className="w-full h-full flex-1 overflow-y-auto">
              <Suspense fallback={LazyFallback}>
                <AboutView
                  onBack={goHome}
                  onSelectCategory={(c) => selectPlatformCategory(c)}
                  onSelectTool={(t) => selectPlatformTool(t)}
                />
              </Suspense>
            </div>
          ) : isDirectoryOpen || activeCategoryView ? (
            <div className="w-full h-full flex-1 overflow-y-auto pt-2 pb-20 sm:py-2 px-1 sm:px-4">
              <Suspense fallback={LazyFallback}>
                <PlatformDirectoryView
                  key={activeCategoryView || 'all'}
                  initialCategory={activeCategoryView}
                  onSelectTool={(t) => selectPlatformTool(t)}
                  onSelectCategory={(c) => selectPlatformCategory(c)}
                  onClose={goHome}
                />
              </Suspense>
            </div>
          ) : activePlatformTool ? (
            <div className="w-full h-full flex-1 overflow-y-auto pt-2 pb-20 sm:py-2 px-1 sm:px-4">
              <Suspense fallback={LazyFallback}>
                <UniversalToolWorkspace
                  tool={activePlatformTool}
                  preset={platformToolPreset}
                  onSelectTool={(id) => selectPlatformTool(id)}
                  onBackToStudio={() => {
                    selectPlatformTool(null);
                    setIsDirectoryOpen(true);
                  }}
                />
              </Suspense>
            </div>
          ) : activeUtilityId === 'document-converter' ? (
            <div className="w-full h-full flex-1 overflow-y-auto pt-3 pb-20 sm:py-6 px-2 sm:px-6 flex flex-col items-center justify-start">
              <div className="w-full max-w-5xl">
                {!isUnlocked ? (
                  <GatedFeatureCard utility={activeUtility} />
                ) : (
                  <Suspense fallback={LazyFallback}>
                    <DocumentConversionPanel />
                  </Suspense>
                )}
              </div>
            </div>
          ) : images.length === 0 || !activeImage ? (
            <LandingWorkspace />
          ) : !isUnlocked ? (
            <div className="flex-1 flex items-center justify-center p-4 sm:p-6 w-full">
              <GatedFeatureCard utility={activeUtility} />
            </div>
          ) : (
            <div className="flex-1 w-full h-full flex flex-col items-center justify-center min-h-0">
              <div className="w-full max-w-4xl px-2 mb-2 flex items-center justify-between shrink-0">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/95 dark:bg-neutral-900/95 border border-blue-400 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse shrink-0"></span>
                  <span className="text-[11px] font-mono text-neutral-500 uppercase font-bold">Active Tool:</span>
                  <span className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">{activeUtility.name}</span>
                </div>
                <button
                  onClick={() => setIsMobileToolsOpen(true)}
                  className="md:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>Studios</span>
                </button>
              </div>

              <div className="flex-1 w-full h-full flex items-center justify-center min-h-0">
                <ComparisonSlider
                  originalUrl={activeImage.url}
                  processedUrl={activeImage.processedUrl}
                  originalSize={activeImage.size}
                  processedSize={activeImage.processedSize}
                  originalWidth={activeImage.width}
                  originalHeight={activeImage.height}
                  processedWidth={activeImage.processedWidth}
                  processedHeight={activeImage.processedHeight}
                  imageName={activeImage.name}
                  activeUtilityId={activeUtilityId}
                />
              </div>
            </div>
          )}
        </main>

        {images.length > 0 && activeImage && isUnlocked && !inOverlayView && <ControlRack />}
      </div>

      {/* Mobile Floating Dock (Image Canvas Mode Only) */}
      {images.length > 0 && activeImage && !inOverlayView && (
        <div
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 px-2 py-2 flex items-center justify-around gap-1.5 shadow-lg"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={() => setIsMobileToolsOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 rounded-xl text-neutral-700 dark:text-neutral-200 min-h-[44px] flex-1 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-blue-600" />
            <span className="text-[10px] font-semibold">Studios</span>
          </button>

          {isUnlocked && (
            <button
              onClick={() => setShowMobileControls(true)}
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 min-h-[44px] flex-1 cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-blue-600" />
              <span className="text-[10px] font-bold">Settings</span>
            </button>
          )}

          {images.length > 1 && (
            <button
              onClick={() => setShowMobileBatch(true)}
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 rounded-xl text-neutral-700 dark:text-neutral-200 min-h-[44px] flex-1 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span className="text-[10px] font-semibold">Batch ({images.length})</span>
            </button>
          )}

          <button
            onClick={() => downloadImage(activeImage.id)}
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 rounded-xl bg-blue-600 text-white min-h-[44px] flex-1 shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="text-[10px] font-bold">Download</span>
          </button>
        </div>
      )}

      {!inOverlayView && <BatchDrawer />}

      {/* Mobile Studios Drawer */}
      {isMobileToolsOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-start bg-black/50 backdrop-blur-xs" onClick={() => setIsMobileToolsOpen(false)}>
          <div className="w-[88%] max-w-sm h-full bg-white dark:bg-neutral-950 shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Zailo Graph Studios</span>
              </span>
              <button onClick={() => setIsMobileToolsOpen(false)} className="p-2 rounded-lg text-neutral-400 hover:text-neutral-800 cursor-pointer min-h-[40px] min-w-[40px]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <ToolSidebar isMobileDrawer={true} onCloseMobile={() => setIsMobileToolsOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Settings Drawer */}
      {showMobileControls && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-xs" onClick={() => setShowMobileControls(false)}>
          <ControlRack isMobileDrawer={true} onCloseMobile={() => setShowMobileControls(false)} />
        </div>
      )}

      {/* Mobile Batch Queue Drawer */}
      {showMobileBatch && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-xs" onClick={() => setShowMobileBatch(false)}>
          <BatchDrawer isMobileModal={true} onCloseMobile={() => setShowMobileBatch(false)} />
        </div>
      )}
    </div>
  );
};
