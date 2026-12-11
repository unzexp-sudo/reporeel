#!/usr/bin/env node
/**
 * Canonicalises script headers against the beats they contain.
 *
 *   node marketing/scripts/normalize-headers.mjs [--check]
 *
 * The header is a summary, so it must never disagree with the timecodes and VO
 * underneath it. Duration comes from the last on-screen timecode, word count
 * from the spoken lines. `--check` exits 1 instead of rewriting.
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const check = process.argv.includes("--check");
let changed = 0;

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".md")).sort()) {
  const path = join(DIR, file);
  const original = readFileSync(path, "utf8");
  const lines = original.split("\n");
  let current = null;

  const flush = () => {
    if (!current) return;
    const words = current.vo.join(" ").split(/\s+/).filter(Boolean).length;
    const header = `## Script ${current.letter} — ${current.persona} · ${current.duration}s · ${words} words`;
    if (lines[current.index] !== header) {
      lines[current.index] = header;
      changed += 1;
    }
  };

  lines.forEach((line, index) => {
    const start = /^## Script ([A-Z]) — (.+?) · (\d+)s · (\d+) words$/.exec(line);
    if (start) {
      flush();
      current = { index, letter: start[1], persona: start[2], duration: Number(start[3]), vo: [] };
      return;
    }
    if (!current) return;
    for (const m of line.matchAll(/\*\*VO:\*\*\s*"([^"]+)"/g)) current.vo.push(m[1]);
    for (const m of line.matchAll(/`(\d+\.\d+)–(\d+\.\d+)s`/g)) current.duration = Number(m[2]);
  });
  flush();

  const next = lines.join("\n");
  if (!check && next !== original) writeFileSync(path, next);
}

console.log(`${changed} header(s) ${check ? "out of date" : "normalised"}`);
process.exit(check && changed ? 1 : 0);
