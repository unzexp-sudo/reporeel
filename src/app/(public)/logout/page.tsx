"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    void (async () => {
      await signOut();
      router.replace("/");
      router.refresh();
    })();
  }, [router]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Spinner className="size-5" />
      <p className="text-sm text-muted">Signing you out…</p>
    </div>
  );
}
