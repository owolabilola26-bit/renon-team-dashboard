"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { createClient } from "@/lib/supabase";
import { useAuth } from "@/features/auth/AuthProvider";
import { useEffect, useState } from "react";
import Link from "next/link";

function StatsCard({ title, value, change }: { title: string; value: number; change?: string }) {
  return (
    <div className="rounded-lg border p-4">
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <div className="text-2xl font-bold">{value}</div>
      {change && <p className="text-xs text-success">{change}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_active", false)
      .then(({ count, error }) => {
        if (!error) setPendingCount(count ?? 0);
        setLoading(false);
      });
  }, [isAdmin, supabase]);

  return (
    <ProtectedPage>
      <PageHeader title="Dashboard" description="Your team's task and goal overview." />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
        <StatsCard title="Goals" value={0} change="+0" />
        <StatsCard title="Active Tasks" value={0} />
        <StatsCard title="Completed Tasks" value={0} />
      </div>

      {isAdmin && !loading && pendingCount > 0 && (
        <section className="mb-6 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Waiting for Approval</h2>
              <p className="text-sm text-muted-foreground">{pendingCount} person{pendingCount !== 1 ? "s" : ""} waiting for administrator approval.</p>
            </div>
            <Link href="/team" className="btn-primary">
              Review pending accounts
            </Link>
          </div>
        </section>
      )}

      <section className="mb-6">
        <h2 className="text-lg font-semibold mb-4">Welcome back</h2>
        <p className="text-muted-foreground">Select Tasks, Monthly Goals, or Activity from the sidebar to get started.</p>
      </section>
    </ProtectedPage>
  );
}
