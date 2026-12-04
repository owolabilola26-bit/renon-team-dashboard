"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import Link from "next/link";

function statusColor(status: string) {
  switch (status) {
    case "completed": return "bg-success/10 text-success border-success";
    case "in_progress": return "bg-info/10 text-info border-info";
    case "under_review": return "bg-accent/10 text-on-accent border-accent";
    case "blocked": return "bg-danger/10 text-danger border-danger";
    default: return "bg-muted/10 text-muted border-line";
  }
}

export default function Tasks() {
  const statusClass = statusColor("todo");

  return (
    <ProtectedPage>
      <PageHeader title="Tasks" description="All team tasks, with owners and follow-up partners." />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-lg font-bold">Tasks</h2>
        <Link href="/tasks/new" className="btn-primary">New Task</Link>
      </div>
      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-line">
              <th className="pb-3 font-medium text-ink">Title</th>
              <th className="pb-3 font-medium text-ink">Owner</th>
              <th className="pb-3 font-medium text-ink">Status</th>
              <th className="pb-3 font-medium text-ink">Progress</th>
              <th className="pb-3 font-medium text-ink">Due</th>
              <th className="pb-3 font-medium text-ink text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-3 border-line"><Link href="/tasks/sample" className="text-ink hover:underline">Sample Task</Link></td>
              <td className="py-3 border-line text-muted-foreground">—</td>
              <td className={`py-3 border-line`}><span className={`px-2 py-1 rounded text-xs font-medium border ${statusClass}`}>todo</span></td>
              <td className="py-3 border-line">0%</td>
              <td className="py-3 border-line">—</td>
              <td className="py-3 border-line text-right"></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">No tasks yet. Create your first task to get started.</p>
    </ProtectedPage>
  );
}
