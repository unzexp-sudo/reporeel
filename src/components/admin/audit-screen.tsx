"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { adminFetch } from "@/components/admin/client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";

type AuditRow = { id: number; ts: string; actorUserId: string | null; actorRole: string | null; action: string; targetType: string | null; targetId: string | null; before: unknown; after: unknown; ip: string | null; userAgent: string | null };

export function AuditScreen() {
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [items, setItems] = useState<AuditRow[]>([]);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (targetType) params.set("targetType", targetType);
    adminFetch<{ items: AuditRow[] }>("/api/admin/audit?" + params.toString())
      .then((data) => setItems(data.items))
      .catch((error) => toast.error((error as Error).message));
  }, [action, targetType]);

  useEffect(() => {
    load();
  }, [load]);

  const exportUrl = "/api/admin/audit/export?" + new URLSearchParams({ action, targetType }).toString();

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">Audit log</h1><p className="text-sm text-muted">Every admin mutation is recorded here.</p></div>
        <a href={exportUrl}><Button variant="outline" size="sm">Export CSV</Button></a>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-xs" value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by action…" aria-label="Filter by action" />
        <Input className="max-w-xs" value={targetType} onChange={(event) => setTargetType(event.target.value)} placeholder="Filter by target type…" aria-label="Filter by target type" />
      </div>
      {items.length === 0 ? (
        <EmptyState title="No audit entries" description="Actions will appear here as they happen." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">Time</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Actor</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Action</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Target</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Diff</th>
            </tr></thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-line align-top last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{new Date(row.ts).toLocaleString()}</td>
                  <td className="px-3 py-2 text-ink">{row.actorUserId ? row.actorUserId.slice(0, 8) : "—"}<span className="text-muted"> ({row.actorRole ?? ""})</span></td>
                  <td className="px-3 py-2 text-ink">{row.action}</td>
                  <td className="px-3 py-2 text-muted">{row.targetType ?? ""}{row.targetId ? " " + row.targetId.slice(0, 12) : ""}</td>
                  <td className="px-3 py-2">
                    <details className="text-xs text-muted">
                      <summary className="cursor-pointer text-ink">View diff</summary>
                      <pre className="mt-1 whitespace-pre-wrap rounded-[8px] bg-surface-2 p-2">{"before: " + JSON.stringify(row.before ?? null)}{"\nafter: " + JSON.stringify(row.after ?? null)}</pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}