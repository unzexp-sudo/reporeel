import Link from "next/link";

export type CategoryTileData = {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
};

export function CategoryTile({ category }: { category: CategoryTileData }) {
  return (
    <Link
      href={"/category/" + category.slug}
      className="group flex min-h-[96px] flex-col justify-between gap-1 rounded-[16px] border border-line bg-surface p-4 transition-shadow hover:shadow-[var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="flex items-center gap-2">
        <span
          className="grid size-8 place-items-center rounded-[8px] text-sm"
          // Tinted background keeps the category colour identity while the
          // initials use the ink token so contrast passes WCAG AA (axe flag).
          style={category.color ? { backgroundColor: category.color + "22", color: "var(--ink)" } : undefined}
          aria-hidden="true"
        >
          {category.icon ? category.icon.slice(0, 2) : category.name.slice(0, 1)}
        </span>
        <span className="text-sm font-semibold text-ink">{category.name}</span>
      </span>
      {category.description ? (
        <span className="line-clamp-2 text-xs text-muted">{category.description}</span>
      ) : null}
    </Link>
  );
}
