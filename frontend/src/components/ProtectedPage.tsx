"use client";

import { useAuth } from "@/features/auth/AuthProvider";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { FullScreenMessage, LoadingScreen } from "@/components/common/FullScreenMessage";

export function ProtectedPage({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { status, isAdmin, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (status === 'loading') return;
    if (status === 'signed_out') { router.replace('/login'); return; }
    if (requireAdmin && !isAdmin) { router.replace('/'); return; }
  }, [status, isAdmin, router, pathname, requireAdmin]);

  if (!mounted || status === 'loading') return <LoadingScreen />;
  if (status === 'signed_out') return null;

  // Pending approval (signed up but not yet active) — show waiting screen
  if (status === 'inactive') {
    return (
      <FullScreenMessage title="Account not yet approved">
        <p>Your account is not active yet. The team coordinator will review and approve your access. Please check back soon.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-4">
          <button type="button" className="btn-secondary" onClick={() => void signOut()}>Sign out</button>
        </div>
      </FullScreenMessage>
    );
  }

  if (status === 'profile_error') {
    return (
      <FullScreenMessage title="We could not load your profile">
        Check your connection and try again. If it keeps happening, tell the team coordinator.
      </FullScreenMessage>
    );
  }

  return <AppShell>{children}</AppShell>;
}
