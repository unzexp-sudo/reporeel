"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { useSession } from "@/lib/auth-client";
import { SITE_LIMITS } from "@/lib/constants";

export function CreateListDialog({
  open,
  onOpenChange,
  initialRepoIds = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialRepoIds?: string[];
}) {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const login = useLoginDialog();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [busy, setBusy] = useState(false);

  function handleOpenChange(next: boolean) {
    if (next && !isPending && !session?.user) {
      login.open({ type: "list" });
      return;
    }
    if (!next) {
      setTitle("");
      setDescription("");
      setIsPublic(false);
    }
    onOpenChange(next);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          isPublic,
          items: initialRepoIds,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast.error(data?.error?.message ?? "Could not create the list");
        return;
      }
      const data = (await res.json()) as { list: { id: string } };
      toast.success("List created");
      onOpenChange(false);
      setTitle("");
      setDescription("");
      setIsPublic(false);
      router.push(`/lists/${data.list.id}`);
      router.refresh();
    } catch {
      toast.error("Could not create the list");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New list</DialogTitle>
          <DialogDescription>
            Collect the tools you want to remember and share.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="list-title">Title</Label>
            <Input
              id="list-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={SITE_LIMITS.listTitleMax}
              placeholder="My AI stack"
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="list-description">Description (optional)</Label>
            <Textarea
              id="list-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={SITE_LIMITS.listDescriptionMax}
              placeholder="What this list is for"
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="list-public" className="font-normal">
              Make this list public
            </Label>
            <Switch id="list-public" checked={isPublic} onCheckedChange={setIsPublic} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy || !title.trim()}>
              {busy ? "Creating…" : `Create list${initialRepoIds.length ? ` (${initialRepoIds.length})` : ""}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
