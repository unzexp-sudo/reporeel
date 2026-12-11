/**
 * Policy + guardrails for AI-UGC content (hyper-realistic synthetic presenters).
 *
 * The point is to make the rules executable: a script cannot ship through the
 * pipeline if it puts first-person product experience into a synthetic actor's
 * mouth, promises outcomes, or lacks the disclosures a realistic AI face needs.
 * The written policy lives in docs/AI-UGC-POLICY.md and
 * marketing/style-contracts/ai-ugc.v1.md.
 */

export type UgcFormat = "ai_presenter" | "real_creator" | "mascot" | "animated";

export type UgcActor = {
  id: string;
  version: string;
  /** Must be true for ai_presenter: a wholly invented person, not a real one. */
  fictional: boolean;
  /** True when the face/voice could be mistaken for a specific real person. */
  resemblesRealPerson: boolean;
  /** Signed consent (or synthetic-voice licence) on file. */
  hasConsentForm: boolean;
};

export type UgcScript = {
  persona?: string;
  hook: string;
  voiceover: string;
  beats?: { text: string; onScreen?: string | null }[];
  caption?: string;
  facts?: string[];
};

export type UgcIssue = {
  code: "first_person_experience" | "outcome_claim" | "guarantee_claim" | "actor_identity" | "consent_missing" | "disclosure_missing" | "unverified_claim";
  severity: "blocker" | "warning";
  message: string;
  match?: string;
};

export type UgcLintResult = {
  format: UgcFormat;
  blockers: UgcIssue[];
  warnings: UgcIssue[];
  requiredDisclosures: string[];
  ok: boolean;
};

export type ProvenanceRecord = {
  schema: "reporeel.provenance.v1";
  createdAt: string;
  format: UgcFormat;
  actor: { id: string; version: string; fictional: boolean };
  generation: { tool: string; model: string; promptVersion?: string; seed?: string; referenceImage?: string };
  voice: { kind: "synthetic" | "human" | "none"; provider?: string; consented: boolean };
  disclosures: string[];
  scriptHash: string;
};

/**
 * Patterns that are deceptive when spoken by a synthetic person. A real creator
 * can truthfully say "I used this"; an AI presenter cannot, because there is no
 * lived experience behind the words.
 */
const FIRST_PERSON_EXPERIENCE: RegExp[] = [
  /\bI(?:'ve|’ve| have)? (?:been using|use|used|am using|'m using|switched to|tried|run|ran|installed|deployed|built)\b/i,
  /\bmy (?:workflow|results|team|clients|revenue|income)\b/i,
  /\bwe (?:use|used|switched|deployed|built)\b/i,
];

/** Outcome, income and health claims are never allowed for synthetic presenters. */
const OUTCOME_CLAIMS: RegExp[] = [
  /\b(?:made|earned|saved) (?:me )?\$\s?\d/i,
  /\b\d+x (?:faster|cheaper|better|more productive)\b/i,
  /\b(?:doubled|tripled) (?:my|our) (?:revenue|income|clients)\b/i,
  /\b(?:cured|healed|fixed my (?:anxiety|sleep|health))\b/i,
  /(?:guaranteed\b|100\s?%|risk-free\b|always works\b|never fails\b)/i,
];

const DISCLOSURES_AI_PRESENTER = [
  "Persistent on-screen badge: \"AI presenter · fictional\" for the full video",
  "Platform AI-generated / synthetic content label enabled at upload",
  "Synthetic voice disclosed wherever the platform asks",
  "Provenance record saved next to the render (source.json)",
];

const DISCLOSURES_REAL_CREATOR = ["Signed creator consent form on file (face and voice)"];

function hashScript(script: UgcScript): string {
  // Small, dependency-free FNV-1a used only as a stable identifier.
  const text = JSON.stringify(script);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function spoofableText(script: UgcScript): { field: string; text: string }[] {
  return [
    { field: "hook", text: script.hook },
    { field: "voiceover", text: script.voiceover },
    ...(script.beats ?? []).map((beat, index) => ({ field: `beats[${index}].text`, text: beat.text })),
    ...(script.beats ?? [])
      .filter((beat) => beat.onScreen)
      .map((beat, index) => ({ field: `beats[${index}].onScreen`, text: beat.onScreen ?? "" })),
    ...(script.caption ? [{ field: "caption", text: script.caption }] : []),
  ];
}

function claimIsBackedByFact(match: string, script: UgcScript): boolean {
  const needle = match.toLowerCase();
  return (script.facts ?? []).some((fact) => fact.toLowerCase().includes(needle) || needle.includes(fact.toLowerCase()));
}

export type UgcLintInput = {
  script: UgcScript;
  format: UgcFormat;
  actor?: UgcActor;
};

export function lintUgcContent(input: UgcLintInput): UgcLintResult {
  const blockers: UgcIssue[] = [];
  const warnings: UgcIssue[] = [];
  const fields = spoofableText(input.script);
  const isSynthetic = input.format === "ai_presenter";

  if (isSynthetic) {
    const actor = input.actor;
    if (!actor) {
      blockers.push({ code: "actor_identity", severity: "blocker", message: "AI presenter format needs an actor record (id, version, fictional flag)." });
    } else {
      if (!actor.fictional) {
        blockers.push({
          code: "actor_identity",
          severity: "blocker",
          message: "The AI presenter must be a wholly fictional person; this actor is not marked fictional.",
        });
      }
      if (actor.resemblesRealPerson) {
        blockers.push({
          code: "actor_identity",
          severity: "blocker",
          message: "The actor resembles a real/identifiable person. Recast or regenerate before publishing.",
        });
      }
    }
  }

  if ((input.format === "real_creator" || input.format === "ai_presenter") && !input.actor?.hasConsentForm) {
    blockers.push({
      code: "consent_missing",
      severity: "blocker",
      message: "No face/voice consent is on file for this actor.",
    });
  }

  for (const { field, text } of fields) {
    for (const pattern of FIRST_PERSON_EXPERIENCE) {
      const match = text.match(pattern);
      if (!match) continue;
      if (isSynthetic) {
        blockers.push({
          code: "first_person_experience",
          severity: "blocker",
          message: `${field}: a synthetic presenter cannot claim lived experience ("${match[0]}"). Describe the repo instead.`,
          match: match[0],
        });
      } else {
        warnings.push({
          code: "first_person_experience",
          severity: "warning",
          message: `${field}: first-person experience claim ("${match[0]}") — keep it true for the real creator.`,
          match: match[0],
        });
      }
    }

    for (const pattern of OUTCOME_CLAIMS) {
      const match = text.match(pattern);
      if (!match) continue;
      const backed = claimIsBackedByFact(match[0], input.script);
      const issue: UgcIssue = {
        code: backed ? "unverified_claim" : "outcome_claim",
        severity: backed ? "warning" : "blocker",
        message: backed
          ? `${field}: "${match[0]}" appears in the facts list — confirm the repo states it and attribute it on screen.`
          : `${field}: "${match[0]}" is an outcome/guarantee claim and cannot be made by an AI presenter.`,
        match: match[0],
      };
      if (issue.severity === "blocker") blockers.push(issue);
      else warnings.push(issue);
    }
  }

  const requiredDisclosures =
    input.format === "ai_presenter"
      ? DISCLOSURES_AI_PRESENTER
      : input.format === "real_creator"
        ? DISCLOSURES_REAL_CREATOR
        : [];

  if (isSynthetic) {
    const caption = (input.script.caption ?? "").toLowerCase();
    const mentionsAi = /ai[- ]generated|ai presenter|synthetic|virtual presenter/.test(caption);
    if (!mentionsAi) {
      warnings.push({
        code: "disclosure_missing",
        severity: "warning",
        message: "Caption does not mention that the presenter is AI-generated; add it for defence in depth.",
      });
    }
  }

  return { format: input.format, blockers, warnings, requiredDisclosures, ok: blockers.length === 0 };
}

export function buildProvenanceRecord(input: {
  format: UgcFormat;
  actor: UgcActor;
  script: UgcScript;
  generation: ProvenanceRecord["generation"];
  voice: ProvenanceRecord["voice"];
  disclosures: string[];
  now?: Date;
}): ProvenanceRecord {
  return {
    schema: "reporeel.provenance.v1",
    createdAt: (input.now ?? new Date()).toISOString(),
    format: input.format,
    actor: { id: input.actor.id, version: input.actor.version, fictional: input.actor.fictional },
    generation: input.generation,
    voice: input.voice,
    disclosures: input.disclosures,
    scriptHash: hashScript(input.script),
  };
}

export { hashScript };
