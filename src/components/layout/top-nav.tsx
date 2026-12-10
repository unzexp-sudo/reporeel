"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Menu } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { brand } from "@/config/brand";
import { cn, initials } from "@/lib/utils";

/**
 * Phase 1 keeps the top bar to three destinations. Feed and collections stay
 * reachable (bottom tabs, the account menu, direct links) but are not promoted
 * until the catalog is large enough for them to be useful.
 */
const NAV_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/explore?tab=trending", label: "Trending", match: "/explore" },
  { href: "/explore?tab=top", label: "Top rated", match: "/explore" },
] as const;

export function TopNav({ onOpenSearch }: { onOpenSearch: () => void }) {
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const login = useLoginDialog();
  const user = session?.user;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur">
      {/* Three columns keep the primary nav optically centred no matter how
          wide the search box or the account controls grow. */}
      <div className="mx-auto grid h-14 max-w-[1280px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/" className="flex shrink-0 items-center gap-2 pr-1">
            <span className="grid size-7 place-items-center rounded-[8px] bg-accent text-sm font-bold text-accent-fg">
              R
            </span>
            <span className="hidden text-[15px] font-semibold tracking-tight sm:block">
              {brand.name}
            </span>
          </Link>

          <button
            type="button"
            onClick={onOpenSearch}
            className="group flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-muted/40 sm:max-w-[220px] lg:max-w-xs sm:after:ml-auto sm:after:block sm:after:rounded sm:after:border sm:after:border-line sm:after:px-1.5 sm:after:py-0.5 sm:after:font-mono sm:after:text-[10px] sm:after:text-muted sm:after:content-['⌘K']"
          >
            <Search className="size-4 shrink-0" />
            <span className="truncate">Search</span>
          </button>
        </div>

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => {
            const isTabLink = "match" in link;
            const active = isTabLink ? false : pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-[8px] px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink",
                  active && "bg-surface-2 text-ink",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-1">
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <Link href="/request">Request</Link>
          </Button>
          <ThemeToggle />
          {isPending ? (
            <div className="size-9 animate-pulse rounded-full bg-surface-2" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Account menu" className="rounded-full focus-visible:outline-2">
                  <Avatar>
                    {user.image ? <AvatarImage src={user.image} alt="" /> : null}
                    <AvatarFallback>{initials(user.name ?? user.email ?? "?")}</AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/saved">Saved</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/collections">My lists</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">Settings</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/logout">Sign out</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button size="sm" onClick={() => login.open()}>
              Sign in
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="sm:hidden"
            aria-label="Menu"
            onClick={onOpenSearch}
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
