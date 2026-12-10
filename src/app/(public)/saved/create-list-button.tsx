"use client";

import { useState } from "react";
import { ListPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreateListDialog } from "@/components/list/create-list-dialog";

export function CreateListButton({ repoIds }: { repoIds: string[] }) {
  const [open, setOpen] = useState(false);
  if (repoIds.length === 0) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <ListPlus className="size-4" /> Create a list from these
      </Button>
      <CreateListDialog open={open} onOpenChange={setOpen} initialRepoIds={repoIds} />
    </>
  );
}
