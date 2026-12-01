import React, { useState, useEffect } from 'react';
import {
  PLATFORM_CATEGORIES,
  PlatformCategoryId,
  PlatformTool,
  getPlatformToolsByCategory,
  getSubcategoryFolders,
} from '../../data/platformTools';
import {
  SubscriptionFilterOption,
  doesToolMatchSubscriptionFilter,
  getRequiredPlanForTool,
} from '../../data/subscriptionPlans';
import { useAuth } from '../../context/AuthContext';
import { FeaturePlanBadge, ToolCategoryIcon } from '../ui/DesignSystem';
import {
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
} from 'lucide-react';

const STORAGE_KEY = 'zailograph_expanded_folders_v1';

interface CategoryFolderExplorerProps {
  onSelectTool: (tool: PlatformTool) => void;
  onSelectCategoryPage?: (catId: PlatformCategoryId) => void;
  filterCategory?: PlatformCategoryId | 'all';
  subscriptionFilter?: SubscriptionFilterOption;
  compact?: boolean;
  defaultCollapsed?: boolean;
}

export const CategoryFolderExplorer: React.FC<CategoryFolderExplorerProps> = ({
  onSelectTool,
  onSelectCategoryPage,
  filterCategory = 'all',
  subscriptionFilter = 'all',
  compact = false,
  defaultCollapsed = false,
}) => {
  const { isUtilityUnlocked, startPlanSelection } = useAuth();

  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(() => {
    if (defaultCollapsed && filterCategory === 'all') {
      return new Set();
    }
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.cats)) return new Set(parsed.cats);
      }
    } catch {}
    return new Set(filterCategory !== 'all' ? [filterCategory] : []);
  });

  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => {
    if (defaultCollapsed && filterCategory === 'all') {
      return new Set();
    }
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.folders)) return new Set(parsed.folders);
      }
    } catch {}
    return new Set();
  });

  useEffect(() => {
    if (filterCategory !== 'all') {
      setExpandedCategories(prev => new Set([...prev, filterCategory]));
    }
  }, [filterCategory]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          cats: Array.from(expandedCategories),
          folders: Array.from(expandedFolders),
        })
      );
    } catch {}
  }, [expandedCategories, expandedFolders]);

  const toggleCategory = (catId: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const toggleFolder = (folderKey: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderKey)) next.delete(folderKey);
      else next.add(folderKey);
      return next;
    });
  };

  const handleToolActivation = (tool: PlatformTool) => {
    if (!isUtilityUnlocked(tool.id)) {
      startPlanSelection(getRequiredPlanForTool(tool.id));
      return;
    }
    onSelectTool(tool);
  };

  const isFilteringByPlan = subscriptionFilter !== 'all';

  const visibleCategories = (
    filterCategory === 'all'
      ? PLATFORM_CATEGORIES
      : PLATFORM_CATEGORIES.filter(c => c.id === filterCategory)
  )
    .map(cat => {
      const catTools = getPlatformToolsByCategory(cat.id).filter(t =>
        doesToolMatchSubscriptionFilter(t.id, subscriptionFilter)
      );
      const subfolders = getSubcategoryFolders(cat.id)
        .map(folder => ({
          ...folder,
          tools: folder.tools.filter(t => doesToolMatchSubscriptionFilter(t.id, subscriptionFilter)),
        }))
        .filter(folder => folder.tools.length > 0);
      return { cat, catTools, subfolders };
    })
    .filter(item => item.catTools.length > 0);

  if (visibleCategories.length === 0) {
    return (
      <div className="p-6 rounded-2xl bg-white border border-neutral-200 text-center text-sm text-neutral-600">
        No features match the selected subscription filter.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {visibleCategories.map(({ cat, catTools, subfolders }) => {
        const isCatOpen = isFilteringByPlan || expandedCategories.has(cat.id);

        return (
          <div
            key={cat.id}
            className={`rounded-2xl border transition-colors ${
              isCatOpen
                ? 'bg-white dark:bg-neutral-900 border-blue-400 dark:border-blue-700 shadow-sm'
                : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
            }`}
          >
            {/* Full-width Category Header Row */}
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <button
                type="button"
                onClick={() => toggleCategory(cat.id)}
                aria-expanded={isCatOpen}
                aria-controls={`cat-panel-${cat.id}`}
                className="flex-1 flex items-center gap-3 text-left min-h-[48px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl"
              >
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                  isCatOpen
                    ? 'bg-blue-600 text-white'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-blue-600 dark:text-blue-400'
                }`}>
                  <ToolCategoryIcon toolOrCat={{ id: cat.id, category: cat.id }} className="w-5 h-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 truncate">
                      {cat.label}
                    </span>
                    <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                      {catTools.length} tools
                    </span>
                  </div>
                  {!compact && (
                    <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 line-clamp-1 mt-0.5">
                      {cat.description}
                    </p>
                  )}
                </div>

                <span className="text-neutral-500 dark:text-neutral-400 shrink-0 p-1">
                  {isCatOpen ? (
                    <ChevronDown className="w-5 h-5 text-blue-600" />
                  ) : (
                    <ChevronRight className="w-5 h-5" />
                  )}
                </span>
              </button>

              {onSelectCategoryPage && !compact && (
                <a
                  href={cat.url}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectCategoryPage(cat.id);
                  }}
                  className="hidden md:inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 transition shrink-0 min-h-[40px]"
                  title={`View all tools in ${cat.label}`}
                >
                  <span>Open Studio</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Expandable Subfolders */}
            {isCatOpen && (
              <div
                id={`cat-panel-${cat.id}`}
                className="px-3 sm:px-4 pb-4 pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2"
              >
                {subfolders.map(folder => {
                  const folderKey = `${cat.id}::${folder.name}`;
                  const isFolderOpen = isFilteringByPlan || expandedFolders.has(folderKey) || filterCategory !== 'all';

                  return (
                    <div
                      key={folderKey}
                      className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/50 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleFolder(folderKey)}
                        aria-expanded={isFolderOpen}
                        className="w-full px-3 sm:px-4 py-2.5 flex items-center justify-between text-left hover:bg-neutral-100/80 dark:hover:bg-neutral-800/60 transition cursor-pointer min-h-[48px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {isFolderOpen ? (
                            <FolderOpen className="w-4 h-4 text-blue-600 shrink-0" />
                          ) : (
                            <Folder className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
                          )}
                          <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {folder.name}
                          </span>
                        </span>

                        <span className="flex items-center gap-2 shrink-0 ml-2">
                          <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                            {folder.tools.length}
                          </span>
                          {isFolderOpen ? (
                            <ChevronDown className="w-4 h-4 text-blue-600" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-neutral-400" />
                          )}
                        </span>
                      </button>

                      {isFolderOpen && (
                        <ul className="p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 border-t border-neutral-200/70 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                          {folder.tools.map(tool => (
                            <li key={tool.id}>
                              <a
                                href={tool.url}
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleToolActivation(tool);
                                }}
                                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm text-neutral-800 dark:text-neutral-100 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-700 dark:hover:text-blue-300 transition min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <ToolCategoryIcon
                                    toolOrCat={tool}
                                    className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0"
                                  />
                                  <span className="font-medium truncate">{tool.name}</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <FeaturePlanBadge toolId={tool.id} compact />
                                </span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
