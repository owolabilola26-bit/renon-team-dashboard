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
  const { status, profile, isAdmin, signOut, refreshProfile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (status === 'loading') return;
    if (status === 'signed_out') { router.replace('/login'); return; }
    if (requireAdmin && status === 'ready' && !isAdmin) { router.replace('/'); return; }
  }, [status, isAdmin, router, pathname, requireAdmin]);

  if (!mounted || status === 'loading') return <LoadingScreen />;
  if (status === 'signed_out') return null;

  // Signed in but not active: either brand new (waiting for approval) or deactivated.
  if (status === 'inactive') {
    const wasApproved = Boolean(profile?.approved_at);
    return (
      <FullScreenMessage
        title={wasApproved ? "Your account is deactivated" : "Account not yet approved"}
        actions={<button type="button" className="btn-secondary" onClick={() => void signOut()}>Sign out</button>}
      >
        {wasApproved
          ? "Your access has been switched off. Ask the team coordinator if you think this is a mistake."
          : "Your account is waiting for the team coordinator to approve it. Please check back soon."}
      </FullScreenMessage>
    );
  }

  if (status === 'profile_error') {
    return (
      <FullScreenMessage
        title="We could not load your profile"
        actions={
          <>
            <button type="button" className="btn-primary" onClick={() => void refreshProfile()}>Try again</button>
            <button type="button" className="btn-secondary" onClick={() => void signOut()}>Sign out</button>
          </>
        }
      >
        Check your connection and try again. If it keeps happening, tell the team coordinator.
      </FullScreenMessage>
    );
  }

  // Never flash an admin page to a member while the redirect is happening.
  if (requireAdmin && !isAdmin) return <LoadingScreen />;

  return <AppShell>{children}</AppShell>;
}
