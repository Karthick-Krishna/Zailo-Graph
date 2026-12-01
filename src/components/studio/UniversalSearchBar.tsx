import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  PlatformTool,
  POPULAR_PLATFORM_TOOLS,
  getPlatformCategoryById,
  getPlatformToolById,
  searchPlatformTools,
} from '../../data/platformTools';
import { getRequiredPlanForTool } from '../../data/subscriptionPlans';
import { useAuth } from '../../context/AuthContext';
import { FeaturePlanBadge, ToolCategoryIcon } from '../ui/DesignSystem';
import { Search, X, ArrowRight, CornerDownLeft, Clock } from 'lucide-react';

const RECENT_TOOLS_KEY = 'zailograph_recent_searched_tools_v1';

interface UniversalSearchBarProps {
  onSelectTool: (tool: PlatformTool) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}

export const UniversalSearchBar: React.FC<UniversalSearchBarProps> = ({
  onSelectTool,
  placeholder = 'Search for a tool... Try PDF to Word',
  autoFocus = false,
  className = '',
}) => {
  const { isUtilityUnlocked, startPlanSelection } = useAuth();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_TOOLS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(0, 4);
      }
    } catch {}
    return [];
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const searchResults = useMemo(() => searchPlatformTools(query, 10), [query]);

  const recentTools = useMemo(
    () => recentIds.map(id => getPlatformToolById(id)).filter((t): t is PlatformTool => Boolean(t)),
    [recentIds]
  );

  const displayList: PlatformTool[] = query.trim().length > 0
    ? searchResults
    : recentTools.length > 0
    ? recentTools
    : POPULAR_PLATFORM_TOOLS.slice(0, 5);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onGlobalKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onGlobalKey);
    };
  }, []);

  const choose = (tool: PlatformTool) => {
    const updated = [tool.id, ...recentIds.filter(id => id !== tool.id)].slice(0, 4);
    setRecentIds(updated);
    try { localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(updated)); } catch {}
    setQuery('');
    setIsOpen(false);
    if (!isUtilityUnlocked(tool.id)) {
      startPlanSelection(getRequiredPlanForTool(tool.id));
      return;
    }
    onSelectTool(tool);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen || displayList.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => (i + 1) % displayList.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => (i - 1 + displayList.length) % displayList.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (displayList[activeIndex]) choose(displayList[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const showSuggestions = isOpen && (query.trim().length > 0 || displayList.length > 0);

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <div className="relative flex items-center">
        <Search className="w-4 h-4 sm:w-5 sm:h-5 text-neutral-400 absolute left-3.5 sm:left-4 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showSuggestions}
          aria-autocomplete="list"
          aria-label="Search for a tool"
          autoFocus={autoFocus}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-10 sm:pl-12 pr-10 sm:pr-20 py-2.5 sm:py-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-sm sm:text-base text-neutral-900 dark:text-neutral-100 placeholder-neutral-500 shadow-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition min-h-[46px] sm:min-h-[52px]"
        />
        <div className="absolute right-3 flex items-center gap-2">
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-2 rounded-xl text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block px-2 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-mono text-neutral-500">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {/* Live Results / Empty-State Suggestions */}
      {showSuggestions && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-2 z-50 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden max-h-[380px] overflow-y-auto text-left"
        >
          {query.trim().length === 0 && (
            <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-950/60 border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              {recentTools.length > 0 ? (
                <>
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Recent Tools</span>
                </>
              ) : (
                <span>Popular Suggestions</span>
              )}
            </div>
          )}

          {displayList.length > 0 ? (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {displayList.map((tool, idx) => {
                const cat = getPlatformCategoryById(tool.category);
                const isActive = idx === activeIndex;
                return (
                  <li key={tool.id}>
                    <a
                      href={tool.url}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={(e) => {
                        e.preventDefault();
                        choose(tool);
                      }}
                      className={`px-4 py-3 flex items-center justify-between gap-3 transition min-h-[48px] ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <ToolCategoryIcon toolOrCat={tool} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {tool.name}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                            {cat?.label} &middot; {tool.shortDesc}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <FeaturePlanBadge toolId={tool.id} />
                        <span className="hidden sm:inline-block text-xs font-mono px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                          {tool.outputLabel}
                        </span>
                        {isActive ? (
                          <CornerDownLeft className="w-4 h-4 text-blue-600" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-neutral-400" />
                        )}
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                No tools matched "{query}"
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Try everyday words like "combine PDF", "make PDF smaller", "remove photo location", or "convert video".
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
