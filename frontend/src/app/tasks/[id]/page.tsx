"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import Link from "next/link";

export default function TaskDetail() {
  return (
    <ProtectedPage>
      <PageHeader title="Task Detail" description="View and manage task progress." />
      <Link href="/tasks" className="text-sm text-primary hover:underline">← Back to tasks</Link>
    </ProtectedPage>
  );
}
