"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareSheet } from "@/components/share/share-sheet";

export function ShareButton({
  url,
  title,
  videoId,
  embedCode,
  label = "Share",
  variant = "outline",
  size = "sm",
}: {
  url: string;
  title: string;
  videoId?: string;
  embedCode?: string;
  label?: string;
  variant?: "outline" | "default" | "ghost" | "subtle" | "destructive" | "link";
  size?: "sm" | "default" | "lg" | "icon" | "icon-sm";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <Share2 className="size-4" /> {label}
      </Button>
      <ShareSheet
        open={open}
        onOpenChange={setOpen}
        url={url}
        title={title}
        videoId={videoId}
        embedCode={embedCode}
      />
    </>
  );
}
