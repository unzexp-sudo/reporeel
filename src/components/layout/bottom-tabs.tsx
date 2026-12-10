"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Home, Layers, Play, Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/feed", label: "Feed", icon: Play },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/collections", label: "Lists", icon: Layers },
];

/** Mobile bottom tab bar (spec section 4.3); the feed is full-bleed. */
export function BottomTabs() {
  const pathname = usePathname();
  if (pathname === "/feed") return null;

  return (
    <nav
      aria-label="Primary mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.href === "/" ? pathname === "/" : pathname?.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                className={cn(
                  "flex min-h-11 flex-col items-center gap-0.5 py-1.5 text-[10px] font-medium",
                  active ? "text-ink" : "text-muted",
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2 : 1.5} />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
