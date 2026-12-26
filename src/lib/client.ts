"use client";
import { useCallback, useEffect, useState } from "react";
import type { Db } from "./types";

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, json === undefined ? rest : { method: "POST", ...rest, headers: { "content-type": "application/json" }, body: JSON.stringify(json) });
  } catch {
    throw new Error("The app isn't responding. Check that it's still running.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Something went wrong. Try again.");
  return body as T;
}

export function useDb() {
  const [db, setDb] = useState<Db | null>(null);
  const refresh = useCallback(async () => setDb(await api<Db>("/api/state")), []);
  useEffect(() => {
    refresh().catch(() => {});
    const onFocus = () => refresh().catch(() => {});
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);
  return { db, refresh };
}

export const seconds = (ms?: number) => (ms === undefined ? "" : ms < 950 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
export const OFFLINE_KEY = "demo-offline";
