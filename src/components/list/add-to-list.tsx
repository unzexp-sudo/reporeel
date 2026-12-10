"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { useSession } from "@/lib/auth-client";
import { CreateListDialog } from "@/components/list/create-list-dialog";

type ListSummary = { id: string; title: string; itemCount: number };

export function AddToList({ repoId }: { repoId: string }) {
  const { data: session, isPending } = useSession();
  const login = useLoginDialog();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [lists, setLists] = useState<ListSummary[]>([]);

  useEffect(() => {
    if (!open || !session?.user) return;
    void (async () => {
      const res = await fetch("/api/lists");
      if (res.ok) {
        const data = (await res.json()) as { lists: ListSummary[] };
        setLists(data.lists);
      }
    })();
  }, [open, session]);

  function handleOpen(next: boolean) {
    if (next && !isPending && !session?.user) {
      login.open({ type: "list", payload: { repoId } });
      return;
    }
    setOpen(next);
  }

  async function add(listId: string) {
    const res = await fetch(`/api/lists/${listId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repoId }),
    });
    if (res.ok) {
      toast.success("Added to list");
      setOpen(false);
    } else {
      const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      toast.error(data?.error?.message ?? "Could not add to that list");
    }
  }

  return (
    <>
      <Popover open={open} onOpenChange={handleOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <Plus className="size-4" /> Add to list
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start">
          <div className="flex flex-col gap-1">
            <p className="px-1 py-1 text-sm font-medium text-ink">Add to list</p>
            {lists.length === 0 ? (
              <p className="px-1 py-2 text-sm text-muted">No lists yet.</p>
            ) : (
              lists.map((list) => (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => void add(list.id)}
                  className="flex min-h-11 items-center justify-between rounded-[8px] px-2 py-2 text-left text-sm text-ink hover:bg-surface-2"
                >
                  <span className="truncate">{list.title}</span>
                  <span className="ml-2 text-xs text-muted">{list.itemCount}</span>
                </button>
              ))
            )}
            <Button variant="ghost" size="sm" className="justify-start" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" /> New list
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <CreateListDialog open={createOpen} onOpenChange={setCreateOpen} initialRepoIds={[repoId]} />
    </>
  );
}
