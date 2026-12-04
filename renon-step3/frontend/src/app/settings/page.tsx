"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/common/Badge";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { useAuth } from "@/features/auth/AuthProvider";
import { countPendingProfiles } from "@/services/profileService";
import { formatDate } from "@/utils/text";

export default function SettingsPage() {
  return (
    <ProtectedPage>
      <SettingsContent />
    </ProtectedPage>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border-2 border-line bg-surface p-5">
      <h2 className="text-base">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SettingsContent() {
  const { profile, isAdmin } = useAuth();
  const [pending, setPending] = useState<number | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    countPendingProfiles().then(setPending).catch(() => setPending(null));
  }, [isAdmin]);

  if (!profile) return null;

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" description={isAdmin ? "Your preferences and team access." : "Your preferences and account details."} />

      <div className="space-y-6">
        <Section title="Appearance" description="Choose the look that is easiest on your eyes. It is remembered on this device.">
          <ThemeToggle />
        </Section>

        <Section title="Account">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Email</dt>
              <dd className="mt-0.5 break-all">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-muted">Access level</dt>
              <dd className="mt-1"><Badge tone={isAdmin ? "accent" : "outline"}>{isAdmin ? "Admin" : "Member"}</Badge></dd>
            </div>
            <div>
              <dt className="text-muted">Member since</dt>
              <dd className="mt-0.5">{formatDate(profile.approved_at ?? profile.created_at)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-muted">
            Your name, role and skills are on <Link href="/profile" className="underline">My profile</Link>.
          </p>
        </Section>

        <Section title="Password">
          <p className="text-sm text-muted">
            Changing your own password is coming with the email setup at launch. Until then, ask the team coordinator to reset it for you.
          </p>
        </Section>

        {isAdmin && (
          <Section title="Team access" description="New people sign up on their own, then wait for you to approve them.">
            <p className="text-sm">
              {pending === null
                ? "Checking for people waiting…"
                : pending === 0
                  ? "Nobody is waiting for approval."
                  : `${pending} ${pending === 1 ? "person is" : "people are"} waiting for approval.`}
            </p>
            <Link href="/team" className="btn-primary mt-4">Open team members</Link>
          </Section>
        )}
      </div>
    </div>
  );
}
