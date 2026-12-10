"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SORTS = [
  { value: "recent", label: "Recently saved" },
  { value: "stars", label: "Most starred" },
  { value: "trending", label: "Trending" },
  { value: "saves", label: "Most saved" },
];

export function SavedFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? "recent";

  function update(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `/saved?${query}` : "/saved");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-48 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input
          defaultValue={q}
          placeholder="Filter your saves"
          className="pl-9"
          onChange={(event) => {
            if (event.target.value === "") {
              update("q", null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              update("q", event.currentTarget.value.trim() || null);
            }
          }}
          aria-label="Search saved tools"
        />
      </div>
      <Select value={sort} onValueChange={(value) => update("sort", value)}>
        <SelectTrigger className="w-44" aria-label="Sort">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORTS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {q || sort !== "recent" ? (
        <Button variant="ghost" size="sm" onClick={() => router.replace("/saved")}>
          <X className="size-4" /> Clear
        </Button>
      ) : null}
    </div>
  );
}
