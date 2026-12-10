"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RepoPicker, type PickedRepo } from "@/components/admin/repo-picker";

type Section = { key: string; visible: boolean };
type Settings = { heroHeadline: string; heroSubline: string; sections: Section[] };
type StaffPick = { id: string; owner: string; name: string; title: string | null; featuredRank: number | null };

export function HomepageScreen() {
  const { data } = useAdminData<{ settings: Settings; staffPicks: StaffPick[] }>("/api/admin/homepage");
  if (!data) {
    return <p className="text-sm text-muted">Loading homepage settings…</p>;
  }
  return <HomepageForm settings={data.settings} staffPicks={data.staffPicks} />;
}

function HomepageForm({ settings, staffPicks }: { settings: Settings; staffPicks: StaffPick[] }) {
  const [headline, setHeadline] = useState(settings.heroHeadline);
  const [subline, setSubline] = useState(settings.heroSubline);
  const [sections, setSections] = useState<Section[]>(settings.sections);
  const [picks, setPicks] = useState<StaffPick[]>(staffPicks);

  const save = async () => {
    try {
      await adminFetch("/api/admin/homepage", {
        method: "PUT",
        body: JSON.stringify({
          heroHeadline: headline,
          heroSubline: subline,
          sections,
          staffPicks: picks.map((pick, index) => ({ repoId: pick.id, featuredRank: index + 1 })),
        }),
      });
      toast.success("Homepage saved.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-semibold text-ink">Homepage</h1><p className="text-sm text-muted">Hero copy, section order and staff picks.</p></div>
        <Button onClick={() => void save()}>Save</Button>
      </div>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Hero</CardTitle></CardHeader><CardContent className="grid gap-3">
        <div className="grid gap-1.5"><Label htmlFor="hero-headline">Headline</Label><Input id="hero-headline" value={headline} onChange={(event) => setHeadline(event.target.value)} /></div>
        <div className="grid gap-1.5"><Label htmlFor="hero-subline">Sub-line</Label><Input id="hero-subline" value={subline} onChange={(event) => setSubline(event.target.value)} /></div>
      </CardContent></Card>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Sections</CardTitle></CardHeader><CardContent className="grid gap-2">
        {sections.map((section) => (
          <label key={section.key} className="flex items-center justify-between text-sm text-ink">
            <span>{section.key}</span>
            <Switch checked={section.visible} onCheckedChange={(value) => setSections((prev) => prev.map((s) => s.key === section.key ? { ...s, visible: value } : s))} aria-label={"Toggle " + section.key} />
          </label>
        ))}
      </CardContent></Card>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Staff picks</CardTitle></CardHeader><CardContent className="grid gap-3">
        <RepoPicker onSelect={(repo: PickedRepo) => setPicks((prev) => [...prev, { id: repo.id, owner: repo.owner, name: repo.name, title: repo.title, featuredRank: null }])} />
        <div className="grid gap-2">
          {picks.map((pick, index) => (
            <div key={pick.id} className="flex items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-2 py-1.5">
              <span className="w-6 text-center text-xs text-muted">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-ink">{pick.title ?? pick.owner + "/" + pick.name}</span>
              <Button variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => setPicks((prev) => { const next = [...prev]; const tmp = next[index - 1]; next[index - 1] = next[index]; next[index] = tmp; return next; })}>↑</Button>
              <Button variant="ghost" size="icon-sm" disabled={index === picks.length - 1} onClick={() => setPicks((prev) => { const next = [...prev]; const tmp = next[index + 1]; next[index + 1] = next[index]; next[index] = tmp; return next; })}>↓</Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setPicks((prev) => prev.filter((_, i) => i !== index))}>×</Button>
            </div>
          ))}
        </div>
      </CardContent></Card>
    </div>
  );
}