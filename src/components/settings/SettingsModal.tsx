import React, { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ZailoGraphLogo } from '../common/ZailoGraphLogo';
import { ProfileDashboard } from '../account/ProfileDashboard';
import { X } from 'lucide-react';

export const SettingsModal: React.FC = () => {
  const { user, isSettingsOpen, closeSettings } = useAuth();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSettingsOpen) {
        e.preventDefault();
        closeSettings();
      }
    };
    if (isSettingsOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isSettingsOpen, closeSettings]);

  if (!isSettingsOpen || !user) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSettings();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Profile, Subscription & Account Settings"
    >
      <div
        className="relative w-full max-w-4xl max-h-[92dvh] bg-neutral-50 rounded-3xl shadow-2xl border border-neutral-200 flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ZailoGraphLogo size="sm" showText={false} />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 truncate">
                Account, Plan &amp; Settings
              </h2>
              <p className="text-xs text-neutral-500 truncate">
                Profile, verified phone, current monthly plan, history, and usage statistics
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Close settings"
            className="p-2 rounded-xl text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-5">
          <ProfileDashboard isModal={true} />
        </div>
      </div>
    </div>
  );
};
