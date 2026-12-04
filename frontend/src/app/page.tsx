"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import { countPendingProfiles } from "@/services/profileService";
import { getFirstName } from "@/utils/displayName";

export default function Dashboard() {
  return (
    <ProtectedPage>
      <DashboardContent />
    </ProtectedPage>
  );
}

function DashboardContent() {
  const { profile, isAdmin } = useAuth();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;
    countPendingProfiles().then(setPending).catch(() => setPending(0));
  }, [isAdmin]);

  if (!profile) return null;

  return (
    <>
      <PageHeader title={`Welcome back, ${getFirstName(profile)}`} description="Your team's task and goal overview." />

      {isAdmin && pending > 0 && (
        <section className="mb-6 flex flex-wrap items-center justify-between gap-4 border-2 border-ink bg-surface p-4" aria-label="Waiting for approval">
          <div>
            <h2 className="text-base">Waiting for approval</h2>
            <p className="text-sm text-muted">
              {pending} {pending === 1 ? "person is" : "people are"} waiting for you to approve their account.
            </p>
          </div>
          <Link href="/team" className="btn-primary">Review</Link>
        </section>
      )}

      <EmptyState title="Your task overview is coming next">
        Task, goal and progress numbers will appear here once tasks exist. For now you can complete your{" "}
        <Link href="/profile" className="underline">profile</Link> or look at the <Link href="/team" className="underline">team</Link>.
      </EmptyState>
    </>
  );
}
