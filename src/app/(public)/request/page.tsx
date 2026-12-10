import { isFlagEnabled } from "@/server/services/settings";
import { EmptyState } from "@/components/ui/empty-state";
import { RequestClient } from "./request-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Request a repo" };

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const enabled = await isFlagEnabled("requests_enabled");
  const params = await searchParams;
  const initialRepo = Array.isArray(params.repo) ? params.repo[0] : params.repo;

  if (!enabled) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold text-ink">Request a repo</h1>
        <EmptyState
          emoji="🙈"
          title="Requests are paused"
          description="Repo requests are temporarily unavailable. Check back soon."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <h1 className="mb-2 text-2xl font-semibold text-ink">Request a repo</h1>
      <p className="mb-8 max-w-xl text-sm text-muted">
        Want a tool explained? Paste a GitHub link or an owner/repo pair. If others want it too,
        they&apos;ll upvote it.
      </p>
      <RequestClient initialRepo={initialRepo ?? ""} />
    </div>
  );
}