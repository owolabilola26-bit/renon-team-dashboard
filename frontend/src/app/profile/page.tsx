"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";

export default function Profile() {
  return (
    <ProtectedPage>
      <PageHeader title="Profile" description="Edit your profile information." />
    </ProtectedPage>
  );
}
