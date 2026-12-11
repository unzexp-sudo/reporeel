#!/usr/bin/env node
/**
 * Script lint gate. Runs before anything reaches the renderer.
 *
 *   node marketing/scripts/check-scripts.mjs
 *
 * Checks, per script block:
 *   - duration inside 30–60s
 *   - spoken pace inside 2.30–2.90 words/second (138–174 wpm)
 *   - hooks <= 9 words, none opening with the repo name
 *   - banned vocabulary from the style contract
 *   - every script declares facts_used
 *
 * Exit code 1 on any hard failure. Prints a table for the operator.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const BANNED = [
  "revolutionary", "game-changer", "game changer", "unleash", "supercharge",
  "delve", "seamless", "in today's fast-paced", "the future of", "10x your",
];
const WPS_MIN = 2.3;
const WPS_MAX = 2.9;
const DUR_MIN = 30;
const DUR_MAX = 60;

const files = readdirSync(DIR).filter((f) => f.endsWith(".md")).sort();
let failures = 0;
let total = 0;
const rows = [];

for (const file of files) {
  const text = readFileSync(join(DIR, file), "utf8");
  const repo = file.replace(/\.md$/, "").replace("--", "/");
  const blocks = text.split(/^## Script /m).slice(1);

  for (const block of blocks) {
    total += 1;
    const head = block.split("\n")[0];
    const persona = /^[A-Z] — ([^·]+)·/.exec(head)?.[1]?.trim() ?? "?";
    const declared = Number(/·\s*(\d+)s\s*·/.exec(head)?.[1] ?? NaN);

    const voLines = [...block.matchAll(/\*\*VO:\*\*\s*"([^"]+)"/g)].map((m) => m[1]);
    const words = voLines.join(" ").split(/\s+/).filter(Boolean).length;

    // final on-screen timecode is the real authored length
    const times = [...block.matchAll(/`(\d+\.\d+)–(\d+\.\d+)s`/g)];
    const lastEnd = times.length ? Number(times[times.length - 1][2]) : declared;

    const wps = words / Math.max(lastEnd, 1);
    const problems = [];
    if (!(lastEnd >= DUR_MIN && lastEnd <= DUR_MAX)) problems.push(`duration ${lastEnd}s`);
    if (lastEnd - declared > 2 || declared - lastEnd > 2) problems.push(`header ${declared}s vs beats ${lastEnd}s`);
    if (wps < WPS_MIN) problems.push(`slow ${wps.toFixed(2)} wps (${words}w)`);
    if (wps > WPS_MAX) problems.push(`fast ${wps.toFixed(2)} wps (${words}w)`);
    if (!/facts used/i.test(block)) problems.push("no facts_used");

    const hooks = [...block.matchAll(/^\d\.\s+"([^"]+)"\s*$/gm)].map((m) => m[1]);
    if (hooks.length !== 3) problems.push(`${hooks.length} hooks`);
    for (const hook of hooks) {
      const hw = hook.split(/\s+/).length;
      if (hw > 9) problems.push(`hook ${hw}w: "${hook}"`);
      if (hook.toLowerCase().startsWith(repo.split("/")[1].toLowerCase())) problems.push("hook opens with repo name");
    }

    const lower = block.toLowerCase();
    for (const word of BANNED) if (lower.includes(word)) problems.push(`banned "${word}"`);

    if (problems.length) failures += problems.length;
    rows.push({ repo, persona, declared, lastEnd, words, wps, problems });
  }
}

const pad = (s, n) => String(s).padEnd(n);
console.log(`${pad("repo", 38)} ${pad("persona", 8)} ${pad("beats", 6)} ${pad("words", 6)} ${pad("wps", 6)} status`);
for (const r of rows) {
  const status = r.problems.length ? "FAIL " + r.problems.join("; ") : "ok";
  console.log(`${pad(r.repo, 38)} ${pad(r.persona.slice(0, 7), 8)} ${pad(r.lastEnd + "s", 6)} ${pad(r.words, 6)} ${pad(r.wps.toFixed(2), 6)} ${status}`);
}
console.log(`\n${total} scripts, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
