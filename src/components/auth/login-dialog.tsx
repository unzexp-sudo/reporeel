"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { STORAGE_KEYS } from "@/lib/constants";
import { brand } from "@/config/brand";

export type LoginIntent =
  | { type: "generic" }
  | { type: "save"; payload: { repoId: string } }
  | { type: "list"; payload?: { repoId?: string } }
  | { type: "request"; payload?: { repoFullName?: string } }
  | { type: "upvote"; payload: { requestId: string } }
  | { type: "report"; payload: { targetType: string; targetId: string } }
  | { type: "settings" }
  | { type: "limit" };

type Provider = "google" | "github";
type Providers = Record<Provider, boolean>;

const PROVIDER_LABEL: Record<Provider, string> = { google: "Google", github: "GitHub" };

/**
 * Sign-in surface. Better Auth reports failures in the returned `error` (it
 * does not throw), and a missing provider credential makes the server answer
 * 404 `PROVIDER_NOT_FOUND` without navigating anywhere — so both are surfaced
 * instead of leaving the user on a button that appears dead.
 */
export function LoginDialog({
  open,
  intent,
  onOpenChange,
}: {
  open: boolean;
  intent: LoginIntent;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const [providers, setProviders] = useState<Providers | null>(null);
  const [pending, setPending] = useState<Provider | null>(null);

  useEffect(() => {
    if (!open || providers) return;
    let cancelled = false;
    fetch("/api/auth/providers", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<Providers>) : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then((value) => {
        if (!cancelled) setProviders(value);
      })
      .catch(() => {
        if (!cancelled) setProviders({ google: false, github: false });
      });
    return () => {
      cancelled = true;
    };
  }, [open, providers]);

  const continueWith = useCallback(
    async (provider: Provider) => {
      setPending(provider);
      try {
        sessionStorage.setItem(STORAGE_KEYS.loginIntent, JSON.stringify(intent));
      } catch {
        // Storage can be unavailable in private modes; the intent is optional.
      }
      try {
        const result = (await authClient.signIn.social({
          provider,
          callbackURL: pathname || "/",
        })) as { error?: { message?: string } | null };
        if (result?.error) {
          setPending(null);
          toast.error(result.error.message ?? `Could not start ${PROVIDER_LABEL[provider]} sign-in.`);
        }
        // On success Better Auth redirects the browser to the provider.
      } catch (error) {
        setPending(null);
        toast.error(error instanceof Error ? error.message : "Sign-in could not start. Please try again.");
      }
    },
    [intent, pathname],
  );

  const anyConfigured = providers ? providers.google || providers.github : true;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {intent.type === "limit" ? "Keep watching" : `Sign in to ${brand.name}`}
          </DialogTitle>
          <DialogDescription>
            {intent.type === "limit"
              ? "You have watched your free video. Sign in to keep watching, save tools and build lists."
              : "Save tools, build lists and get more like this. No password needed."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 pt-2">
          {providers === null ? (
            <Button variant="outline" size="lg" disabled>
              Loading sign-in options…
            </Button>
          ) : anyConfigured ? (
            (["google", "github"] as const)
              .filter((provider) => providers[provider])
              .map((provider) => (
                <Button
                  key={provider}
                  variant="outline"
                  size="lg"
                  disabled={pending !== null}
                  onClick={() => void continueWith(provider)}
                >
                  {pending === provider
                    ? `Redirecting to ${PROVIDER_LABEL[provider]}…`
                    : `Continue with ${PROVIDER_LABEL[provider]}`}
                </Button>
              ))
          ) : (
            <p className="rounded-[10px] border border-line bg-surface-2 px-3 py-2 text-sm text-muted" role="status">
              Sign-in is not configured on this deployment yet. Set{" "}
              <code className="text-ink">GOOGLE_CLIENT_ID</code>/<code className="text-ink">GOOGLE_CLIENT_SECRET</code> or{" "}
              <code className="text-ink">GITHUB_CLIENT_ID</code>/<code className="text-ink">GITHUB_CLIENT_SECRET</code>, then redeploy.
            </p>
          )}
        </div>
        <p className="pt-1 text-center text-xs text-muted">
          We only read your basic profile. No repositories, no email marketing.
        </p>
      </DialogContent>
    </Dialog>
  );
}
