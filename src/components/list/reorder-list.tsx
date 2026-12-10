"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Reorder } from "motion/react";
import { GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ReorderItem = {
  repoId: string;
  title: string;
  posterSmUrl: string | null;
};

export function ReorderList({ listId, items }: { listId: string; items: ReorderItem[] }) {
  const router = useRouter();
  const [ordered, setOrdered] = useState<ReorderItem[]>(items);
  const [busy, setBusy] = useState(false);

  const originalOrder = items.map((item) => item.repoId).join(",");
  const currentOrder = ordered.map((item) => item.repoId).join(",");
  const dirty = originalOrder !== currentOrder;

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/lists/${listId}/order`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoIds: ordered.map((item) => item.repoId) }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast.error(data?.error?.message ?? "Could not save the order");
        return;
      }
      toast.success("Order saved");
      router.refresh();
    } catch {
      toast.error("Could not save the order");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Reorder.Group
        axis="y"
        values={ordered}
        onReorder={setOrdered}
        className="flex flex-col gap-2"
      >
        {ordered.map((item) => (
          <Reorder.Item
            key={item.repoId}
            value={item}
            className="flex min-h-12 cursor-grab items-center gap-3 rounded-[12px] border border-line bg-surface p-2 active:cursor-grabbing"
          >
            <GripVertical className="size-4 shrink-0 text-muted" aria-hidden="true" />
            {item.posterSmUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- presigned media uses plain <img>
              <img src={item.posterSmUrl} alt="" width={40} height={40} className="size-10 rounded-[8px] object-cover" />
            ) : (
              <div className="size-10 shrink-0 rounded-[8px] bg-surface-2" />
            )}
            <span className="truncate text-sm text-ink">{item.title}</span>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <Button onClick={() => void save()} disabled={!dirty || busy} className="self-start">
        {busy ? "Saving…" : "Save order"}
      </Button>
    </div>
  );
}
