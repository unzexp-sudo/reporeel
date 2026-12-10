"use client";

import { useSyncExternalStore } from "react";
import { Bookmark } from "lucide-react";
import { getGuestFavorites } from "@/lib/guest-favorites";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

function subscribe(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function getSnapshot(): number {
  return getGuestFavorites().length;
}

function getServerSnapshot(): number {
  return 0;
}

export function GuestSaved() {
  const login = useLoginDialog();
  const count = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (count === 0) {
    return (
      <EmptyState
        emoji="🔖"
        title="Nothing saved yet"
        description="Save tools as you browse and they'll show up here."
        action={
          <Button onClick={() => login.open({ type: "generic" })}>Sign in to get started</Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-[16px] border border-line bg-surface px-6 py-10 text-center">
      <Bookmark className="size-8 text-accent" aria-hidden="true" />
      <h2 className="text-lg font-semibold text-ink">
        You have {count} saved {count === 1 ? "tool" : "tools"}
      </h2>
      <p className="max-w-sm text-sm text-muted">
        These are saved on this device. Sign in to keep them in your account and across devices.
      </p>
      <Button onClick={() => login.open({ type: "generic" })}>Sign in to keep them</Button>
    </div>
  );
}
