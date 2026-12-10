"use client";

import { useState } from "react";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { LoginDialogProvider } from "@/components/auth/login-dialog-provider";
import { LoginIntentReplay } from "@/components/auth/login-intent";
import { STORAGE_KEYS } from "@/lib/constants";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey={STORAGE_KEYS.theme}
    >
      <QueryClientProvider client={queryClient}>
        <LoginDialogProvider>
          {children}
          <LoginIntentReplay />
          <Toaster
            position="bottom-center"
            toastOptions={{
              className: "border-line bg-surface text-ink",
            }}
          />
        </LoginDialogProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
