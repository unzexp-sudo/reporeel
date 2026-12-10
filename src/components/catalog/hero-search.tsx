"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { parseRepoInput } from "@/lib/utils";
import { brand } from "@/config/brand";

/**
 * Home hero search (spec §5): a single large input. A GitHub URL or
 * "owner/repo" navigates straight to the repo page; anything else searches.
 */
export function HeroSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = value.trim();
    if (!term) return;
    const repo = parseRepoInput(term);
    if (repo) {
      router.push("/" + repo.owner + "/" + repo.name);
    } else {
      router.push("/search?q=" + encodeURIComponent(term));
    }
  }

  return (
    <form onSubmit={submit} role="search" className="flex w-full max-w-xl flex-col gap-2 sm:flex-row">
      <label htmlFor="hero-search" className="sr-only">
        {brand.searchPlaceholder}
      </label>
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          id="hero-search"
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={brand.searchPlaceholder}
          autoComplete="off"
          className="h-14 w-full rounded-[16px] border border-line bg-surface pl-12 pr-4 text-base text-ink placeholder:text-muted shadow-[var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-accent"
        />
      </div>
      <button
        type="submit"
        className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-[16px] bg-accent px-6 text-base font-medium text-accent-fg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent"
      >
        Search
      </button>
    </form>
  );
}
