"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

type Provider = "google" | "github";

const PROVIDER_LABELS: Record<Provider, string> = {
  google: "Google",
  github: "GitHub",
};

export function ConnectedAccounts({ accounts }: { accounts: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Provider | null>(null);

  async function link(provider: Provider) {
    await signIn.social({ provider, callbackURL: "/settings" });
  }

  async function unlink(provider: Provider) {
    setBusy(provider);
    try {
      const res = await fetch(`/api/me/accounts/${provider}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast.error(data?.error?.message ?? "Could not unlink that account");
        return;
      }
      toast.success(`${PROVIDER_LABELS[provider]} unlinked`);
      router.refresh();
    } catch {
      toast.error("Could not unlink that account");
    } finally {
      setBusy(null);
    }
  }

  return (
    <ul className="flex flex-col gap-2">
      {(["google", "github"] as Provider[]).map((provider) => {
        const linked = accounts.includes(provider);
        return (
          <li
            key={provider}
            className="flex min-h-12 items-center justify-between gap-3 rounded-[12px] border border-line bg-surface px-3 py-2"
          >
            <span className="text-sm font-medium text-ink">{PROVIDER_LABELS[provider]}</span>
            {linked ? (
              <Button
                variant="outline"
                size="sm"
                disabled={busy === provider || accounts.length <= 1}
                onClick={() => void unlink(provider)}
              >
                {busy === provider ? "Unlinking…" : "Unlink"}
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => void link(provider)}>
                Link
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
