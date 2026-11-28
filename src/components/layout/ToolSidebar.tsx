import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useSession } from '../../context/SessionContext';
import {
  PLATFORM_CATEGORIES,
  PLATFORM_TOOLS,
  getPlatformToolsByCategory,
  getSubcategoryFolders,
  searchPlatformTools,
} from '../../data/platformTools';
import {
  Sparkles,
  Maximize2,
  FileDown,
  Smartphone,
  Repeat,
  FileCode2,
  PenTool,
  Zap,
  Eraser,
  Sliders,
  Crop,
  Share2,
  Stamp,
  LayoutGrid,
  Palette,
  IdCard,
  SunMedium,
  Wand2,
  FileSearch,
  ShieldCheck,
  EyeOff,
  AppWindow,
  Binary,
  FileCode,
  Camera,
  Search,
  X,
  PanelLeftClose,
  PanelLeft,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Layers,
  RotateCw,
  Type,
  Grid,
  FileText,
  Film,
  Clapperboard,
  Music,
  Table,
  Presentation,
  Wrench,
  Image as ImageIcon,
} from 'lucide-react';

export const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Sparkles,
  Maximize2,
  FileDown,
  Smartphone,
  Repeat,
  FileCode2,
  PenTool,
  Zap,
  Eraser,
  Sliders,
  Crop,
  Share2,
  Stamp,
  LayoutGrid,
  Palette,
  IdCard,
  SunMedium,
  Wand2,
  FileSearch,
  ShieldCheck,
  EyeOff,
  AppWindow,
  Binary,
  FileCode,
  Camera,
  RotateCw,
  Type,
  Grid,
  FileText,
  Film,
  Clapperboard,
  Music,
  Table,
  Presentation,
  Wrench,
  Image: ImageIcon,
};

interface ToolSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
}

export const ToolSidebar: React.FC<ToolSidebarProps> = ({
  isCollapsed = false,
  onToggleCollapse,
  isMobileDrawer = false,
  onCloseMobile,
}) => {
  const {
    activeUtilityId,
    activePlatformToolId,
    setActiveUtilityId,
    selectPlatformTool,
    selectPlatformCategory,
    isDirectoryOpen,
    setIsDirectoryOpen,
  } = useSession();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCat, setExpandedCat] = useState<string | null>('pdf-tools');
  const [expandedSubfolder, setExpandedSubfolder] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const searchResults = useMemo(() => searchPlatformTools(searchQuery, 20), [searchQuery]);
  const activeToolKey = activePlatformToolId || activeUtilityId;

  const containerClasses = isMobileDrawer
    ? 'w-full h-full flex flex-col bg-white dark:bg-neutral-950 overflow-hidden'
    : `hidden md:flex ${
        isCollapsed ? 'w-16 items-center' : 'w-68'
      } h-full bg-white dark:bg-neutral-950 border-r border-neutral-200 dark:border-neutral-800 flex-col shrink-0 select-none z-20 transition-all duration-200`;

  return (
    <aside className={containerClasses}>
      {/* Sidebar Top Toggle */}
      {!isMobileDrawer && (
        <div
          className={`flex items-center ${
            isCollapsed ? 'justify-center py-3' : 'justify-between px-3.5 py-2.5'
          } border-b border-neutral-100 dark:border-neutral-800`}
        >
          {!isCollapsed && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Studios
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                {PLATFORM_TOOLS.length}
              </span>
            </div>
          )}

          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
              title={isCollapsed ? 'Expand Studios Sidebar' : 'Collapse Sidebar'}
              aria-label="Toggle studios sidebar"
            >
              {isCollapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}
        </div>
      )}

      {/* Collapsed Rail View */}
      {isCollapsed && !isMobileDrawer ? (
        <div className="flex-1 overflow-y-auto py-3 space-y-1.5 flex flex-col items-center w-full">
          {PLATFORM_CATEGORIES.map(cat => {
            const Icon = ICON_MAP[cat.icon] || FileText;
            const isOpen = expandedCat === cat.id;
            return (
              <div key={cat.id} className="relative group">
                <button
                  onClick={() => {
                    selectPlatformCategory(cat.id);
                    if (onToggleCollapse) onToggleCollapse();
                    setExpandedCat(cat.id);
                  }}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
                    isOpen
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'
                  }`}
                  aria-label={cat.label}
                >
                  <Icon className="w-4 h-4" />
                </button>
                <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap px-2.5 py-1 rounded-lg bg-neutral-900 text-white text-xs font-medium shadow-lg">
                  {cat.label}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Search + Directory Link */}
          <div className="p-3 border-b border-neutral-100 dark:border-neutral-800 space-y-2">
            <button
              onClick={() => {
                setIsDirectoryOpen(!isDirectoryOpen);
                if (isMobileDrawer && onCloseMobile) onCloseMobile();
              }}
              className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between transition cursor-pointer border min-h-[40px] ${
                isDirectoryOpen
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900'
                  : 'bg-neutral-50 dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'
              }`}
            >
              <span className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600 shrink-0" />
                <span>All Tools</span>
              </span>
              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                {PLATFORM_TOOLS.length}
              </span>
            </button>

            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools... (/)"
                aria-label="Sidebar tool search"
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-neutral-50 dark:bg-neutral-900 focus:bg-white dark:focus:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-blue-500 min-h-[40px]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  aria-label="Clear sidebar search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Highlighted Quick Converter Shortcut */}
            <button
              onClick={() => {
                setActiveUtilityId('document-converter');
                if (isMobileDrawer && onCloseMobile) onCloseMobile();
              }}
              className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between transition cursor-pointer border min-h-[40px] ${
                activeUtilityId === 'document-converter' && !activePlatformToolId
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Document Converter Suite</span>
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/80 dark:bg-neutral-900 text-blue-700 dark:text-blue-300 font-bold shrink-0">
                PRO
              </span>
            </button>
          </div>

          {/* Search Matches OR Expandable Category/Subfolder Tree */}
          <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1.5">
            {searchQuery.trim() ? (
              searchResults.length > 0 ? (
                <div className="space-y-1">
                  {searchResults.map(tool => (
                    <a
                      key={tool.id}
                      href={tool.url}
                      onClick={(e) => {
                        e.preventDefault();
                        selectPlatformTool(tool);
                        if (isMobileDrawer && onCloseMobile) onCloseMobile();
                      }}
                      className={`block px-2.5 py-2 rounded-xl text-xs transition ${
                        activeToolKey === tool.id
                          ? 'bg-blue-600 text-white font-bold'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      <div className="font-semibold truncate">{tool.name}</div>
                      <div className={`text-[10px] truncate ${activeToolKey === tool.id ? 'text-blue-100' : 'text-neutral-400'}`}>
                        {tool.subcategory}
                      </div>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-neutral-400">No tools matched.</div>
              )
            ) : (
              PLATFORM_CATEGORIES.map(cat => {
                const isCatOpen = expandedCat === cat.id;
                const catTools = getPlatformToolsByCategory(cat.id);
                const folders = getSubcategoryFolders(cat.id);
                const CatIcon = ICON_MAP[cat.icon] || FileText;

                return (
                  <div key={cat.id} className="rounded-xl border border-neutral-200/70 dark:border-neutral-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedCat(isCatOpen ? null : cat.id)}
                      aria-expanded={isCatOpen}
                      className={`w-full px-2.5 py-2 flex items-center justify-between text-left transition cursor-pointer min-h-[42px] ${
                        isCatOpen
                          ? 'bg-neutral-100 dark:bg-neutral-800/80 text-neutral-900 dark:text-neutral-100 font-bold'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-300 font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <CatIcon className={`w-3.5 h-3.5 shrink-0 ${isCatOpen ? 'text-blue-600' : 'text-neutral-400'}`} />
                        <span className="text-xs truncate">{cat.label}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0 ml-1">
                        <span className="text-[10px] font-mono text-neutral-400">{catTools.length}</span>
                        {isCatOpen ? <ChevronDown className="w-3.5 h-3.5 text-neutral-400" /> : <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />}
                      </span>
                    </button>

                    {isCatOpen && (
                      <div className="px-1.5 py-1.5 space-y-1 bg-white dark:bg-neutral-950 border-t border-neutral-100 dark:border-neutral-800">
                        {folders.map(folder => {
                          const fKey = `${cat.id}::${folder.name}`;
                          const isFOpen = expandedSubfolder === fKey;
                          return (
                            <div key={fKey}>
                              <button
                                type="button"
                                onClick={() => setExpandedSubfolder(isFOpen ? null : fKey)}
                                aria-expanded={isFOpen}
                                className="w-full px-2 py-1.5 rounded-lg flex items-center justify-between text-left text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-h-[36px]"
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  {isFOpen ? <FolderOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" /> : <Folder className="w-3.5 h-3.5 text-neutral-400 shrink-0" />}
                                  <span className="truncate">{folder.name}</span>
                                </span>
                                <span className="text-[10px] font-mono text-neutral-400 shrink-0">({folder.tools.length})</span>
                              </button>

                              {isFOpen && (
                                <ul className="pl-3 pr-1 py-1 space-y-0.5 border-l border-neutral-200 dark:border-neutral-800 ml-3.5">
                                  {folder.tools.map(t => {
                                    const selected = activeToolKey === t.id || (t.legacyUtilityId && activeUtilityId === t.legacyUtilityId && !activePlatformToolId);
                                    return (
                                      <li key={t.id}>
                                        <a
                                          href={t.url}
                                          onClick={(e) => {
                                            e.preventDefault();
                                            selectPlatformTool(t);
                                            if (isMobileDrawer && onCloseMobile) onCloseMobile();
                                          }}
                                          className={`block px-2.5 py-2 rounded-lg text-xs truncate transition min-h-[38px] ${
                                            selected
                                              ? 'bg-blue-600 text-white font-semibold'
                                              : 'text-neutral-700 dark:text-neutral-300 hover:bg-blue-50 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'
                                          }`}
                                        >
                                          {t.name}
                                        </a>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </aside>
  );
};
