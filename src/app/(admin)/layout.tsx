import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminMembership, getCurrentUser } from "@/server/auth/session";
import { isLockedOut, isMfaVerified } from "@/server/auth/admin-mfa";
import { ROLE_CAPABILITIES } from "@/server/auth/permissions";
import type { AdminRole } from "@/lib/constants";
import { AdminShell } from "@/components/admin/admin-shell";
import { MfaEnrollScreen } from "@/components/admin/mfa-enroll";
import { MfaUnlockScreen } from "@/components/admin/mfa-unlock";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const membership = await getAdminMembership();
  if (!membership) notFound();

  const [verified, locked, user] = await Promise.all([
    isMfaVerified(membership.sessionId),
    isLockedOut(membership.userId),
    getCurrentUser(),
  ]);

  if (!membership.totpEnrolled) {
    return <MfaEnrollScreen email={user?.email ?? "admin"} />;
  }
  if (!verified) {
    return <MfaUnlockScreen email={user?.email ?? "admin"} locked={locked} />;
  }

  const capabilities = (ROLE_CAPABILITIES[membership.role as AdminRole] ?? []) as readonly string[];
  return (
    <AdminShell
      user={user ? { id: user.id, name: user.displayName ?? user.username, email: user.email, image: user.avatarUrl } : null}
      role={membership.role}
      capabilities={[...capabilities]}
    >
      {children}
    </AdminShell>
  );
}