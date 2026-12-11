"use client";

import { useEffect } from "react";
import { signOutAndExit } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";

/**
 * Fallback sign-out page for direct links. The account menu signs out in place,
 * so this route only runs when someone navigates to /logout directly.
 */
export default function LogoutPage() {
  useEffect(() => {
    void signOutAndExit("/");
  }, []);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Spinner className="size-5" />
      <p className="text-sm text-muted">Signing you out…</p>
    </div>
  );
}
