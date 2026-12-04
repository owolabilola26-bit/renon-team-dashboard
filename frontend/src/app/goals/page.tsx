"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function Goals() {
  return (
    <ProtectedPage>
      <PageHeader title="Monthly Goals" description="What the team is working towards this month." />
    </ProtectedPage>
  );
}
