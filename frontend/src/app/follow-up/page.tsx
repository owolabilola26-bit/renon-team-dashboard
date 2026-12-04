"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function FollowUp() {
  return (
    <ProtectedPage>
      <PageHeader title="Follow-up Tasks" description="Tasks where you are a follow-up partner." />
    </ProtectedPage>
  );
}
