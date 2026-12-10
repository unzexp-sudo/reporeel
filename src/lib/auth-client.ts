"use client";

import { createAuthClient } from "better-auth/react";
import { publicConfig } from "@/lib/env";

export const authClient = createAuthClient({
  baseURL: publicConfig.siteUrl,
});

export const { useSession, signIn, signOut } = authClient;
