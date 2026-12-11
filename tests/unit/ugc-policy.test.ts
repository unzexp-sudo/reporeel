import { describe, expect, it } from "vitest";
import { buildProvenanceRecord, hashScript, lintUgcContent, type UgcActor } from "@/server/video/ugc-policy";

const ACTOR: UgcActor = {
  id: "mira",
  version: "mira.v1",
  fictional: true,
  resemblesRealPerson: false,
  hasConsentForm: true,
};

const CLEAN_SCRIPT = {
  hook: "This repo runs a local model on your laptop.",
  voiceover: "It installs with one command and keeps everything offline.",
  beats: [{ text: "No API key, no upload.", onScreen: "NO CLOUD" }],
  caption: "A local AI runner. AI presenter is fictional; the repo facts are real. #ai",
  facts: ["works offline", "one command install"],
};

describe("AI UGC policy gate", () => {
  it("passes a clean AI-presenter script and lists the disclosures", () => {
    const result = lintUgcContent({ script: CLEAN_SCRIPT, format: "ai_presenter", actor: ACTOR });
    expect(result.ok).toBe(true);
    expect(result.blockers).toHaveLength(0);
    expect(result.requiredDisclosures.join(" ")).toMatch(/AI presenter/);
    expect(result.requiredDisclosures.join(" ")).toMatch(/platform/i);
  });

  it("blocks first-person product experience in a synthetic mouth", () => {
    const result = lintUgcContent({
      script: { ...CLEAN_SCRIPT, voiceover: "I've been using this every day and my workflow is faster." },
      format: "ai_presenter",
      actor: ACTOR,
    });
    expect(result.ok).toBe(false);
    expect(result.blockers.some((issue) => issue.code === "first_person_experience")).toBe(true);
  });

  it("allows a real creator to make truthful first-person claims (as a warning)", () => {
    const result = lintUgcContent({
      script: { ...CLEAN_SCRIPT, voiceover: "I use this repo on my own machine." },
      format: "real_creator",
      actor: { ...ACTOR, hasConsentForm: true },
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((issue) => issue.code === "first_person_experience")).toBe(true);
  });

  it("blocks income, health and guarantee claims", () => {
    for (const line of ["This made me $4,000 in a week.", "It doubled my revenue.", "It cured my anxiety.", "Guaranteed to work."]) {
      const result = lintUgcContent({
        script: { ...CLEAN_SCRIPT, voiceover: line },
        format: "ai_presenter",
        actor: ACTOR,
      });
      expect(result.ok, line).toBe(false);
    }
  });

  it("downgrades a claim to a warning when it is in the repo facts", () => {
    const result = lintUgcContent({
      script: { ...CLEAN_SCRIPT, voiceover: "The project says 100% offline.", facts: ["100% offline"] },
      format: "ai_presenter",
      actor: ACTOR,
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((issue) => issue.code === "unverified_claim")).toBe(true);
  });

  it("requires a fictional actor that does not resemble a real person", () => {
    const notFictional = lintUgcContent({ script: CLEAN_SCRIPT, format: "ai_presenter", actor: { ...ACTOR, fictional: false } });
    expect(notFictional.ok).toBe(false);
    const resembles = lintUgcContent({ script: CLEAN_SCRIPT, format: "ai_presenter", actor: { ...ACTOR, resemblesRealPerson: true } });
    expect(resembles.ok).toBe(false);
  });

  it("requires consent on file for face/voice formats", () => {
    const result = lintUgcContent({ script: CLEAN_SCRIPT, format: "real_creator", actor: { ...ACTOR, hasConsentForm: false } });
    expect(result.ok).toBe(false);
    expect(result.blockers.some((issue) => issue.code === "consent_missing")).toBe(true);
  });

  it("warns when the caption never mentions AI", () => {
    const result = lintUgcContent({
      script: { ...CLEAN_SCRIPT, caption: "A local AI runner you should try." },
      format: "ai_presenter",
      actor: ACTOR,
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((issue) => issue.code === "disclosure_missing")).toBe(true);
  });

  it("needs no actor or disclosures for mascot/animated formats", () => {
    const result = lintUgcContent({ script: CLEAN_SCRIPT, format: "mascot" });
    expect(result.ok).toBe(true);
    expect(result.requiredDisclosures).toHaveLength(0);
  });

  it("builds a deterministic provenance record", () => {
    const provenance = buildProvenanceRecord({
      format: "ai_presenter",
      actor: ACTOR,
      script: CLEAN_SCRIPT,
      generation: { tool: "image-model", model: "x", seed: "42", promptVersion: "mira.v1" },
      voice: { kind: "synthetic", provider: "elevenlabs", consented: true },
      disclosures: ["AI presenter badge"],
      now: new Date("2026-12-11T00:00:00.000Z"),
    });
    expect(provenance.schema).toBe("reporeel.provenance.v1");
    expect(provenance.scriptHash).toBe(hashScript(CLEAN_SCRIPT));
    expect(provenance.actor.fictional).toBe(true);
    expect(provenance.createdAt).toBe("2026-12-11T00:00:00.000Z");
  });
});
