import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  BookText,
  CheckSquare,
  GraduationCap,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  Repeat,
  Settings,
  Sun,
  Target,
  X,
} from 'lucide-react';
import type { AppLanguage, NavSection, ThemeMode } from '../types/models';
import { getT } from '../i18n/translations';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  lang: AppLanguage;
  theme: ThemeMode;
  onToggleTheme: () => void;
  userName: string;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: NavSection; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'tasks', icon: CheckSquare },
  { id: 'habits', icon: Repeat },
  { id: 'quran_prayer', icon: BookOpen },
  { id: 'study', icon: GraduationCap },
  { id: 'fitness', icon: Activity },
  { id: 'skills', icon: Lightbulb },
  { id: 'goals', icon: Target },
  { id: 'analytics', icon: BarChart3 },
  { id: 'journal', icon: BookText },
  { id: 'settings', icon: Settings },
];

export function AppShell({
  activeSection,
  onSelectSection,
  lang,
  theme,
  onToggleTheme,
  userName,
  children,
}: AppShellProps) {
  const t = getT(lang);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-surface border-e border-line sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-line flex items-center justify-between">
          <span className="font-display text-base font-semibold tracking-tight text-ink whitespace-nowrap">
            {t.appName}
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer text-start whitespace-nowrap ${
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.nav[id]}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line flex items-center justify-between gap-2">
          <span className="text-xs text-ink-secondary truncate">{userName}</span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? t.themeDark : t.themeLight}
            className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer shrink-0"
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Sun className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-surface border-e border-line h-full flex flex-col">
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <span className="font-display text-base font-semibold text-ink">{t.appName}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.close}
                className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, icon: Icon }) => {
                const active = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNav(id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 text-sm font-medium rounded-lg transition-colors cursor-pointer text-start min-h-[44px] ${
                      active
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.nav[id]}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Bar (<= 15% viewport height) */}
        <header className="lg:hidden sticky top-0 z-30 bg-surface border-b border-line px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="p-2 -ms-1 rounded-lg text-ink hover:bg-surface-muted cursor-pointer shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="font-display text-sm font-semibold text-ink truncate">
              {t.nav[activeSection]}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? t.themeDark : t.themeLight}
            className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted cursor-pointer shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Sun className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
