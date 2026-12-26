"use client";

import { useSyncExternalStore } from "react";
import { EMPTY_LOCAL_DB, readDb, STORE_UPDATED_EVENT } from "./local-store";
import type { LocalDatabase } from "./types";

let cachedRaw: string | null = null;
let cachedParsed: LocalDatabase = EMPTY_LOCAL_DB;

function getClientSnapshot(): LocalDatabase {
  if (typeof window === "undefined") return EMPTY_LOCAL_DB;
  try {
    const raw = window.localStorage.getItem("dayflow_local_db_v1");
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = readDb();
    return cachedParsed;
  } catch {
    return EMPTY_LOCAL_DB;
  }
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStore = () => {
    cachedRaw = null;
    callback();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === "dayflow_local_db_v1") {
      cachedRaw = null;
      callback();
    }
  };
  window.addEventListener(STORE_UPDATED_EVENT, onStore);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(STORE_UPDATED_EVENT, onStore);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocalDb(): LocalDatabase {
  return useSyncExternalStore(subscribe, getClientSnapshot, () => EMPTY_LOCAL_DB);
}
