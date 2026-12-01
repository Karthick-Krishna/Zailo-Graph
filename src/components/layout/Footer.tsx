import React, { useState, useEffect } from 'react';
import { ZailoGraphLogo } from '../common/ZailoGraphLogo';
import {
  PLATFORM_CATEGORIES,
  POPULAR_PLATFORM_TOOLS,
  PlatformCategoryId,
  PlatformTool,
} from '../../data/platformTools';
import { ShieldCheck, X } from 'lucide-react';

interface FooterProps {
  onSelectTool?: (tool: PlatformTool) => void;
  onSelectCategory?: (catId: PlatformCategoryId) => void;
  onOpenAbout?: () => void;
  onOpenHelp?: (tab?: 'overview' | 'features' | 'formats' | 'faq') => void;
  onExploreFeatures?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onSelectTool,
  onSelectCategory,
  onOpenAbout,
  onOpenHelp,
  onExploreFeatures,
}) => {
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | 'contact' | null>(null);

  useEffect(() => {
    if (!legalDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalDoc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [legalDoc]);

  return (
    <footer className="w-full max-w-7xl mx-auto mt-16 pt-8 pb-12 px-4 sm:px-6 border-t border-neutral-200 dark:border-neutral-800 space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Brand & Company */}
        <div className="space-y-3">
          <ZailoGraphLogo size="sm" showText={true} showTagline={false} />
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Simple online file, PDF, document, image, video, and audio tools by{' '}
            <strong className="text-neutral-900 dark:text-neutral-100">Coralgenz and Zorquelz</strong>.
          </p>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Processed privately on your device</span>
          </div>
        </div>

        {/* All 10 Studios */}
        <div>
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm mb-3">
            Categories
          </h4>
          <ul className="grid grid-cols-2 sm:grid-cols-1 gap-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
            {PLATFORM_CATEGORIES.map(cat => (
              <li key={cat.id}>
                <a
                  href={cat.url}
                  onClick={(e) => {
                    if (onSelectCategory) {
                      e.preventDefault();
                      onSelectCategory(cat.id);
                    }
                  }}
                  className="hover:text-blue-600 dark:hover:text-blue-400 transition block py-0.5"
                >
                  {cat.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Popular Tools */}
        <div>
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm mb-3">
            Popular Tools
          </h4>
          <ul className="grid grid-cols-2 sm:grid-cols-1 gap-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
            {POPULAR_PLATFORM_TOOLS.map(tool => (
              <li key={tool.id}>
                <a
                  href={tool.url}
                  onClick={(e) => {
                    if (onSelectTool) {
                      e.preventDefault();
                      onSelectTool(tool);
                    }
                  }}
                  className="hover:text-blue-600 dark:hover:text-blue-400 transition block py-0.5"
                >
                  {tool.name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Trust & Help */}
        <div>
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm mb-3">
            Resources &amp; Help
          </h4>
          <ul className="space-y-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
            <li>
              <a
                href="/tools"
                onClick={(e) => {
                  if (onExploreFeatures) {
                    e.preventDefault();
                    onExploreFeatures();
                  }
                }}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition block py-0.5"
              >
                All Features
              </a>
            </li>
            <li>
              <a
                href="/free-features"
                onClick={(e) => {
                  const el = document.getElementById('free-features');
                  if (el) {
                    e.preventDefault();
                    el.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition block py-0.5"
              >
                Free Features (10 Tools)
              </a>
            </li>
            <li>
              <a
                href="/subscriptions"
                className="hover:text-blue-600 dark:hover:text-blue-400 transition block py-0.5"
              >
                Subscriptions (Zailo Plus / Premium / Pro)
              </a>
            </li>
            <li>
              <a
                href="/help"
                onClick={(e) => {
                  if (onOpenHelp) {
                    e.preventDefault();
                    onOpenHelp('overview');
                  }
                }}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition block py-0.5"
              >
                Help Centre
              </a>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenHelp?.('features')}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition py-0.5 cursor-pointer text-left"
              >
                Feature User Guides
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenHelp?.('formats')}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition py-0.5 cursor-pointer text-left"
              >
                Supported Formats
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenAbout}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition py-0.5 cursor-pointer text-left"
              >
                About Zailo Graph
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition py-0.5 cursor-pointer text-left"
              >
                Privacy Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition py-0.5 cursor-pointer text-left"
              >
                Terms of Service
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setLegalDoc('contact')}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition py-0.5 cursor-pointer text-left"
              >
                Contact Coralgenz Global
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="pt-6 border-t border-neutral-200/70 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <span>&copy; {new Date().getFullYear()} Zailo Graph &middot; by Coralgenz and Zorquelz</span>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span>All tools work privately in your browser without storing files on remote servers.</span>
          <a href="/sitemap.xml" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">Sitemap</a>
          <a href="/llms.txt" className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-2 hover:underline">LLMs.txt</a>
        </div>
      </div>

      {/* Accessible Modal */}
      {legalDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalDoc === 'privacy' ? 'Privacy Policy' : legalDoc === 'terms' ? 'Terms of Service' : 'Contact Coralgenz Global'}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setLegalDoc(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                {legalDoc === 'privacy'
                  ? 'Privacy Policy'
                  : legalDoc === 'terms'
                  ? 'Terms of Service'
                  : 'Contact Coralgenz Global'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                aria-label="Close modal"
                className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {legalDoc === 'privacy' && (
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Zailo Graph processes files locally on your device inside your web browser. Your files are not uploaded to external storage servers, giving you complete control over personal photos and sensitive documents.
              </p>
            )}
            {legalDoc === 'terms' && (
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Please ensure you have permission and legal rights for any documents, photos, audio tracks, or videos you modify on Zailo Graph. Password unlock tools are strictly for documents you own or are authorized to open.
              </p>
            )}
            {legalDoc === 'contact' && (
              <div className="text-sm text-neutral-600 dark:text-neutral-300 space-y-2 leading-relaxed">
                <p><strong>Company:</strong> Coralgenz Global</p>
                <p><strong>Product:</strong> Zailo Graph (https://www.zailograph.com/)</p>
                <p><strong>Support:</strong> support@zailograph.com &bull; security@zailograph.com</p>
              </div>
            )}
          </div>
        </div>
      )}
    </footer>
  );
};
