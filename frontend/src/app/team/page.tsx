"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function Team() {
  return (
    <ProtectedPage>
      <PageHeader title="Team Members" description="Everyone on the Renon team, their roles and their tasks." />
    </ProtectedPage>
  );
}
