import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSession } from '../../context/SessionContext';
import { PLATFORM_CATEGORIES, PLATFORM_TOOLS } from '../../data/platformTools';
import { GoogleFreeLoginCallout, ToolCategoryIcon } from '../ui/DesignSystem';
import { ZailoGraphLogo } from '../common/ZailoGraphLogo';
import { UniversalSearchBar } from '../studio/UniversalSearchBar';
import {
  Trash2,
  LogOut,
  ChevronDown,
  Keyboard,
  Undo2,
  Redo2,
  Settings,
  Search,
  Menu,
  X,
  FolderTree,
  Star,
  HelpCircle,
} from 'lucide-react';

interface HeaderProps {
  onOpenShortcuts?: () => void;
  onOpenCommandPalette?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenShortcuts, onOpenCommandPalette }) => {
  const { user, isAuthInitializing, logout, openAuthModal, openSettings } = useAuth();
  const {
    images,
    clearWorkspace,
    undo,
    redo,
    canUndo,
    canRedo,
    activeHistory,
    activeHistoryIndex,
    setIsMobileToolsOpen,
    isDirectoryOpen,
    setIsDirectoryOpen,
    activeCategoryView,
    activePlatformToolId,
    selectPlatformCategory,
    selectPlatformTool,
    isAboutOpen,
    setIsAboutOpen,
    goHome,
    activeView,
    setActiveView,
    openHelpGuide,
  } = useSession();

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showCategoriesMenu, setShowCategoriesMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const categoriesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
      if (categoriesRef.current && !categoriesRef.current.contains(e.target as Node)) {
        setShowCategoriesMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowUserMenu(false);
        setShowCategoriesMenu(false);
        setShowMobileMenu(false);
        setShowSearchModal(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isHomeActive =
    activeView === 'studio' &&
    !isDirectoryOpen &&
    !activeCategoryView &&
    !isAboutOpen &&
    !activePlatformToolId;

  const navItems: Array<{ label: string; href: string; active: boolean; onClick: () => void }> = [
    {
      label: 'Home',
      href: '/',
      active: isHomeActive,
      onClick: () => { goHome(); setShowMobileMenu(false); },
    },
    {
      label: 'Explore Features',
      href: '/tools',
      active: isDirectoryOpen && activeView !== 'feedback',
      onClick: () => {
        setIsAboutOpen(false);
        selectPlatformCategory(null);
        selectPlatformTool(null);
        setIsDirectoryOpen(true);
        setShowMobileMenu(false);
        try { window.history.pushState(null, '', '/tools'); } catch {}
      },
    },
    {
      label: 'Free Features',
      href: '/free-features',
      active: false,
      onClick: () => {
        goHome();
        setShowMobileMenu(false);
        try { window.history.pushState(null, '', '/free-features'); } catch {}
        setTimeout(() => {
          document.getElementById('free-features')?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      },
    },
    {
      label: 'Subscriptions',
      href: '/subscriptions',
      active: activeView === 'subscriptions',
      onClick: () => {
        selectPlatformCategory(null);
        selectPlatformTool(null);
        setIsDirectoryOpen(false);
        setIsAboutOpen(false);
        setActiveView('subscriptions');
        setShowMobileMenu(false);
        try { window.history.pushState(null, '', '/subscriptions'); } catch {}
      },
    },
    {
      label: 'Reviews',
      href: '/feedback',
      active: activeView === 'feedback',
      onClick: () => {
        selectPlatformCategory(null);
        selectPlatformTool(null);
        setIsDirectoryOpen(false);
        setIsAboutOpen(false);
        setActiveView('feedback');
        setShowMobileMenu(false);
        try { window.history.pushState(null, '', '/feedback'); } catch {}
      },
    },
    {
      label: 'About',
      href: '/about',
      active: isAboutOpen && activeView !== 'feedback',
      onClick: () => {
        selectPlatformCategory(null);
        selectPlatformTool(null);
        setIsDirectoryOpen(false);
        setIsAboutOpen(true);
        setShowMobileMenu(false);
      },
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-neutral-200 select-none">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 xl:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 lg:gap-3 xl:gap-5">
          {/* Left: Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              goHome();
            }}
            className="flex items-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl"
            aria-label="Zailo Graph Home"
          >
            <ZailoGraphLogo size="sm" showText={true} hideTextOnMobile={false} />
          </a>

          {/* Center: Clean Desktop Navigation (zero overlap guaranteed across all widths) */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center justify-center gap-0.5 xl:gap-1.5 flex-1 min-w-0 px-1"
          >
            {navItems.slice(0, 2).map(item => {
              const compactLabel = item.label === 'Explore Features' ? 'Features' : item.label;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    item.onClick();
                  }}
                  aria-current={item.active ? 'page' : undefined}
                  className={`px-2 xl:px-2.5 2xl:px-3 py-1.5 rounded-xl text-[13px] xl:text-sm font-medium transition whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    item.active
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <span className="2xl:hidden">{compactLabel}</span>
                  <span className="hidden 2xl:inline">{item.label}</span>
                </a>
              );
            })}

            {/* 10 Studios Categories Dropdown */}
            <div className="relative shrink-0" ref={categoriesRef}>
              <button
                type="button"
                onClick={() => setShowCategoriesMenu(v => !v)}
                aria-expanded={showCategoriesMenu}
                aria-haspopup="menu"
                className={`px-2 xl:px-2.5 2xl:px-3 py-1.5 rounded-xl text-[13px] xl:text-sm font-medium transition whitespace-nowrap inline-flex items-center gap-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  activeCategoryView
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span>Categories</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCategoriesMenu ? 'rotate-180' : ''}`} />
              </button>

              {showCategoriesMenu && (
                <div
                  role="menu"
                  aria-label="All 10 Studios"
                  className="absolute left-0 mt-2 w-80 bg-white rounded-2xl border border-neutral-200 shadow-2xl p-2 z-50 grid grid-cols-1 gap-0.5 max-h-[75vh] overflow-y-auto"
                >
                  {PLATFORM_CATEGORIES.map(cat => {
                    const count = PLATFORM_TOOLS.filter(t => t.category === cat.id).length;
                    return (
                      <a
                        key={cat.id}
                        role="menuitem"
                        href={cat.url}
                        onClick={(e) => {
                          e.preventDefault();
                          setShowCategoriesMenu(false);
                          selectPlatformCategory(cat.id);
                        }}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition ${
                          activeCategoryView === cat.id
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-neutral-800 hover:bg-neutral-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <ToolCategoryIcon toolOrCat={{ id: cat.id, category: cat.id }} className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="truncate font-medium">{cat.label}</span>
                        </span>
                        <span className="text-[11px] font-mono text-neutral-400 shrink-0">{count}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {navItems.slice(2).map(item => {
              const compactLabel =
                item.label === 'Free Features'
                  ? 'Free'
                  : item.label === 'Subscriptions'
                  ? 'Plans'
                  : item.label;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    item.onClick();
                  }}
                  aria-current={item.active ? 'page' : undefined}
                  className={`px-2 xl:px-2.5 2xl:px-3 py-1.5 rounded-xl text-[13px] xl:text-sm font-medium transition whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    item.active
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <span className="2xl:hidden">{compactLabel}</span>
                  <span className="hidden 2xl:inline">{item.label}</span>
                </a>
              );
            })}
          </nav>

          {/* Right: Search, Help, Auth & Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onOpenCommandPalette) {
                  onOpenCommandPalette();
                } else {
                  setShowSearchModal(true);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 text-sm font-medium transition cursor-pointer min-w-[38px] sm:min-w-[40px] min-h-[38px] sm:min-h-[40px]"
              aria-label="Search tools"
              title="Search tools (⌘K)"
            >
              <Search className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="hidden xl:inline text-xs font-semibold whitespace-nowrap">Search</span>
              <kbd className="hidden xl:inline font-mono text-[9px] bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 rounded text-neutral-500">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => openHelpGuide(activePlatformToolId || undefined)}
              className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 text-blue-700 text-sm font-medium transition cursor-pointer min-w-[38px] sm:min-w-[40px] min-h-[38px] sm:min-h-[40px]"
              aria-label="Open Help and User Guide"
              title="Help & User Guide for All Features"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline text-xs font-semibold whitespace-nowrap">Help</span>
            </button>

            {!user && isAuthInitializing ? (
              <span
                aria-hidden="true"
                className="hidden sm:inline-flex w-32 h-9 rounded-xl bg-blue-50/80 border border-blue-100 animate-pulse shrink-0"
              />
            ) : (
              <GoogleFreeLoginCallout variant="pill" hideOnMobile={true} />
            )}

            {images.length > 0 && (
              <div className="hidden sm:flex items-center gap-0.5 px-1 py-0.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                <button
                  type="button"
                  onClick={undo}
                  disabled={!canUndo}
                  className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none cursor-pointer min-h-[34px] min-w-[34px] flex items-center justify-center"
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={!canRedo}
                  className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none cursor-pointer min-h-[34px] min-w-[34px] flex items-center justify-center"
                  title="Redo (Ctrl+Y)"
                  aria-label="Redo"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
                {activeHistory.length > 1 && (
                  <span className="text-xs font-mono text-neutral-500 px-1.5 border-l border-neutral-200 dark:border-neutral-700">
                    {activeHistoryIndex + 1}/{activeHistory.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={clearWorkspace}
                  className="p-1.5 rounded-lg text-neutral-500 hover:text-red-600 cursor-pointer min-h-[34px] min-w-[34px] flex items-center justify-center"
                  title="Clear workspace"
                  aria-label="Clear workspace"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Authenticated Subscription Account Menu (Sign In/Up happens exclusively via Subscription Plans) */}
            {user && (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  aria-expanded={showUserMenu}
                  aria-haspopup="true"
                  className="p-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer min-h-[40px]"
                  aria-label="User account menu"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name || user.email} referrerPolicy="no-referrer" className="w-6 h-6 rounded-full object-cover" />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                      {(user.email?.[0] || 'Z').toUpperCase()}
                    </div>
                  )}
                  <span className="hidden md:inline max-w-[100px] truncate">{user?.name || user?.email}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-neutral-400 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 py-2 z-[100]">
                    <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
                      <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{user.name || 'Zailo Graph Account'}</p>
                      <p className="text-xs font-mono text-neutral-500 truncate">{user.email}</p>
                    </div>
                    <div className="p-2 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          selectPlatformCategory(null);
                          selectPlatformTool(null);
                          setIsDirectoryOpen(false);
                          setIsAboutOpen(false);
                          setActiveView('profile');
                          setShowUserMenu(false);
                          try { window.history.pushState(null, '', '/profile'); } catch {}
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl flex items-center gap-2.5 cursor-pointer min-h-[40px]"
                      >
                        <FolderTree className="w-4 h-4 text-blue-600" />
                        <span>Profile &amp; Plan History</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { openSettings(); setShowUserMenu(false); }}
                        className="w-full px-3 py-2 text-left text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl flex items-center gap-2.5 cursor-pointer min-h-[40px]"
                      >
                        <Settings className="w-4 h-4 text-neutral-500" />
                        <span>Account Settings</span>
                      </button>
                      {user.isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            selectPlatformCategory(null);
                            selectPlatformTool(null);
                            setIsDirectoryOpen(false);
                            setIsAboutOpen(false);
                            setActiveView('admin');
                            setShowUserMenu(false);
                            try { window.history.pushState(null, '', '/admin'); } catch {}
                          }}
                          className="w-full px-3 py-2 text-left text-sm text-blue-700 hover:bg-blue-50 rounded-xl flex items-center gap-2.5 cursor-pointer min-h-[40px] font-semibold"
                        >
                          <Settings className="w-4 h-4 text-blue-600" />
                          <span>Admin Console</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          selectPlatformCategory(null);
                          selectPlatformTool(null);
                          setIsDirectoryOpen(false);
                          setIsAboutOpen(false);
                          setActiveView('feedback');
                          setShowUserMenu(false);
                          try { window.history.pushState(null, '', '/feedback'); } catch {}
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl flex items-center gap-2.5 cursor-pointer min-h-[40px]"
                      >
                        <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                        <span>Reviews &amp; Feedback</span>
                      </button>
                      {onOpenShortcuts && (
                        <button
                          type="button"
                          onClick={() => { onOpenShortcuts(); setShowUserMenu(false); }}
                          className="w-full px-3 py-2 text-left text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl flex items-center gap-2.5 cursor-pointer min-h-[40px]"
                        >
                          <Keyboard className="w-4 h-4 text-neutral-500" />
                          <span>Keyboard Shortcuts</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => { logout(); setShowUserMenu(false); }}
                        className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl flex items-center gap-2.5 cursor-pointer min-h-[40px]"
                      >
                        <LogOut className="w-4 h-4 text-red-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Hamburger Button (Accessible touch target) */}
            <button
              type="button"
              onClick={() => setShowMobileMenu(true)}
              className="lg:hidden inline-flex items-center justify-center p-1.5 sm:p-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 cursor-pointer min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] shrink-0"
              aria-label="Open navigation menu"
              aria-expanded={showMobileMenu}
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Accessible Global Quick-Search Modal */}
      {showSearchModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search tools"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-4 pt-16 sm:pt-24"
          onClick={() => setShowSearchModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl p-4 sm:p-6 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Find Any Tool
              </span>
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                aria-label="Close search"
                className="p-2 rounded-xl text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <UniversalSearchBar
              autoFocus
              onSelectTool={(t) => {
                setShowSearchModal(false);
                selectPlatformTool(t);
              }}
            />
          </div>
        </div>
      )}

      {/* Accessible Mobile Navigation Drawer */}
      {showMobileMenu && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="fixed inset-0 z-50 lg:hidden bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setShowMobileMenu(false)}
        >
          <div
            className="w-full max-w-xs h-full bg-white dark:bg-neutral-950 border-l border-neutral-200 dark:border-neutral-800 flex flex-col justify-between p-4 overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Menu</span>
                <button
                  type="button"
                  onClick={() => setShowMobileMenu(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-xl text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav aria-label="Mobile menu links" className="space-y-1">
                {navItems.map(item => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      item.onClick();
                    }}
                    className={`flex items-center px-4 py-3 rounded-xl text-sm font-medium min-h-[44px] transition ${
                      item.active
                        ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="space-y-1.5 pt-2 border-t border-neutral-100">
                <p className="px-4 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  10 Studios
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {PLATFORM_CATEGORIES.map(cat => (
                    <a
                      key={cat.id}
                      href={cat.url}
                      onClick={(e) => {
                        e.preventDefault();
                        setShowMobileMenu(false);
                        selectPlatformCategory(cat.id);
                      }}
                      className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-medium min-h-[42px] transition ${
                        activeCategoryView === cat.id
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      <ToolCategoryIcon toolOrCat={{ id: cat.id, category: cat.id }} className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="truncate">{cat.label}</span>
                    </a>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  openHelpGuide(activePlatformToolId || undefined);
                }}
                className="w-full px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold flex items-center gap-2.5 cursor-pointer min-h-[44px]"
              >
                <HelpCircle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Help &amp; Full User Guide</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  setIsMobileToolsOpen(true);
                }}
                className="w-full px-4 py-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 text-sm font-semibold flex items-center gap-2.5 cursor-pointer min-h-[44px]"
              >
                <FolderTree className="w-4 h-4 text-blue-600" />
                <span>Browse All Category Folders</span>
              </button>
            </div>

            <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
              {!user && !isAuthInitializing && (
                <>
                  <GoogleFreeLoginCallout variant="compact" />
                  <button
                    type="button"
                    onClick={() => {
                      goHome();
                      setShowMobileMenu(false);
                      setTimeout(() => {
                        document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
                      }, 60);
                    }}
                    className="w-full px-3 py-3 rounded-xl bg-neutral-900 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
                  >
                    View Subscription Plans
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
