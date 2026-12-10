"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DifficultyBadge } from "@/components/repo/difficulty-badge";
import { SaveButton } from "@/components/repo/save-button";
import { formatCount } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { RepoCard } from "@/lib/validators/repo";

/**
 * VideoCard (spec §4.4): 9:16 poster with a preview loop that plays on hover
 * (desktop) or when more than 60% visible (mobile, max 3 at once). Posters only
 * when navigator.connection.saveData or prefers-reduced-motion is set.
 */

const MAX_PREVIEWS = 3;
const activePreviews = new Set<HTMLVideoElement>();

function stopPreview(video: HTMLVideoElement) {
  video.pause();
  activePreviews.delete(video);
}

function startPreview(video: HTMLVideoElement) {
  if (activePreviews.has(video)) return;
  while (activePreviews.size >= MAX_PREVIEWS) {
    const first = activePreviews.values().next().value;
    if (first) stopPreview(first);
    else break;
  }
  activePreviews.add(video);
  video.muted = true;
  video.play().catch(() => activePreviews.delete(video));
}

function connectionSavesData(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return nav.connection?.saveData === true;
}

export function VideoCard({
  card,
  priority = false,
}: {
  card: RepoCard;
  priority?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewAttached, setPreviewAttached] = useState(false);
  const autoplayAllowed = useRef(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    autoplayAllowed.current = !reduced && !connectionSavesData();
  }, []);

  const attachPreview = useCallback(() => {
    const video = videoRef.current;
    if (!video || !card.previewUrl || previewAttached) return;
    video.src = card.previewUrl;
    setPreviewAttached(true);
  }, [card.previewUrl, previewAttached]);

  const playPreview = useCallback(() => {
    if (!autoplayAllowed.current) return;
    const video = videoRef.current;
    if (!video) return;
    attachPreview();
    if (video.src) startPreview(video);
  }, [attachPreview]);

  const pausePreview = useCallback(() => {
    const video = videoRef.current;
    if (video) stopPreview(video);
  }, []);

  // Mobile: play when more than 60% visible.
  useEffect(() => {
    if (!autoplayAllowed.current) return;
    const node = videoRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          playPreview();
        } else {
          pausePreview();
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [playPreview, pausePreview]);

  function handlePointerEnter() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(playPreview, 150);
  }

  function handlePointerLeave() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    pausePreview();
  }

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      if (video) stopPreview(video);
    };
  }, []);

  const poster = card.posterSmUrl ?? card.posterUrl;
  const href = "/" + card.owner + "/" + card.name;

  return (
    <Link
      href={href}
      className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <div className="relative aspect-reel overflow-hidden rounded-[16px] border border-line bg-surface-2">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt={card.title}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-4xl text-muted">🎬</div>
        )}
        <video
          ref={videoRef}
          muted
          playsInline
          loop
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          onPlay={() => setPreviewing(true)}
          onPause={() => setPreviewing(false)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
            previewing ? "opacity-100" : "opacity-0",
          )}
        />

        <div className="absolute left-2 top-2">
          <DifficultyBadge difficulty={card.difficulty} />
        </div>
        <div className="absolute right-2 top-2">
          <SaveButton repoId={card.id} initialSaved={card.isSaved} size="sm" />
        </div>
        <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-xs font-medium text-white backdrop-blur">
          <Star className="size-3.5 fill-current" />
          {formatCount(card.stars)}
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-1 px-0.5">
        <h3 className="line-clamp-1 text-sm font-semibold text-ink">{card.title}</h3>
        {card.tagline ? <p className="line-clamp-2 text-xs text-muted">{card.tagline}</p> : null}
        {card.category ? (
          <Badge variant="outline" className="mt-0.5 w-fit">
            {card.category.name}
          </Badge>
        ) : null}
      </div>
    </Link>
  );
}
