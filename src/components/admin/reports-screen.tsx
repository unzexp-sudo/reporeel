"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Report = { id: string; reporterUsername: string | null; targetType: string; targetId: string; reason: string; details: string | null; status: string; createdAt: string };

export function ReportsScreen() {
  const { data, reload } = useAdminData<{ items: Report[] }>("/api/admin/reports");
  const [active, setActive] = useState<{ id: string; type: "dismiss" | "action" } | null>(null);
  const [note, setNote] = useState("");
  const [action, setAction] = useState<"hide_repo" | "delete_list" | "suspend_profile" | "">("");

  const submit = async () => {
    if (!active) return;
    try {
      await adminFetch("/api/admin/reports/" + active.id, {
        method: "POST",
        body: JSON.stringify({ type: active.type, note, action: active.type === "action" && action ? action : undefined }),
      });
      setActive(null);
      setNote("");
      setAction("");
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const items = data?.items ?? [];
  return (
    <div className="grid gap-4">
      <div><h1 className="text-xl font-semibold text-ink">Reports</h1><p className="text-sm text-muted">Review reported content.</p></div>
      {items.length === 0 ? (
        <EmptyState title="No reports" description="Nothing awaiting moderation." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">Target</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Reason</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Reporter</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Status</th>
              <th className="px-3 py-2 text-right font-medium text-muted">Actions</th>
            </tr></thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 text-ink">{row.targetType}: {row.targetId}</td>
                  <td className="px-3 py-2 text-ink">{row.reason}{row.details ? " · " + row.details : ""}</td>
                  <td className="px-3 py-2 text-muted">{row.reporterUsername ?? "anonymous"}</td>
                  <td className="px-3 py-2"><Badge variant={row.status === "open" ? "warning" : "outline"}>{row.status}</Badge></td>
                  <td className="px-3 py-2"><div className="flex justify-end gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => { setActive({ id: row.id, type: "dismiss" }); setNote(""); }}>Dismiss</Button>
                    <Button variant="outline" size="sm" onClick={() => { setActive({ id: row.id, type: "action" }); setNote(""); setAction(""); }}>Action</Button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={active !== null} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{active?.type === "action" ? "Take action" : "Dismiss report"}</DialogTitle><DialogDescription>A note is required and written to the audit log.</DialogDescription></DialogHeader>
          <div className="grid gap-1.5"><Label htmlFor="report-note">Note</Label><Input id="report-note" value={note} onChange={(event) => setNote(event.target.value)} /></div>
          {active?.type === "action" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="report-action">Action</Label>
              <select id="report-action" className="h-11 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink" value={action} onChange={(event) => setAction(event.target.value as never)}>
                <option value="">Choose…</option>
                <option value="hide_repo">Hide the repo</option>
                <option value="delete_list">Delete the list</option>
                <option value="suspend_profile">Suspend the profile</option>
              </select>
            </div>
          ) : null}
          <DialogFooter><Button variant="outline" onClick={() => setActive(null)}>Cancel</Button><Button onClick={() => void submit()} disabled={!note.trim()}>Confirm</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}