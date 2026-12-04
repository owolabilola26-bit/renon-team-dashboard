"use client";

import { useState, useEffect, useCallback } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { createClient } from "@/lib/supabase";
import type { Profile } from "@/types/database";

export default function AdminPage() {
  const [pending, setPending] = useState<Profile[]>([]);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const supabase = createClient();

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [pendingResult, allResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("is_active", false).order("created_at", { ascending: true }),
      supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    ]);

    if (pendingResult.error) {
      setError(pendingResult.error.message);
    } else {
      setPending(pendingResult.data ?? []);
    }

    if (allResult.error) {
      setError(allResult.error.message);
    } else {
      setAllProfiles(allResult.data ?? []);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  async function approve(id: string) {
    setError(null);
    setSuccess(null);
    const { error: err } = await supabase.from("profiles").update({ is_active: true }).eq("id", id);
    if (err) {
      setError(err.message);
      return;
    }
    setSuccess("Account approved. The member can now sign in.");
    setPending(pending.filter((p) => p.id !== id));
    setAllProfiles(allProfiles.map((p) => (p.id === id ? { ...p, is_active: true } : p)));
  }

  async function deactivate(id: string) {
    // Get the current user's own profile id to prevent self-deactivation
    const { data: session } = await supabase.auth.getSession();
    const currentUserId = session?.session?.user?.id;
    if (id === currentUserId) {
      setError("You cannot deactivate your own account.");
      return;
    }

    setError(null);
    const { error: err } = await supabase.from("profiles").update({ is_active: false }).eq("id", id);
    if (err) {
      setError(err.message);
      return;
    }
    setSuccess("Account deactivated.");
    const deactivated = allProfiles.find((p) => p.id === id);
    if (deactivated) setPending([...pending, deactivated]);
    setAllProfiles(allProfiles.map((p) => (p.id === id ? { ...p, is_active: false } : p)));
  }

  if (loading) return <div className="p-4">Loading…</div>;

  return (
    <ProtectedPage requireAdmin>
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-5xl mx-auto">
          <PageHeader
            title="Admin"
            description="Team administration: approve pending members and manage accounts."
          />

        {error && (
          <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-md bg-success/10 text-success border border-success/20 text-sm">
            {success}
          </div>
        )}

        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Waiting for Approval</h2>
          <p className="text-sm text-muted mb-4">
            New accounts must be approved by an administrator before they can access the dashboard.
          </p>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-line">
                  <th className="pb-3 font-medium text-ink">Full name</th>
                  <th className="pb-3 font-medium text-ink">Email</th>
                  <th className="pb-3 font-medium text-ink">Registered</th>
                  <th className="pb-3 font-medium text-ink text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-muted-foreground">
                      No pending accounts.
                    </td>
                  </tr>
                ) : (
                  pending.map((p) => (
                    <tr key={p.id} className="border-line">
                      <td className="py-3">{p.full_name}</td>
                      <td className="py-3 text-muted-foreground">{p.email}</td>
                      <td className="py-3 text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => void approve(p.id)}
                          className="px-3 py-1 bg-success text-on-success rounded text-sm font-medium hover:bg-success/90"
                        >
                          Approve
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Team members</h2>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-line">
                  <th className="pb-3 font-medium text-ink">Full name</th>
                  <th className="pb-3 font-medium text-ink">Email</th>
                  <th className="pb-3 font-medium text-ink">Role</th>
                  <th className="pb-3 font-medium text-ink text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {allProfiles.map((p) => (
                  <tr key={p.id} className="border-line">
                    <td className="py-3">{p.full_name}</td>
                    <td className="py-3 text-muted-foreground">{p.email}</td>
                    <td className="py-3 text-muted-foreground">{p.is_admin ? "Admin" : "Member"}</td>
                    <td className="py-3 text-right">
                      {p.is_active ? (
                        <button
                          onClick={() => void deactivate(p.id)}
                          className={`px-3 py-1 rounded text-sm font-medium ${p.is_admin ? "bg-ink text-page" : "bg-danger text-white"} hover:bg-danger/90`}
                          disabled={false}
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          onClick={() => void approve(p.id)}
                          className="px-3 py-1 bg-success text-on-success rounded text-sm font-medium hover:bg-success/90"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
    </ProtectedPage>
  );
}
