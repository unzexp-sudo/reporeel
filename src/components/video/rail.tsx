"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { VideoCard } from "@/components/video/video-card";
import type { RepoCard } from "@/lib/validators/repo";

/**
 * Rail (spec §4.4): horizontal scroll-snap row of VideoCards.
 *
 * The scroll container keeps native touch/trackpad scrolling, and because a
 * mouse wheel cannot scroll sideways the rail also exposes 44px arrow buttons
 * (hidden on touch-first widths). Without them the row looked static on
 * desktop: the cards simply ran off the edge with no affordance.
 */
export function Rail({ items, label }: { items: RepoCard[]; label?: string }) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 4;
    const right = max > 4 && el.scrollLeft < max - 4;
    // Bail out when nothing changed: a fresh object on every scroll event
    // re-rendered every card and restarted the arrows' opacity transition.
    setEdges((current) => (current.left === left && current.right === right ? current : { left, right }));
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    // Measure after paint, and again on resize; measuring synchronously inside
    // the effect body would trip the react-hooks/set-state-in-effect rule.
    const frame = requestAnimationFrame(measure);
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [measure]);

  const page = useCallback((direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const start = el.scrollLeft;
    const target = start + direction * Math.max(240, el.clientWidth * 0.8);
    el.scrollTo({ left: target, behavior: "smooth" });
    // Some engines drop a programmatic smooth scroll on a mandatory snap
    // container. If nothing moved shortly after, jump instead of doing nothing.
    window.setTimeout(() => {
      if (Math.abs(el.scrollLeft - start) < 2) el.scrollLeft = target;
    }, 400);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        className="rail -mx-4 scroll-px-4 px-4 sm:mx-0 sm:px-0"
        aria-label={label}
        tabIndex={0}
        role="region"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            page(1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            page(-1);
          }
        }}
      >
        {items.map((card, index) => (
          <div key={card.id} className="w-[168px] shrink-0 sm:w-[200px]">
            <VideoCard card={card} priority={index < 3} />
          </div>
        ))}
      </div>

      {/* Rendered only when that direction can move: a disabled arrow that
          fades out via a CSS transition could get stuck at opacity 0 (and
          therefore be invisible but still clickable) on engines that do not
          advance transitions while idle. */}
      {edges.left ? (
        <button
          type="button"
          aria-label={`Scroll ${label ?? "rail"} left`}
          onClick={() => page(-1)}
          className={navButtonClass("left")}
        >
          <ChevronLeft className="size-5" />
        </button>
      ) : null}
      {edges.right ? (
        <button
          type="button"
          aria-label={`Scroll ${label ?? "rail"} right`}
          onClick={() => page(1)}
          className={navButtonClass("right")}
        >
          <ChevronRight className="size-5" />
        </button>
      ) : null}
    </div>
  );
}

function navButtonClass(side: "left" | "right"): string {
  return [
    "absolute top-[calc(50%-3.25rem)] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/95 text-ink shadow-sm backdrop-blur hover:bg-surface-2 sm:grid",
    side === "left" ? "-left-3" : "-right-3",
  ].join(" ");
}
