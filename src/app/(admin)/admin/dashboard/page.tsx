import { getDashboard } from "@/server/services/admin/dashboard-admin";
import { formatCount } from "@/lib/utils";
import { DashboardCharts } from "@/components/admin/dashboard-charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

function Kpi({ label, value7, value30 }: { label: string; value7: number; value30: number }) {
  return (
    <Card>
      <CardHeader className="pb-1"><CardTitle className="text-sm font-medium text-muted">{label}</CardTitle></CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold text-ink">{formatCount(value7)}</div>
        <div className="mt-1 text-xs text-muted">30d: {formatCount(value30)}</div>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const data = await getDashboard();
  const { kpis, charts, top, health } = data;

  return (
    <div className="grid gap-6">
      <div><h1 className="text-xl font-semibold text-ink">Dashboard</h1><p className="text-sm text-muted">Key metrics and pipeline health.</p></div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Kpi label="Visitors" value7={kpis.visitors7} value30={kpis.visitors30} />
        <Kpi label="Signups" value7={kpis.signups7} value30={kpis.signups30} />
        <Kpi label="Saves" value7={kpis.saves7} value30={kpis.saves30} />
        <Kpi label="Shares" value7={kpis.shares7} value30={kpis.shares30} />
        <Kpi label="Plays" value7={kpis.plays7} value30={kpis.plays30} />
        <Kpi label="Completion %" value7={kpis.completionRate7} value30={kpis.completionRate30} />
        <Kpi label="Requests" value7={kpis.requests7} value30={kpis.requests30} />
      </div>

      <DashboardCharts plays={charts.dailyPlays} signups={charts.dailySignups} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Top repos by plays</CardTitle></CardHeader><CardContent className="grid gap-2">
          {top.byPlays.length === 0 ? <p className="text-sm text-muted">No play data yet.</p> : top.byPlays.map((row) => (
            <div key={row.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate text-ink">{row.title ?? row.owner + "/" + row.name}</span><span className="text-muted">{formatCount(row.count)}</span></div>
          ))}
        </CardContent></Card>
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Top repos by saves</CardTitle></CardHeader><CardContent className="grid gap-2">
          {top.bySaves.length === 0 ? <p className="text-sm text-muted">No save data yet.</p> : top.bySaves.map((row) => (
            <div key={row.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate text-ink">{row.title ?? row.owner + "/" + row.name}</span><span className="text-muted">{formatCount(row.count)}</span></div>
          ))}
        </CardContent></Card>
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Top referrers</CardTitle></CardHeader><CardContent className="grid gap-2">
          {top.referrers.length === 0 ? <p className="text-sm text-muted">No referrer data yet.</p> : top.referrers.map((row) => (
            <div key={row.referrer} className="flex items-center justify-between gap-2 text-sm"><span className="truncate text-ink">{row.referrer}</span><span className="text-muted">{formatCount(row.count)}</span></div>
          ))}
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-1"><CardTitle className="text-sm">Pipeline health</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between text-sm"><span className="text-muted">Queue depth</span><span className="text-ink">{health.queueDepth}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">Failed jobs (24h)</span><span className="text-ink">{health.failedJobs24h}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">Candidate backlog</span><span className="text-ink">{health.candidateBacklog}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">Videos awaiting review</span><span className="text-ink">{health.videosAwaitingReview}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">GitHub quota</span><span className="text-ink">{health.githubQuota ?? "—"}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">AI spend today</span><span className="text-ink">${health.aiSpendToday.toFixed(2)}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">AI spend 30d</span><span className="text-ink">${health.aiSpend30d.toFixed(2)}</span></div>
          <div className="flex items-center justify-between text-sm"><span className="text-muted">Media stored</span><span className="text-ink">{formatCount(Math.round(health.mediaBytes / 1024 / 1024))} MB</span></div>
        </CardContent>
      </Card>

      {health.lastIngestRun ? (
        <div className="flex items-center gap-2 text-sm text-muted"><Badge variant="outline">Last ingest</Badge><span>{health.lastIngestRun.source} · found {health.lastIngestRun.found} · new {health.lastIngestRun.newCandidates} · {health.lastIngestRun.startedAt.toISOString()}</span></div>
      ) : null}
    </div>
  );
}