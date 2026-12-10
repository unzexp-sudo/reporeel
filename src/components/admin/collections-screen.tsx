"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RepoPicker, type PickedRepo } from "@/components/admin/repo-picker";

type Collection = { id: string; slug: string; title: string; description: string | null; isPublished: boolean; sort: number; itemCount: number };
type Item = { repoId: string; owner: string; name: string; title: string | null; position: number; blurb: string | null };

export function CollectionsScreen() {
  const { data, reload } = useAdminData<Collection[]>("/api/admin/collections");
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [editing, setEditing] = useState<{ id: string; items: Item[] } | null>(null);

  const create = async () => {
    try {
      await adminFetch("/api/admin/collections", { method: "POST", body: JSON.stringify({ title, slug: slug || undefined }) });
      setCreateOpen(false);
      setTitle("");
      setSlug("");
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const openItems = async (id: string) => {
    try {
      const detail = await adminFetch<{ items: Item[] }>("/api/admin/collections/" + id);
      setEditing({ id, items: detail.items });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const saveItems = async () => {
    if (!editing) return;
    try {
      await adminFetch("/api/admin/collections/" + editing.id + "/items", {
        method: "PUT",
        body: JSON.stringify({ items: editing.items.map((item, index) => ({ repoId: item.repoId, position: index, blurb: item.blurb })) }),
      });
      setEditing(null);
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const collectionsList = data ?? [];
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-semibold text-ink">Collections</h1><p className="text-sm text-muted">Curated groups of repos.</p></div>
        <Button onClick={() => setCreateOpen(true)}>New collection</Button>
      </div>
      {collectionsList.length === 0 ? (
        <EmptyState title="No collections" description="Create your first collection." />
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-muted">Title</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Slug</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Items</th>
              <th className="px-3 py-2 text-left font-medium text-muted">Published</th>
              <th className="px-3 py-2 text-right font-medium text-muted">Actions</th>
            </tr></thead>
            <tbody>
              {collectionsList.map((collection) => (
                <tr key={collection.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 font-medium text-ink">{collection.title}</td>
                  <td className="px-3 py-2 text-muted">{collection.slug}</td>
                  <td className="px-3 py-2 text-muted">{collection.itemCount}</td>
                  <td className="px-3 py-2"><Badge variant={collection.isPublished ? "success" : "default"}>{collection.isPublished ? "published" : "draft"}</Badge></td>
                  <td className="px-3 py-2"><div className="flex justify-end gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => void openItems(collection.id)}>Items</Button>
                    <ActionButton url={"/api/admin/collections/" + collection.id} method="PATCH" body={{ isPublished: !collection.isPublished }} variant="outline" size="sm">{collection.isPublished ? "Unpublish" : "Publish"}</ActionButton>
                    <ActionButton url={"/api/admin/collections/" + collection.id} method="DELETE" variant="destructive" size="sm" confirmLabel={"Delete " + collection.title + "?"}>Delete</ActionButton>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New collection</DialogTitle><DialogDescription>Add a curated group of repos.</DialogDescription></DialogHeader>
          <div className="grid gap-1.5"><Label htmlFor="collection-title">Title</Label><Input id="collection-title" value={title} onChange={(event) => setTitle(event.target.value)} /></div>
          <div className="grid gap-1.5"><Label htmlFor="collection-slug">Slug (optional)</Label><Input id="collection-slug" value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="auto-generated" /></div>
          <DialogFooter><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={() => void create()} disabled={!title.trim()}>Create</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Collection items</DialogTitle><DialogDescription>Add repos and reorder with the arrows.</DialogDescription></DialogHeader>
          <div className="grid gap-3">
            <RepoPicker onSelect={(repo: PickedRepo) => {
              setEditing((prev) => prev ? { ...prev, items: [...prev.items, { repoId: repo.id, owner: repo.owner, name: repo.name, title: repo.title, position: prev.items.length, blurb: null }] } : prev);
            }} />
            <div className="grid gap-2">
              {editing?.items.map((item, index) => (
                <div key={item.repoId} className="flex items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-2 py-1.5">
                  <span className="w-6 text-center text-xs text-muted">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-ink">{item.title ?? item.owner + "/" + item.name}</span>
                  <Input className="max-w-[180px]" value={item.blurb ?? ""} placeholder="Blurb" onChange={(event) => setEditing((prev) => prev ? { ...prev, items: prev.items.map((it, i) => i === index ? { ...it, blurb: event.target.value } : it) } : prev)} />
                  <Button variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => setEditing((prev) => { if (!prev) return prev; const next = [...prev.items]; const tmp = next[index - 1]; next[index - 1] = next[index]; next[index] = tmp; return { ...prev, items: next }; })}>↑</Button>
                  <Button variant="ghost" size="icon-sm" disabled={index === (editing?.items.length ?? 0) - 1} onClick={() => setEditing((prev) => { if (!prev) return prev; const next = [...prev.items]; const tmp = next[index + 1]; next[index + 1] = next[index]; next[index] = tmp; return { ...prev, items: next }; })}>↓</Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setEditing((prev) => prev ? { ...prev, items: prev.items.filter((_, i) => i !== index) } : prev)}>×</Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={() => void saveItems()}>Save items</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}