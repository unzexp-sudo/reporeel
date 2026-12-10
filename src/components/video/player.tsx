"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Captions, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { STORAGE_KEYS } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Player (spec §4.6): muted, playsInline, preload="metadata", space toggles
 * play, "m" toggles mute, arrow keys seek 5s, captions shown when a captions
 * file exists. The repo page always uses play_720. Custom 44px buttons keep the
 * controls keyboard/touch accessible; native controls remain for seeking.
 */

export type PlayerProps = {
  src: string;
  poster?: string | null;
  captions?: string | null;
  title: string;
};

export function Player({ src, poster, captions, title }: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<HTMLTrackElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(STORAGE_KEYS.muted) !== "0";
    } catch {
      return true;
    }
  });
  const [captionsOn, setCaptionsOn] = useState(false);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const next = !video.muted;
    video.muted = next;
    setMuted(next);
    window.localStorage.setItem(STORAGE_KEYS.muted, next ? "1" : "0");
  }, []);

  const toggleCaptions = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const textTrack = track.track;
    const next = textTrack.mode === "showing" ? "hidden" : "showing";
    textTrack.mode = next;
    setCaptionsOn(next === "showing");
  }, []);

  const seek = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(Math.max(0, video.currentTime + delta), video.duration || 0);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (event.code === "Space") {
        event.preventDefault();
        togglePlay();
      } else if (event.key.toLowerCase() === "m") {
        toggleMute();
      } else if (event.key === "ArrowRight") {
        seek(5);
      } else if (event.key === "ArrowLeft") {
        seek(-5);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay, toggleMute, seek]);

  return (
    <figure>
      <div className="relative mx-auto aspect-reel w-full max-w-[420px] overflow-hidden rounded-[16px] border border-line bg-black">
        <video
          ref={videoRef}
          src={src}
          poster={poster ?? undefined}
          muted={muted}
          playsInline
          preload="metadata"
          controls
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="h-full w-full object-contain"
          aria-label={title}
        >
          {captions ? (
            <track ref={trackRef} kind="captions" src={captions} srcLang="en" label="English" />
          ) : null}
        </video>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
          aria-label={muted ? "Unmute" : "Mute"}
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
        {captions ? (
          <button
            type="button"
            onClick={toggleCaptions}
            className={cn(
              "grid size-11 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent",
              captionsOn && "border-transparent bg-accent text-accent-fg",
            )}
            aria-pressed={captionsOn}
            aria-label="Toggle captions"
          >
            <Captions className="size-4" />
          </button>
        ) : null}
      </div>
      <figcaption className="sr-only">{title}</figcaption>
    </figure>
  );
}
