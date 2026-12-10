import { cn } from "@/lib/utils";

export function StatPill({
  label,
  value,
  icon,
  className,
}: {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2",
        className,
      )}
    >
      {icon ? <span className="text-muted [&_svg]:size-4">{icon}</span> : null}
      <span className="flex flex-col">
        <span className="text-sm font-semibold leading-none text-ink">{value}</span>
        <span className="mt-0.5 text-[11px] text-muted">{label}</span>
      </span>
    </div>
  );
}
