"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function NewTask() {
  return (
    <ProtectedPage requireAdmin>
      <PageHeader title="New Task" description="Create a new task and assign it to a team member." />
      <div className="max-w-lg">
        <p className="text-muted-foreground">Task creation form. Select owner, follow-up partner, deadline, and priority.</p>
      </div>
    </ProtectedPage>
  );
}
