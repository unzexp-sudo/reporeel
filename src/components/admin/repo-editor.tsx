"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { RepoPicker, type PickedRepo } from "@/components/admin/repo-picker";

type Detail = {
  repo: { id: string; owner: string; name: string; title: string | null; tagline: string | null; summary: string | null; whoFor: string[]; whatYouNeed: string[]; difficulty: string | null; cost: string; needsGpu: boolean; platforms: string[]; demoUrl: string | null; howToSteps: { title: string; body: string }[]; status: string; featuredRank: number | null };
  categories: { id: number; slug: string; name: string; isPrimary: boolean }[];
  goals: { id: number; slug: string; name: string }[];
  alternatives: { id: string; owner: string; name: string; title: string | null }[];
};
type Taxonomy = { categories: { id: number; name: string }[]; goals: { id: number; name: string }[] };
type StarHistory = { day: string; stars: number }[];

const PLATFORMS = ["web", "windows", "mac", "linux", "docker", "cli", "mobile"];

export function RepoEditor({ id }: { id: string }) {
  const detailData = useAdminData<Detail>("/api/admin/repos/" + id);
  const taxonomyData = useAdminData<Taxonomy>("/api/admin/taxonomy");
  const historyData = useAdminData<StarHistory>("/api/admin/repos/" + id + "/star-history");
  const detail = detailData.data;
  const taxonomy = taxonomyData.data;
  if (!detail || !taxonomy) return <p className="text-sm text-muted">Loading…</p>;
  return <RepoEditorForm id={id} detail={detail} taxonomy={taxonomy} history={historyData.data ?? []} />;
}

function RepoEditorForm({ id, detail, taxonomy, history }: { id: string; detail: Detail; taxonomy: Taxonomy; history: StarHistory }) {
  const [title, setTitle] = useState(detail.repo.title ?? "");
  const [tagline, setTagline] = useState(detail.repo.tagline ?? "");
  const [summary, setSummary] = useState(detail.repo.summary ?? "");
  const [demoUrl, setDemoUrl] = useState(detail.repo.demoUrl ?? "");
  const [difficulty, setDifficulty] = useState(detail.repo.difficulty ?? "copy_paste");
  const [cost, setCost] = useState(detail.repo.cost);
  const [needsGpu, setNeedsGpu] = useState(detail.repo.needsGpu);
  const [featured, setFeatured] = useState(detail.repo.featuredRank !== null);
  const [featuredRank, setFeaturedRank] = useState(detail.repo.featuredRank ?? 1);
  const [platforms, setPlatforms] = useState<string[]>(detail.repo.platforms);
  const [whoFor, setWhoFor] = useState(detail.repo.whoFor.join("\n"));
  const [whatYouNeed, setWhatYouNeed] = useState(detail.repo.whatYouNeed.join("\n"));
  const [steps, setSteps] = useState<{ title: string; body: string }[]>(detail.repo.howToSteps.length >= 3 ? detail.repo.howToSteps.slice(0, 3) : [...detail.repo.howToSteps, ...Array.from({ length: 3 - detail.repo.howToSteps.length }, () => ({ title: "", body: "" }))]);
  const [categoryIds, setCategoryIds] = useState<number[]>(detail.categories.map((c) => c.id));
  const [primaryCategoryId, setPrimaryCategoryId] = useState<number | null>(detail.categories.find((c) => c.isPrimary)?.id ?? null);
  const [goalIds, setGoalIds] = useState<number[]>(detail.goals.map((g) => g.id));
  const [alternatives, setAlternatives] = useState<{ id: string; owner: string; name: string; title: string | null }[]>(detail.alternatives);

  const save = async () => {
    try {
      await adminFetch("/api/admin/repos/" + id, {
        method: "PATCH",
        body: JSON.stringify({
          title,
          tagline,
          summary,
          demoUrl: demoUrl || null,
          difficulty,
          cost,
          needsGpu,
          featured,
          featuredRank,
          platforms,
          whoFor: whoFor.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
          whatYouNeed: whatYouNeed.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
          howToSteps: steps.filter((s) => s.title.trim() || s.body.trim()),
          primaryCategoryId,
          categoryIds,
          goalIds,
          alternativeRepoIds: alternatives.map((a) => a.id),
        }),
      });
      toast.success("Saved.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const toggle = (list: number[], set: (v: number[]) => void, value: number) => set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-ink">{title || detail.repo.owner + "/" + detail.repo.name}</h1><p className="text-sm text-muted">{detail.repo.owner}/{detail.repo.name} · <Badge variant="outline">{detail.repo.status}</Badge></p></div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void save()}>Save</Button>
          <ActionButton variant="outline" url={"/api/admin/repos/" + id + "/decision"} body={{ action: "resync" }}>Resync</ActionButton>
          <ActionButton variant="outline" url={"/api/admin/repos/" + id + "/decision"} body={{ action: "regenerate-ai" }}>Regenerate AI</ActionButton>
          <ActionButton variant="outline" url={"/api/admin/repos/" + id + "/decision"} body={{ action: "hide" }}>Hide</ActionButton>
          <ActionButton variant="destructive" url={"/api/admin/repos/" + id + "/decision"} body={{ action: "delist" }} stepUp confirmLabel="Delist this repo?">Delist</ActionButton>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Editorial</CardTitle></CardHeader><CardContent className="grid gap-3">
          <div className="grid gap-1.5"><Label>Title</Label><Input value={title} onChange={(event) => setTitle(event.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Tagline ({tagline.length}/90)</Label><Input maxLength={90} value={tagline} onChange={(event) => setTagline(event.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Summary</Label><Textarea value={summary} onChange={(event) => setSummary(event.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Demo URL</Label><Input value={demoUrl} onChange={(event) => setDemoUrl(event.target.value)} placeholder="https://…" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label>Difficulty</Label><select className="h-11 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="no_code">No-code</option><option value="copy_paste">Copy-paste</option><option value="developer">Developer</option></select></div>
            <div className="grid gap-1.5"><Label>Cost</Label><select className="h-11 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink" value={cost} onChange={(event) => setCost(event.target.value)}><option value="free">Free</option><option value="needs_api_key">Needs API key</option><option value="paid_service">Paid service</option></select></div>
          </div>
          <div className="flex items-center gap-3"><Switch checked={needsGpu} onCheckedChange={setNeedsGpu} /><span className="text-sm text-ink">Needs GPU</span><Switch checked={featured} onCheckedChange={setFeatured} /><span className="text-sm text-ink">Featured</span>{featured ? <Input type="number" className="w-24" value={featuredRank} onChange={(event) => setFeaturedRank(Number(event.target.value))} aria-label="Featured rank" /> : null}</div>
          <div className="grid gap-1.5"><Label>Platforms</Label><div className="flex flex-wrap gap-2">{PLATFORMS.map((p) => (<label key={p} className="flex items-center gap-1.5 text-sm text-ink"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={platforms.includes(p)} onChange={() => setPlatforms((prev) => prev.includes(p) ? prev.filter((v) => v !== p) : [...prev, p])} />{p}</label>))}</div></div>
          <div className="grid gap-1.5"><Label>Who is it for (one per line)</Label><Textarea value={whoFor} onChange={(event) => setWhoFor(event.target.value)} /></div>
          <div className="grid gap-1.5"><Label>What you need (one per line)</Label><Textarea value={whatYouNeed} onChange={(event) => setWhatYouNeed(event.target.value)} /></div>
        </CardContent></Card>

        <div className="grid content-start gap-4">
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Categories</CardTitle></CardHeader><CardContent className="grid gap-2">
            {taxonomy.categories.map((category) => (<label key={category.id} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={categoryIds.includes(category.id)} onChange={() => toggle(categoryIds, setCategoryIds, category.id)} />{category.name}<input type="radio" name="primary-category" className="ml-auto size-4 accent-[var(--accent)]" checked={primaryCategoryId === category.id} onChange={() => setPrimaryCategoryId(category.id)} aria-label={"Set " + category.name + " as primary"} /></label>))}
          </CardContent></Card>
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Goals</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2">
            {taxonomy.goals.map((goal) => (<label key={goal.id} className="flex items-center gap-1.5 text-sm text-ink"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={goalIds.includes(goal.id)} onChange={() => toggle(goalIds, setGoalIds, goal.id)} />{goal.name}</label>))}
          </CardContent></Card>
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">How-to steps</CardTitle></CardHeader><CardContent className="grid gap-3">
            {steps.map((step, index) => (<div key={index} className="grid gap-1.5"><Label>Step {index + 1}</Label><Input value={step.title} onChange={(event) => setSteps((prev) => prev.map((s, i) => i === index ? { ...s, title: event.target.value } : s))} placeholder="Title" /><Textarea value={step.body} onChange={(event) => setSteps((prev) => prev.map((s, i) => i === index ? { ...s, body: event.target.value } : s))} placeholder="Body" /></div>))}
          </CardContent></Card>
          <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Alternatives</CardTitle></CardHeader><CardContent className="grid gap-2">
            <RepoPicker onSelect={(repo: PickedRepo) => setAlternatives((prev) => prev.some((a) => a.id === repo.id) ? prev : [...prev, repo])} />
            {alternatives.map((alt) => (<div key={alt.id} className="flex items-center justify-between text-sm text-ink"><span className="truncate">{alt.title ?? alt.owner + "/" + alt.name}</span><Button variant="ghost" size="icon-sm" onClick={() => setAlternatives((prev) => prev.filter((a) => a.id !== alt.id))}>×</Button></div>))}
          </CardContent></Card>
        </div>
      </div>

      {history.length > 0 ? (
        <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Star history</CardTitle></CardHeader><CardContent><div className="h-40 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={history} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}><XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--muted)" }} tickLine={false} axisLine={false} minTickGap={24} /><YAxis tick={{ fontSize: 10, fill: "var(--muted)" }} tickLine={false} axisLine={false} /><Line type="monotone" dataKey="stars" stroke="var(--accent)" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div></CardContent></Card>
      ) : null}
    </div>
  );
}