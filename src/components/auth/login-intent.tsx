"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { STORAGE_KEYS } from "@/lib/constants";
import { clearGuestFavorites, getGuestFavorites } from "@/lib/guest-favorites";
import type { LoginIntent } from "@/components/auth/login-dialog";

/**
 * Sign-in intent replay (spec section 6, "Return to intent"). Mounted once,
 * near the top of the app. After OAuth returns it reads the stored intent,
 * performs it once, merges guest favorites, toasts and clears the key.
 */

function readIntent(): LoginIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEYS.loginIntent);
    if (!raw) return null;
    window.sessionStorage.removeItem(STORAGE_KEYS.loginIntent);
    return JSON.parse(raw) as LoginIntent;
  } catch {
    return null;
  }
}

async function fetchOk(url: string, init?: RequestInit): Promise<boolean> {
  try {
    const res = await fetch(url, init);
    return res.ok;
  } catch {
    return false;
  }
}

export function LoginIntentReplay() {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  const ran = useRef(false);

  useEffect(() => {
    if (isPending || !session?.user || ran.current) return;
    ran.current = true;

    void (async () => {
      // 1. Merge guest favorites saved while signed out (spec section 6).
      const guest = getGuestFavorites();
      if (guest.length > 0) {
        const ok = await fetchOk("/api/favorites/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoIds: guest }),
        });
        if (ok) {
          clearGuestFavorites();
          toast.success(
            `${guest.length} saved tool${guest.length === 1 ? "" : "s"} added to your account`,
          );
        }
      }

      // 2. Replay the sign-in intent once, then clear it.
      const intent = readIntent();
      if (!intent) return;

      switch (intent.type) {
        case "save": {
          const ok = await fetchOk("/api/favorites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ repoId: intent.payload.repoId }),
          });
          if (ok) toast.success("Saved to your favorites");
          else toast.error("Could not save that tool");
          break;
        }
        case "upvote": {
          await fetchOk(`/api/requests/${intent.payload.requestId}/vote`, { method: "PUT" });
          toast.success("Upvoted");
          break;
        }
        case "settings": {
          toast.success("You're signed in");
          router.push("/settings");
          break;
        }
        case "request": {
          toast.success("You're signed in — request it now");
          const repo = intent.payload?.repoFullName;
          router.push(repo ? `/request?repo=${encodeURIComponent(repo)}` : "/request");
          break;
        }
        case "list": {
          toast.success("You're signed in — you can add tools to lists now");
          break;
        }
        case "report": {
          toast.success("You're signed in — you can report this now");
          break;
        }
        default: {
          toast.success("You're signed in");
        }
      }
    })();
  }, [session, isPending, router]);

  return null;
}

export default LoginIntentReplay;
