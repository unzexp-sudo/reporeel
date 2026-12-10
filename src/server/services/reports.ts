import { db } from "@/server/db";
import { reports } from "@/server/db/schema";

/**
 * Reports (spec sections 5, 9, 14.1). Users report repos, lists, profiles or
 * requests. A shared write-time checker (checkUserText) also auto-files a
 * report when user-generated text matches a basic profanity or URL pattern.
 */

export type ReportTargetType = "repo" | "list" | "profile" | "request";
export type ReportReason = "spam" | "offensive" | "broken" | "copyright" | "other";

export type CreateReportInput = {
  reporterUserId: string | null;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string | null;
};

export async function createReport(input: CreateReportInput): Promise<{ id: string }> {
  const inserted = await db
    .insert(reports)
    .values({
      reporterUserId: input.reporterUserId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details ?? null,
      status: "open",
    })
    .returning({ id: reports.id });
  return { id: inserted[0]!.id };
}

/**
 * Basic, non-exhaustive list of obvious terms. The full moderation queue still
 * needs a human reviewer. Matching is word-bounded (surrounded by non-letters)
 * so it does not flag substrings of unrelated words.
 */
const PROFANITY_WORDS = [
  "fuck", "fucking", "fucked", "fucker",
  "shit", "shitty",
  "bitch", "bitches",
  "asshole",
  "cunt",
  "dickhead",
  "piss", "pissing", "pissed",
  "bastard",
  "whore",
  "slut",
  "nigger", "nigga",
  "faggot",
] as const;

const PROFANITY_RE = new RegExp(
  `(^|[^a-z])(${PROFANITY_WORDS.join("|")})([^a-z]|$)`,
  "i",
);

/** http(s)://, www. or bare email-ish links count as URLs in user text. */
const URL_RE = /(?:https?:\/\/|www\.|\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b)/i;

export type TextViolation = "profanity" | "url" | null;

/** Shared write-time checker (spec 14.1). Never throws. */
export function checkUserText(text: string | null | undefined): TextViolation {
  if (!text) return null;
  if (PROFANITY_RE.test(text)) return "profanity";
  if (URL_RE.test(text)) return "url";
  return null;
}

/**
 * Auto-file a report when any of the supplied text fields violates the
 * write-time rules (spec 12.4, 14.1). Call after a successful write.
 */
export async function autoReportViolation(input: {
  reporterUserId?: string | null;
  targetType: ReportTargetType;
  targetId: string;
  fields: (string | null | undefined)[];
}): Promise<void> {
  for (const field of input.fields) {
    const violation = checkUserText(field);
    if (!violation) continue;
    await createReport({
      reporterUserId: null, // system-generated
      targetType: input.targetType,
      targetId: input.targetId,
      reason: violation === "profanity" ? "offensive" : "spam",
      details: "Auto-flagged at write time by the moderation rules.",
    });
    return;
  }
}
