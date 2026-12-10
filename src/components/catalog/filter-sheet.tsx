"use client";

import { useState } from "react";
import { X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COST_LABELS, DIFFICULTY_LABELS, PLATFORMS } from "@/lib/constants";
import type { ExploreFilters } from "@/lib/validators/repo";
import type { Cost, Difficulty, Platform } from "@/lib/constants";

/**
 * Mobile bottom-sheet filters (spec §5): difficulty (multi), cost (multi),
 * platform (multi), GPU and license. Applies via onChange, which updates the
 * URL so every view stays shareable.
 */

export type FilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: ExploreFilters;
  onChange: (overrides: Partial<ExploreFilters>) => void;
};

export function FilterSheet({ open, onOpenChange, filters, onChange }: FilterSheetProps) {
  const [difficulty, setDifficulty] = useState<Difficulty[]>(filters.difficulty ?? []);
  const [cost, setCost] = useState<Cost[]>(filters.cost ?? []);
  const [platform, setPlatform] = useState<Platform[]>(filters.platform ?? []);
  const [gpu, setGpu] = useState<"any" | "no_gpu">(filters.gpu);
  const [license, setLicense] = useState<"any" | "permissive">(filters.license);

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function clearAll() {
    setDifficulty([]);
    setCost([]);
    setPlatform([]);
    setGpu("any");
    setLicense("any");
  }

  function apply() {
    onChange({ difficulty, cost, platform, gpu, license });
    onOpenChange(false);
  }

  const hasActive =
    difficulty.length > 0 || cost.length > 0 || platform.length > 0 || gpu !== "any" || license !== "any";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="pb-8">
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>Refine the catalog. Every filter stays in the URL.</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-ink">Difficulty</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(DIFFICULTY_LABELS) as [Difficulty, string][]).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2 text-sm"
                >
                  <Checkbox
                    checked={difficulty.includes(value)}
                    onCheckedChange={() => setDifficulty((prev) => toggle(prev, value))}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-ink">Cost</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(COST_LABELS) as [Cost, string][]).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2 text-sm"
                >
                  <Checkbox
                    checked={cost.includes(value)}
                    onCheckedChange={() => setCost((prev) => toggle(prev, value))}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-ink">Platform</legend>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((value) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2 text-sm capitalize"
                >
                  <Checkbox
                    checked={platform.includes(value)}
                    onCheckedChange={() => setPlatform((prev) => toggle(prev, value))}
                  />
                  {value}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">GPU</span>
              <Select value={gpu} onValueChange={(v) => setGpu(v as "any" | "no_gpu")}>
                <SelectTrigger aria-label="GPU">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any</SelectItem>
                  <SelectItem value="no_gpu">No GPU needed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">License</span>
              <Select value={license} onValueChange={(v) => setLicense(v as "any" | "permissive")}>
                <SelectTrigger aria-label="License">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any</SelectItem>
                  <SelectItem value="permissive">Permissive only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={clearAll} disabled={!hasActive}>
            <X className="size-4" /> Clear
          </Button>
          <Button className="flex-1" onClick={apply}>
            Show results
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
