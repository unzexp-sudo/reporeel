"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

type JobOverview = { name: string; description: string; schedule: string | null; singleton: boolean; retryLimit: number; queued: number; active: number; failed: number };
type RecentRun = { id: string; name: string; state: string; retryCount: number; createdAt: string };
type IngestRun = { id: number; source: string; startedAt: string; finishedAt: string | null; found: number; newCandidates: number; rejected: number };
type AiUsage = { byJobModel: { job: string; model: string; calls: number; costUsd: number }[]; daily: { day: string; costUsd: number }[] };

export function JobsScreen() {
  const overview = useAdminData<{ jobs: JobOverview[]; recentRuns: RecentRun[] }>("/api/admin/jobs");
  const ingest = useAdminData<IngestRun[]>("/api/admin/jobs/ingest");
  const ai = useAdminData<AiUsage>("/api/admin/jobs/ai-usage");
  const [paused, setPaused] = useState(false);
  const [scanning, setScanning] = useState(false);

  const runIngest = async () => {
    setScanning(true);
    try {
      await adminFetch("/api/admin/jobs/run", { method: "POST", body: JSON.stringify({ name: "ingest.run" }) });
      toast.success("GitHub scan queued. Results appear under Ingest runs when the worker picks it up.");
      overview.reload();
      ingest.reload();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const loadPause = useCallback(() => {
    adminFetch<{ paused: boolean }>("/api/admin/jobs/ai-pause")
      .then((data) => setPaused(data.paused))
      .catch(() => {
        // ignore
      });
  }, []);

  useEffect(() => {
    loadPause();
  }, [loadPause]);

  const togglePause = async (value: boolean) => {
    try {
      await adminFetch("/api/admin/jobs/ai-pause", { method: "POST", body: JSON.stringify({ paused: value }) });
      setPaused(value);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const jobsList = overview.data?.jobs ?? [];
  const recent = overview.data?.recentRuns ?? [];
  const ingestRuns = ingest.data ?? [];
  const byJobModel = ai.data?.byJobModel ?? [];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">Jobs</h1><p className="text-sm text-muted">Registered jobs, recent runs and AI usage.</p></div>
        <div className="flex items-center gap-4">
          <Button size="sm" onClick={() => void runIngest()} disabled={scanning}>
            {scanning ? "Queuing…" : "Run GitHub scan now"}
          </Button>
          <label className="flex items-center gap-2 text-sm text-ink">
            <Switch checked={paused} onCheckedChange={(value) => void togglePause(value)} aria-label="Pause AI jobs" />
            <span>Pause AI</span>
          </label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <thead><tr className="border-b border-line">
            <th className="px-3 py-2 text-left font-medium text-muted">Job</th>
            <th className="px-3 py-2 text-left font-medium text-muted">Schedule</th>
            <th className="px-3 py-2 text-left font-medium text-muted">Queue</th>
            <th className="px-3 py-2 text-left font-medium text-muted">Failed</th>
            <th className="px-3 py-2 text-right font-medium text-muted">Run now</th>
          </tr></thead>
          <tbody>
            {jobsList.map((job) => (
              <tr key={job.name} className="border-b border-line last:border-0">
                <td className="px-3 py-2"><span className="font-medium text-ink">{job.name}</span><span className="block text-xs text-muted">{job.description}</span></td>
                <td className="px-3 py-2 text-muted">{job.schedule ?? "on demand"}</td>
                <td className="px-3 py-2 text-ink">{job.queued + job.active}</td>
                <td className="px-3 py-2">{job.failed > 0 ? <Badge variant="danger">{job.failed}</Badge> : <span className="text-muted">0</span>}</td>
                <td className="px-3 py-2 text-right"><ActionButton url="/api/admin/jobs/run" body={{ name: job.name }} variant="outline" size="sm">Run</ActionButton></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm">Recent runs</CardTitle></CardHeader>
          <CardContent className="grid gap-2">
            {recent.slice(0, 15).map((run) => (
              <div key={run.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <div className="truncate text-ink">{run.name}</div>
                  <div className="text-xs text-muted">{new Date(run.createdAt).toLocaleString()}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant={run.state === "failed" ? "danger" : run.state === "active" ? "accent" : "default"}>{run.state}</Badge>
                  {run.state === "failed" ? <ActionButton url="/api/admin/jobs/retry" body={{ name: run.name, jobId: run.id }} variant="outline" size="sm">Retry</ActionButton> : null}
                  {run.state === "active" ? <ActionButton url="/api/admin/jobs/cancel" body={{ name: run.name, jobId: run.id }} variant="outline" size="sm">Cancel</ActionButton> : null}
                </div>
              </div>
            ))}
            {recent.length === 0 ? <p className="text-sm text-muted">No runs yet.</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm">Ingest runs</CardTitle></CardHeader>
          <CardContent className="grid gap-2">
            {ingestRuns.slice(0, 15).map((run) => (
              <div key={run.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-ink">{run.source} · {new Date(run.startedAt).toLocaleString()}</span>
                <span className="shrink-0 text-muted">found {run.found} · new {run.newCandidates} · rejected {run.rejected}</span>
              </div>
            ))}
            {ingestRuns.length === 0 ? <p className="text-sm text-muted">No ingest runs yet.</p> : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-1"><CardTitle className="text-sm">AI usage by job and model</CardTitle></CardHeader>
        <CardContent className="grid gap-2">
          {byJobModel.map((row) => (
            <div key={row.job + row.model} className="flex items-center justify-between gap-2 text-sm">
              <span className="text-ink">{row.job} · {row.model}</span>
              <span className="text-muted">{row.calls} calls · ${Number(row.costUsd).toFixed(4)}</span>
            </div>
          ))}
          {byJobModel.length === 0 ? <p className="text-sm text-muted">No AI calls recorded yet.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}