"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAdminData } from "@/components/admin/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { formatBytes, formatDuration } from "@/lib/utils";
import { RepoPicker, type PickedRepo } from "@/components/admin/repo-picker";

type Video = { id: string; repoId: string; owner: string; name: string; version: number; status: string; isCurrent: boolean; durationMs: number | null; sizeBytes: number | null; warnings: string[]; createdAt: string };

export function VideosScreen() {
  const { data, reload } = useAdminData<{ items: Video[] }>("/api/admin/videos");
  const router = useRouter();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [repo, setRepo] = useState<PickedRepo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  const upload = async () => {
    if (!repo || !file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append("repoId", repo.id);
      form.append("file", file);
      const res = await fetch("/api/admin/videos", { method: "POST", body: form });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "Upload failed.");
      setUploadOpen(false);
      setRepo(null);
      setFile(null);
      reload();
      toast.success("Upload started. Processing will begin shortly.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const bulk = async () => {
    if (bulkFiles.length === 0) return;
    setBusy(true);
    try {
      const form = new FormData();
      bulkFiles.forEach((f) => form.append("files", f));
      const res = await fetch("/api/admin/videos/bulk", { method: "POST", body: form });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "Import failed.");
      setBulkOpen(false);
      setBulkFiles([]);
      reload();
      toast.success("Bulk import started.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const videos = data?.items ?? [];
  void router;
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-semibold text-ink">Videos</h1><p className="text-sm text-muted">Upload, review and publish renditions.</p></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => setBulkOpen(true)}>Bulk import</Button><Button onClick={() => setUploadOpen(true)}>Upload video</Button></div>
      </div>
      {videos.length === 0 ? (
        <EmptyState title="No videos" description="Upload a video to get started." emoji="🎬" />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">Repo</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Version</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Status</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Duration</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Size</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Warnings</th>
            </tr></thead>
            <tbody>
              {videos.map((video) => (
                <tr key={video.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2"><Link className="font-medium text-accent underline-offset-4 hover:underline" href={"/admin/videos/" + video.id}>{video.owner}/{video.name}</Link>{video.isCurrent ? <span className="ml-2"><Badge variant="accent">current</Badge></span> : null}</td>
                  <td className="px-3 py-2 text-muted">v{video.version}</td>
                  <td className="px-3 py-2"><Badge variant={video.status === "published" ? "success" : video.status === "failed" ? "danger" : "default"}>{video.status}</Badge></td>
                  <td className="px-3 py-2 text-muted">{formatDuration(video.durationMs)}</td>
                  <td className="px-3 py-2 text-muted">{formatBytes(video.sizeBytes)}</td>
                  <td className="px-3 py-2 text-muted">{video.warnings.length} warning(s)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload video</DialogTitle><DialogDescription>MP4, MOV or WebM up to 250 MB.</DialogDescription></DialogHeader>
          <div className="grid gap-3"><RepoPicker onSelect={setRepo} placeholder="Choose a repo…" /><input type="file" accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} aria-label="Video file" /></div>
          <DialogFooter><Button variant="outline" onClick={() => setUploadOpen(false)}>Cancel</Button><Button onClick={() => void upload()} disabled={!repo || !file || busy}>Upload</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Bulk import</DialogTitle><DialogDescription>Files named {"{owner}__{repo}.mp4"} are matched automatically.</DialogDescription></DialogHeader>
          <input type="file" multiple accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm" onChange={(event) => setBulkFiles(Array.from(event.target.files ?? []))} aria-label="Video files" />
          <p className="text-sm text-muted">{bulkFiles.length} file(s) selected.</p>
          <DialogFooter><Button variant="outline" onClick={() => setBulkOpen(false)}>Cancel</Button><Button onClick={() => void bulk()} disabled={bulkFiles.length === 0 || busy}>Import</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}