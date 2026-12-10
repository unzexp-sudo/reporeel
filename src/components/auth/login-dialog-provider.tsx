"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { LoginDialog, type LoginIntent } from "@/components/auth/login-dialog";

type LoginDialogContextValue = {
  open: (intent?: LoginIntent) => void;
  close: () => void;
  isOpen: boolean;
};

const LoginDialogContext = createContext<LoginDialogContextValue | null>(null);

/**
 * Global sign-in surface. Any component that needs an account calls
 * `useLoginDialog().open({ type, payload })`; the intent is replayed after
 * the OAuth round trip (spec section 6, "Return to intent").
 */
export function LoginDialogProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ open: boolean; intent: LoginIntent }>({
    open: false,
    intent: { type: "generic" },
  });

  const open = useCallback((intent: LoginIntent = { type: "generic" }) => {
    setState({ open: true, intent });
  }, []);

  const close = useCallback(() => {
    setState((current) => ({ ...current, open: false }));
  }, []);

  const value = useMemo(
    () => ({ open, close, isOpen: state.open }),
    [open, close, state.open],
  );

  return (
    <LoginDialogContext.Provider value={value}>
      {children}
      <LoginDialog
        open={state.open}
        intent={state.intent}
        onOpenChange={(next) => (next ? setState((s) => ({ ...s, open: true })) : close())}
      />
    </LoginDialogContext.Provider>
  );
}

export function useLoginDialog(): LoginDialogContextValue {
  const context = useContext(LoginDialogContext);
  if (!context) {
    throw new Error("useLoginDialog must be used inside LoginDialogProvider");
  }
  return context;
}
