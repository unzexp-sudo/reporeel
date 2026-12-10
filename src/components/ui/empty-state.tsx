import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  emoji,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  emoji?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-16 text-center", className)}>
      {emoji ? <span className="text-3xl">{emoji}</span> : null}
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {description ? <p className="max-w-sm text-sm text-muted">{description}</p> : null}
      {action}
    </div>
  );
}
