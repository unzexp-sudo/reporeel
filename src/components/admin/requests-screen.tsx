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

type Request = { id: string; githubFullName: string; status: string; voteCount: number; declineReason: string | null; createdAt: string };

export function RequestsScreen() {
  const { data, reload } = useAdminData<{ items: Request[] }>("/api/admin/requests");
  const [declineId, setDeclineId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [mergeId, setMergeId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState("");

  const submitDecline = async () => {
    if (!declineId) return;
    try {
      await adminFetch("/api/admin/requests/" + declineId, { method: "POST", body: JSON.stringify({ action: "decline", reason }) });
      setDeclineId(null);
      setReason("");
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const submitMerge = async () => {
    if (!mergeId || !targetId) return;
    try {
      await adminFetch("/api/admin/requests/" + mergeId, { method: "POST", body: JSON.stringify({ action: "merge", targetRequestId: targetId }) });
      setMergeId(null);
      setTargetId("");
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const items = data?.items ?? [];
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-xl font-semibold text-ink">Repo requests</h1>
        <p className="text-sm text-muted">Sorted by votes.</p>
      </div>
      {items.length === 0 ? (
        <EmptyState title="No requests" description="Visitor requests will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="px-3 py-2 text-left font-medium text-muted">Repository</th>
                <th className="px-3 py-2 text-left font-medium text-muted">Votes</th>
                <th className="px-3 py-2 text-left font-medium text-muted">Status</th>
                <th className="px-3 py-2 text-right font-medium text-muted">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 font-medium text-ink">{row.githubFullName}</td>
                  <td className="px-3 py-2 text-ink">{row.voteCount}</td>
                  <td className="px-3 py-2"><Badge variant={row.status === "open" ? "default" : row.status === "accepted" ? "success" : "outline"}>{row.status}</Badge></td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1.5">
                      <ActionButton url={"/api/admin/requests/" + row.id} body={{ action: "accept" }} variant="outline" size="sm" successMessage="Request accepted.">Accept</ActionButton>
                      <Button variant="outline" size="sm" onClick={() => { setDeclineId(row.id); setReason(""); }}>Decline</Button>
                      <Button variant="outline" size="sm" onClick={() => { setMergeId(row.id); setTargetId(""); }}>Merge</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={declineId !== null} onOpenChange={(open) => !open && setDeclineId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Decline request</DialogTitle><DialogDescription>The reason is shown on the public request page.</DialogDescription></DialogHeader>
          <div className="grid gap-1.5"><Label htmlFor="decline-reason">Reason</Label><Input id="decline-reason" value={reason} onChange={(event) => setReason(event.target.value)} /></div>
          <DialogFooter><Button variant="outline" onClick={() => setDeclineId(null)}>Cancel</Button><Button onClick={() => void submitDecline()} disabled={!reason.trim()}>Decline</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mergeId !== null} onOpenChange={(open) => !open && setMergeId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Merge into another request</DialogTitle><DialogDescription>Votes are added to the target request.</DialogDescription></DialogHeader>
          <div className="grid gap-1.5"><Label htmlFor="merge-target">Target request ID</Label><Input id="merge-target" value={targetId} onChange={(event) => setTargetId(event.target.value)} placeholder="uuid" /></div>
          <DialogFooter><Button variant="outline" onClick={() => setMergeId(null)}>Cancel</Button><Button onClick={() => void submitMerge()} disabled={!targetId.trim()}>Merge</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}