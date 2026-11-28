import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SessionProvider, useSession } from './context/SessionContext';
import { ThemeProvider } from './context/ThemeContext';
import { Header } from './components/layout/Header';
import { Workspace } from './components/layout/Workspace';
import { AuthModal } from './components/auth/AuthModal';
import { OnboardingModal } from './components/auth/OnboardingModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { ShortcutsModal } from './components/common/ShortcutsModal';
import { ToastNotification } from './components/common/ToastNotification';
import { ActiveAuroraBackground } from './components/common/ActiveAuroraBackground';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { FeedbackModal } from './components/feedback/FeedbackModal';
import { FloatingFeedbackTrigger } from './components/feedback/FloatingFeedbackTrigger';
import { FeedbackPage } from './components/feedback/FeedbackPage';
import { CommandPalette } from './components/common/CommandPalette';
import { UserGuideModal } from './components/studio/UserGuideModal';

const AppContent: React.FC = () => {
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const { closeAuthModal, closeSettings } = useAuth();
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
      {activeView === 'feedback' ? (
        <main className="flex-1 w-full py-4">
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
      ) : (
        <Workspace />
      )}
      <AuthModal />
      <OnboardingModal />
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
