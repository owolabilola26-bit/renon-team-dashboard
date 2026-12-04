"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, X, Bell } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { WordMark } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { getDisplayName } from "@/utils/displayName";
import { adminNav, memberNav, type NavItem } from "./navItems";

/** The current page is highlighted using Next's router, so it is right on first load and on nested pages. */
function isCurrent(pathname: string, item: NavItem): boolean {
  if (item.end) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(item.to + "/");
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, isAdmin, signOut } = useAuth();
  const pathname = usePathname();
  const items = isAdmin ? adminNav : memberNav;
  if (!profile) return null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-6 pt-6">
        <Link href="/" onClick={onNavigate} aria-label="Renon home"><WordMark className="h-6" /></Link>
        {onNavigate && (
          <button type="button" onClick={onNavigate} className="p-2 lg:hidden" aria-label="Close menu"><X size={20} /></button>
        )}
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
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
                  className={`flex items-center gap-3 border-2 px-3 py-2.5 text-sm font-medium ${
                    current ? "border-ink bg-accent text-on-accent" : "border-transparent text-ink hover:bg-raised"
                  }`}
                >
                  <Icon size={18} aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="space-y-3 border-t-2 border-line p-4">
        <Link href="/profile" onClick={onNavigate} className="block min-w-0 hover:underline">
          <p className="truncate text-sm font-medium">{getDisplayName(profile)}</p>
          <p className="truncate text-xs text-muted">{profile.professional_role || "Add your professional role"}</p>
        </Link>
        {isAdmin && <p className="inline-block border-2 border-ink bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">Admin</p>}
        <div className="flex gap-2">
          <ThemeToggle className="flex-1" />
          <Link href="/notifications" onClick={onNavigate} className="px-3 py-2" aria-label="Notifications">
            <Bell size={18} aria-hidden />
          </Link>
          <button type="button" onClick={() => void signOut()} className="btn-secondary px-3" aria-label="Sign out"><LogOut size={16} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
