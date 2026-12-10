"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { adminFetch } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";

type User = { userId: string; username: string; displayName: string | null; email: string; status: string; providers: string[]; joinedAt: string; favoritesCount: number; listsCount: number; reportsAgainst: number };

export function UsersScreen() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<User[]>([]);

  const load = useCallback((term: string) => {
    adminFetch<{ items: User[] }>("/api/admin/users?q=" + encodeURIComponent(term))
      .then((data) => setItems(data.items))
      .catch((error) => toast.error((error as Error).message));
  }, []);

  useEffect(() => {
    load("");
  }, [load]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">Users</h1><p className="text-sm text-muted">Search by username, display name or email.</p></div>
        <form className="w-full max-w-sm" onSubmit={(event) => { event.preventDefault(); void load(q); }}>
          <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search users…" aria-label="Search users" />
        </form>
      </div>
      {items.length === 0 ? (
        <EmptyState title="No users" description="No users match your search." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">User</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Email</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Status</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Providers</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Favs / Lists</th>
              <th className="px-3 py-2 text-right font-medium text-muted">Actions</th>
            </tr></thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.userId} className="border-b border-line last:border-0">
                  <td className="px-3 py-2"><span className="font-medium text-ink">{row.displayName ?? row.username}</span><span className="text-muted"> @{row.username}</span></td>
                  <td className="px-3 py-2 text-muted">{row.email}</td>
                  <td className="px-3 py-2"><Badge variant={row.status === "active" ? "success" : row.status === "banned" ? "danger" : "warning"}>{row.status}</Badge></td>
                  <td className="px-3 py-2 text-muted">{row.providers.join(", ")}</td>
                  <td className="px-3 py-2 text-muted">{row.favoritesCount} / {row.listsCount}</td>
                  <td className="px-3 py-2"><div className="flex justify-end gap-1.5">
                    {row.status !== "banned" ? <ActionButton url={"/api/admin/users/" + row.userId + "/moderation"} body={{ action: "ban" }} variant="outline" size="sm" confirmLabel={"Ban " + row.username + "? Sessions will be revoked."}>Ban</ActionButton> : null}
                    {row.status !== "active" ? <ActionButton url={"/api/admin/users/" + row.userId + "/moderation"} body={{ action: "unban" }} variant="outline" size="sm">Unban</ActionButton> : <ActionButton url={"/api/admin/users/" + row.userId + "/moderation"} body={{ action: "suspend" }} variant="outline" size="sm">Suspend</ActionButton>}
                    <ActionButton url={"/api/admin/users/" + row.userId} method="DELETE" variant="destructive" size="sm" stepUp confirmLabel={"Delete " + row.username + " and all their data? This cannot be undone."}>Delete</ActionButton>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}