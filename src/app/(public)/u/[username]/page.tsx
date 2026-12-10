import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { getProfilePageData } from "@/server/services/profiles";
import { listUserLists } from "@/server/services/lists";
import { ListCard } from "@/components/list/list-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return { title: `@${username}` };
}

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const viewer = await getCurrentUser();
  const data = await getProfilePageData(username, viewer?.id ?? null);

  if (data.status === "not_found") notFound();
  if (data.status === "private") {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8">
        <EmptyState
          emoji="🔒"
          title="This profile is private"
          description="This person has chosen to keep their profile private."
        />
      </div>
    );
  }

  const { profile } = data;
  const lists = await listUserLists(profile.userId, viewer?.id ?? null);
  const joined = profile.joinedAt.toLocaleDateString("en-US", { year: "numeric", month: "long" });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="size-16">
            {profile.avatarUrl ? <AvatarImage src={profile.avatarUrl} alt="" /> : null}
            <AvatarFallback className="text-lg">
              {initials(profile.displayName ?? profile.username)}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-xl font-semibold text-ink">
              {profile.displayName ?? profile.username}
            </h1>
            <p className="font-mono text-sm text-muted">@{profile.username}</p>
            <p className="text-sm text-muted">Joined {joined}</p>
          </div>
        </div>
        {profile.isOwner ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/settings">Edit</Link>
          </Button>
        ) : null}
      </div>

      {profile.bio ? <p className="mb-8 max-w-2xl text-sm text-ink">{profile.bio}</p> : null}

      <h2 className="mb-4 text-lg font-semibold text-ink">Lists</h2>
      {lists.length === 0 ? (
        <EmptyState
          emoji="📚"
          title={profile.isOwner ? "No lists yet" : "No public lists"}
          description={
            profile.isOwner
              ? "Create a list from your saved tools."
              : "This person hasn't shared any lists."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <ListCard key={list.id} list={list} />
          ))}
        </div>
      )}
    </div>
  );
}
