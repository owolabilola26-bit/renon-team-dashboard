"use client";

import Link from "next/link";
import { LogOut, X } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { WordMark } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { getDisplayName } from "@/utils/displayName";
import { adminNav, memberNav } from "./navItems";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, isAdmin, signOut } = useAuth();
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
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                href={to}
                onClick={onNavigate}
                className={`flex items-center gap-3 border-2 px-3 py-2.5 text-sm font-medium ${
                  typeof window !== 'undefined' && window.location.pathname === to
                    ? 'border-ink bg-accent text-on-accent'
                    : 'border-transparent text-ink hover:bg-raised'
                }`}
              >
                <Icon size={18} aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-3 border-t-2 border-line p-4">
        <Link href="/profile" onClick={onNavigate} className="block min-w-0 hover:underline">
          <p className="truncate text-sm font-medium">{getDisplayName(profile)}</p>
          <p className="truncate text-xs text-muted">{profile.professional_role || 'Add your professional role'}</p>
        </Link>
        {isAdmin && <p className="inline-block border-2 border-ink bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">Admin</p>}
        <div className="flex gap-2">
          <ThemeToggle className="flex-1" />
          <button type="button" onClick={() => void signOut()} className="btn-secondary px-3" aria-label="Sign out"><LogOut size={16} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
