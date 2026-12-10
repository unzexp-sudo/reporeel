"use client";

import { useState } from "react";
import { toast } from "sonner";
import { adminFetch, useAdminData } from "@/components/admin/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type Settings = {
  taxonomy: { categories: { id: number; slug: string; name: string; sort: number; isActive: boolean }[]; goals: { id: number; slug: string; name: string; sort: number; isActive: boolean }[] };
  ingest: { topics: string[]; min_stars_search: number; min_stars_manual: number; pushed_within_days: number; pages_per_topic: number; max_new_candidates_per_run: number; auto_reject_below_score: number; curatedSources: { id: number; url: string; isEnabled: boolean }[] };
  flags: { feed_enabled: boolean; try_tab_enabled: boolean; requests_enabled: boolean; downloads_enabled: boolean; signups_enabled: boolean };
  brand: { tagline?: string; aboutCopy?: string };
  alerts: { webhookUrlMasked: string; hasWebhook: boolean };
};

export function SettingsScreen() {
  const { data } = useAdminData<Settings>("/api/admin/settings");
  if (!data) return <p className="text-sm text-muted">Loading…</p>;
  return <SettingsForm data={data} />;
}

function SettingsForm({ data }: { data: Settings }) {
  const [flags, setFlags] = useState(data.flags);
  const [tagline, setTagline] = useState(data.brand.tagline ?? "");
  const [about, setAbout] = useState(data.brand.aboutCopy ?? "");
  const [webhook, setWebhook] = useState("");
  const [topics, setTopics] = useState(data.ingest.topics.join("\n"));
  const [minStarsSearch, setMinStarsSearch] = useState(data.ingest.min_stars_search);
  const [minStarsManual, setMinStarsManual] = useState(data.ingest.min_stars_manual);
  const [pushedWithin, setPushedWithin] = useState(data.ingest.pushed_within_days);
  const [pagesPerTopic, setPagesPerTopic] = useState(data.ingest.pages_per_topic);
  const [autoReject, setAutoReject] = useState(data.ingest.auto_reject_below_score);
  const [categories, setCategories] = useState(data.taxonomy.categories);
  const [goals, setGoals] = useState(data.taxonomy.goals);

  const saveFlags = async () => { try { await adminFetch("/api/admin/settings/flags", { method: "PUT", body: JSON.stringify(flags) }); toast.success("Flags saved."); } catch (error) { toast.error((error as Error).message); } };
  const saveBrand = async () => { try { await adminFetch("/api/admin/settings/brand", { method: "PUT", body: JSON.stringify({ tagline, aboutCopy: about }) }); toast.success("Brand saved."); } catch (error) { toast.error((error as Error).message); } };
  const saveAlerts = async () => { try { await adminFetch("/api/admin/settings/alerts", { method: "PUT", body: JSON.stringify({ webhookUrl: webhook }) }); toast.success("Webhook saved."); } catch (error) { toast.error((error as Error).message); } };
  const testAlerts = async () => { try { const result = await adminFetch<{ ok: boolean }>("/api/admin/settings/alerts/test", { method: "POST" }); toast[result.ok ? "success" : "error"](result.ok ? "Test alert sent." : "Test alert failed."); } catch (error) { toast.error((error as Error).message); } };
  const saveIngest = async () => { try { await adminFetch("/api/admin/settings/ingest", { method: "PUT", body: JSON.stringify({ topics: topics.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean), min_stars_search: minStarsSearch, min_stars_manual: minStarsManual, pushed_within_days: pushedWithin, pages_per_topic: pagesPerTopic, auto_reject_below_score: autoReject, curatedSources: data.ingest.curatedSources }) }); toast.success("Ingest settings saved."); } catch (error) { toast.error((error as Error).message); } };
  const saveTaxonomy = async () => { try { await adminFetch("/api/admin/settings/taxonomy", { method: "PUT", body: JSON.stringify({ categories: categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name, sort: c.sort, isActive: c.isActive })), goals: goals.map((g) => ({ id: g.id, slug: g.slug, name: g.name, sort: g.sort, isActive: g.isActive })) }) }); toast.success("Taxonomy saved."); } catch (error) { toast.error((error as Error).message); } };

  return (
    <div className="grid gap-6">
      <div><h1 className="text-xl font-semibold text-ink">Settings</h1><p className="text-sm text-muted">Taxonomy, ingest, flags, brand and alerts.</p></div>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Feature flags</CardTitle></CardHeader><CardContent className="grid gap-2">
        {Object.entries(flags).map(([key, value]) => (<label key={key} className="flex items-center justify-between text-sm text-ink"><span>{key}</span><Switch checked={value} onCheckedChange={(v) => setFlags((prev) => ({ ...prev, [key]: v }))} aria-label={"Toggle " + key} /></label>))}
        <div className="mt-2"><Button onClick={() => void saveFlags()}>Save flags</Button></div>
      </CardContent></Card>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Brand overrides</CardTitle></CardHeader><CardContent className="grid gap-3">
        <div className="grid gap-1.5"><Label>Tagline</Label><Input value={tagline} onChange={(event) => setTagline(event.target.value)} /></div>
        <div className="grid gap-1.5"><Label>About copy</Label><Textarea value={about} onChange={(event) => setAbout(event.target.value)} /></div>
        <div><Button onClick={() => void saveBrand()}>Save brand</Button></div>
      </CardContent></Card>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Alerts webhook</CardTitle></CardHeader><CardContent className="grid gap-3">
        <div className="grid gap-1.5"><Label>Webhook URL {data.alerts.hasWebhook ? "(current: " + data.alerts.webhookUrlMasked + ")" : ""}</Label><Input value={webhook} onChange={(event) => setWebhook(event.target.value)} placeholder="https://hooks.slack.com/…" /></div>
        <div className="flex gap-2"><Button onClick={() => void saveAlerts()}>Save webhook</Button><Button variant="outline" onClick={() => void testAlerts()}>Send test</Button></div>
      </CardContent></Card>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Ingest settings</CardTitle></CardHeader><CardContent className="grid gap-3">
        <div className="grid gap-1.5"><Label>Topics (one per line)</Label><Textarea rows={6} value={topics} onChange={(event) => setTopics(event.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="grid gap-1.5"><Label>Min stars (search)</Label><Input type="number" value={minStarsSearch} onChange={(event) => setMinStarsSearch(Number(event.target.value))} /></div>
          <div className="grid gap-1.5"><Label>Min stars (manual)</Label><Input type="number" value={minStarsManual} onChange={(event) => setMinStarsManual(Number(event.target.value))} /></div>
          <div className="grid gap-1.5"><Label>Pushed within days</Label><Input type="number" value={pushedWithin} onChange={(event) => setPushedWithin(Number(event.target.value))} /></div>
          <div className="grid gap-1.5"><Label>Pages per topic</Label><Input type="number" value={pagesPerTopic} onChange={(event) => setPagesPerTopic(Number(event.target.value))} /></div>
          <div className="grid gap-1.5"><Label>Auto-reject below score</Label><Input type="number" step="0.1" value={autoReject} onChange={(event) => setAutoReject(Number(event.target.value))} /></div>
        </div>
        <div><Button onClick={() => void saveIngest()}>Save ingest</Button></div>
      </CardContent></Card>

      <Card><CardHeader className="pb-1"><CardTitle className="text-sm">Taxonomy</CardTitle></CardHeader><CardContent className="grid gap-6 lg:grid-cols-2">
        <div className="grid gap-2"><p className="text-sm font-medium text-ink">Categories</p>{categories.map((category) => (<div key={category.id} className="flex items-center gap-2 text-sm"><Input className="flex-1" value={category.name} onChange={(event) => setCategories((prev) => prev.map((c) => c.id === category.id ? { ...c, name: event.target.value } : c))} /><Input className="w-16" type="number" value={category.sort} onChange={(event) => setCategories((prev) => prev.map((c) => c.id === category.id ? { ...c, sort: Number(event.target.value) } : c))} /><Switch checked={category.isActive} onCheckedChange={(v) => setCategories((prev) => prev.map((c) => c.id === category.id ? { ...c, isActive: v } : c))} aria-label={"Toggle " + category.name} /></div>))}</div>
        <div className="grid gap-2"><p className="text-sm font-medium text-ink">Goals</p>{goals.map((goal) => (<div key={goal.id} className="flex items-center gap-2 text-sm"><Input className="flex-1" value={goal.name} onChange={(event) => setGoals((prev) => prev.map((g) => g.id === goal.id ? { ...g, name: event.target.value } : g))} /><Input className="w-16" type="number" value={goal.sort} onChange={(event) => setGoals((prev) => prev.map((g) => g.id === goal.id ? { ...g, sort: Number(event.target.value) } : g))} /><Switch checked={goal.isActive} onCheckedChange={(v) => setGoals((prev) => prev.map((g) => g.id === goal.id ? { ...g, isActive: v } : g))} aria-label={"Toggle " + goal.name} /></div>))}</div>
        <div className="lg:col-span-2"><Button onClick={() => void saveTaxonomy()}>Save taxonomy</Button></div>
      </CardContent></Card>
    </div>
  );
}