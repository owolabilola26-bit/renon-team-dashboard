"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import Link from "next/link";

export default function NotFound() {
  return (
    <ProtectedPage>
      <PageHeader title="Page not found" description="That address does not exist, or you cannot open it." />
      <Link href="/" className="btn-primary">Back to your dashboard</Link>
    </ProtectedPage>
  );
}
