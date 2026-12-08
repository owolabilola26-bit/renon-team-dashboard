"use client";

import { useCallback, useEffect, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { TextField, TextArea } from "@/components/common/Field";
import { listGoals, createGoal, updateGoal, deleteGoal } from "@/services/taskService";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatDate } from "@/utils/text";
import type { MonthlyGoal } from "@/types/database";

export default function Goals() {
  const { isAdmin } = useAuth();
  const [goals, setGoals] = useState<MonthlyGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newGoal, setNewGoal] = useState<{
    title: string;
    expected_outcome: string;
    month: string;
    deadline: string;
    status: "active" | "completed" | "archived";
  }>({
    title: "",
    expected_outcome: "",
    month: "",
    deadline: "",
    status: "active",
  });

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listGoals();
      setGoals(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load goals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const [monthError, setMonthError] = useState<string | null>(null);

  function parseMonthInput(input: string): string | null {
    if (!input || !input.trim()) return null;
    const trimmed = input.trim();
    const now = new Date();

    // Try "December 2026" or "Dec 2026"
    const withYear = new Date(trimmed);
    if (!isNaN(withYear.getTime())) {
      return `${withYear.getFullYear()}-${String(withYear.getMonth() + 1).padStart(2, "0")}-01`;
    }

    // Try "December" alone — use current year
    const monthOnly = new Date(`${trimmed} ${now.getFullYear()}`);
    if (!isNaN(monthOnly.getTime())) {
      return `${monthOnly.getFullYear()}-${String(monthOnly.getMonth() + 1).padStart(2, "0")}-01`;
    }

    return null;
  }

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMonthError(null);

    const parsedMonth = parseMonthInput(newGoal.month);
    if (!parsedMonth) {
      setMonthError("Please enter a month like December 2026.");
      return;
    }

    try {
      await createGoal({ ...newGoal, month: parsedMonth });
      setNewGoal({
        title: "",
        expected_outcome: "",
        month: "",
        deadline: "",
        status: "active",
      });
      await loadGoals();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create goal.");
    }
  }

  async function handleToggleGoal(id: string, currentStatus: string) {
    try {
      const newStatus = currentStatus === "active" ? "completed" : "active";
      await updateGoal(id, { status: newStatus as "active" | "completed" | "archived" });
      await loadGoals();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update goal.");
    }
  }

  async function handleDeleteGoal(id: string) {
    if (!window.confirm("Delete this goal?")) return;
    try {
      await deleteGoal(id);
      await loadGoals();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete goal.");
    }
  }

  return (
    <ProtectedPage>
      <PageHeader
        title="Monthly Goals"
        description="What the team is working towards this month."
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-lg font-bold">Monthly Goals</h2>
        {isAdmin && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => setCreating(!creating)}
          >
            {creating ? "Cancel" : "New Goal"}
          </button>
        )}
      </div>

      {creating && (
        <div className="mb-6 rounded-lg border p-4">
          <form onSubmit={handleCreateGoal} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <TextField
                label="Goal title"
                value={newGoal.title}
                onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                required
                maxLength={200}
              />
              <TextField
                label="Month (e.g. December 2026)"
                value={newGoal.month}
                onChange={(e) => setNewGoal({ ...newGoal, month: e.target.value })}
                required
                maxLength={50}
              />
              {monthError && (
                <p className="text-xs text-destructive mt-1">{monthError}</p>
              )}
              <TextField
                label="Deadline"
                type="date"
                value={newGoal.deadline}
                onChange={(e) => setNewGoal({ ...newGoal, deadline: e.target.value })}
              />
            </div>
            <TextArea
              label="Expected outcome"
              value={newGoal.expected_outcome}
              onChange={(e) => setNewGoal({ ...newGoal, expected_outcome: e.target.value })}
              required
              maxLength={1000}
              rows={3}
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium">Status</label>
              <select
                value={newGoal.status}
                onChange={(e) => setNewGoal({ ...newGoal, status: e.target.value as "active" | "completed" | "archived" })}
                className="w-full field"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <button type="submit" className="btn-primary">
              Create Goal
            </button>
          </form>
        </div>
      )}

      {loading && <p className="text-sm text-muted">Loading goals...</p>}
      {!loading && goals.length === 0 && !error && (
        <EmptyState title="No monthly goals">
          {isAdmin ? "Create your first monthly goal to get started." : "No monthly goals have been set yet."}
        </EmptyState>
      )}
      {!loading && goals.length > 0 && (
        <div className="space-y-3">
          {goals.map((g) => (
            <div key={g.id} className="border-2 border-line rounded-lg p-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
                <div className="flex-1">
                  <h3 className="text-base font-bold text-ink">{g.title}</h3>
                  <p className="text-sm text-muted">{g.expected_outcome}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                    g.status === "completed" ? "bg-success/10 text-success border-success" :
                    g.status === "archived" ? "bg-muted/10 text-muted border-line" :
                    "bg-info/10 text-info border-info"
                  }`}>
                    {g.status.charAt(0).toUpperCase() + g.status.slice(1)}
                  </span>
                  <span className="text-xs text-muted">{formatDate(g.deadline ?? g.created_at)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-line">
                <span className="text-sm text-muted">
                  {g.month ? new Date(g.month).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "—"}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleGoal(g.id, g.status)}
                    className="btn-secondary px-3 py-1 text-sm"
                    disabled={!isAdmin}
                  >
                    {g.status === "active" ? "Mark Complete" : "Mark Active"}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(g.id)}
                      className="btn-secondary px-3 py-1 text-sm text-danger hover:bg-danger/10"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}
