"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { adminFetch } from "@/components/admin/client";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";

type Repo = { id: string; owner: string; name: string; title: string | null; stars: number; status: string; aiScore: string | number | null; hasVideo: boolean };

const TABS = ["", "candidate", "approved", "published", "hidden", "rejected", "delisted"];

export function ReposScreen() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Repo[]>([]);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    adminFetch<{ items: Repo[] }>("/api/admin/repos?" + params.toString())
      .then((data) => setItems(data.items))
      .catch((error) => toast.error((error as Error).message));
  }, [status, q]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">Repos</h1><p className="text-sm text-muted">Editorial fields and lifecycle.</p></div>
        <form className="w-full max-w-xs" onSubmit={(event) => { event.preventDefault(); load(); }}><Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search repos…" aria-label="Search repos" /></form>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((tab) => (
          <button key={tab || "all"} type="button" onClick={() => setStatus(tab)} className={"rounded-full px-3 py-1.5 text-sm " + (status === tab ? "bg-surface-2 font-medium text-ink" : "text-muted hover:text-ink")}>{tab || "All"}</button>
        ))}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No repos" description="No repos match." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">Repo</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Status</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Stars</th>
              <th className="px-3 py-2 text-left font-medium text-muted">AI score</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Video</th>
            </tr></thead>
            <tbody>
              {items.map((repo) => (
                <tr key={repo.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2"><Link className="font-medium text-accent underline-offset-4 hover:underline" href={"/admin/repos/" + repo.id}>{repo.title ?? repo.owner + "/" + repo.name}</Link><span className="block text-xs text-muted">{repo.owner}/{repo.name}</span></td>
                  <td className="px-3 py-2"><Badge variant={repo.status === "published" ? "success" : repo.status === "rejected" ? "danger" : "default"}>{repo.status}</Badge></td>
                  <td className="px-3 py-2 text-muted">{repo.stars}</td>
                  <td className="px-3 py-2 text-muted">{typeof repo.aiScore === "number" ? repo.aiScore.toFixed(1) : (repo.aiScore ?? "—")}</td>
                  <td className="px-3 py-2 text-muted">{repo.hasVideo ? "yes" : "no"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}