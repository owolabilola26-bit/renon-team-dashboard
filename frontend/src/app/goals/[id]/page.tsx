"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ProtectedPage } from "@/components/ProtectedPage";
import { FullScreenMessage, LoadingScreen } from "@/components/common/FullScreenMessage";
import { PageHeader } from "@/components/common/PageHeader";
import { TaskCard } from "@/components/common/TaskCard";
import { TextArea, TextField } from "@/components/common/Field";
import { getGoal, updateGoal, deleteGoal } from "@/services/taskService";
import type { GoalDetail } from "@/services/taskService";
import type { TaskWithDetails } from "@/services/taskService";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatDate } from "@/utils/text";

export default function GoalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [data, setData] = useState<GoalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", expected_outcome: "", month: "", deadline: "", status: "active" as "active" | "completed" | "archived" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getGoal(id);
      setData(result);
      if (result) setForm({ title: result.goal.title, expected_outcome: result.goal.expected_outcome, month: result.goal.month.slice(0, 7), deadline: result.goal.deadline ?? "", status: result.goal.status });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load this goal.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, TaskWithDetails[]>();
    for (const task of data?.tasks ?? []) {
      const name = task.owner?.display_name?.trim() || task.owner?.full_name || "Unassigned member";
      map.set(name, [...(map.get(name) ?? []), task]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [data]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!data) return;
    if (!form.title.trim() || !form.expected_outcome.trim() || !/^\d{4}-\d{2}$/.test(form.month)) {
      setError("Enter a title, expected outcome, and a valid month.");
      return;
    }
    if (form.status !== data.goal.status && (form.status === "completed" || form.status === "archived") && !window.confirm(`Mark this goal ${form.status}?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await updateGoal(data.goal.id, { title: form.title.trim(), expected_outcome: form.expected_outcome.trim(), month: `${form.month}-01`, deadline: form.deadline || null, status: form.status });
      setMessage("Goal saved.");
      setEditing(false);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to save this goal.");
    } finally {
      setBusy(false);
    }
  }

  async function removeGoal() {
    if (!data || !window.confirm("Delete this goal? Linked tasks will be moved to Unassigned to a goal.")) return;
    setBusy(true);
    setError(null);
    try {
      await deleteGoal(data.goal.id);
      router.push("/goals");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to delete this goal.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingScreen />;
  if (error && !data) return <FullScreenMessage title="Unable to load goal">{error}</FullScreenMessage>;
  if (!data) return <FullScreenMessage title="Goal not found">This goal may have been deleted or you may not have access.</FullScreenMessage>;

  return <ProtectedPage>
    <div className="space-y-6">
      <Link href="/goals" className="text-sm font-medium text-info underline">← Monthly goals</Link>
      <PageHeader title={data.goal.title} description={data.goal.expected_outcome} actions={isAdmin ? <><button type="button" className="btn-secondary min-h-11" onClick={() => setEditing((value) => !value)}>{editing ? "Cancel edit" : "Edit goal"}</button><button type="button" className="btn-secondary min-h-11 text-danger" onClick={() => void removeGoal()} disabled={busy}>Delete goal</button></> : undefined} />
      {error && <p role="alert" className="border-2 border-danger bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {message && <p role="status" className="border-2 border-success bg-success/10 p-3 text-sm text-success">{message}</p>}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Goal details">
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-xs font-medium text-muted">Month</h2><p className="mt-1 font-semibold">{new Date(`${data.goal.month.slice(0, 7)}-01T00:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p></div>
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-xs font-medium text-muted">Deadline</h2><p className="mt-1 font-semibold">{data.goal.deadline ? formatDate(data.goal.deadline) : "No deadline"}</p></div>
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-xs font-medium text-muted">Status</h2><p className="mt-1 font-semibold">{data.goal.status[0].toUpperCase() + data.goal.status.slice(1)}</p></div>
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-xs font-medium text-muted">Overall progress</h2><p className="mt-1 font-semibold">{data.progress}%</p><div className="mt-2 h-2 overflow-hidden border border-line bg-raised" role="progressbar" aria-label="Goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.progress}><div className="h-full bg-brand-blue" style={{ width: `${data.progress}%` }} /></div></div>
      </section>

      {editing && isAdmin && <form onSubmit={save} className="space-y-4 border-2 border-line bg-surface p-4 sm:p-5">
        <TextField label="Goal title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required maxLength={200} />
        <TextArea label="Expected outcome" value={form.expected_outcome} onChange={(event) => setForm({ ...form, expected_outcome: event.target.value })} required maxLength={1000} />
        <div className="grid gap-3 sm:grid-cols-3"><TextField label="Month" type="month" value={form.month} onChange={(event) => setForm({ ...form, month: event.target.value })} required /><TextField label="Deadline" type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /><label className="block text-sm font-medium">Status<select className="field mt-1" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as typeof form.status })}><option value="active">Active</option><option value="completed">Completed</option><option value="archived">Archived</option></select></label></div>
        <button className="btn-primary min-h-11" disabled={busy}>Save goal</button>
      </form>}

      <section className="space-y-4" aria-labelledby="goal-tasks-heading">
        <div><h2 id="goal-tasks-heading" className="text-xl font-semibold">Linked tasks</h2><p className="text-sm text-muted">{isAdmin ? "Tasks grouped by owner." : "Tasks you can access for this goal."}</p></div>
        {grouped.length ? grouped.map(([name, tasks]) => <section key={name} className="space-y-3"><h3 className="text-lg font-semibold">{name}</h3><div className="grid gap-3 sm:grid-cols-2">{tasks.map((task) => <TaskCard key={task.id} task={task} />)}</div></section>) : <p className="border-2 border-line bg-surface p-4 text-sm text-muted">No linked tasks are visible here yet.</p>}
      </section>
    </div>
  </ProtectedPage>;
}
