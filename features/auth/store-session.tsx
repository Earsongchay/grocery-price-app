"use client";

import { createContext, useContext } from "react";

export type StoreRole = "OWNER" | "EDITOR" | "VIEWER";

export interface StoreSession {
  storeId: string;
  storeName: string;
  role: StoreRole;
  userId: string;
  displayName: string;
  demo: boolean;
}

const Context = createContext<StoreSession | null>(null);

export const StoreSessionProvider = Context.Provider;

export function useStoreSession() {
  const context = useContext(Context);
  if (!context) throw new Error("Store session is unavailable");
  return context;
}
