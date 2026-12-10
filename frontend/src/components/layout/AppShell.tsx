"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { SymbolMark } from '@/components/common/Logo';
import { ToastProvider } from '@/components/common/Toast';
import { ThemeToggle } from '@/components/common/ThemeToggle';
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
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <ToastProvider>
      <div className="app-frame min-h-dvh">
        <aside className="app-sidebar fixed inset-y-0 left-0 z-20 w-16 border-r-2 border-line bg-surface lg:w-64">
          <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
        </aside>

        <div className="app-main-shell min-w-0 lg:ml-64">
          <div className="flex items-center justify-between border-b-2 border-line bg-surface px-3 py-2 sm:px-4 lg:hidden">
            <SymbolMark className="h-5" />
            <div className="flex items-center gap-1 sm:gap-2">
              <ThemeToggle className="theme-toggle-mobile" />
              <button type="button" onClick={() => setOpen(true)} className="btn-secondary min-w-11 px-2" aria-label="Open expanded menu" aria-expanded={open}>
                <Menu size={18} aria-hidden />
              </button>
            </div>
          </div>

          {open && (
            <div className="fixed inset-0 z-40 lg:hidden">
              <button type="button" className="sidebar-drawer-backdrop absolute inset-0" onClick={() => setOpen(false)} aria-label="Close menu" />
              <aside className="sidebar-drawer absolute inset-y-0 left-0 h-dvh w-72 max-w-[85vw] border-r-2 border-line bg-surface">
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
