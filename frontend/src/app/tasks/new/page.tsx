"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { TaskForm } from "@/components/common/TaskForm";

export default function NewTask() {
  return (
    <ProtectedPage requireAdmin>
      <PageHeader
        title="New Task"
        description="Create a new task and assign it to a team member with follow-up partners."
      />
      <div className="max-w-2xl">
        <TaskForm />
      </div>
    </ProtectedPage>
  );
}
