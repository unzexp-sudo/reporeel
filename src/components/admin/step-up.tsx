"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminFetch } from "@/components/admin/client";

/** Resolves true when the action ran, false when it was cancelled, deferred to the
 * dialog, or failed (the failure is toasted here). Callers must not assume success. */
type StepUpFn = (fn: () => Promise<void>) => Promise<boolean>;

const StepUpContext = createContext<StepUpFn | null>(null);

export function useStepUp(): StepUpFn {
  const value = useContext(StepUpContext);
  if (!value) throw new Error("useStepUp must be used within StepUpProvider.");
  return value;
}

export function StepUpProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const pendingRef = useRef<(() => Promise<void>) | null>(null);

  const withStepUp = useCallback(async (fn: () => Promise<void>) => {
    try {
      await fn();
      router.refresh();
      return true;
    } catch (error) {
      const err = error as { code?: string; message?: string };
      if (err?.code === "step_up_required") {
        pendingRef.current = fn;
        setCode("");
        setOpen(true);
        return false;
      }
      toast.error(err?.message ?? "Something went wrong.");
      return false;
    }
  }, [router]);

  const confirm = async () => {
    setBusy(true);
    try {
      await adminFetch("/api/admin/mfa/step-up", { method: "POST", body: JSON.stringify({ code }) });
      setOpen(false);
      const fn = pendingRef.current;
      pendingRef.current = null;
      if (fn) {
        try {
          await fn();
          router.refresh();
        } catch (error) {
          const err = error as { message?: string };
          toast.error(err?.message ?? "Something went wrong.");
        }
      } else {
        router.refresh();
      }
    } catch (error) {
      const err = error as { message?: string };
      toast.error(err?.message ?? "That code is not valid.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepUpContext.Provider value={withStepUp}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm with your authenticator</DialogTitle>
            <DialogDescription>
              This action needs a fresh code from your authenticator app.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="step-up-code">6-digit code</Label>
            <Input
              id="step-up-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && code.length === 6 && !busy) void confirm();
              }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => void confirm()} disabled={code.length !== 6 || busy}>
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </StepUpContext.Provider>
  );
}