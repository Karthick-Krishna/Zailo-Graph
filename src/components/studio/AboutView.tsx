import React from 'react';
import { ZailoGraphLogo } from '../common/ZailoGraphLogo';
import { PLATFORM_CATEGORIES, PLATFORM_TOOLS, PlatformCategoryId, PlatformTool } from '../../data/platformTools';
import { ShieldCheck, Layers, Cpu, Smartphone, CheckCircle2, ArrowLeft } from 'lucide-react';

interface AboutViewProps {
  onBack: () => void;
  onSelectCategory: (catId: PlatformCategoryId) => void;
  onSelectTool: (tool: PlatformTool) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  onBack,
  onSelectCategory,
}) => {
  return (
    <div className="w-full max-w-4xl mx-auto py-4 sm:py-8 px-3 sm:px-6 space-y-6 animate-in fade-in duration-150">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-h-[40px]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Home</span>
      </button>

      <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-4">
          <ZailoGraphLogo size="md" showText={true} showTagline={true} />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-neutral-100 font-display">
            About Zailo Graph by Coralgenz Global
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Zailo Graph brings {PLATFORM_TOOLS.length}+ file, document, PDF, image, video, audio, metadata, hash, and archive workflows together inside one unified browser workspace — designed with a calm, folder-based interface and strict privacy practices.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              icon: Cpu,
              title: 'WebAssembly Execution',
              desc: 'PDF-lib, PDF.js, FFmpeg WASM, Tesseract OCR, SheetJS, and Mammoth execute directly inside browser workers.',
            },
            {
              icon: ShieldCheck,
              title: 'Local Memory Privacy',
              desc: 'Documents, photos, videos, and EXIF tags process locally in your device RAM without permanent cloud retention.',
            },
            {
              icon: Layers,
              title: '10 Organized Studios',
              desc: 'Every tool is categorized inside expandable studio folders rather than scattered across cluttered pages.',
            },
            {
              icon: Smartphone,
              title: 'Mobile-First Accessibility',
              desc: 'Built cleanly from 320px phones up to widescreen monitors with 44px touch targets and keyboard navigation.',
            },
          ].map(item => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950/50 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-sm text-neutral-900 dark:text-neutral-100">
                  <Icon className="w-4 h-4 text-blue-600" />
                  <span>{item.title}</span>
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
          <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
            Explore All 10 Studios
          </h2>
          <div className="flex flex-wrap gap-2">
            {PLATFORM_CATEGORIES.map(c => (
              <a
                key={c.id}
                href={c.url}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategory(c.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-xs font-semibold text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                <span>{c.label}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
