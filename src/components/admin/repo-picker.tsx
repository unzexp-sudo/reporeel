"use client";

import { useEffect, useState } from "react";
import { adminFetch } from "@/components/admin/client";
import { Input } from "@/components/ui/input";

export type PickedRepo = { id: string; owner: string; name: string; title: string | null; stars: number };

/** Searchable published-repo picker (spec section 12.3). */
export function RepoPicker({ onSelect, placeholder = "Search published repos…" }: { onSelect: (repo: PickedRepo) => void; placeholder?: string }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickedRepo[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const value = q.trim();
    const timer = setTimeout(() => {
      if (value.length < 2) {
        setResults([]);
        return;
      }
      adminFetch<{ items: PickedRepo[] }>("/api/admin/repos/picker?q=" + encodeURIComponent(value))
        .then((data) => setResults(data.items))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <div className="relative">
      <Input
        value={q}
        onChange={(event) => { setQ(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        aria-label="Search repos"
      />
      {open && results.length > 0 ? (
        <ul className="absolute z-40 mt-1 w-full overflow-hidden rounded-[12px] border border-line bg-surface shadow-[var(--shadow-pop)]">
          {results.map((repo) => (
            <li key={repo.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-ink hover:bg-surface-2"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => { onSelect(repo); setQ(""); setResults([]); setOpen(false); }}
              >
                <span className="truncate">{repo.title ?? repo.owner + "/" + repo.name}</span>
                <span className="text-xs text-muted">{repo.owner}/{repo.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}