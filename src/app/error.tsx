"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="text-5xl">🛠️</span>
      <h1 className="text-2xl font-semibold">Something broke</h1>
      <p className="text-sm text-muted">We logged it. Try again in a moment.</p>
      <button
        type="button"
        onClick={reset}
        className="h-11 rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-fg"
      >
        Try again
      </button>
    </div>
  );
}
