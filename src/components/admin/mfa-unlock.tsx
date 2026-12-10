"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminFetch } from "@/components/admin/client";

export function MfaUnlockScreen({ email, locked }: { email: string; locked: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (recovery: boolean) => {
    setBusy(true);
    try {
      await adminFetch("/api/admin/mfa/verify", { method: "POST", body: JSON.stringify({ code, recovery }) });
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-5 px-6 py-16">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Unlock admin</h1>
        <p className="mt-2 text-sm text-muted">
          {locked
            ? "Too many failed attempts. Try again in 15 minutes."
            : "Enter your authenticator code or a recovery code to continue."}
        </p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="unlock-code">Code</Label>
        <Input
          id="unlock-code"
          inputMode="text"
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="6-digit code or XXXXX-XXXXX"
        />
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => void submit(false)} disabled={code.length < 6 || busy}>
          Verify code
        </Button>
        <Button variant="outline" className="flex-1" onClick={() => void submit(true)} disabled={code.length < 6 || busy}>
          Use recovery code
        </Button>
      </div>
      <p className="text-xs text-muted">Account: {email}</p>
    </main>
  );
}