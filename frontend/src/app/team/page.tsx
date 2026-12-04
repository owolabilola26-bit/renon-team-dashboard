"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Alert } from "@/components/common/Alert";
import { Avatar } from "@/components/common/Avatar";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { MemberCard } from "@/features/team/MemberCard";
import { EditMemberModal } from "@/features/team/EditMemberModal";
import { listProfiles, setProfileActive } from "@/services/profileService";
import { getDisplayName } from "@/utils/displayName";
import { formatDate } from "@/utils/text";
import type { Profile } from "@/types/database";

export default function TeamPage() {
  return (
    <ProtectedPage>
      <TeamContent />
    </ProtectedPage>
  );
}

function TeamContent() {
  const { profile: me, isAdmin, refreshProfile } = useAuth();
  const toast = useToast();
  const [members, setMembers] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [deactivating, setDeactivating] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setMembers(await listProfiles());
    } catch (e) {
      setError(e instanceof Error ? e.message : "We could not load the team.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Pending = signed up, never approved. Deactivated = approved before, switched off since.
  const { pending, active, deactivated } = useMemo(() => {
    const all = members ?? [];
    return {
      pending: all.filter((m) => !m.is_active && !m.approved_at),
      active: all.filter((m) => m.is_active),
      deactivated: all.filter((m) => !m.is_active && m.approved_at),
    };
  }, [members]);

  function replaceMember(updated: Profile) {
    setMembers((current) => current?.map((m) => (m.id === updated.id ? updated : m)) ?? null);
    if (updated.id === me?.id) void refreshProfile();
  }

  async function changeActive(member: Profile, activate: boolean, message: string) {
    setBusyId(member.id);
    try {
      replaceMember(await setProfileActive(member.id, activate));
      toast(message);
    } catch (e) {
      toast(e instanceof Error ? e.message : "That did not work. Please try again.", "error");
    } finally {
      setBusyId(null);
      setDeactivating(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Team members"
        description={isAdmin ? "Approve new people, edit profiles and manage access." : "Everyone on the Renon team, with their role and skills."}
      />

      {error && (
        <div className="mb-6 space-y-3">
          <Alert tone="error">{error}</Alert>
          <button type="button" className="btn-secondary" onClick={() => void load()}>Try again</button>
        </div>
      )}

      {!members && !error && <p className="text-sm text-muted" role="status">Loading the team…</p>}

      {isAdmin && pending.length > 0 && (
        <section className="mb-10" aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="mb-1 text-lg">Waiting for approval ({pending.length})</h2>
          <p className="mb-4 text-sm text-muted">These people signed up and cannot use the dashboard until you approve them. Only approve people you know.</p>
          <ul className="space-y-3">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4 border-2 border-line bg-surface p-4">
                <Avatar name={getDisplayName(p)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.full_name}</p>
                  <p className="truncate text-xs text-muted">{p.email}</p>
                  <p className="text-xs text-muted">Signed up {formatDate(p.created_at)}</p>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busyId === p.id}
                  onClick={() => void changeActive(p, true, `${p.full_name} approved. They can now sign in.`)}
                >
                  {busyId === p.id ? "Approving…" : "Approve"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {members && (
        <section aria-labelledby="team-heading">
          {isAdmin && <h2 id="team-heading" className="mb-4 text-lg">Team ({active.length})</h2>}
          {active.length === 0 ? (
            <EmptyState title="No active members yet">Approved people will appear here.</EmptyState>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {active.map((m) => (
                <MemberCard
                  key={m.id}
                  member={m}
                  isSelf={m.id === me?.id}
                  adminView={isAdmin}
                  busy={busyId === m.id}
                  onEdit={() => setEditing(m)}
                  onDeactivate={() => setDeactivating(m)}
                  onReactivate={() => void changeActive(m, true, `${getDisplayName(m)} is active again.`)}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {isAdmin && deactivated.length > 0 && (
        <section className="mt-10" aria-labelledby="deactivated-heading">
          <h2 id="deactivated-heading" className="mb-1 text-lg">Deactivated ({deactivated.length})</h2>
          <p className="mb-4 text-sm text-muted">These people cannot sign in. Their history is kept.</p>
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {deactivated.map((m) => (
              <MemberCard
                key={m.id}
                member={m}
                isSelf={false}
                adminView
                busy={busyId === m.id}
                onEdit={() => setEditing(m)}
                onDeactivate={() => setDeactivating(m)}
                onReactivate={() => void changeActive(m, true, `${getDisplayName(m)} is active again.`)}
              />
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <EditMemberModal
          member={editing}
          isSelf={editing.id === me?.id}
          onClose={() => setEditing(null)}
          onSaved={replaceMember}
        />
      )}

      {deactivating && (
        <ConfirmDialog
          title={`Deactivate ${getDisplayName(deactivating)}?`}
          confirmLabel="Deactivate"
          danger
          busy={busyId === deactivating.id}
          onCancel={() => setDeactivating(null)}
          onConfirm={() => void changeActive(deactivating, false, `${getDisplayName(deactivating)} was deactivated.`)}
        >
          They will not be able to sign in. Their tasks and history are kept, and you can reactivate them later.
        </ConfirmDialog>
      )}
    </div>
  );
}
