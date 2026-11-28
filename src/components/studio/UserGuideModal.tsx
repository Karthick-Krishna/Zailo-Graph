import React, { useEffect, useMemo, useState } from 'react';
import {
  PLATFORM_CATEGORIES,
  PLATFORM_TOOLS,
  PlatformTool,
  getPlatformToolById,
  searchPlatformTools,
} from '../../data/platformTools';
import {
  FEATURE_GUIDES,
  GETTING_STARTED_GUIDE,
  HELP_FAQS,
  HELP_FORMAT_MATRIX,
  HELP_TROUBLESHOOTING,
  resolveFeatureGuide,
} from '../../data/featureGuides';
import { ToolCategoryIcon } from '../ui/DesignSystem';
import {
  BookOpen,
  X,
  Search,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Smartphone,
  Ban,
  Layers,
  AlertCircle,
  HelpCircle,
  FileCheck2,
  Wrench,
  MessageSquare,
} from 'lucide-react';

export type HelpCentreTab = 'overview' | 'features' | 'formats' | 'faq';

interface UserGuideModalProps {
  isOpen: boolean;
  initialToolId?: string | null;
  initialTab?: HelpCentreTab;
  onClose: () => void;
  onSelectTool: (tool: PlatformTool) => void;
  onReportProblem?: (toolId?: string) => void;
}

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  isOpen,
  initialToolId,
  initialTab = 'overview',
  onClose,
  onSelectTool,
  onReportProblem,
}) => {
  const [activeTab, setActiveTab] = useState<HelpCentreTab>(initialToolId ? 'features' : initialTab);
  const [query, setQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<string>>(() => new Set());
  const [expandedToolId, setExpandedToolId] = useState<string | null>(initialToolId || null);
  const [matchedOpName, setMatchedOpName] = useState<string | undefined>(undefined);
  const [openFaqIds, setOpenFaqIds] = useState<Set<string>>(() => new Set([HELP_FAQS[0].id]));

  useEffect(() => {
    if (!isOpen) return;
    if (initialToolId) {
      const { guide, matchedOperationName } = resolveFeatureGuide(initialToolId);
      if (guide) {
        setActiveTab('features');
        setOpenCategories(new Set([guide.category]));
        setExpandedToolId(guide.toolId);
        setMatchedOpName(matchedOperationName);
        return;
      }
    }
    setMatchedOpName(undefined);
    setActiveTab(initialTab);
  }, [isOpen, initialToolId, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filteredTools = useMemo(() => {
    if (!query.trim()) return PLATFORM_TOOLS;
    return searchPlatformTools(query, 60);
  }, [query]);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_FAQS;
    return HELP_FAQS.filter(
      f =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.topic.toLowerCase().includes(q)
    );
  }, [query]);

  const filteredTroubleshooting = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_TROUBLESHOOTING;
    return HELP_TROUBLESHOOTING.filter(
      item =>
        item.symptom.toLowerCase().includes(q) ||
        item.cause.toLowerCase().includes(q) ||
        item.solution.toLowerCase().includes(q)
    );
  }, [query]);

  if (!isOpen) return null;

  const toggleCat = (catId: string) => {
    setOpenCategories(prev => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const toggleFaq = (id: string) => {
    setOpenFaqIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const launchTool = (tool: PlatformTool) => {
    onClose();
    onSelectTool(tool);
  };

  const jumpToRelatedGuide = (toolId: string) => {
    const target = getPlatformToolById(toolId);
    if (!target) return;
    setQuery('');
    setActiveTab('features');
    setOpenCategories(prev => new Set([...prev, target.category]));
    setExpandedToolId(target.id);
    setMatchedOpName(undefined);
  };

  const effectiveTab: HelpCentreTab = query.trim() && activeTab === 'overview' ? 'features' : activeTab;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zailo Graph User Guide and Help Center"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92dvh] bg-white dark:bg-neutral-900 rounded-2xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-white dark:bg-neutral-900 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100 truncate">
                Zailo Graph Help Centre &amp; User Guides
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                Getting started, {FEATURE_GUIDES.length} feature user guides, supported formats, FAQs &amp; troubleshooting
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close help center"
            className="p-2 rounded-xl text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs + Search */}
        <div className="px-4 sm:px-6 py-3 bg-neutral-50 dark:bg-neutral-950/60 border-b border-neutral-200 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="tablist" aria-label="Help Centre sections">
            {[
              { id: 'overview' as const, label: 'Getting Started' },
              { id: 'features' as const, label: `All ${FEATURE_GUIDES.length} Feature Guides` },
              { id: 'formats' as const, label: 'Supported Formats' },
              { id: 'faq' as const, label: 'FAQ & Troubleshooting' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={effectiveTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer min-h-[38px] transition ${
                  effectiveTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search help guides, FAQs, or formats..."
              aria-label="Search user guide"
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 focus:border-blue-500 focus:outline-none min-h-[38px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                aria-label="Clear guide search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* TAB 1: GETTING STARTED & PURPOSE */}
          {effectiveTab === 'overview' && (
            <>
              <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-blue-950/40 dark:to-neutral-900 border border-blue-200/80 dark:border-blue-800/70 space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3" />
                  <span>Your All-in-One Digital Workspace &middot; 100% Ad-Free Experience</span>
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-neutral-50">
                  Why Zailo Graph Exists
                </h3>
                <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  Everyday file tasks shouldn&apos;t require jumping between dozens of ad-filled single-use websites or installing complicated desktop software. Zailo Graph brings PDF editing, document conversion, photo &amp; video metadata editing, image editing, video/audio studio tools, spreadsheets, presentations, and archive utilities into one calm, completely ad-free workspace that runs directly in your browser.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    icon: Ban,
                    title: '100% Ad-Free Forever',
                    desc: 'No banner ads, pop-ups, fake download buttons, or wait timers anywhere in the workspace.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Private On-Device Processing',
                    desc: 'Files process locally in your browser using JavaScript and WebAssembly with no remote storage.',
                  },
                  {
                    icon: Layers,
                    title: 'Unified Visual Studios',
                    desc: 'Add text, sign, redact, organize pages, trim clips, or inspect metadata in unified workspaces.',
                  },
                  {
                    icon: Smartphone,
                    title: 'Desktop & Mobile Ready',
                    desc: 'Clean, accessible workspaces from 320px smartphones up to widescreen desktop displays.',
                  },
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950/50 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-neutral-900 dark:text-neutral-100">
                        <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>

              {/* 8-Step Beginner Instructions */}
              <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100">
                    Getting Started: 8 Simple Steps
                  </h4>
                  <button
                    type="button"
                    onClick={() => setActiveTab('features')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <span>Browse All {FEATURE_GUIDES.length} Tool Guides</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                  {GETTING_STARTED_GUIDE.map(item => (
                    <div
                      key={item.step}
                      className="p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 space-y-1"
                    >
                      <div className="flex items-center gap-2 font-semibold text-neutral-900 dark:text-neutral-100">
                        <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          {item.step}
                        </span>
                        <span>{item.title}</span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed pl-7">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Jump Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-neutral-100/80 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700">
                <div className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                  Looking for a specific format or error fix?
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('formats')}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 cursor-pointer"
                  >
                    View Supported Formats
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('faq')}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    FAQ &amp; Troubleshooting
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: ALL 95 FEATURE GUIDES BY EXPANDABLE CATEGORY */}
          {effectiveTab === 'features' && (
            <div className="space-y-3">
              {matchedOpName && expandedToolId && (
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    Showing guide for <strong>{matchedOpName}</strong> inside its unified studio below.
                  </span>
                </div>
              )}

              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {query.trim()
                  ? `Showing ${filteredTools.length} feature guide(s) matching "${query}". Expand any feature to view instructions, options, and fixes.`
                  : `All ${FEATURE_GUIDES.length} tools organized across 10 expandable studios. Click any feature to read its full 8-part user guide or launch it directly.`}
              </p>

              {PLATFORM_CATEGORIES.map(cat => {
                const toolsInCat = filteredTools.filter(t => t.category === cat.id);
                if (toolsInCat.length === 0) return null;
                const isCatOpen = openCategories.has(cat.id) || query.trim().length > 0;

                return (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-950/40 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleCat(cat.id)}
                      aria-expanded={isCatOpen}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-neutral-100/70 dark:hover:bg-neutral-800/60 transition cursor-pointer min-h-[52px]"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <ToolCategoryIcon toolOrCat={{ id: cat.id, category: cat.id }} className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 block">
                            {cat.label}
                          </span>
                          <span className="text-xs text-neutral-500 dark:text-neutral-400">
                            {toolsInCat.length} {toolsInCat.length === 1 ? 'feature guide' : 'feature guides'}
                          </span>
                        </span>
                      </span>
                      {isCatOpen ? (
                        <ChevronDown className="w-4 h-4 text-blue-600 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      )}
                    </button>

                    {isCatOpen && (
                      <div className="px-3 sm:px-4 pb-4 pt-2 border-t border-neutral-200/70 dark:border-neutral-800 space-y-2">
                        {toolsInCat.map(t => {
                          const isToolOpen = expandedToolId === t.id;
                          const { guide } = resolveFeatureGuide(t.id);
                          if (!guide) return null;

                          return (
                            <div
                              key={t.id}
                              className={`rounded-xl border transition ${
                                isToolOpen
                                  ? 'border-blue-400 bg-blue-50/20 dark:bg-blue-950/20'
                                  : 'border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                              }`}
                            >
                              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setExpandedToolId(isToolOpen ? null : t.id)}
                                  aria-expanded={isToolOpen}
                                  className="flex-1 text-left flex items-center gap-2.5 min-h-[38px] min-w-0 cursor-pointer"
                                >
                                  {isToolOpen ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  )}
                                  <span className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                                    {t.name}
                                  </span>
                                  {guide.isUnifiedStudio && (
                                    <span className="hidden md:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                                      Unified Studio
                                    </span>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => launchTool(t)}
                                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 min-h-[34px]"
                                >
                                  <span>Open</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>

                              {isToolOpen && (
                                <div className="px-4 pb-4 pt-3 border-t border-neutral-200/70 dark:border-neutral-800 space-y-3.5 text-xs bg-white dark:bg-neutral-900 rounded-b-xl">
                                  {guide.unifiedStudioNote && (
                                    <div className="p-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800 text-blue-900 dark:text-blue-200">
                                      <strong>Unified Workspace:</strong> {guide.unifiedStudioNote}
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                      <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                        1. What does this feature do?
                                      </h5>
                                      <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                                        {guide.whatItDoes}
                                      </p>
                                    </div>
                                    <div className="space-y-1">
                                      <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                        2. When should I use it?
                                      </h5>
                                      <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                                        {guide.whenToUse}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="space-y-1.5">
                                    <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                      3. How to use it (Step-by-Step)
                                    </h5>
                                    <ol className="list-decimal list-inside space-y-1 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                                      {guide.steps.map((st, idx) => (
                                        <li key={idx}>{st}</li>
                                      ))}
                                    </ol>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                      <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                        4. Supported formats
                                      </h5>
                                      <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-neutral-700 dark:text-neutral-300">
                                        <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                                          Input: {guide.supportedFormats.input.join(', ') || t.accepts}
                                        </span>
                                        <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                                          Output: {t.outputLabel}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="space-y-1">
                                      <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                        5. Available options
                                      </h5>
                                      <ul className="space-y-1 text-neutral-600 dark:text-neutral-400">
                                        {guide.optionsExplained.map(opt => (
                                          <li key={opt.name}>
                                            <strong className="text-neutral-800 dark:text-neutral-200">{opt.name}:</strong> {opt.detail}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                      <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                        6. How to download the result
                                      </h5>
                                      <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                                        {guide.howToDownload}
                                      </p>
                                    </div>
                                    <div className="space-y-1">
                                      <h5 className="font-bold text-neutral-900 dark:text-neutral-100">
                                        7. Common problems &amp; fixes
                                      </h5>
                                      <ul className="space-y-1 text-neutral-600 dark:text-neutral-400">
                                        {guide.commonProblems.map((cp, idx) => (
                                          <li key={idx}>
                                            <strong className="text-neutral-800 dark:text-neutral-200">{cp.problem}:</strong> {cp.fix}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  </div>

                                  {/* 8. Related features & Metadata */}
                                  <div className="pt-2.5 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-neutral-500">Related:</span>
                                      {guide.relatedToolIds.map(relId => {
                                        const relTool = getPlatformToolById(relId);
                                        if (!relTool) return null;
                                        return (
                                          <button
                                            key={relId}
                                            type="button"
                                            onClick={() => jumpToRelatedGuide(relId)}
                                            className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 hover:bg-blue-50 text-neutral-700 dark:text-neutral-300 hover:text-blue-700 cursor-pointer font-medium"
                                          >
                                            {relTool.name}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <div className="flex items-center gap-3 text-[11px] text-neutral-400">
                                      <span>Updated {guide.lastUpdated}</span>
                                      {onReportProblem && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onClose();
                                            onReportProblem(t.id);
                                          }}
                                          className="text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                                        >
                                          Report issue
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredTools.length === 0 && (
                <div className="py-10 text-center text-sm text-neutral-500">
                  No tool guide matched &ldquo;{query}&rdquo;. Try searching &ldquo;add text to pdf&rdquo;, &ldquo;compress image&rdquo;, &ldquo;video metadata&rdquo;, or &ldquo;excel&rdquo;.
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SUPPORTED FILE FORMATS */}
          {effectiveTab === 'formats' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800">
                <FileCheck2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                  <p className="font-bold text-neutral-900 dark:text-neutral-100">
                    Supported Formats Across All 10 Zailo Graph Studios
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Every tool validates input file extensions and signatures locally before processing so incompatible containers fail cleanly with clear instructions.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {HELP_FORMAT_MATRIX.map(row => (
                  <div
                    key={row.categoryId}
                    className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                        {row.studio}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('features');
                          setOpenCategories(new Set([row.categoryId]));
                        }}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        View guides &rarr;
                      </button>
                    </div>
                    <div className="text-xs space-y-1">
                      <p className="text-neutral-700 dark:text-neutral-300">
                        <strong className="text-neutral-900 dark:text-neutral-100">Accepted Inputs:</strong>{' '}
                        <span className="font-mono text-[11px]">{row.inputs}</span>
                      </p>
                      <p className="text-neutral-700 dark:text-neutral-300">
                        <strong className="text-neutral-900 dark:text-neutral-100">Outputs:</strong>{' '}
                        <span className="font-mono text-[11px]">{row.outputs}</span>
                      </p>
                      <p className="text-neutral-500 dark:text-neutral-400 pt-0.5">{row.notes}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: FAQ & TROUBLESHOOTING */}
          {effectiveTab === 'faq' && (
            <div className="space-y-6">
              {/* FAQs */}
              <div className="space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600" />
                  <span>Frequently Asked Questions</span>
                </h3>
                <div className="space-y-2">
                  {filteredFaqs.map(faq => {
                    const isOpenFaq = openFaqIds.has(faq.id);
                    return (
                      <div
                        key={faq.id}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleFaq(faq.id)}
                          aria-expanded={isOpenFaq}
                          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400 block">
                              {faq.topic}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                              {faq.question}
                            </span>
                          </div>
                          {isOpenFaq ? (
                            <ChevronDown className="w-4 h-4 text-blue-600 shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                          )}
                        </button>
                        {isOpenFaq && (
                          <div className="px-4 pb-3.5 pt-1 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 border-t border-neutral-100 dark:border-neutral-800 leading-relaxed">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Troubleshooting */}
              <div className="space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-600" />
                  <span>Troubleshooting Common Issues</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTroubleshooting.map(ts => {
                    const relTool = ts.relatedToolId ? getPlatformToolById(ts.relatedToolId) : undefined;
                    return (
                      <div
                        key={ts.id}
                        className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/40 space-y-1.5 text-xs"
                      >
                        <div className="flex items-start gap-2 font-bold text-neutral-900 dark:text-neutral-100">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{ts.symptom}</span>
                        </div>
                        <p className="text-neutral-500 dark:text-neutral-400">
                          <strong>Why:</strong> {ts.cause}
                        </p>
                        <p className="text-neutral-700 dark:text-neutral-300">
                          <strong>Fix:</strong> {ts.solution}
                        </p>
                        {relTool && (
                          <button
                            type="button"
                            onClick={() => launchTool(relTool)}
                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline pt-1 cursor-pointer"
                          >
                            <span>Open {relTool.name}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contact / Report Problem */}
              {onReportProblem && (
                <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs sm:text-sm">
                    <div className="font-bold text-neutral-900 dark:text-neutral-100">
                      Still stuck or spotted a bug?
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      Report the problem directly with tool context — never exposes your private files.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onReportProblem(initialToolId || undefined);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Report a Problem</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
