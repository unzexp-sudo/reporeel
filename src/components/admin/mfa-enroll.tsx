"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminFetch } from "@/components/admin/client";

export function MfaEnrollScreen({ email }: { email: string }) {
  const router = useRouter();
  const [secret, setSecret] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      const data = await adminFetch<{ secret: string; otpauthUrl: string; qrDataUrl: string }>("/api/admin/mfa/enroll", { method: "POST" });
      setSecret(data.secret);
      setQrDataUrl(data.qrDataUrl);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const data = await adminFetch<{ recoveryCodes: string[] }>("/api/admin/mfa/enroll/confirm", { method: "POST", body: JSON.stringify({ code }) });
      setRecoveryCodes(data.recoveryCodes);
      toast.success("Two-factor authentication enabled.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Set up two-factor authentication</h1>
        <p className="mt-2 text-sm text-muted">
          Admin access requires an authenticator app. Scan the QR code or enter the manual key,
          then confirm with a 6-digit code.
        </p>
      </div>

      {recoveryCodes ? (
        <div className="grid gap-4 rounded-[16px] border border-line bg-surface p-5">
          <div>
            <h2 className="text-base font-semibold text-ink">Recovery codes</h2>
            <p className="mt-1 text-sm text-muted">
              Save these single-use codes somewhere safe. They are shown only once.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-2 font-mono text-sm text-ink">
            {recoveryCodes.map((value) => (
              <li key={value} className="rounded-[8px] bg-surface-2 px-3 py-2">{value}</li>
            ))}
          </ul>
          <Button onClick={() => router.refresh()}>Continue to admin</Button>
        </div>
      ) : secret ? (
        <div className="grid gap-4 rounded-[16px] border border-line bg-surface p-5">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR code for authenticator app" width={240} height={240} className="mx-auto rounded-[12px]" />
          ) : null}
          <div className="grid gap-1.5">
            <Label>Manual key</Label>
            <code className="rounded-[8px] bg-surface-2 px-3 py-2 font-mono text-sm text-ink break-all">{secret}</code>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="enroll-code">Confirmation code</Label>
            <Input
              id="enroll-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            />
          </div>
          <Button onClick={() => void confirm()} disabled={code.length !== 6 || busy}>Confirm</Button>
        </div>
      ) : (
        <Button onClick={() => void start()} disabled={busy}>Start setup</Button>
      )}

      <p className="text-xs text-muted">Account: {email}</p>
    </main>
  );
}