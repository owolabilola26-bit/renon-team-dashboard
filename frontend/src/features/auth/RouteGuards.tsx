"use client";

import { useAuth } from './AuthProvider';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Administrator-only wrapper. Members are sent to the dashboard. */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isAdmin) router.replace('/');
  }, [isAdmin, router]);

  if (!isAdmin) return null;
  return <>{children}</>;
}
