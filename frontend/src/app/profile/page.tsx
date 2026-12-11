"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { Avatar } from "@/components/common/Avatar";
import { Badge } from "@/components/common/Badge";
import { useToast } from "@/components/common/Toast";
import { useAuth } from "@/features/auth/AuthProvider";
import { ProfileForm } from "@/features/team/ProfileForm";
import { updateOwnProfile } from "@/services/profileService";
import { getDisplayName } from "@/utils/displayName";
import { ThemePreferenceOptions } from "@/components/common/ThemePreferenceOptions";

export default function ProfilePage() {
  return (
    <ProtectedPage>
      <ProfileContent />
    </ProtectedPage>
  );
}

function ProfileContent() {
  const { profile, isAdmin, refreshProfile } = useAuth();
  const toast = useToast();
  if (!profile) return null;

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="My profile"
        description="Update how you appear to the team. Changes save straight away, with no approval needed."
      />

      <div className="mb-8 flex items-center gap-4 border-2 border-line bg-surface p-5">
        <Avatar name={getDisplayName(profile)} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-base font-medium">{getDisplayName(profile)}</p>
          <p className="truncate text-sm text-muted">{profile.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={isAdmin ? "accent" : "outline"}>{isAdmin ? "Admin" : "Member"}</Badge>
            <span className="text-xs text-muted">Access level is set by the team coordinator.</span>
          </div>
        </div>
      </div>

      {!isAdmin && (
        <section className="mb-8 border-2 border-line bg-surface p-5" aria-labelledby="profile-appearance-heading">
          <h2 id="profile-appearance-heading" className="text-base">Appearance</h2>
          <p className="mt-1 text-sm text-muted">Choose how Renon looks on this device.</p>
          <div className="mt-4"><ThemePreferenceOptions /></div>
        </section>
      )}

      <ProfileForm
        profile={profile}
        onSave={async (details) => {
          await updateOwnProfile(profile.id, details);
          await refreshProfile();
          toast("Profile saved.");
        }}
      />
    </div>
  );
}
