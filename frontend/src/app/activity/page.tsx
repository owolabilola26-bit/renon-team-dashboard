"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function Activity() {
  return (
    <ProtectedPage>
      <PageHeader title="Activity" description="A timeline of task and progress history." />
    </ProtectedPage>
  );
}
