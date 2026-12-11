"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Flag,
  FolderGit2,
  Home,
  Inbox,
  LayoutDashboard,
  Library,
  ListChecks,
  LogOut,
  Menu,
  ScrollText,
  Search,
  Settings,
  Sparkles,
  Users,
  UsersRound,
  Video,
  Workflow,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOutAndExit } from "@/lib/auth-client";
import { ADMIN_ROLE_LABELS, type AdminRole } from "@/lib/constants";
import { StepUpProvider } from "@/components/admin/step-up";

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; capability: string };
type NavGroup = { group: string; items: NavItem[] };

const NAV: NavGroup[] = [
  { group: "Overview", items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, capability: "dashboard.read" }] },
  {
    group: "Catalog",
    items: [
      { href: "/admin/queue", label: "Queue", icon: ListChecks, capability: "queue.triage" },
      { href: "/admin/repos", label: "Repos", icon: FolderGit2, capability: "catalog.edit" },
      { href: "/admin/videos", label: "Videos", icon: Video, capability: "video.manage" },
      { href: "/admin/pipeline", label: "Pipeline", icon: Sparkles, capability: "pipeline.manage" },
      { href: "/admin/collections", label: "Collections", icon: Library, capability: "collections.edit" },
      { href: "/admin/homepage", label: "Homepage", icon: Home, capability: "homepage.edit" },
    ],
  },
  {
    group: "Community",
    items: [
      { href: "/admin/requests", label: "Requests", icon: Inbox, capability: "requests.manage" },
      { href: "/admin/reports", label: "Reports", icon: Flag, capability: "reports.handle" },
      { href: "/admin/users", label: "Users", icon: Users, capability: "users.read" },
    ],
  },
  {
    group: "Operations",
    items: [
      { href: "/admin/jobs", label: "Jobs", icon: Workflow, capability: "jobs.read" },
      { href: "/admin/settings", label: "Settings", icon: Settings, capability: "settings.edit" },
      { href: "/admin/team", label: "Team", icon: UsersRound, capability: "team.manage" },
      { href: "/admin/audit", label: "Audit", icon: ScrollText, capability: "audit.read" },
    ],
  },
];

export type AdminShellProps = {
  user: { id: string; name: string; email: string; image: string | null } | null;
  role: string;
  capabilities: string[];
  children: ReactNode;
};

function Sidebar({ capabilities, pathname }: { capabilities: string[]; pathname: string }) {
  return (
    <nav className="flex h-full flex-col gap-5 overflow-y-auto px-3 py-4">
      {NAV.map((group) => {
        const visible = group.items.filter((item) => capabilities.includes(item.capability));
        if (visible.length === 0) return null;
        return (
          <div key={group.group}>
            <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">{group.group}</p>
            <ul className="grid gap-0.5">
              {visible.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={
                        "flex min-h-9 items-center gap-2.5 rounded-[8px] px-3 text-sm transition-colors " +
                        (active ? "bg-surface-2 text-ink font-medium" : "text-muted hover:bg-surface-2 hover:text-ink")
                      }
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function GlobalSearch() {
  const router = useRouter();
  const [term, setTerm] = useState("");

  return (
    <form
      className="relative w-full max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const value = term.trim();
        if (value) router.push("/admin/repos?q=" + encodeURIComponent(value));
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="search"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        placeholder="Search repos and users…"
        aria-label="Search repos and users"
        className="h-9 w-full rounded-[10px] border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
      />
    </form>
  );
}

export function AdminShell({ user, role, capabilities, children }: AdminShellProps) {
  const pathname = usePathname();
  const roleLabel = ADMIN_ROLE_LABELS[role as AdminRole] ?? role;

  return (
    <StepUpProvider>
      <div className="flex min-h-dvh">
        <aside className="hidden w-60 shrink-0 border-r border-line bg-surface lg:block">
          <div className="flex h-14 items-center gap-2 border-b border-line px-4">
            <Link href="/admin/dashboard" className="text-sm font-semibold text-ink">RepoReel Admin</Link>
          </div>
          <Sidebar capabilities={capabilities} pathname={pathname} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface px-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label="Open navigation">
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <div className="pt-10"><Sidebar capabilities={capabilities} pathname={pathname} /></div>
              </SheetContent>
            </Sheet>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="accent">{roleLabel}</Badge>
              <ThemeToggle />
              {user ? (
                <span className="hidden text-sm text-muted sm:inline">{user.name}</span>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Sign out"
                onClick={() => void signOutAndExit("/admin")}
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          </header>
          <main className="min-w-0 flex-1 p-4 lg:p-6">{children}</main>
        </div>
      </div>
    </StepUpProvider>
  );
}