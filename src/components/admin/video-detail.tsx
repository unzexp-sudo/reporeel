"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBytes, formatDuration } from "@/lib/utils";

type Detail = {
  video: { id: string; version: number; status: string; isCurrent: boolean; durationMs: number | null; width: number | null; height: number | null; sizeBytes: number | null; posterTimeMs: number; warnings: string[]; error: string | null; publishAt: string | null; publishedAt: string | null };
  repo: { id: string; owner: string; name: string; title: string | null; status: string };
  versions: { id: string; version: number; status: string; isCurrent: boolean; createdAt: string }[];
  urls: { original: string | null; play720: string | null; play480: string | null; preview: string | null; poster: string | null; posterSm: string | null; download: string | null; captions: string | null };
};

export function VideoDetail({ id }: { id: string }) {
  const { data, reload } = useAdminData<Detail>("/api/admin/videos/" + id);
  const router = useRouter();
  const [posterMs, setPosterMs] = useState<number | null>(null);
  const [publishAt, setPublishAt] = useState("");
  if (!data) return <p className="text-sm text-muted">Loading…</p>;
  const { video, repo, versions, urls } = data;

  const schedule = async () => {
    try {
      await adminFetch("/api/admin/videos/" + id + "/publish", { method: "POST", body: JSON.stringify({ publishAt: publishAt || null }) });
      toast.success("Scheduled.");
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">{repo.title ?? repo.owner + "/" + repo.name}</h1><p className="text-sm text-muted">{repo.owner}/{repo.name} · version {video.version} · <Badge variant="outline">{video.status}</Badge></p></div>
        <div className="flex flex-wrap gap-2">
          <ActionButton url={"/api/admin/videos/" + id + "/reprocess"} body={{}} variant="outline">Reprocess</ActionButton>
          <ActionButton url={"/api/admin/videos/" + id + "/publish"} body={{ publishAt: null }} successMessage="Published.">Publish now</ActionButton>
          <ActionButton url={"/api/admin/videos/" + id + "/unpublish"} body={{}} variant="outline" confirmLabel="Unpublish this video?">Unpublish</ActionButton>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Renditions</CardTitle></CardHeader><CardContent className="grid gap-3">
          {urls.play720 ? <video controls src={urls.play720} className="aspect-reel w-full max-w-[240px] rounded-[10px] bg-black" preload="metadata" /> : null}
          {urls.preview ? <video muted playsInline autoPlay loop src={urls.preview} className="w-full max-w-[240px] rounded-[10px] bg-black" /> : null}
          {urls.play480 ? <p className="text-sm"><a className="text-accent underline-offset-4 hover:underline" href={urls.play480} target="_blank" rel="noreferrer">play_480 ↗</a></p> : null}
          {urls.original ? <p className="text-sm"><a className="text-accent underline-offset-4 hover:underline" href={urls.original} target="_blank" rel="noreferrer">original ↗</a></p> : null}
          <p className="text-sm text-muted">{video.width}×{video.height} · {formatDuration(video.durationMs)} · {formatBytes(video.sizeBytes)}</p>
          {video.error ? <p className="text-sm text-danger">{video.error}</p> : null}
        </CardContent></Card>

        <div className="grid content-start gap-4">
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Poster frame</CardTitle></CardHeader><CardContent className="grid gap-2">
                        {urls.poster ? (// eslint-disable-next-line @next/next/no-img-element
              <img src={urls.poster} alt="Poster frame" className="aspect-reel w-full max-w-[180px] rounded-[10px]" />
            ) : null}
            <Label>Poster time (ms): {posterMs ?? video.posterTimeMs}</Label>
            <input type="range" min={0} max={video.durationMs ?? 60000} step={100} value={posterMs ?? video.posterTimeMs} onChange={(event) => setPosterMs(Number(event.target.value))} aria-label="Poster time" className="accent-[var(--accent)]" />
            <Button variant="outline" size="sm" onClick={async () => { try { await adminFetch("/api/admin/videos/" + id + "/poster", { method: "POST", body: JSON.stringify({ posterTimeMs: posterMs ?? video.posterTimeMs }) }); toast.success("Poster update queued."); } catch (error) { toast.error((error as Error).message); } }}>Set poster</Button>
          </CardContent></Card>
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Schedule</CardTitle></CardHeader><CardContent className="flex gap-2">
            <Input type="datetime-local" value={publishAt} onChange={(event) => setPublishAt(event.target.value)} aria-label="Publish at" />
            <Button variant="outline" onClick={() => void schedule()}>Schedule</Button>
          </CardContent></Card>
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Version history</CardTitle></CardHeader><CardContent className="grid gap-2">
            {versions.map((version) => (
              <div key={version.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-ink">v{version.version} · {version.status}{version.isCurrent ? " · current" : ""}</span>
                <span className="flex gap-1.5">
                  {!version.isCurrent && version.status === "archived" ? <ActionButton url={"/api/admin/videos/" + id + "/rollback"} body={{ version: version.version }} variant="outline" size="sm">Rollback</ActionButton> : null}
                  {version.status === "archived" ? <ActionButton url={"/api/admin/videos/" + version.id} method="DELETE" variant="destructive" size="sm" confirmLabel="Delete this archived version?">Delete</ActionButton> : null}
                </span>
              </div>
            ))}
          </CardContent></Card>
        </div>
      </div>
      {void router}
    </div>
  );
}