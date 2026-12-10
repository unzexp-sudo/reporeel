"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { toggleGuestFavorite } from "@/lib/guest-favorites";
import { cn } from "@/lib/utils";

/**
 * SaveButton (spec §4.4). Optimistic toggle with a scale-pop and a small
 * particle burst (disabled under prefers-reduced-motion).
 *
 * - Signed in: POST /api/favorites {repoId} or DELETE /api/favorites/{repoId}
 *   with rollback on error, then router.refresh() to revalidate server data.
 * - Signed out: write to guest favourites (localStorage) and open the login
 *   dialog with the save intent, which LoginIntentReplay performs after OAuth.
 */

const PARTICLES = [
  { x: 0, y: -20 },
  { x: 14, y: -14 },
  { x: 20, y: 0 },
  { x: 14, y: 14 },
  { x: 0, y: 20 },
  { x: -14, y: 14 },
  { x: -20, y: 0 },
  { x: -14, y: -14 },
];

export type SaveButtonProps = {
  repoId: string;
  initialSaved: boolean;
  onRequireLogin?: () => void;
  onToggle?: (saved: boolean) => void;
  size?: "sm" | "md";
  className?: string;
};

export function SaveButton({
  repoId,
  initialSaved,
  onRequireLogin,
  onToggle,
  size = "md",
  className,
}: SaveButtonProps) {
  const { data: session, isPending } = useSession();
  const login = useLoginDialog();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [saved, setSaved] = useState(initialSaved);
  const [burst, setBurst] = useState(0);
  const authenticated = Boolean(session?.user);

  function fireBurst() {
    if (reduceMotion) return;
    setBurst((n) => n + 1);
  }

  async function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (isPending) return;

    if (!authenticated) {
      const result = toggleGuestFavorite(repoId);
      setSaved(result.saved);
      fireBurst();
      if (onRequireLogin) onRequireLogin();
      else login.open({ type: "save", payload: { repoId } });
      return;
    }

    const previous = saved;
    const next = !previous;
    setSaved(next); // optimistic
    fireBurst();
    try {
      const response = await fetch(next ? "/api/favorites" : "/api/favorites/" + repoId, {
        method: next ? "POST" : "DELETE",
        headers: next ? { "Content-Type": "application/json" } : undefined,
        body: next ? JSON.stringify({ repoId }) : undefined,
      });
      if (!response.ok) throw new Error("favorites request failed");
      onToggle?.(next);
      router.refresh();
    } catch {
      setSaved(previous); // rollback
      toast.error("Could not update your saved tools");
    }
  }

  const dims = size === "sm" ? "size-9" : "size-11";

  return (
    <motion.button
      type="button"
      onClick={(event) => {
        void handleClick(event);
      }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.85 }}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save this tool"}
      title={saved ? "Saved" : "Save"}
      className={cn(
        "relative grid place-items-center overflow-visible rounded-full border border-line/60 bg-canvas/80 text-ink backdrop-blur transition-colors",
        "focus-visible:outline-2 focus-visible:outline-accent",
        dims,
        saved && "border-transparent bg-accent text-accent-fg",
        className,
      )}
    >
      <Bookmark className={cn(size === "sm" ? "size-4" : "size-5")} fill={saved ? "currentColor" : "none"} />

      {!reduceMotion && burst > 0 ? (
        <span key={burst} className="pointer-events-none absolute inset-0" aria-hidden="true">
          {PARTICLES.map((particle, index) => (
            <motion.span
              key={index}
              className="absolute left-1/2 top-1/2 -ml-0.5 -mt-0.5 size-1 rounded-full bg-accent"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: particle.x, y: particle.y, opacity: 0, scale: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          ))}
        </span>
      ) : null}
    </motion.button>
  );
}
