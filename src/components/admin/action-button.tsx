"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { adminFetch } from "@/components/admin/client";
import { useStepUp } from "@/components/admin/step-up";

type ActionButtonProps = {
  url: string;
  method?: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  confirmLabel?: string;
  stepUp?: boolean;
  successMessage?: string;
  children: React.ReactNode;
} & Omit<ButtonProps, "children">;

/** Generic admin action button: confirm → (step-up) → mutate → refresh. */
export function ActionButton({
  url,
  method = "POST",
  body,
  confirmLabel,
  stepUp = false,
  successMessage,
  children,
  ...buttonProps
}: ActionButtonProps) {
  const router = useRouter();
  const withStepUp = useStepUp();

  const run = async () => {
    if (confirmLabel && !window.confirm(confirmLabel)) return;
    const mutate = async () => {
      await adminFetch(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    };
    try {
      let applied = true;
      if (stepUp) applied = await withStepUp(mutate);
      else {
        await mutate();
        router.refresh();
      }
      if (applied && successMessage) toast.success(successMessage);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <Button {...buttonProps} onClick={() => void run()}>
      {children}
    </Button>
  );
}