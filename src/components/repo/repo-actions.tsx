"use client";

import { ExternalLink, Flag, ListPlus, Play, Share2 } from "lucide-react";
import { SaveButton } from "@/components/repo/save-button";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";

/**
 * Sticky action bar on the repo page (spec §5): Save, Add to list, Share, Open
 * on GitHub, Try it (when demo_url is set) and a quiet Report link. List and
 * report submission are community-owned; this bar opens the login intent for
 * them and keeps the rest self-contained.
 */

export type RepoActionBarProps = {
  repoId: string;
  owner: string;
  name: string;
  title: string;
  initialSaved: boolean;
  demoUrl?: string | null;
};

export function RepoActionBar({
  repoId,
  owner,
  name,
  title,
  initialSaved,
  demoUrl,
}: RepoActionBarProps) {
  const login = useLoginDialog();

  function share() {
    const url = window.location.origin + "/" + owner + "/" + name + "?ref=share";
    const data = { title, text: title, url };
    if (navigator.share) {
      navigator.share(data).catch(() => {});
    } else {
      navigator.clipboard?.writeText(url).catch(() => {});
    }
  }

  return (
    <div className="sticky bottom-14 z-30 mt-6 flex flex-wrap items-center gap-2 rounded-[16px] border border-line bg-surface/95 p-2 shadow-[var(--shadow-lift)] backdrop-blur sm:bottom-0">
      <SaveButton repoId={repoId} initialSaved={initialSaved} />
      <button
        type="button"
        onClick={() => login.open({ type: "list", payload: { repoId } })}
        className="inline-flex h-11 items-center gap-2 rounded-[10px] px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <ListPlus className="size-4" /> Add to list
      </button>
      <button
        type="button"
        onClick={share}
        className="inline-flex h-11 items-center gap-2 rounded-[10px] px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Share2 className="size-4" /> Share
      </button>
      <a
        href={"https://github.com/" + owner + "/" + name}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 items-center gap-2 rounded-[10px] px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <ExternalLink className="size-4" /> GitHub
      </a>
      {demoUrl ? (
        <a
          href={demoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Play className="size-4" /> Try it
        </a>
      ) : null}
      <button
        type="button"
        onClick={() => login.open({ type: "report", payload: { targetType: "repo", targetId: repoId } })}
        className="ml-auto inline-flex h-11 items-center gap-1.5 px-3 text-xs text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Flag className="size-3.5" /> Report
      </button>
    </div>
  );
}
