import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("animate-pulse rounded-[10px] bg-surface-2", className)}
      aria-hidden="true"
      {...props}
    />
  );
}
