'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Leaf, Menu, X } from 'lucide-react';
import type { PerspectiveThemeKey } from '@/components/ui/ThemeTokens';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  badgeTone?: 'accent' | 'amber' | 'rose' | 'slate';
}

interface AppShellProps {
  title: string;
  subtitle?: string;
  theme?: 'dashboard' | PerspectiveThemeKey;
  headerActions?: React.ReactNode;
  headerMeta?: React.ReactNode;
  navItems?: NavItem[];
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
  sidebarFooter?: React.ReactNode;
  children: React.ReactNode;
}

const BADGE_CLASSES: Record<NonNullable<NavItem['badgeTone']>, string> = {
  accent:
    'border-[var(--gd-accent-border)] bg-[var(--gd-accent-highlight)] text-[var(--gd-accent-deep)]',
  amber: 'border-amber-200 bg-amber-50 text-[var(--gd-warning)]',
  rose: 'border-red-200 bg-red-50 text-[var(--gd-failure)]',
  slate: 'border-slate-200 bg-slate-100 text-[var(--gd-success)]',
};

export function AppShell({
  title,
  subtitle,
  theme = 'dashboard',
  headerActions,
  headerMeta,
  navItems,
  activeNavId,
  onSelectNav,
  sidebarFooter,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderSidebarContent = (onAfterSelect?: () => void) => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="border-b border-[var(--gd-border)] px-5 py-4">
          <Link href="/" className="flex items-center gap-3 text-slate-900 no-underline">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--gd-accent)] text-white shadow-xs transition-colors">
              <Leaf className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-base font-bold tracking-tight text-slate-900">
                GreenDecision
              </span>
              <span className="block truncate text-xs font-medium text-[var(--gd-accent-deep)]">
                Sistem Pendukung Keputusan
              </span>
            </div>
          </Link>
        </div>

        {navItems && navItems.length > 0 && (
          <nav aria-label="Menu Ruang Kerja" className="space-y-1 p-3">
            {navItems.map((item) => {
              const active = item.id === activeNavId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectNav?.(item.id);
                    onAfterSelect?.();
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                    active
                      ? 'bg-[var(--gd-accent-soft)] font-semibold text-[var(--gd-accent-deep)] ring-1 ring-[var(--gd-accent-border)]'
                      : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className={active ? 'text-[var(--gd-accent)]' : 'text-slate-500'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        BADGE_CLASSES[item.badgeTone ?? 'slate']
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {sidebarFooter && (
        <div className="border-t border-[var(--gd-border)] bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-600">
          {sidebarFooter}
        </div>
      )}
    </div>
  );

  return (
    <div data-theme={theme} className="min-h-screen bg-[var(--gd-bg)] text-[var(--gd-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--gd-accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Lewati ke konten utama
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden w-68 shrink-0 border-r border-[var(--gd-border)] bg-white lg:block">
          <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarContent()}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className="no-print fixed inset-0 z-40 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
          >
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 w-72 max-w-[85vw] border-r border-[var(--gd-border)] bg-white shadow-xl">
              <div className="flex justify-end p-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {renderSidebarContent(() => setMobileMenuOpen(false))}
            </div>
          </div>
        )}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 border-b border-[var(--gd-border)] bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Buka menu navigasi"
                  className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="mt-0.5 truncate text-xs text-slate-600 sm:text-sm">
                      {subtitle}
                    </p>
                  )}
                  {headerMeta && <div className="mt-2 flex flex-wrap gap-2">{headerMeta}</div>}
                </div>
              </div>
              {headerActions && (
                <div className="flex flex-wrap items-center gap-2.5">{headerActions}</div>
              )}
            </div>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full min-w-0 max-w-7xl flex-1 p-4 sm:p-6 lg:p-8"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
