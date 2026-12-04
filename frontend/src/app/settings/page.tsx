"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function Settings() {
  return (
    <ProtectedPage>
      <PageHeader title="Settings" description="Administrator settings." />
    </ProtectedPage>
  );
}
