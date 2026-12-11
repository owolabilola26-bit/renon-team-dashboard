"use client";

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { SymbolMark } from '@/components/common/Logo';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { ToastProvider } from '@/components/common/Toast';
import { Sidebar } from './Sidebar';

/**
 * The frame around every signed in page: a fixed sidebar on large screens,
 * and a top bar with a slide-in menu on tablets and phones.
 * Also hosts the toast messages ("Profile saved.") for every page inside it.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    setCollapsed(document.documentElement.dataset.sidebarCollapsed === 'true');
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.documentElement.dataset.sidebarCollapsed = String(next);
    try { window.localStorage.setItem('renon-sidebar-collapsed', String(next)); } catch { /* storage may be unavailable */ }
  };
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const menuButtonToRestore = menuButtonRef.current;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.querySelector<HTMLElement>('button, a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      menuButtonToRestore?.focus();
    };
  }, [open]);

  return (
    <ToastProvider>
      <div className="app-frame min-h-dvh">
        <aside className="app-sidebar fixed inset-y-0 left-0 z-20 hidden w-64 border-r-2 border-line bg-surface lg:block">
          <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
        </aside>

        <div className="app-main-shell min-w-0 lg:ml-64">
          <div className="sticky top-0 z-30 flex min-h-14 items-center justify-start gap-3 border-b-2 border-line bg-surface px-3 pt-[env(safe-area-inset-top)] sm:px-4 lg:hidden">
            <button ref={menuButtonRef} type="button" onClick={() => setOpen(true)} className="btn-secondary min-h-11 min-w-11 px-3" aria-label="Open navigation menu" title="Open navigation menu" aria-controls="mobile-navigation-drawer" aria-expanded={open}>
              <SymbolMark className="h-5" />
            </button>
            <ThemeToggle className="ml-auto" />
          </div>

          {open && (
            <div className="fixed inset-0 z-40 lg:hidden">
              <button type="button" className="sidebar-drawer-backdrop absolute inset-0" onClick={() => setOpen(false)} aria-label="Close menu" />
              <aside ref={drawerRef} id="mobile-navigation-drawer" role="dialog" aria-modal="true" aria-label="Navigation menu" tabIndex={-1} className="sidebar-drawer absolute inset-y-0 left-0 h-dvh w-72 max-w-[88vw] border-r-2 border-line bg-surface">
                <Sidebar onNavigate={() => setOpen(false)} />
              </aside>
            </div>
          )}

          <main className="app-main min-w-0">
            <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
              {children}
            </div>
          </main>
        </div>

      </div>
    </ToastProvider>
  );
}
