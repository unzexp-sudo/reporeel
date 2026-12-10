import Link from "next/link";
import { VideoGrid } from "@/components/video/video-grid";
import { EmptyState } from "@/components/ui/empty-state";
import type { RepoCard } from "@/lib/validators/repo";

/**
 * Shared listing layout for goal / category / collection pages (spec §5):
 * breadcrumbs, a heading and the Explore grid. ISR pages render the first page
 * of results (no infinite scroll).
 */
export function ListingPage({
  breadcrumbLabel,
  breadcrumbHref,
  heading,
  description,
  items,
  emptyTitle = "Nothing here yet",
  emptyDescription = "New tools are added all the time. Check back soon.",
}: {
  breadcrumbLabel: string;
  breadcrumbHref?: string;
  heading: string;
  description?: string | null;
  items: RepoCard[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        {breadcrumbHref ? (
          <Link href={breadcrumbHref} className="hover:text-ink">{breadcrumbLabel}</Link>
        ) : (
          <span>{breadcrumbLabel}</span>
        )}
      </nav>

      <h1 className="mb-2 text-2xl font-semibold text-ink">{heading}</h1>
      {description ? <p className="mb-6 max-w-2xl text-sm text-muted">{description}</p> : null}

      {items.length > 0 ? (
        <VideoGrid items={items} />
      ) : (
        <EmptyState emoji="🗂️" title={emptyTitle} description={emptyDescription} />
      )}
    </div>
  );
}
