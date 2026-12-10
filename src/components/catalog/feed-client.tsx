"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, Lock, Share2, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { requestPlayback } from "@/lib/watch-gate";
import { SaveButton } from "@/components/repo/save-button";
import { DifficultyBadge } from "@/components/repo/difficulty-badge";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { STORAGE_KEYS } from "@/lib/constants";
import type { RepoCard } from "@/lib/validators/repo";

/**
 * Feed (spec §5): full-screen vertical scroll-snap, one video per screen,
 * autoplay muted with tap-to-unmute persisted in localStorage, arrow + j/k
 * keys, preload the next two, per-session shuffle from getFeedRepos().
 */

function sessionSeed(): string {
  const key = "rr_feed_seed";
  let seed = "";
  try {
    seed = window.sessionStorage.getItem(key) ?? "";
  } catch {
    seed = "";
  }
  if (!seed) {
    seed = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
    try {
      window.sessionStorage.setItem(key, seed);
    } catch {
      // Ignore storage failures (private browsing).
    }
  }
  return seed;
}

export function FeedClient({ category }: { category?: string }) {
  const login = useLoginDialog();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  // One-grant-per-session cache so scrolling back and forth does not re-ask.
  const accessRef = useRef<Map<number, boolean>>(new Map());
  const [blocked, setBlocked] = useState<Record<number, boolean>>({});
  const [items, setItems] = useState<RepoCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(STORAGE_KEYS.muted) !== "0";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("seed", sessionSeed());
    if (category) params.set("category", category);
    fetch("/api/feed?" + params.toString())
      .then((response) => {
        if (!response.ok) throw new Error("feed failed");
        return response.json() as Promise<{ items: RepoCard[] }>;
      })
      .then((data) => {
        if (!cancelled) {
          setItems(data.items);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [category]);

  const ensureAccess = useCallback(
    async (index: number): Promise<boolean> => {
      const cached = accessRef.current.get(index);
      if (cached !== undefined) return cached;
      const item = items[index];
      if (!item) return false;
      const grant = await requestPlayback(item.id);
      accessRef.current.set(index, grant.allowed);
      if (!grant.allowed) {
        setBlocked((current) => ({ ...current, [index]: true }));
        login.open({ type: "limit" });
      }
      return grant.allowed;
    },
    [items, login],
  );

  const playIndex = useCallback(
    async (index: number) => {
      const allowed = await ensureAccess(index);
      videoRefs.current.forEach((video, i) => {
        if (!video) return;
        if (i === index && allowed) video.play().catch(() => {});
        else video.pause();
      });
    },
    [ensureAccess],
  );

  /** Roll to the next reel when the current one finishes (no looping). */
  const advance = useCallback(
    (index: number) => {
      const next = index + 1;
      const container = containerRef.current;
      if (!container || next >= items.length) return;
      setActiveIndex(next);
      container.scrollTo({ top: next * container.clientHeight, behavior: "smooth" });
      void playIndex(next);
    },
    [items.length, playIndex],
  );

  // Observe sections so swiping updates the active (playing) video.
  useEffect(() => {
    if (items.length === 0) return;
    const sections = Array.from(containerRef.current?.querySelectorAll("[data-feed-item]") ?? []);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const index = Number((entry.target as HTMLElement).dataset.index ?? "0");
            if (!Number.isNaN(index)) {
              setActiveIndex(index);
              void playIndex(index);
            }
          }
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    sections.forEach((section) => observer.observe(section));
    // Play the first item once rendered. Deferred a frame so the gate check is
    // not a synchronous state update inside the effect body.
    const frame = requestAnimationFrame(() => {
      void playIndex(0);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [items, playIndex]);

  function toggleMute() {
    setMuted((current) => {
      const next = !current;
      window.localStorage.setItem(STORAGE_KEYS.muted, next ? "1" : "0");
      return next;
    });
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const index = activeIndex;
      const count = items.length;
      if (event.key === "ArrowDown" || event.key.toLowerCase() === "j") {
        event.preventDefault();
        const next = Math.min(index + 1, count - 1);
        setActiveIndex(next);
        void playIndex(next);
        const container = containerRef.current;
        if (container) container.scrollTo({ top: next * container.clientHeight, behavior: "smooth" });
      } else if (event.key === "ArrowUp" || event.key.toLowerCase() === "k") {
        event.preventDefault();
        const next = Math.max(index - 1, 0);
        setActiveIndex(next);
        void playIndex(next);
        const container = containerRef.current;
        if (container) container.scrollTo({ top: next * container.clientHeight, behavior: "smooth" });
      } else if (event.key.toLowerCase() === "m") {
        toggleMute();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items.length, playIndex]);

  function share(item: RepoCard) {
    const url = window.location.origin + "/" + item.owner + "/" + item.name + "?ref=share";
    const data = { title: item.title, text: item.tagline || item.title, url };
    if (navigator.share) {
      navigator.share(data).catch(() => {});
    } else {
      navigator.clipboard?.writeText(url).catch(() => {});
    }
  }

  if (loading) {
    return (
      <div className="grid h-[calc(100dvh-3.5rem)] place-items-center">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (error || items.length === 0) {
    return (
      <div className="grid h-[calc(100dvh-3.5rem)] place-items-center">
        <EmptyState
          emoji="📼"
          title="Nothing to watch yet"
          description="New videos are on the way. Try exploring the catalog."
          action={
            <Link href="/explore" className="text-sm font-medium text-accent hover:underline">
              Explore tools
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[calc(100dvh-3.5rem)] snap-y snap-mandatory overflow-y-scroll no-scrollbar bg-black"
      aria-label="Video feed"
    >
      {items.map((item, index) => {
        const src = item.play480Url ?? item.previewUrl;
        const nearActive = Math.abs(index - activeIndex) <= 2;
        return (
          <section
            key={item.id}
            data-feed-item
            data-index={index}
            className="relative h-[calc(100dvh-3.5rem)] snap-start"
          >
            {src ? (
              <video
                ref={(node) => {
                  videoRefs.current[index] = node;
                }}
                src={src}
                poster={item.posterUrl ?? undefined}
                muted={muted}
                playsInline
                preload={nearActive ? "auto" : "metadata"}
                onClick={toggleMute}
                onEnded={() => advance(index)}
                className="absolute inset-0 h-full w-full object-cover"
                aria-label={item.title}
              />
            ) : null}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/30" />

            {blocked[index] ? (
              <div className="absolute inset-0 z-10 grid place-items-center bg-black/80 px-6 text-center text-white">
                <div className="flex flex-col items-center gap-3">
                  <Lock className="size-6" aria-hidden="true" />
                  <p className="text-lg font-semibold">That was your free video</p>
                  <p className="max-w-xs text-sm text-white/75">
                    Sign in to keep watching, save tools and build lists.
                  </p>
                  <Button onClick={() => login.open({ type: "limit" })}>Sign in to keep watching</Button>
                </div>
              </div>
            ) : null}

            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5 pb-8 text-white">
              <div className="flex items-center gap-2">
                <DifficultyBadge difficulty={item.difficulty} />
                <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] text-white">
                  {muted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                  {muted ? "Tap to unmute" : "Sound on"}
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold leading-tight">{item.title}</h2>
                <p className="font-mono text-xs text-white/70">
                  {item.owner}/{item.name}
                </p>
                {item.tagline ? <p className="mt-1 line-clamp-2 text-sm text-white/85">{item.tagline}</p> : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SaveButton repoId={item.id} initialSaved={item.isSaved} size="sm" className="border-white/20 bg-black/40 text-white" />
                <button
                  type="button"
                  onClick={() => share(item)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-black/60"
                >
                  <Share2 className="size-4" /> Share
                </button>
                <a
                  href={"https://github.com/" + item.owner + "/" + item.name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-black/60"
                >
                  <ExternalLink className="size-4" /> GitHub
                </a>
                <Link
                  href={"/" + item.owner + "/" + item.name}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-black/60"
                >
                  Details
                </Link>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
