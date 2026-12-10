import { notFound } from "next/navigation";
import Link from "next/link";
import { getRepoPageData } from "@/server/services/repos";
import { brand } from "@/config/brand";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function EmbedPage({
  params,
}: {
  params: Promise<{ owner: string; repo: string }>;
}) {
  const { owner, repo } = await params;
  const data = await getRepoPageData(owner, repo, null);
  if (!data || data.repo.status !== "published" || !data.video) notFound();

  const src = data.media.play720 ?? data.media.play480;

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {src ? (
        <video
          src={src}
          poster={data.media.poster ?? undefined}
          controls
          muted
          loop
          autoPlay
          playsInline
          className="size-full object-contain"
        />
      ) : (
        <div className="grid size-full place-items-center text-sm text-white/60">Video coming soon</div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 py-3">
        <Link
          href={`/${owner}/${repo}`}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto truncate text-sm font-medium text-white"
        >
          {owner}/{repo}
        </Link>
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto shrink-0 rounded-[8px] bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg"
        >
          Watch on {brand.name}
        </Link>
      </div>
    </div>
  );
}
