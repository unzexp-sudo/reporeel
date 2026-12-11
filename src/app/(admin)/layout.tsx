import type { Metadata } from "next";
import { getAdminMembership, getCurrentUser } from "@/server/auth/session";
import { isLockedOut, isMfaVerified } from "@/server/auth/admin-mfa";
import { ROLE_CAPABILITIES } from "@/server/auth/permissions";
import type { AdminRole } from "@/lib/constants";
import { AdminShell } from "@/components/admin/admin-shell";
import { MfaEnrollScreen } from "@/components/admin/mfa-enroll";
import { MfaUnlockScreen } from "@/components/admin/mfa-unlock";
import { AdminNoAccess } from "@/components/admin/no-access";
import { AdminSignIn } from "@/components/admin/admin-signin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const membership = await getAdminMembership();
  if (!membership) {
    const signedIn = await getCurrentUser();
    // Signed out: offer a sign-in instead of a dead end.
    if (!signedIn) return <AdminSignIn />;
    // Signed in but not an admin: say so, and say which account the server saw.
    console.warn("[admin] not an admin", { email: signedIn.email });
    return <AdminNoAccess email={signedIn.email} />;
  }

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