"use client";

export class AdminFetchError extends Error {
  code?: string;
  status?: number;
  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export type ApiErrorBody = { error?: { code?: string; message?: string } };

/** JSON helper for admin mutations; throws AdminFetchError with the envelope code. */
export async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = (await res.json().catch(() => null)) as (T & ApiErrorBody) | null;
  if (!res.ok) {
    const err = (body as ApiErrorBody | null)?.error;
    throw new AdminFetchError(err?.message ?? "Request failed.", err?.code, res.status);
  }
  return body as T;
}
import { useCallback, useEffect, useState } from "react";

/** Fetch admin data on mount with a reload function (client screens). */
export function useAdminData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    adminFetch<T>(url)
      .then((value) => {
        setData(value);
        setError(null);
      })
      .catch((e) => setError((e as Error).message));
  }, [url]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, reload };
}
