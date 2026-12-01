import React, { useState, useMemo } from 'react';
import {
  PLATFORM_CATEGORIES,
  PLATFORM_TOOLS,
  POPULAR_PLATFORM_TOOLS,
  PlatformCategoryId,
  PlatformTool,
  getPlatformCategoryById,
  searchPlatformTools,
} from '../../data/platformTools';
import { EDITORIAL_ARTICLES } from '../../data/blogArticles';
import {
  SubscriptionFilterOption,
  doesToolMatchSubscriptionFilter,
  getRequiredPlanForTool,
} from '../../data/subscriptionPlans';
import { useAuth } from '../../context/AuthContext';
import { CategoryFolderExplorer } from './CategoryFolderExplorer';
import {
  BreadcrumbNav,
  FeaturePlanBadge,
  GoogleFreeLoginCallout,
  PageContainer,
  SubscriptionFilterBar,
  ToolCategoryIcon,
} from '../ui/DesignSystem';
import {
  Search,
  X,
  ArrowRight,
  BookOpen,
  Layers,
  Sparkles,
} from 'lucide-react';

interface PlatformDirectoryViewProps {
  initialCategory?: PlatformCategoryId | null;
  onSelectTool: (tool: PlatformTool) => void;
  onSelectCategory?: (catId: PlatformCategoryId | null) => void;
  onClose: () => void;
}

export const PlatformDirectoryView: React.FC<PlatformDirectoryViewProps> = ({
  initialCategory = null,
  onSelectTool,
  onSelectCategory,
  onClose,
}) => {
  const { isUtilityUnlocked, startPlanSelection } = useAuth();
  const [selectedCat, setSelectedCat] = useState<PlatformCategoryId | 'all' | 'blog'>(initialCategory || 'all');
  const [subscriptionFilter, setSubscriptionFilter] = useState<SubscriptionFilterOption>('all');
  const [query, setQuery] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('q') || '';
    }
    return '';
  });

  const searchMatches = useMemo(() => {
    if (!query.trim()) return [];
    return searchPlatformTools(query, 89).filter(t =>
      doesToolMatchSubscriptionFilter(t.id, subscriptionFilter)
    );
  }, [query, subscriptionFilter]);

  const visiblePopularTools = useMemo(
    () => POPULAR_PLATFORM_TOOLS.filter(t => doesToolMatchSubscriptionFilter(t.id, subscriptionFilter)),
    [subscriptionFilter]
  );

  const activeCategoryMeta = selectedCat !== 'all' && selectedCat !== 'blog'
    ? getPlatformCategoryById(selectedCat)
    : null;

  const chooseCat = (catId: PlatformCategoryId | 'all' | 'blog') => {
    setSelectedCat(catId);
    if (catId === 'all') onSelectCategory?.(null);
  };

  const handleToolClick = (tool: PlatformTool) => {
    if (!isUtilityUnlocked(tool.id)) {
      startPlanSelection(getRequiredPlanForTool(tool.id));
      return;
    }
    onSelectTool(tool);
  };

  return (
    <PageContainer maxWidth="xl" className="py-4 sm:py-8 space-y-6 animate-in fade-in duration-150">
      {/* Unified Breadcrumb */}
      <BreadcrumbNav
        items={[
          { label: 'Home', onClick: onClose },
          ...(activeCategoryMeta
            ? [{ label: 'All Tools', onClick: () => chooseCat('all') }, { label: activeCategoryMeta.label }]
            : [{ label: selectedCat === 'blog' ? 'Guides' : 'All Tools' }]),
        ]}
        rightBadge={
          <span className="text-xs font-mono font-medium px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300">
            {PLATFORM_TOOLS.length} Tools
          </span>
        }
      />

      {/* Single-Column Unified Directory (Desktop & Mobile — No Duplicate Sidebar) */}
      <div className="space-y-6 min-w-0">
        {/* Header + Filter Input + Subscription Filter + Category Tabs */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-100 font-display">
                {activeCategoryMeta
                  ? activeCategoryMeta.label
                  : selectedCat === 'blog'
                  ? 'Helpful Guides'
                  : 'All Tools Directory'}
              </h1>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {activeCategoryMeta
                  ? activeCategoryMeta.description
                  : 'Filter by subscription plan or category below, or search for any task.'}
              </p>
            </div>

            <div className="relative w-full md:w-80 shrink-0">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tools (e.g. PDF to Word)..."
                aria-label="Filter tools directory"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:bg-white dark:focus:bg-neutral-900 focus:border-blue-500 focus:outline-none min-h-[44px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1.5 cursor-pointer"
                  aria-label="Clear filter"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Subscription Plan Filter */}
          {selectedCat !== 'blog' && (
            <div className="pt-2 border-t border-neutral-100 space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                Filter by Plan
              </span>
              <SubscriptionFilterBar value={subscriptionFilter} onChange={setSubscriptionFilter} />
            </div>
          )}

          <GoogleFreeLoginCallout variant="compact" />

          {/* Unified Category Tabs (Horizontal swipe rail on mobile, wrap on desktop) */}
          <div className="flex flex-nowrap overflow-x-auto lg:flex-wrap mobile-scroll-rail items-center gap-1.5 sm:gap-2 pt-2 border-t border-neutral-100 pb-1 lg:pb-0" role="tablist" aria-label="Filter tools by category">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCat === 'all'}
              onClick={() => chooseCat('all')}
              className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[38px] sm:min-h-[40px] flex items-center gap-1.5 shrink-0 transition ${
                selectedCat === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>All Tools ({PLATFORM_TOOLS.length})</span>
            </button>
            {PLATFORM_CATEGORIES.map(cat => {
              const count = PLATFORM_TOOLS.filter(
                t => t.category === cat.id && doesToolMatchSubscriptionFilter(t.id, subscriptionFilter)
              ).length;
              const active = selectedCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => chooseCat(cat.id)}
                  className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[38px] sm:min-h-[40px] flex items-center gap-1.5 shrink-0 transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                  }`}
                >
                  <ToolCategoryIcon toolOrCat={{ id: cat.id, category: cat.id }} className="w-3.5 h-3.5 shrink-0" />
                  <span>{cat.label}</span>
                  <span className={`text-[11px] font-mono ${active ? 'text-blue-100' : 'text-neutral-400'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={selectedCat === 'blog'}
              onClick={() => chooseCat('blog')}
              className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[38px] sm:min-h-[40px] flex items-center gap-1.5 shrink-0 transition ${
                selectedCat === 'blog'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Guides ({EDITORIAL_ARTICLES.length})</span>
            </button>
          </div>
        </div>

        {/* Live Search Matches OR Directory Folders */}
        {query.trim().length > 0 ? (
          <section className="space-y-4">
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
              Found {searchMatches.length} tool(s) matching "{query}"
            </p>
            {searchMatches.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {searchMatches.map(tool => {
                  const cat = getPlatformCategoryById(tool.category);
                  return (
                    <a
                      key={tool.id}
                      href={tool.url}
                      onClick={(e) => {
                        e.preventDefault();
                        handleToolClick(tool);
                      }}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-blue-500 transition flex flex-col justify-between gap-3 h-full"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-blue-700 dark:text-blue-400 truncate">
                            {cat?.label} &middot; {tool.subcategory}
                          </span>
                          <FeaturePlanBadge toolId={tool.id} />
                        </div>
                        <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">{tool.name}</h2>
                        <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">{tool.shortDesc}</p>
                      </div>
                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1">
                        <span>Open Tool</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-center space-y-2">
                <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">No tools matched "{query}"</p>
                <p className="text-xs text-neutral-500">Try searching "Merge PDF", "Word to PDF", "Compress", or switching the plan filter.</p>
              </div>
            )}
          </section>
        ) : selectedCat === 'blog' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EDITORIAL_ARTICLES.map(art => (
              <article key={art.slug} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span>Updated {art.updatedAt}</span>
                  <span>{art.readTime}</span>
                </div>
                <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">{art.title}</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">{art.description}</p>
                {art.sections.map((s, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-100 dark:border-neutral-800 space-y-1">
                    <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{s.heading}</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{s.body}</p>
                  </div>
                ))}
                <a
                  href={`/${art.relatedToolId}`}
                  onClick={(e) => {
                    e.preventDefault();
                    const found = PLATFORM_TOOLS.find(t => t.id === art.relatedToolId);
                    if (found) handleToolClick(found);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline pt-1"
                >
                  <span>Open {art.relatedToolLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </article>
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {selectedCat === 'all' && visiblePopularTools.length > 0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>Most Popular Tools</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {visiblePopularTools.map(t => (
                    <a
                      key={t.id}
                      href={t.url}
                      onClick={(e) => {
                        e.preventDefault();
                        handleToolClick(t);
                      }}
                      className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 min-h-[40px] inline-flex items-center gap-2"
                    >
                      <ToolCategoryIcon toolOrCat={t} className="w-4 h-4 text-blue-600" />
                      <span>{t.name}</span>
                      <FeaturePlanBadge toolId={t.id} compact />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <CategoryFolderExplorer
              filterCategory={selectedCat === 'all' ? 'all' : selectedCat}
              subscriptionFilter={subscriptionFilter}
              onSelectTool={(t) => handleToolClick(t)}
              onSelectCategoryPage={(c) => chooseCat(c)}
            />
          </div>
        )}
      </div>
    </PageContainer>
  );
};
