"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PIPELINE_STAGE_LABELS, type PipelineStage } from "@/lib/constants";
import type { PipelineScript } from "@/lib/validators/pipeline";

type Item = {
  id: string;
  repoId: string;
  stage: PipelineStage;
  script: PipelineScript | null;
  scriptComment: string | null;
  videoId: string | null;
  videoComment: string | null;
  error: string | null;
  owner: string;
  name: string;
  stars: number;
  forks: number;
  videoStatus: string | null;
  updatedAt: string;
};

const STAGE_VARIANT: Record<PipelineStage, "default" | "accent" | "success" | "warning" | "danger"> = {
  script_review: "accent",
  script_changes: "warning",
  script_approved: "success",
  video_pending: "accent",
  video_review: "accent",
  video_changes: "warning",
  published: "success",
  failed: "danger",
};

function beatsSummary(script: PipelineScript): string {
  return `${script.durationSeconds}s · ${script.voiceover.split(/\s+/).filter(Boolean).length} words`;
}

export function PipelineScreen() {
  const { data, error, reload } = useAdminData<{ items: Item[] }>("/api/admin/pipeline");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const items = data?.items ?? [];
  const failedCount = items.filter((item) => item.stage === "failed").length;

  const retryAll = async () => {
    setBusy("all");
    try {
      const result = await adminFetch<{ retried: number }>("/api/admin/pipeline/retry-all", { method: "POST" });
      toast.success(`Requeued ${result.retried} item(s).`);
      reload();
    } catch (caught) {
      toast.error((caught as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const decide = async (item: Item, stage: "script" | "video", action: "approve" | "changes" | "retry") => {
    setBusy(`${item.id}:${action}`);
    try {
      await adminFetch(`/api/admin/pipeline/${item.id}`, {
        method: "POST",
        body: JSON.stringify({ stage, action, comment: drafts[item.id]?.trim() || undefined }),
      });
      toast.success(
        action === "approve"
          ? "Approved. The next step is queued."
          : action === "changes"
            ? "Changes requested; a new draft is queued."
            : "Retry queued.",
      );
      setDrafts((current) => ({ ...current, [item.id]: "" }));
      reload();
    } catch (caught) {
      toast.error((caught as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Pipeline</h1>
          <p className="text-sm text-muted">
            Repo approved → script → your review → video → your review → published. Renders run on the worker service.
          </p>
        </div>
        {failedCount > 0 ? (
          <Button size="sm" variant="outline" onClick={() => void retryAll()} disabled={busy !== null}>
            Retry all failed ({failedCount})
          </Button>
        ) : null}
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {items.length === 0 ? (
        <div className="rounded-[12px] border border-line bg-surface p-6 text-sm text-muted">
          Nothing in the pipeline yet. Approve a repo in{" "}
          <Link href="/admin/queue" className="text-accent underline">
            Queue
          </Link>{" "}
          and the first script is written automatically.
        </div>
      ) : null}

      <div className="grid gap-4">
        {items.map((item) => {
          const isScriptStage = item.stage === "script_review" || item.stage === "script_changes";
          const isVideoStage = item.stage === "video_review" || item.stage === "video_changes";
          const draft = drafts[item.id] ?? "";

          return (
            <section key={item.id} className="rounded-[12px] border border-line bg-surface">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">
                      {item.owner}/{item.name}
                    </span>
                    <Badge variant={STAGE_VARIANT[item.stage]}>{PIPELINE_STAGE_LABELS[item.stage]}</Badge>
                    {item.videoStatus ? <Badge variant="outline">video: {item.videoStatus}</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    ★ {item.stars.toLocaleString("en-US")} · {item.forks.toLocaleString("en-US")} forks
                    {item.script ? ` · ${beatsSummary(item.script)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {item.videoId ? (
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/admin/videos/${item.videoId}`}>Open video</Link>
                    </Button>
                  ) : null}
                  {item.stage === "failed" ? (
                    <Button size="sm" onClick={() => void decide(item, "script", "retry")} disabled={busy !== null}>
                      Retry
                    </Button>
                  ) : null}
                </div>
              </header>

              <div className="grid gap-4 px-4 py-4">
                {item.error ? (
                  <p className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
                    {item.error}
                  </p>
                ) : null}

                {item.stage === "video_pending" ? (
                  <p className="text-sm text-muted">Rendering now. This takes a few minutes; refresh to check.</p>
                ) : null}

                {item.script ? (
                  <div className="grid gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted">Hook</p>
                      <p className="text-lg font-semibold text-ink">{item.script.hook}</p>
                      <p className="text-xs text-muted">Variants: {item.script.hookVariants.join(" · ")}</p>
                    </div>

                    <div className="grid gap-2">
                      {item.script.beats.map((beat, index) => (
                        <div key={index} className="flex gap-3 text-sm">
                          <span className="w-12 shrink-0 text-muted">{beat.atSeconds}s</span>
                          <span className="text-ink">
                            {beat.text}
                            {beat.onScreen ? <span className="ml-2 text-xs text-accent">[{beat.onScreen}]</span> : null}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="grid gap-1 text-sm">
                      <p className="text-xs uppercase tracking-wide text-muted">Caption</p>
                      <p className="text-ink">{item.script.caption}</p>
                      <p className="text-xs text-muted">#{item.script.hashtags.join(" #")}</p>
                    </div>

                    {item.script.facts.length > 0 ? (
                      <div className="text-xs text-muted">
                        <span className="uppercase tracking-wide">Facts used: </span>
                        {item.script.facts.join(" · ")}
                      </div>
                    ) : null}
                  </div>
                ) : item.stage === "failed" ? (
                  <p className="text-sm text-muted">The last run failed. Fix the error above, then hit Retry.</p>
                ) : (
                  <p className="text-sm text-muted">No script yet. It is queued and will appear here.</p>
                )}

                {item.scriptComment && isScriptStage ? (
                  <p className="text-sm text-warning">Your note: {item.scriptComment}</p>
                ) : null}
                {item.videoComment && isVideoStage ? (
                  <p className="text-sm text-warning">Your note: {item.videoComment}</p>
                ) : null}

                {isScriptStage || isVideoStage ? (
                  <div className="grid gap-2">
                    <textarea
                      value={draft}
                      onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                      placeholder={
                        isScriptStage
                          ? "Optional for approve. Required to request changes: what should be different?"
                          : "Optional for approve. Required to request changes: what should the next render fix?"
                      }
                      rows={2}
                      className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => void decide(item, isScriptStage ? "script" : "video", "approve")}
                        disabled={busy !== null}
                      >
                        {isScriptStage ? "Approve script" : "Approve video & publish"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void decide(item, isScriptStage ? "script" : "video", "changes")}
                        disabled={busy !== null || draft.trim().length === 0}
                      >
                        Request changes
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
