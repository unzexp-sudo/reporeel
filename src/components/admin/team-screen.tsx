"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ADMIN_ROLES, ADMIN_ROLE_LABELS } from "@/lib/constants";

type Member = { userId: string; email: string; name: string | null; username: string | null; role: string; mfaEnrolled: boolean; lastSignInAt: string | null; createdAt: string };
type Invite = { id: string; email: string; role: string; invitedBy: string | null; createdAt: string };

export function TeamScreen() {
  const { data, reload } = useAdminData<{ members: Member[]; invites: Invite[] }>("/api/admin/team");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [roleEdits, setRoleEdits] = useState<Record<string, string>>({});

  const invite = async () => {
    try {
      await adminFetch("/api/admin/team", { method: "POST", body: JSON.stringify({ email, role }) });
      setEmail("");
      reload();
      toast.success("Invite sent.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const changeRole = async (userId: string) => {
    const newRole = roleEdits[userId];
    if (!newRole) return;
    try {
      await adminFetch("/api/admin/team/" + userId + "/role", { method: "POST", body: JSON.stringify({ role: newRole }) });
      reload();
      toast.success("Role updated.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const members = data?.members ?? [];
  const invites = data?.invites ?? [];
  return (
    <div className="grid gap-6">
      <div><h1 className="text-xl font-semibold text-ink">Team</h1><p className="text-sm text-muted">Members, roles and invites.</p></div>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Invite a member</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2">
        <Input className="max-w-xs" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" aria-label="Email" />
        <select className="h-11 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink" value={role} onChange={(event) => setRole(event.target.value)} aria-label="Role">
          {ADMIN_ROLES.map((r) => <option key={r} value={r}>{ADMIN_ROLE_LABELS[r]}</option>)}
        </select>
        <Button onClick={() => void invite()} disabled={!email.trim()}>Invite</Button>
      </CardContent></Card>

      {invites.length > 0 ? (
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Open invites</CardTitle></CardHeader><CardContent className="grid gap-2">
          {invites.map((invite) => (<div key={invite.id} className="flex items-center justify-between text-sm"><span className="text-ink">{invite.email} · {ADMIN_ROLE_LABELS[invite.role as keyof typeof ADMIN_ROLE_LABELS]}</span><ActionButton url={"/api/admin/team/invites/" + invite.id} method="DELETE" variant="ghost" size="sm">Revoke</ActionButton></div>))}
        </CardContent></Card>
      ) : null}

      {members.length === 0 ? (
        <EmptyState title="No members" description="Invite your first team member." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">Member</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Role</th>
              <th className="px-3 py-2 text-left font-medium text-muted">MFA</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Last sign-in</th>
              <th className="px-3 py-2 text-right font-medium text-muted">Actions</th>
            </tr></thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.userId} className="border-b border-line last:border-0">
                  <td className="px-3 py-2"><span className="font-medium text-ink">{member.name ?? member.username ?? "—"}</span><span className="block text-xs text-muted">{member.email}</span></td>
                  <td className="px-3 py-2"><div className="flex items-center gap-1.5"><select className="h-9 rounded-[8px] border border-line bg-surface px-2 text-sm text-ink" value={roleEdits[member.userId] ?? member.role} onChange={(event) => setRoleEdits((prev) => ({ ...prev, [member.userId]: event.target.value }))}>{ADMIN_ROLES.map((r) => <option key={r} value={r}>{ADMIN_ROLE_LABELS[r]}</option>)}</select><Button variant="outline" size="sm" onClick={() => void changeRole(member.userId)}>Save</Button></div></td>
                  <td className="px-3 py-2"><Badge variant={member.mfaEnrolled ? "success" : "warning"}>{member.mfaEnrolled ? "enrolled" : "not enrolled"}</Badge></td>
                  <td className="px-3 py-2 text-muted">{member.lastSignInAt ? new Date(member.lastSignInAt).toLocaleString() : "—"}</td>
                  <td className="px-3 py-2"><div className="flex justify-end gap-1.5">
                    <ActionButton url={"/api/admin/team/" + member.userId + "/reset-mfa"} body={{}} variant="outline" size="sm" confirmLabel={"Reset MFA for " + member.email + "?"}>Reset MFA</ActionButton>
                    <ActionButton url={"/api/admin/team/" + member.userId} method="DELETE" variant="destructive" size="sm" stepUp confirmLabel={"Revoke " + member.email + "?"}>Revoke</ActionButton>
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