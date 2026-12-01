import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SessionProvider, useSession } from './context/SessionContext';
import { ThemeProvider } from './context/ThemeContext';
import { Header } from './components/layout/Header';
import { Workspace } from './components/layout/Workspace';
import { AuthModal } from './components/auth/AuthModal';
import { OnboardingModal } from './components/auth/OnboardingModal';
import { PlanConfirmationModal } from './components/auth/PlanConfirmationModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { ProfileDashboard } from './components/account/ProfileDashboard';
import { SubscriptionsPage } from './components/account/SubscriptionsPage';
import { ShortcutsModal } from './components/common/ShortcutsModal';
import { ToastNotification } from './components/common/ToastNotification';
import { ActiveAuroraBackground } from './components/common/ActiveAuroraBackground';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { FeedbackModal } from './components/feedback/FeedbackModal';
import { FloatingFeedbackTrigger } from './components/feedback/FloatingFeedbackTrigger';
import { FeedbackPage } from './components/feedback/FeedbackPage';
import { CommandPalette } from './components/common/CommandPalette';
import { UserGuideModal } from './components/studio/UserGuideModal';
import { GoogleFreeLoginCallout } from './components/ui/DesignSystem';
import { SUBSCRIPTION_PLANS } from './data/subscriptionPlans';

const AppContent: React.FC = () => {
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const {
    user,
    pendingPlanId,
    isOnboardingOpen,
    isPlanConfirmOpen,
    startPlanSelection,
    closeAuthModal,
    closeSettings,
    sessionExpiredBanner,
    clearSessionExpiredBanner,
    firebaseSyncError,
    clearFirebaseSyncError,
  } = useAuth();
  const { 
    images, 
    activeImage, 
    executeActiveUtility, 
    downloadImage, 
    clearWorkspace, 
    setActiveUtilityId,
    activeUtilityId,
    activePlatformToolId,
    isHelpOpen,
    helpToolId,
    helpTab,
    closeHelpGuide,
    undo,
    redo,
    canUndo,
    canRedo,
    activeView,
    setActiveView,
    isFeedbackModalOpen,
    setIsFeedbackModalOpen,
    selectPlatformTool,
  } = useSession();

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is currently typing inside an input or textarea
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      // Cmd/Ctrl + K: Open Command Palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }

      // '?' or 'Shift + /' toggles Shortcuts HUD
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        setIsShortcutsOpen(prev => !prev);
        return;
      }

      // 'Escape' closes any open modal (Auth, Settings, Shortcuts, Command Palette)
      if (e.key === 'Escape') {
        closeAuthModal();
        closeSettings();
        setIsShortcutsOpen(false);
        setIsCommandPaletteOpen(false);
        setIsFeedbackModalOpen(false);
        return;
      }

      // Cmd/Ctrl + Z: Undo
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) undo();
        return;
      }

      // Cmd/Ctrl + Y or Cmd/Ctrl + Shift + Z: Redo
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        if (canRedo) redo();
        return;
      }

      // Cmd/Ctrl + Enter: Execute active utility
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (activeImage) {
          executeActiveUtility({});
        }
        return;
      }

      // Cmd/Ctrl + D: Download current processed image
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (activeImage) {
          downloadImage(activeImage.id);
        }
        return;
      }

      // Cmd/Ctrl + Backspace / Delete: Clear workspace
      if ((e.metaKey || e.ctrlKey) && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault();
        if (images.length > 0) {
          clearWorkspace();
        }
        return;
      }

      // 1-6 quick switch between main tool groups when not modifier-held
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === '1') setActiveUtilityId('compression');
        else if (e.key === '2') setActiveUtilityId('batch-resize');
        else if (e.key === '3') setActiveUtilityId('heic-converter');
        else if (e.key === '4') setActiveUtilityId('avatar-crop');
        else if (e.key === '5') setActiveUtilityId('exif-viewer');
        else if (e.key === '6') setActiveUtilityId('camera-raw');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [images, activeImage, executeActiveUtility, downloadImage, clearWorkspace, setActiveUtilityId, undo, redo, canUndo, canRedo, closeAuthModal, closeSettings, setIsFeedbackModalOpen]);

  return (
    <div className="min-h-screen w-full max-w-full flex flex-col bg-[#F8FAFC] text-[#09090B] relative overflow-x-hidden">
      {/* Subtle Background Layer */}
      <ActiveAuroraBackground />

      <Header 
        onOpenShortcuts={() => setIsShortcutsOpen(true)} 
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />
      <GoogleFreeLoginCallout variant="strip" />
      {firebaseSyncError && (
        <div
          role="alert"
          className="relative z-20 w-full bg-red-50 border-b border-red-200 px-4 py-2.5 text-xs sm:text-sm text-red-900 flex items-center justify-between gap-3"
        >
          <span>{firebaseSyncError}</span>
          <button
            type="button"
            onClick={clearFirebaseSyncError}
            className="text-xs font-bold text-red-800 hover:underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {sessionExpiredBanner && (
        <div className="w-full bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs sm:text-sm text-amber-950 flex items-center justify-between gap-3">
          <span>{sessionExpiredBanner}</span>
          <button
            type="button"
            onClick={clearSessionExpiredBanner}
            className="text-xs font-bold text-amber-800 hover:underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {user &&
        pendingPlanId &&
        user.currentPlanId !== pendingPlanId &&
        !isOnboardingOpen &&
        !isPlanConfirmOpen &&
        SUBSCRIPTION_PLANS[pendingPlanId] && (
          <div className="relative z-20 w-full bg-blue-50 border-b border-blue-200 px-4 py-2 text-xs sm:text-sm text-blue-950 flex flex-wrap items-center justify-between gap-2">
            <span>
              Selected plan: <strong>{SUBSCRIPTION_PLANS[pendingPlanId].name}</strong> (₹0 payable now). Complete your profile and confirm to activate.
            </span>
            <button
              type="button"
              onClick={() => startPlanSelection(pendingPlanId)}
              className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Continue {SUBSCRIPTION_PLANS[pendingPlanId].name}
            </button>
          </div>
        )}
      {activeView === 'feedback' ? (
        <main className="relative z-10 flex-1 w-full py-4">
          <FeedbackPage 
            onBackToStudio={() => {
              setActiveView('studio');
              try { window.history.pushState(null, '', '/'); } catch {}
            }}
            onSelectTool={(toolId) => {
              selectPlatformTool(toolId);
            }}
          />
        </main>
      ) : activeView === 'subscriptions' ? (
        <main className="relative z-10 flex-1 w-full py-4 sm:py-6">
          <SubscriptionsPage
            onBackHome={() => {
              setActiveView('studio');
              try { window.history.pushState(null, '', '/'); } catch {}
            }}
            onExploreFreeTools={() => {
              setActiveView('studio');
              try { window.history.pushState(null, '', '/free-features'); } catch {}
              setTimeout(() => {
                document.getElementById('free-features')?.scrollIntoView({ behavior: 'smooth' });
              }, 80);
            }}
          />
        </main>
      ) : activeView === 'profile' || activeView === 'settings' || activeView === 'admin' ? (
        <main className="relative z-10 flex-1 w-full py-4">
          <ProfileDashboard
            initialTab={activeView === 'settings' ? 'settings' : activeView === 'admin' ? 'admin' : 'overview'}
            onBackHome={() => {
              setActiveView('studio');
              try { window.history.pushState(null, '', '/'); } catch {}
            }}
          />
        </main>
      ) : (
        <Workspace />
      )}
      <AuthModal />
      <OnboardingModal />
      <PlanConfirmationModal />
      <SettingsModal />
      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <CommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)} 
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />
      <UserGuideModal
        isOpen={isHelpOpen}
        initialToolId={helpToolId}
        initialTab={helpTab}
        onClose={closeHelpGuide}
        onSelectTool={(t) => selectPlatformTool(t)}
        onReportProblem={() => setIsFeedbackModalOpen(true)}
      />
      <ToastNotification />
      <FloatingFeedbackTrigger onClick={() => setIsFeedbackModalOpen(true)} />
      <FeedbackModal 
        isOpen={isFeedbackModalOpen} 
        onClose={() => setIsFeedbackModalOpen(false)}
        activeToolId={activePlatformToolId || activeUtilityId}
        onOpenCommunityPage={() => {
          setIsFeedbackModalOpen(false);
          setActiveView('feedback');
          try { window.history.pushState(null, '', '/feedback'); } catch {}
        }}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <SessionProvider>
            <AppContent />
          </SessionProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
