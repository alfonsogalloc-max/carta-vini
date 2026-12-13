"use client";

// Stato dell'app collegato a Supabase. Le modifiche si vedono subito (aggiornamento ottimistico)
// e vengono salvate sul database; in caso di errore si ricarica lo stato dal server.
import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DOC_LINE_SELECT,
  type DocLineRow,
  profileFromJson,
  rowToPending,
  rowToWine,
  sha256,
  TENANT_ITEM_SELECT,
  type TenantItemRow,
  themeFromJson,
  touchesIdentity,
  winePatchToRow,
} from "./db";
import type { Invoice } from "./fattura-xml";
import { computePrice, type PricingProfile } from "./pricing";
import { SAMPLE_WINES } from "./sample-data";
import { sb } from "./supabase";
import type { AppState, ListTheme, PendingItem, Tenant, Wine } from "./types";

export type Phase = "loading" | "signed-out" | "no-tenant" | "ready";

type NewWine = Omit<Wine, "id">;

type Store = {
  phase: Phase;
  ready: boolean;
  session: Session | null;
  tenant: Tenant | null;
  state: AppState;
  error: string | null;
  clearError: () => void;
  saving: boolean;
  setProfile: (patch: Partial<PricingProfile>) => void;
  setTheme: (patch: Partial<ListTheme>) => void;
  updateWine: (id: string, patch: Partial<Wine>) => void;
  addWine: (wine: NewWine) => Promise<string | null>;
  importInvoice: (xml: string, inv: Invoice) => Promise<{ added: number; duplicate: boolean }>;
  confirmPending: (item: PendingItem, edited: PendingItem["proposed"]) => void;
  discardPending: (id: string) => void;
  publishPrices: () => Promise<number>;
  createTenant: (name: string, slug: string, withSamples: boolean) => Promise<void>;
  signOut: () => void;
  reload: () => void;
};

const EMPTY: AppState = { profile: profileFromJson(null), wines: [], pending: [], theme: themeFromJson(null, "") };

const Ctx = createContext<Store | null>(null);

/** Prezzi calcolati diversi da quelli pubblicati. */
export function unpublished(state: AppState) {
  return state.wines
    .map((w) => ({ w, r: computePrice(state.profile, { cost: w.cost, override: w.override, byTheGlass: w.byTheGlass }) }))
    .filter(
      ({ w, r }) =>
        r.price !== null &&
        (r.price !== (w.publishedPrice ?? null) || (w.byTheGlass && r.glassPrice !== (w.publishedGlassPrice ?? null))),
    );
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [state, setState] = useState<AppState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [pendingWrites, setPendingWrites] = useState(0);
  const stateRef = useRef(state);
  const tenantRef = useRef(tenant);
  useEffect(() => {
    stateRef.current = state;
    tenantRef.current = tenant;
  }, [state, tenant]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const load = useCallback(async (s: Session | null) => {
    if (!s) {
      setPhase("signed-out");
      setTenant(null);
      setState(EMPTY);
      return;
    }
    const db = sb();
    const { data: mems, error: e1 } = await db
      .from("memberships")
      .select("tenant_id, role, tenants(id, name, slug, pricing_profile, theme)")
      .eq("user_id", s.user.id)
      .order("created_at")
      .limit(1);
    if (e1) {
      setError(`Impossibile leggere il locale: ${e1.message}`);
      return;
    }
    const t = (mems?.[0]?.tenants ?? null) as unknown as {
      id: string; name: string; slug: string; pricing_profile: unknown; theme: unknown;
    } | null;
    if (!t) {
      setTenant(null);
      setPhase("no-tenant");
      return;
    }
    const [items, lines] = await Promise.all([
      db.from("tenant_items").select(TENANT_ITEM_SELECT).eq("tenant_id", t.id).order("created_at"),
      db.from("document_lines").select(DOC_LINE_SELECT).eq("tenant_id", t.id).eq("status", "da_confermare").order("created_at"),
    ]);
    if (items.error || lines.error) {
      setError(`Errore nel caricamento: ${(items.error ?? lines.error)?.message}`);
      return;
    }
    setTenant({ id: t.id, name: t.name, slug: t.slug });
    setState({
      profile: profileFromJson(t.pricing_profile),
      theme: themeFromJson(t.theme, t.name),
      wines: (items.data as unknown as TenantItemRow[]).map(rowToWine),
      pending: (lines.data as unknown as DocLineRow[]).map(rowToPending),
    });
    setPhase("ready");
  }, []);

  useEffect(() => {
    const db = sb();
    db.auth.getSession().then(({ data }) => {
      setSession(data.session);
      load(data.session);
    });
    const { data: sub } = db.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  /** Esegue una scrittura; se fallisce mostra l'errore e ricarica dal server. */
  const write = useCallback(
    async <T,>(fn: () => PromiseLike<{ error: { message: string } | null; data?: T | null }>, what: string): Promise<T | null> => {
      setPendingWrites((n) => n + 1);
      try {
        const res = await fn();
        if (res.error) throw new Error(res.error.message);
        return (res.data ?? true) as T;
      } catch (e) {
        setError(`${what}: ${(e as Error).message}`);
        const { data } = await sb().auth.getSession();
        load(data.session);
        return null;
      } finally {
        setPendingWrites((n) => n - 1);
      }
    },
    [load],
  );

  /** Salva un campo jsonb del locale con un piccolo ritardo (evita una scrittura per ogni tasto). */
  const saveTenantJson = useCallback(
    (column: "pricing_profile" | "theme", value: unknown, extra?: Record<string, unknown>) => {
      const t = tenantRef.current;
      if (!t) return;
      clearTimeout(timers.current[column]);
      timers.current[column] = setTimeout(() => {
        write(() => sb().from("tenants").update({ [column]: value, ...extra }).eq("id", t.id), "Salvataggio non riuscito");
      }, 600);
    },
    [write],
  );

  const catalogItem = useCallback(
    (w: Pick<Wine, "producer" | "region" | "name" | "vintage" | "formatMl">) =>
      write<string>(
        () =>
          sb().rpc("upsert_catalog_item", {
            p_producer: w.producer,
            p_region: w.region || null,
            p_wine: w.name,
            p_vintage: w.vintage,
            p_format_ml: w.formatMl,
          }),
        "Catalogo non aggiornato",
      ),
    [write],
  );

  const insertWine = useCallback(
    async (wine: NewWine, tenantId: string): Promise<Wine | null> => {
      const ciId = await catalogItem(wine);
      if (!ciId) return null;
      const row = await write<TenantItemRow>(
        () =>
          sb()
            .from("tenant_items")
            .upsert(
              { tenant_id: tenantId, catalog_item_id: ciId, ...winePatchToRow(wine) },
              { onConflict: "tenant_id,catalog_item_id" },
            )
            .select(TENANT_ITEM_SELECT)
            .single(),
        "Vino non salvato",
      );
      return row ? rowToWine(row) : null;
    },
    [catalogItem, write],
  );

  const store = useMemo<Store>(() => {
    const t = tenant;
    return {
      phase,
      ready: phase === "ready",
      session,
      tenant: t,
      state,
      error,
      clearError: () => setError(null),
      saving: pendingWrites > 0,

      setProfile: (patch) => {
        const profile = { ...stateRef.current.profile, ...patch };
        setState((s) => ({ ...s, profile }));
        saveTenantJson("pricing_profile", profile);
      },

      setTheme: (patch) => {
        const theme = { ...stateRef.current.theme, ...patch };
        setState((s) => ({ ...s, theme }));
        saveTenantJson("theme", theme, patch.venueName ? { name: patch.venueName } : undefined);
      },

      updateWine: (id, patch) => {
        const before = stateRef.current.wines.find((w) => w.id === id);
        if (!before || !t) return;
        const after = { ...before, ...patch };
        setState((s) => ({ ...s, wines: s.wines.map((w) => (w.id === id ? after : w)) }));
        (async () => {
          const row = winePatchToRow(patch);
          if (touchesIdentity(patch)) {
            const ciId = await catalogItem(after);
            if (!ciId) return;
            row.catalog_item_id = ciId;
          }
          if (Object.keys(row).length) await write(() => sb().from("tenant_items").update(row).eq("id", id), "Modifica non salvata");
        })();
      },

      addWine: async (wine) => {
        if (!t) return null;
        const saved = await insertWine(wine, t.id);
        if (!saved) return null;
        setState((s) => ({ ...s, wines: [...s.wines.filter((w) => w.id !== saved.id), saved] }));
        return saved.id;
      },

      importInvoice: async (xml, inv) => {
        if (!t) return { added: 0, duplicate: false };
        const db = sb();
        const hash = await sha256(xml);
        const { data: doc, error: e } = await db
          .from("documents")
          .insert({
            tenant_id: t.id,
            kind: "fattura_xml",
            sha256: hash,
            doc_number: inv.number || null,
            doc_date: inv.date || null,
            supplier: inv.supplier,
            created_by: session?.user.id,
          })
          .select("id")
          .single();
        if (e) {
          if (e.code === "23505") return { added: 0, duplicate: true };
          setError(`Fattura non salvata: ${e.message}`);
          return { added: 0, duplicate: false };
        }
        const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
        const lines = inv.lines
          .filter((l) => l.description && (l.unitPrice ?? 0) > 0)
          .map((l) => {
            // abbinamento semplice: nome del vino del locale contenuto nella descrizione
            const match = stateRef.current.wines.find((w) => w.name.length > 3 && norm(l.description).includes(norm(w.name)));
            return {
              tenant_id: t.id,
              document_id: doc.id,
              raw_text: `${l.description} — ${l.quantity ?? "?"} pz × ${l.unitPrice} €`,
              quantity: l.quantity,
              unit_price: l.unitPrice,
              proposed: {
                producer: match?.producer ?? "",
                name: match?.name ?? l.description,
                vintage: match?.vintage ?? null,
                formatMl: match?.formatMl ?? 750,
                category: match?.category ?? "Rossi",
                region: match?.region ?? "",
                cost: l.unitPrice ?? 0,
                supplier: inv.supplier,
              },
              confidence: match ? 0.7 : 0.5,
              uncertain: match ? ["vintage"] : ["producer", "name", "vintage"],
              match_tenant_item_id: match?.id ?? null,
            };
          });
        if (!lines.length) return { added: 0, duplicate: false };
        const rows = await write<DocLineRow[]>(
          () => db.from("document_lines").insert(lines).select(DOC_LINE_SELECT),
          "Righe non salvate",
        );
        if (rows) setState((s) => ({ ...s, pending: [...rows.map(rowToPending), ...s.pending] }));
        return { added: rows?.length ?? 0, duplicate: false };
      },

      confirmPending: (item, edited) => {
        if (!t) return;
        setState((s) => ({ ...s, pending: s.pending.filter((p) => p.id !== item.id) }));
        (async () => {
          const match = item.matchId ? stateRef.current.wines.find((w) => w.id === item.matchId) : undefined;
          if (match) {
            const patch = { cost: edited.cost || match.cost, supplier: edited.supplier ?? match.supplier };
            setState((s) => ({ ...s, wines: s.wines.map((w) => (w.id === match.id ? { ...w, ...patch } : w)) }));
            await write(() => sb().from("tenant_items").update(winePatchToRow(patch)).eq("id", match.id), "Costo non aggiornato");
          } else {
            const saved = await insertWine({ ...edited, byTheGlass: false, visible: true, override: null }, t.id);
            if (!saved) return;
            setState((s) => ({ ...s, wines: [...s.wines.filter((w) => w.id !== saved.id), saved] }));
          }
          await write(() => sb().from("document_lines").update({ status: "confermata" }).eq("id", item.id), "Riga non aggiornata");
        })();
      },

      discardPending: (id) => {
        setState((s) => ({ ...s, pending: s.pending.filter((p) => p.id !== id) }));
        write(() => sb().from("document_lines").update({ status: "scartata" }).eq("id", id), "Riga non aggiornata");
      },

      publishPrices: async () => {
        if (!t) return 0;
        const todo = unpublished(stateRef.current);
        for (const { w, r } of todo) {
          const ok = await write(
            () =>
              sb()
                .from("tenant_items")
                .update({ published_price: r.price, published_glass_price: w.byTheGlass ? r.glassPrice : null })
                .eq("id", w.id),
            "Prezzo non pubblicato",
          );
          if (ok === null) continue;
          await write(
            () =>
              sb().from("price_history").insert({
                tenant_id: t.id,
                tenant_item_id: w.id,
                cost: w.cost,
                suggested_price: r.suggestedPrice,
                published_price: r.price,
                overridden: r.overridden,
                trace: r.steps,
                created_by: session?.user.id,
              }),
            "Storico non salvato",
          );
          setState((s) => ({
            ...s,
            wines: s.wines.map((x) =>
              x.id === w.id ? { ...x, publishedPrice: r.price, publishedGlassPrice: w.byTheGlass ? r.glassPrice : null } : x,
            ),
          }));
        }
        return todo.length;
      },

      createTenant: async (name, slug, withSamples) => {
        const db = sb();
        const { data: id, error: e } = await db.rpc("create_tenant", { p_name: name, p_slug: slug });
        if (e) {
          setError(e.code === "23505" ? "Questo indirizzo è già in uso: scegline un altro." : `Locale non creato: ${e.message}`);
          return;
        }
        await db.from("tenants").update({ theme: { ...themeFromJson(null, name) } }).eq("id", id);
        if (withSamples) for (const w of SAMPLE_WINES) await insertWine(w, id as string);
        await load(session);
      },

      signOut: () => {
        sb().auth.signOut();
      },
      reload: () => load(session),
    };
  }, [phase, session, tenant, state, error, pendingWrites, saveTenantJson, catalogItem, insertWine, write, load]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore fuori da StoreProvider");
  return s;
}
