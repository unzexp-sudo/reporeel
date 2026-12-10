import { z } from "zod";
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX } from "@/lib/cursor";
import { SITE_LIMITS } from "@/lib/constants";

export const uuidSchema = z.string().uuid();

export const cursorQuerySchema = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
});

export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

export const usernameSchema = z
  .string()
  .min(SITE_LIMITS.usernameMin)
  .max(SITE_LIMITS.usernameMax)
  .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and hyphens only")
  .regex(/^(?!-)(?!.*-$)/, "Cannot start or end with a hyphen");

export const paginatedResultSchema = z.object({
  items: z.array(z.unknown()),
  nextCursor: z.string().nullable(),
});

export type Paginated<T> = { items: T[]; nextCursor: string | null };

export function paginated<T>(items: T[], nextCursor: string | null): Paginated<T> {
  return { items, nextCursor };
}
