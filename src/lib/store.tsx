"use client";

// Stato locale dell'app (provvisorio): vive nel browser con localStorage.
// Verrà sostituito da Supabase quando il repository e il progetto saranno pronti.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { INITIAL_STATE } from "./sample-data";
import type { AppState, PendingItem, Wine } from "./types";

const KEY = "carta-vini:v1";

type Store = {
  state: AppState;
  ready: boolean;
  update: (fn: (s: AppState) => AppState) => void;
  updateWine: (id: string, patch: Partial<Wine>) => void;
  addWine: (wine: Omit<Wine, "id">) => string;
  confirmPending: (item: PendingItem, edited: PendingItem["proposed"]) => void;
  discardPending: (id: string) => void;
  reset: () => void;
};

const Ctx = createContext<Store | null>(null);

const newId = () => Math.random().toString(36).slice(2, 10);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lettura iniziale da localStorage
      if (raw) setState({ ...INITIAL_STATE, ...JSON.parse(raw) });
    } catch {
      /* stato corrotto: si riparte dai dati di esempio */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state, ready]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), []);

  const store = useMemo<Store>(
    () => ({
      state,
      ready,
      update,
      updateWine: (id, patch) =>
        update((s) => ({ ...s, wines: s.wines.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
      addWine: (wine) => {
        const id = newId();
        update((s) => ({ ...s, wines: [...s.wines, { ...wine, id }] }));
        return id;
      },
      confirmPending: (item, edited) =>
        update((s) => {
          const pending = s.pending.filter((p) => p.id !== item.id);
          if (item.matchId && s.wines.some((w) => w.id === item.matchId)) {
            // vino già presente: si aggiorna solo il costo (e il fornitore)
            return {
              ...s,
              pending,
              wines: s.wines.map((w) =>
                w.id === item.matchId ? { ...w, cost: edited.cost || w.cost, supplier: edited.supplier ?? w.supplier } : w,
              ),
            };
          }
          const wine: Wine = { ...edited, id: newId(), byTheGlass: false, visible: true, override: null };
          return { ...s, pending, wines: [...s.wines, wine] };
        }),
      discardPending: (id) => update((s) => ({ ...s, pending: s.pending.filter((p) => p.id !== id) })),
      reset: () => {
        localStorage.removeItem(KEY);
        setState(INITIAL_STATE);
      },
    }),
    [state, ready, update],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore fuori da StoreProvider");
  return s;
}
