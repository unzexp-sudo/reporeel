import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { getConnectedAccounts, getOwnProfile } from "@/server/services/profiles";
import { ProfileForm, type ProfileFormData } from "@/components/profile/profile-form";
import { ConnectedAccounts } from "@/components/profile/connected-accounts";
import { DeleteAccountDialog } from "@/components/profile/delete-account-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings", robots: { index: false, follow: false } };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const [profile, accounts] = await Promise.all([getOwnProfile(user.id), getConnectedAccounts(user.id)]);
  if (!profile) redirect("/");

  const formData: ProfileFormData = {
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio,
    isPublic: profile.isPublic,
    usernameChangedAt: profile.usernameChangedAt ? profile.usernameChangedAt.toISOString() : null,
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-8 text-2xl font-semibold text-ink">Settings</h1>

      <section className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Avatar className="size-16">
            {profile.avatarUrl ? <AvatarImage src={profile.avatarUrl} alt="" /> : null}
            <AvatarFallback className="text-lg">
              {initials(profile.displayName ?? profile.username)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium text-ink">{profile.email}</p>
            <p className="text-sm text-muted">@{profile.username}</p>
          </div>
        </div>

        <ProfileForm profile={formData} />
      </section>

      <Separator className="my-8" />

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">Connected accounts</h2>
          <p className="text-sm text-muted">Link or unlink Google and GitHub. Keep at least one.</p>
        </div>
        <ConnectedAccounts accounts={accounts} />
      </section>

      <Separator className="my-8" />

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-ink">Data</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline">
            <a href="/api/me/export" download>
              <Download className="size-4" /> Download my data
            </a>
          </Button>
        </div>
      </section>

      <Separator className="my-8" />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-danger">Danger zone</h2>
        <p className="text-sm text-muted">
          Deleting your account permanently removes your profile, favorites, lists and request
          votes.
        </p>
        <DeleteAccountDialog />
      </section>
    </div>
  );
}