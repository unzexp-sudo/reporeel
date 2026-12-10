import { VideoCard } from "@/components/video/video-card";
import type { RepoCard } from "@/lib/validators/repo";

/**
 * Rail (spec §4.4): horizontal scroll-snap row of VideoCards. Rendered as a
 * server component; the VideoCards inside hydrate their previews client-side.
 */
export function Rail({ items, label }: { items: RepoCard[]; label?: string }) {
  if (items.length === 0) return null;
  return (
    <div className="rail -mx-4 scroll-px-4 px-4 sm:mx-0 sm:px-0" aria-label={label}>
      {items.map((card) => (
        <div key={card.id} className="w-[168px] shrink-0 sm:w-[200px]">
          <VideoCard card={card} />
        </div>
      ))}
    </div>
  );
}
