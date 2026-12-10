import { EmptyState } from "@/components/ui/empty-state";

/**
 * PLACEHOLDER Home page. The catalog milestone replaces this with the real
 * hero + rails implementation described in spec section 5.
 */
export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      <EmptyState
        emoji="🎬"
        title="RepoReel is booting up"
        description="The catalog agent owns this page. Foundation is in place."
      />
    </div>
  );
}
