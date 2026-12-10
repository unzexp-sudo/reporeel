import Link from "next/link";
import { brand } from "@/config/brand";

export function Footer() {
  return (
    <footer className="border-t border-line px-4 py-10">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <span className="font-medium text-ink">{brand.name}</span>
          <span className="text-xs">{brand.notAffiliated}</span>
        </div>
        <nav className="flex flex-wrap gap-4" aria-label="Footer">
          <Link href="/about" className="hover:text-ink">
            About
          </Link>
          <Link href="/legal/terms" className="hover:text-ink">
            Terms
          </Link>
          <Link href="/legal/privacy" className="hover:text-ink">
            Privacy
          </Link>
          <Link href="/request" className="hover:text-ink">
            Request a repo
          </Link>
        </nav>
      </div>
    </footer>
  );
}
