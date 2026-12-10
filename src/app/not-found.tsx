import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="text-5xl">🧭</span>
      <h1 className="text-2xl font-semibold">This page wandered off</h1>
      <p className="text-sm text-muted">
        The repo you were looking for is not here. It may have been renamed, or the video is
        not out yet.
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link href="/explore">Explore tools</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
