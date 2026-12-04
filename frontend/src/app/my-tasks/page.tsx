"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function MyTasks() {
  return (
    <ProtectedPage>
      <PageHeader title="My Tasks" description="Work assigned to you." />
    </ProtectedPage>
  );
}
