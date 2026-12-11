"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { type Store, seed } from "@/data/seed";
import type { Contract } from "@/lib/contracts";

// shortcut: the mock keeps everything in the browser; the real editor calls the API in PROPOSAL.md.
export const CURRENT_USER = "laura.legal@example.com";
const KEY = "contract-editor-demo-v1";

type Value = Store & {
  ready: boolean;
  saveDraft: (id: string, html: string) => void;
  discardDraft: (id: string) => void;
  publish: (id: string, html: string, changeNote: string) => void;
  reset: () => void;
};

const Ctx = createContext<Value | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>(seed);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setStore(JSON.parse(saved));
    } catch {
      localStorage.removeItem(KEY); // unreadable demo data: start again from the sample data
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(store));
  }, [store, ready]);

  const patch = (id: string, fn: (c: Contract) => Contract) =>
    setStore((s) => ({
      ...s,
      contracts: s.contracts.map((c) => (c._id === id ? fn(c) : c)),
    }));

  const value: Value = {
    ...store,
    ready,
    saveDraft: (id, html) =>
      patch(id, (c) => ({
        ...c,
        draft: {
          html,
          basedOnVersion: c.draft?.basedOnVersion ?? c.published.version,
          updatedAt: new Date().toISOString(),
          updatedBy: CURRENT_USER,
        },
      })),
    discardDraft: (id) => patch(id, (c) => ({ ...c, draft: null })),
    publish: (id, html, changeNote) =>
      setStore((s) => {
        const current = s.contracts.find((c) => c._id === id);
        if (!current) return s;
        const version = current.published.version + 1;
        const publishedAt = new Date().toISOString();
        const published = {
          version,
          html,
          publishedAt,
          publishedBy: CURRENT_USER,
        };
        return {
          contracts: s.contracts.map((c) =>
            c._id === id ? { ...c, published, draft: null } : c,
          ),
          versions: [
            ...s.versions,
            { contractId: id, changeNote, ...published },
          ],
        };
      }),
    // Reload so every open editor starts again from the sample data.
    reset: () => {
      localStorage.removeItem(KEY);
      location.reload();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}
