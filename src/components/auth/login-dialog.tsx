"use client";

import { usePathname } from "next/navigation";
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
  | { type: "settings" };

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

  async function continueWith(provider: "google" | "github") {
    try {
      sessionStorage.setItem(STORAGE_KEYS.loginIntent, JSON.stringify(intent));
    } catch {
      // Storage can be unavailable in private modes; the intent is optional.
    }
    await authClient.signIn.social({
      provider,
      callbackURL: pathname || "/",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Sign in to {brand.name}</DialogTitle>
          <DialogDescription>
            Save tools, build lists and get more like this. No password needed.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 pt-2">
          <Button variant="outline" size="lg" onClick={() => void continueWith("google")}>
            Continue with Google
          </Button>
          <Button variant="outline" size="lg" onClick={() => void continueWith("github")}>
            Continue with GitHub
          </Button>
        </div>
        <p className="pt-1 text-center text-xs text-muted">
          We only read your basic profile. No repositories, no email marketing.
        </p>
      </DialogContent>
    </Dialog>
  );
}
