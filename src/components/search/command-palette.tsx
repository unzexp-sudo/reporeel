"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Search, CornerDownLeft, Loader2 } from "lucide-react";
import { parseRepoInput } from "@/lib/utils";

type Suggestion = {
  id: string;
  title: string;
  owner: string;
  name: string;
  tagline: string | null;
  difficulty: string | null;
};

type CommandPaletteProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * Command palette (spec section 4.4): opens with ⌘K or "/", instant
 * suggestions from /api/search/suggest, and jumps straight to a repo when the
 * query is a GitHub URL or owner/repo. Works controlled (top nav) or
 * uncontrolled (keyboard only).
 */
export function CommandPalette({ open: controlledOpen, onOpenChange }: CommandPaletteProps = {}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const [query, setQuery] = React.useState("");
  const [items, setItems] = React.useState<Suggestion[]>([]);
  const [loading, setLoading] = React.useState(false);

  const setOpen = React.useCallback(
    (next: boolean) => {
      onOpenChange?.(next);
      if (controlledOpen === undefined) setUncontrolledOpen(next);
    },
    [onOpenChange, controlledOpen],
  );

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!open);
        return;
      }
      if (event.key === "/" && !typing && !open) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  const term = query.trim();
  const visibleItems = term.length >= 2 ? items : [];

  React.useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`);
        if (!response.ok) throw new Error("suggest failed");
        const payload = (await response.json()) as { items?: Suggestion[] };
        if (!cancelled) setItems(payload.items ?? []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  function go(path: string) {
    setOpen(false);
    setQuery("");
    router.push(path);
  }

  function submit() {
    if (!term) return;
    const repo = parseRepoInput(term);
    if (repo) {
      go(`/${repo.owner}/${repo.name}`);
      return;
    }
    if (visibleItems[0]) {
      go(`/${visibleItems[0].owner}/${visibleItems[0].name}`);
      return;
    }
    go(`/search?q=${encodeURIComponent(term)}`);
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Search RepoReel"
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-[12vh]"
      shouldFilter={false}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-[16px] border border-line bg-surface shadow-[var(--shadow-pop)]">
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search className="size-4 text-muted" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Search tools or paste a GitHub link"
            className="h-12 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
            autoFocus
          />
          {term.length >= 2 && loading ? (
            <Loader2 className="size-4 animate-spin text-muted" />
          ) : null}
        </div>
        <Command.List className="max-h-[50vh] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
            {term.length < 2 ? "Type at least two characters" : "No matches yet"}
          </Command.Empty>
          {visibleItems.map((item) => (
            <Command.Item
              key={item.id}
              value={`${item.owner}/${item.name}`}
              onSelect={() => go(`/${item.owner}/${item.name}`)}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-[8px] px-3 py-2 text-sm text-ink data-[selected=true]:bg-surface-2"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{item.title}</span>
                <span className="truncate font-mono text-xs text-muted">
                  {item.owner}/{item.name}
                </span>
              </span>
              <CornerDownLeft className="size-3.5 shrink-0 text-muted" />
            </Command.Item>
          ))}
        </Command.List>
      </div>
    </Command.Dialog>
  );
}
