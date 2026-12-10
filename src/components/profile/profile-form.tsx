"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SITE_LIMITS } from "@/lib/constants";

export type ProfileFormData = {
  username: string;
  displayName: string | null;
  bio: string | null;
  isPublic: boolean;
  usernameChangedAt: string | null;
};

function usernameLocked(changedAt: string | null): boolean {
  if (!changedAt) return false;
  const changed = new Date(changedAt).getTime();
  return Date.now() - changed < SITE_LIMITS.usernameCooldownDays * 24 * 60 * 60 * 1000;
}

export function ProfileForm({ profile }: { profile: ProfileFormData }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [isPublic, setIsPublic] = useState(profile.isPublic);
  const [busy, setBusy] = useState(false);
  const locked = usernameLocked(profile.usernameChangedAt);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim() || null,
          bio: bio.trim() || null,
          username: username.trim() || undefined,
          isPublic,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast.error(data?.error?.message ?? "Could not save your profile");
        return;
      }
      toast.success("Profile saved");
      router.refresh();
    } catch {
      toast.error("Could not save your profile");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="display-name">Display name</Label>
        <Input
          id="display-name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={80}
          placeholder="How people see you"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          maxLength={SITE_LIMITS.usernameMax}
          disabled={locked}
          aria-describedby={locked ? "username-hint" : undefined}
        />
        <p id="username-hint" className="text-xs text-muted">
          {locked
            ? "Usernames can be changed once every 30 days."
            : `${SITE_LIMITS.usernameMin}–${SITE_LIMITS.usernameMax} characters, lowercase letters, numbers and hyphens.`}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="bio">Bio</Label>
        <Textarea
          id="bio"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={SITE_LIMITS.bioMaxLength}
          placeholder="A short line about what you build or use"
        />
        <p className="text-xs text-muted">
          {bio.length}/{SITE_LIMITS.bioMaxLength}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="public-toggle" className="font-normal">
            Make my profile public
          </Label>
          <p className="text-xs text-muted">Lets others see your profile and public lists.</p>
        </div>
        <Switch id="public-toggle" checked={isPublic} onCheckedChange={setIsPublic} />
      </div>

      <Button type="submit" disabled={busy} className="self-start">
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
