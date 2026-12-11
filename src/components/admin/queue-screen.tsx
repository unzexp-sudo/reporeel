"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStepUp } from "@/components/admin/step-up";

type QueueRow = { id: string; owner: string; name: string; title: string | null; tagline: string | null; stars: number; status: string; aiScore: string | number | null };
type QueueDetail = {
  repo: { id: string; owner: string; name: string; title: string | null; tagline: string | null; summary: string | null; description: string | null; readmeExcerpt: string | null; status: string };
  signals: { stars: number; starsDelta7d: number; starsDelta30d: number; license: string | null; lastPushedAt: string | null; hasInstaller: boolean; hasDocker: boolean; demoUrl: string | null; aiScore: string | number | null; reasoning: string | null; riskFlags: string[] };
  aiMeta: Record<string, unknown>;
};

export function QueueScreen() {
  const [sort, setSort] = useState<"stars" | "score">("stars");
  const { data, reload } = useAdminData<{ items: QueueRow[] }>("/api/admin/queue?sort=" + sort);
  const [importOpen, setImportOpen] = useState(false);
  const [topics, setTopics] = useState("claude, openai, deepseek");
  const [topicLimit, setTopicLimit] = useState("100");
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeConfirm, setPurgeConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const withStepUp = useStepUp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<QueueDetail | null>(null);
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [summary, setSummary] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [urls, setUrls] = useState("");
  const [similar, setSimilar] = useState<{ id: string; owner: string; name: string; title: string | null }[]>([]);

  const rows = data?.items ?? [];

  const select = (id: string) => {
    setSelectedId(id);
    adminFetch<QueueDetail>("/api/admin/queue/" + id).then((value) => {
      setDetail(value);
      setTitle(value.repo.title ?? "");
      setTagline(value.repo.tagline ?? "");
      setSummary(value.repo.summary ?? "");
    }).catch((error) => toast.error((error as Error).message));
    adminFetch<{ items: { id: string; owner: string; name: string; title: string | null }[] }>("/api/admin/queue/" + id + "/similar")
      .then((value) => setSimilar(value.items))
      .catch(() => setSimilar([]));
  };

  const move = (delta: number) => {
    const index = rows.findIndex((row) => row.id === selectedId);
    const next = rows[index + delta];
    if (next) select(next.id);
  };

  const saveDraft = async () => {
    if (!selectedId) return;
    try {
      await adminFetch("/api/admin/repos/" + selectedId, { method: "PATCH", body: JSON.stringify({ title, tagline, summary }) });
      toast.success("Draft saved.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const toggleSelected = (id: string) => {
    setSelected((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };

  const addRepos = async () => {
    try {
      const list = urls.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).slice(0, 50);
      await adminFetch("/api/admin/queue/add", { method: "POST", body: JSON.stringify({ urls: list }) });
      setAddOpen(false);
      setUrls("");
      toast.success("Queued for ingestion.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.key === "j") move(1);
    else if (event.key === "k") move(-1);
    else if (event.key === "a" && selectedId) void decide("approve");
    else if (event.key === "r" && selectedId) void decide("reject");
    else if (event.key === "s" && selectedId) void decide("snooze");
  };

  const decide = async (action: "approve" | "reject" | "snooze") => {
    if (!selectedId) return;
    // Bulk and publish decisions require a fresh MFA code; the provider opens
    // the code dialog and re-runs this mutation after a valid code.
    const applied = await withStepUp(async () => {
      await adminFetch("/api/admin/queue/" + selectedId + "/decision", { method: "POST", body: JSON.stringify({ action, reason: action === "reject" ? "Rejected from queue" : undefined }) });
      setDetail(null);
      setSelectedId(null);
      reload();
    });
    if (applied) toast.success(action === "approve" ? "Approved." : action === "reject" ? "Rejected." : "Snoozed.");
  };

  const bulk = async (action: "approve" | "reject" | "snooze") => {
    const applied = await withStepUp(async () => {
      await adminFetch("/api/admin/queue/bulk", { method: "POST", body: JSON.stringify({ ids: [...selected], action }) });
      setSelected(new Set());
      reload();
    });
    if (applied) toast.success(action === "approve" ? "Approved." : action === "reject" ? "Rejected." : "Snoozed.");
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const result = await adminFetch<{ imported: number; updated: number; dropped: number }>(
        "/api/admin/repos/import-topics",
        {
          method: "POST",
          body: JSON.stringify({
            topics: topics.split(/[\s,]+/).map((topic) => topic.trim()).filter(Boolean),
            limit: Number(topicLimit) || 100,
            minStars: 1000,
          }),
        },
      );
      toast.success(`Imported ${result.imported} new repos, refreshed ${result.updated}.`);
      setImportOpen(false);
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const runPurge = async () => {
    setBusy(true);
    try {
      const result = await adminFetch<{ deleted: number }>("/api/admin/repos/purge", {
        method: "POST",
        body: JSON.stringify({ confirm: purgeConfirm }),
      });
      toast.success(`Deleted ${result.deleted} repos and everything attached to them.`);
      setPurgeOpen(false);
      setPurgeConfirm("");
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4" onKeyDown={onKey} tabIndex={0}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">Triage queue</h1><p className="text-sm text-muted">J/K move · A approve · R reject · S snooze</p></div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void bulk("approve")} disabled={selected.size === 0}>Approve ({selected.size})</Button>
          <Button variant="outline" size="sm" onClick={() => void bulk("reject")} disabled={selected.size === 0}>Reject</Button>
          <Button variant="outline" size="sm" onClick={() => void bulk("snooze")} disabled={selected.size === 0}>Snooze</Button>
          <label className="flex items-center gap-1.5 text-xs text-muted">
            Sort
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as "stars" | "score")}
              className="rounded-md border border-line bg-canvas px-2 py-1 text-xs text-ink"
              aria-label="Sort candidates"
            >
              <option value="stars">Stars</option>
              <option value="score">AI score</option>
            </select>
          </label>
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>Import topics</Button>
          <Button variant="outline" size="sm" onClick={() => setPurgeOpen(true)}>Purge</Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>Add repos</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-[12px] border border-line bg-surface">
          {rows.length === 0 ? (
            <EmptyState title="Queue is empty" description="Candidates appear here after ingestion." emoji="✅" />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li key={row.id} className={"flex items-center gap-2 px-3 py-2.5 " + (row.id === selectedId ? "bg-accent-soft" : "hover:bg-surface-2")}>
                  <input type="checkbox" aria-label={"Select " + (row.title ?? row.owner + "/" + row.name)} checked={selected.has(row.id)} onChange={() => toggleSelected(row.id)} className="size-4 accent-[var(--accent)]" />
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => select(row.id)}>
                    <span className="block truncate text-sm font-medium text-ink">{row.title ?? row.owner + "/" + row.name}</span>
                    <span className="block truncate text-xs text-muted">{row.owner}/{row.name} · ⭐ {row.stars}</span>
                  </button>
                  <span className="shrink-0 text-sm font-medium text-ink">{typeof row.aiScore === "number" ? row.aiScore.toFixed(1) : (row.aiScore ?? "—")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid content-start gap-4">
          {detail ? (
            <div className="grid gap-3 rounded-[12px] border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div><h2 className="text-base font-semibold text-ink">{detail.repo.owner}/{detail.repo.name}</h2><a className="text-sm text-accent underline-offset-4 hover:underline" href={"https://github.com/" + detail.repo.owner + "/" + detail.repo.name} target="_blank" rel="noreferrer">Open on GitHub ↗</a></div>
                <Badge variant="accent">{String(detail.signals.aiScore ?? "—")}</Badge>
              </div>
              {detail.signals.riskFlags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">{detail.signals.riskFlags.map((flag) => <Badge key={flag} variant="danger">{flag}</Badge>)}</div>
              ) : null}
              {detail.signals.reasoning ? <p className="text-sm text-muted">{detail.signals.reasoning}</p> : null}
              <div className="grid gap-1.5"><Label htmlFor="q-title">Title</Label><Input id="q-title" value={title} onChange={(event) => setTitle(event.target.value)} /></div>
              <div className="grid gap-1.5"><Label htmlFor="q-tagline">Tagline <span className="text-muted">({tagline.length}/90)</span></Label><Input id="q-tagline" maxLength={90} value={tagline} onChange={(event) => setTagline(event.target.value)} /></div>
              <div className="grid gap-1.5"><Label htmlFor="q-summary">Summary</Label><Textarea id="q-summary" value={summary} onChange={(event) => setSummary(event.target.value)} /></div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void saveDraft()}>Save draft</Button>
                <Button size="sm" variant="outline" onClick={() => void decide("approve")}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => void decide("reject")}>Reject</Button>
                <Button size="sm" variant="outline" onClick={() => void decide("snooze")}>Snooze</Button>
                <ActionButton size="sm" variant="outline" url={"/api/admin/queue/" + detail.repo.id + "/decision"} body={{ action: "mark-duplicate" }} confirmLabel="Mark as duplicate?">Mark duplicate</ActionButton>
              </div>
              {detail.repo.readmeExcerpt ? (
                <details className="text-xs text-muted"><summary className="cursor-pointer text-ink">README excerpt</summary><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded-[8px] bg-surface-2 p-2">{detail.repo.readmeExcerpt.slice(0, 4000)}</pre></details>
              ) : null}
              {similar.length > 0 ? (
                <div><p className="text-xs font-medium text-muted">Similar published repos</p><ul className="mt-1 grid gap-1">{similar.map((repo) => <li key={repo.id} className="text-sm text-ink">{repo.title ?? repo.owner + "/" + repo.name}</li>)}</ul></div>
              ) : null}
            </div>
          ) : (
            <div className="grid place-items-center rounded-[12px] border border-dashed border-line py-16 text-sm text-muted">Select a candidate to review.</div>
          )}
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add repos</DialogTitle><DialogDescription>Paste up to 50 GitHub URLs or owner/repo pairs, one per line.</DialogDescription></DialogHeader>
          <Textarea rows={6} value={urls} onChange={(event) => setUrls(event.target.value)} placeholder={"https://github.com/owner/repo"} aria-label="Repository URLs" />
          <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={() => void addRepos()} disabled={!urls.trim()}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import from GitHub topics</DialogTitle>
            <DialogDescription>
              Pulls the most-starred repos for each topic, drops agent products and awesome-lists, and adds
              them as candidates. Run Purge first for a clean slate.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="topics">Topics</Label>
              <Input id="topics" value={topics} onChange={(event) => setTopics(event.target.value)} placeholder="claude, openai, deepseek" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="topic-limit">How many</Label>
              <Input id="topic-limit" value={topicLimit} onChange={(event) => setTopicLimit(event.target.value)} inputMode="numeric" />
            </div>
            <p className="text-xs text-muted">Minimum 1,000 stars. Ordered by stars in the queue.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button onClick={() => void runImport()} disabled={busy}>Import</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete every repo</DialogTitle>
            <DialogDescription>
              This deletes the catalog and everything attached to it: videos, pipeline items, saves and stats.
              It cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="purge-confirm">Type DELETE ALL REPOS to confirm</Label>
            <Input id="purge-confirm" value={purgeConfirm} onChange={(event) => setPurgeConfirm(event.target.value)} placeholder="DELETE ALL REPOS" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPurgeOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void runPurge()} disabled={busy || purgeConfirm !== "DELETE ALL REPOS"}>
              Delete everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}