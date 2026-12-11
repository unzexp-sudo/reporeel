"use client";

import { useState } from "react";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

/**
 * Sign-in screen for /admin when there is no session.
 *
 * The panel used to answer 404 here, which is indistinguishable from a broken
 * route when you are trying to get in. A signed-out admin is the most common
 * state during setup, so it gets a real screen instead of a mystery.
 */
export function AdminSignIn() {
  const [busy, setBusy] = useState<string | null>(null);

  const start = async (provider: "google" | "github") => {
    setBusy(provider);
    try {
      await signIn.social({ provider, callbackURL: "/admin" });
    } catch {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-5 px-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">Sign in to continue</h1>
      </div>
      <p className="text-sm text-muted">
        The admin panel is restricted. Sign in with the account whose email is listed in
        <code className="mx-1 text-ink">ADMIN_BOOTSTRAP_OWNERS</code>.
      </p>
      <div className="flex flex-col gap-2">
        <Button onClick={() => void start("google")} disabled={busy !== null}>
          {busy === "google" ? "Redirecting…" : "Continue with Google"}
        </Button>
        <Button variant="outline" onClick={() => void start("github")} disabled={busy !== null}>
          {busy === "github" ? "Redirecting…" : "Continue with GitHub"}
        </Button>
      </div>
    </div>
  );
}
