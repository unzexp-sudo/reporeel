"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLoginDialog } from "@/components/auth/login-dialog-provider";
import { useSession } from "@/lib/auth-client";

type RequestItem = {
  id: string;
  githubFullName: string;
  description: string | null;
  status: "open" | "accepted" | "declined" | "done";
  voteCount: number;
  hasVoted: boolean;
};

const STATUS_LABELS: Record<RequestItem["status"], string> = {
  open: "Open",
  accepted: "Accepted",
  declined: "Declined",
  done: "Done",
};

type RequestPage = { items: RequestItem[]; nextCursor: string | null };

async function fetchRequests(cursor?: string): Promise<RequestPage | null> {
  const res = await fetch(cursor ? `/api/requests?cursor=${cursor}` : "/api/requests");
  if (!res.ok) return null;
  return (await res.json()) as RequestPage;
}

export function RequestClient({ initialRepo }: { initialRepo: string }) {
  const { data: session } = useSession();
  const login = useLoginDialog();
  const [input, setInput] = useState(initialRepo);
  const [items, setItems] = useState<RequestItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const isSignedIn = Boolean(session?.user);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const data = await fetchRequests();
      if (cancelled) return;
      if (data) {
        setItems(data.items);
        setNextCursor(data.nextCursor);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = useCallback(async () => {
    const data = await fetchRequests();
    if (data) {
      setItems(data.items);
      setNextCursor(data.nextCursor);
    }
  }, []);

  async function loadMore() {
    if (!nextCursor) return;
    const data = await fetchRequests(nextCursor);
    if (data) {
      setItems((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = input.trim();
    if (!value) return;
    if (!isSignedIn) {
      login.open({ type: "request", payload: { repoFullName: value } });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ githubFullName: value }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
        request?: RequestItem;
        upvotedExisting?: boolean;
      } | null;
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not request that repo");
        return;
      }
      toast.success(data?.upvotedExisting ? "Already requested — your upvote was added" : "Request added");
      setInput("");
      await reload();
    } catch {
      toast.error("Could not request that repo");
    } finally {
      setBusy(false);
    }
  }

  async function toggleVote(item: RequestItem) {
    if (!isSignedIn) {
      login.open({ type: "upvote", payload: { requestId: item.id } });
      return;
    }
    const method = item.hasVoted ? "DELETE" : "PUT";
    const res = await fetch(`/api/requests/${item.id}/vote`, { method });
    if (res.ok) {
      const updated = (await res.json()) as RequestItem;
      setItems((prev) => prev.map((row) => (row.id === item.id ? updated : row)));
    } else {
      toast.error("Could not update your vote");
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="e.g. github.com/owner/repo or owner/repo"
          aria-label="GitHub repo URL or owner/repo"
          className="flex-1"
        />
        <Button type="submit" disabled={busy || !input.trim()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Request repo"}
        </Button>
      </form>
      {!isSignedIn ? (
        <p className="text-sm text-muted">You can browse requests below. Sign in to request or upvote.</p>
      ) : null}

      <section aria-labelledby="most-requested">
        <h2 id="most-requested" className="mb-4 text-lg font-semibold text-ink">
          Most requested
        </h2>
        {loading && items.length === 0 ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">Nothing requested yet. Be the first to ask for a repo.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 rounded-[12px] border border-line bg-surface px-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-sm text-ink">{item.githubFullName}</p>
                  {item.description ? (
                    <p className="line-clamp-1 text-xs text-muted">{item.description}</p>
                  ) : null}
                </div>
                <Badge variant={item.status === "open" ? "success" : "default"}>
                  {STATUS_LABELS[item.status]}
                </Badge>
                <Button
                  variant={item.hasVoted ? "default" : "outline"}
                  size="sm"
                  onClick={() => void toggleVote(item)}
                  aria-pressed={item.hasVoted}
                  aria-label={`Upvote ${item.githubFullName}`}
                >
                  <ArrowUp className="size-4" /> {item.voteCount}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {nextCursor ? (
          <div className="mt-4">
            <Button variant="outline" size="sm" onClick={() => void loadMore()} disabled={loading}>
              Load more
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
