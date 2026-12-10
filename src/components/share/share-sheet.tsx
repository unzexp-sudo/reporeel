"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Download, Share2, X as XIcon } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { publicConfig } from "@/lib/env";

type ShareSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  title: string;
  videoId?: string;
  embedCode?: string;
};

function shareUrl(base: string, channel: string, title: string): string {
  const withRef = base.includes("?") ? `${base}&ref=share` : `${base}?ref=share`;
  const text = encodeURIComponent(title || "");
  switch (channel) {
    case "x":
      return `https://twitter.com/intent/tweet?url=${encodeURIComponent(withRef)}&text=${text}`;
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${title} ${withRef}`)}`;
    case "reddit":
      return `https://www.reddit.com/submit?url=${encodeURIComponent(withRef)}&title=${text}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(withRef)}`;
    default:
      return withRef;
  }
}

const SHARE_TARGETS = [
  { channel: "x" as const, label: "X" },
  { channel: "whatsapp" as const, label: "WhatsApp" },
  { channel: "reddit" as const, label: "Reddit" },
  { channel: "linkedin" as const, label: "LinkedIn" },
];

export function ShareSheet({ open, onOpenChange, url, title, videoId, embedCode }: ShareSheetProps) {
  const [copied, setCopied] = useState(false);
  const finalUrl = url.startsWith("http") ? url : new URL(url, publicConfig.siteUrl).toString();

  async function copy() {
    try {
      await navigator.clipboard.writeText(finalUrl);
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy the link");
    }
  }

  async function nativeShare() {
    if (!navigator.share) return;
    try {
      await navigator.share({ title, url: finalUrl });
    } catch {
      // The user dismissed the native sheet; nothing to do.
    }
  }

  async function copyEmbed() {
    if (!embedCode) return;
    try {
      await navigator.clipboard.writeText(embedCode);
      toast.success("Embed code copied");
    } catch {
      toast.error("Could not copy the embed code");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom">
        <SheetHeader>
          <SheetTitle>Share</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Input readOnly value={finalUrl} aria-label="Share link" />
            <Button size="icon" variant="outline" onClick={() => void copy()} aria-label="Copy link">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {"share" in navigator ? (
              <Button variant="outline" size="sm" onClick={() => void nativeShare()}>
                <Share2 className="size-4" /> Share…
              </Button>
            ) : null}
            {SHARE_TARGETS.map((target) => (
              <Button
                key={target.channel}
                variant="outline"
                size="sm"
                asChild
              >
                <a
                  href={shareUrl(finalUrl, target.channel, title)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {target.label}
                </a>
              </Button>
            ))}
            {videoId ? (
              <Button variant="outline" size="sm" asChild>
                <a href={`/api/download/${videoId}`}>
                  <Download className="size-4" /> Download
                </a>
              </Button>
            ) : null}
          </div>

          {embedCode ? (
            <>
              <Separator />
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-ink">Embed</span>
                <div className="flex items-center gap-2">
                  <Input readOnly value={embedCode} aria-label="Embed code" />
                  <Button size="icon" variant="outline" onClick={() => void copyEmbed()} aria-label="Copy embed code">
                    <Copy className="size-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : null}

          <Button variant="ghost" className="self-start" onClick={() => onOpenChange(false)}>
            <XIcon className="size-4" /> Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

