"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, X, Bell, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { WordMark, SymbolMark } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { getDisplayName } from "@/utils/displayName";
import { adminNav, memberNav, type NavItem } from "./navItems";

/** The current page is highlighted using Next's router, so it is right on first load and on nested pages. */
function isCurrent(pathname: string, item: NavItem): boolean {
  if (item.end) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(item.to + "/");
}

export function Sidebar({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const { profile, isAdmin, signOut } = useAuth();
  const pathname = usePathname();
  const items = isAdmin ? adminNav : memberNav;
  if (!profile) return null;

  return (
    <div className="flex h-dvh flex-col">
      <div className="sidebar-header flex items-center justify-between gap-2 px-4 pb-5 pt-6">
        <Link href="/" onClick={onNavigate} aria-label="Renon home" className="sidebar-brand min-w-0">
          <WordMark className="sidebar-wordmark h-6" />
          <SymbolMark className="sidebar-symbol hidden h-6" />
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="sidebar-collapse-toggle hidden shrink-0 items-center justify-center border-2 border-transparent p-2 text-ink hover:border-line hover:bg-raised focus-visible:border-ink lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
          </button>
        )}
        {onNavigate && (
          <button type="button" onClick={onNavigate} className="border-2 border-transparent p-2 hover:border-line hover:bg-raised focus-visible:border-ink lg:hidden" aria-label="Close menu"><X size={20} aria-hidden /></button>
        )}
      </div>

      <nav aria-label="Main" className="sidebar-navigation min-h-0 flex-1 overflow-y-auto px-3">
        <ul className="space-y-1">
          {items.map((item) => {
            const current = isCurrent(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <Link
                  href={item.to}
                  onClick={onNavigate}
                  aria-current={current ? "page" : undefined}
                  aria-label={item.label}
                  title={item.label}
                  className={`sidebar-nav-link flex items-center gap-3 border-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                    current ? "border-ink bg-accent text-on-accent" : "border-transparent text-ink hover:bg-raised"
                  }`}
                >
                  <Icon size={18} aria-hidden />
                  <span className="sidebar-label">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="sidebar-footer shrink-0 space-y-3 border-t-2 border-line px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="sidebar-profile-details min-w-0">
          <Link href="/profile" onClick={onNavigate} className="block min-w-0 hover:underline">
            <p className="truncate text-sm font-medium">{getDisplayName(profile)}</p>
            <p className="truncate text-xs text-muted">{profile.professional_role || "Add your professional role"}</p>
          </Link>
          {isAdmin && <p className="mt-2 inline-block border-2 border-ink bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">Admin</p>}
        </div>
        <div className="sidebar-theme">
          <ThemeToggle />
        </div>
        <div className="sidebar-utilities flex gap-2">
          <Link href="/notifications" onClick={onNavigate} className="flex items-center justify-center border-2 border-transparent px-3 py-2 hover:border-line hover:bg-raised focus-visible:border-ink" aria-label="Notifications" title="Notifications">
            <Bell size={18} aria-hidden />
          </Link>
          <button type="button" onClick={() => void signOut()} className="btn-secondary px-3" aria-label="Sign out" title="Sign out"><LogOut size={16} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
