import { Badge } from "@/components/ui/badge";
import { DIFFICULTY_LABELS, type Difficulty } from "@/lib/constants";
import { cn } from "@/lib/utils";

const TINTS: Record<Difficulty, "success" | "warning" | "default"> = {
  no_code: "success",
  copy_paste: "warning",
  developer: "default",
};

/** Difficulty badge (spec §4.2): no_code success, copy_paste warning, developer muted. */
export function DifficultyBadge({
  difficulty,
  className,
}: {
  difficulty: Difficulty | null | undefined;
  className?: string;
}) {
  if (!difficulty) return null;
  return (
    <Badge variant={TINTS[difficulty]} className={cn("font-medium", className)}>
      {DIFFICULTY_LABELS[difficulty]}
    </Badge>
  );
}
