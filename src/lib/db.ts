// Traduzione tra righe del database e oggetti dell'interfaccia.
import { DEFAULT_PROFILE, type PricingProfile } from "./pricing";
import type { Category, ListTheme, PendingItem, PendingSource, Wine } from "./types";

export const DEFAULT_THEME: ListTheme = {
  venueName: "Il tuo locale",
  subtitle: "Carta dei vini",
  accent: "#7a1f2b",
  font: "serif",
  showGlass: true,
};

export type TenantItemRow = {
  id: string;
  category: string;
  region: string | null;
  cost: number | string;
  supplier: string | null;
  by_the_glass: boolean;
  visible: boolean;
  override_price: number | string | null;
  override_reason: string | null;
  published_price: number | string | null;
  published_glass_price: number | string | null;
  catalog_item_id: string;
  catalog_items: {
    vintage: number | null;
    format_ml: number;
    wines: { name: string; producers: { name: string; region: string | null } | null } | null;
  } | null;
};

export const TENANT_ITEM_SELECT =
  "id, category, region, cost, supplier, by_the_glass, visible, override_price, override_reason, published_price, published_glass_price, catalog_item_id, catalog_items(vintage, format_ml, wines(name, producers(name, region)))";

const n = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

export function rowToWine(r: TenantItemRow): Wine {
  const ci = r.catalog_items;
  return {
    id: r.id,
    catalogItemId: r.catalog_item_id,
    producer: ci?.wines?.producers?.name ?? "",
    name: ci?.wines?.name ?? "",
    vintage: ci?.vintage ?? null,
    formatMl: ci?.format_ml ?? 750,
    category: r.category as Category,
    region: r.region ?? ci?.wines?.producers?.region ?? "",
    cost: Number(r.cost),
    supplier: r.supplier ?? undefined,
    byTheGlass: r.by_the_glass,
    visible: r.visible,
    override: r.override_price !== null ? { price: Number(r.override_price), reason: r.override_reason ?? "" } : null,
    publishedPrice: n(r.published_price),
    publishedGlassPrice: n(r.published_glass_price),
  };
}

/** Campi di tenant_items modificabili direttamente da un patch dell'interfaccia. */
export function winePatchToRow(p: Partial<Wine>) {
  const row: Record<string, unknown> = {};
  if (p.category !== undefined) row.category = p.category;
  if (p.region !== undefined) row.region = p.region || null;
  if (p.cost !== undefined) row.cost = p.cost;
  if (p.supplier !== undefined) row.supplier = p.supplier || null;
  if (p.byTheGlass !== undefined) row.by_the_glass = p.byTheGlass;
  if (p.visible !== undefined) row.visible = p.visible;
  if (p.override !== undefined) {
    row.override_price = p.override?.price ?? null;
    row.override_reason = p.override?.reason ?? null;
  }
  if (p.publishedPrice !== undefined) row.published_price = p.publishedPrice;
  if (p.publishedGlassPrice !== undefined) row.published_glass_price = p.publishedGlassPrice;
  return row;
}

/** Il patch cambia l'identità del vino nel catalogo (produttore, etichetta, annata, formato)? */
export const touchesIdentity = (p: Partial<Wine>) =>
  p.producer !== undefined || p.name !== undefined || p.vintage !== undefined || p.formatMl !== undefined;

export function profileFromJson(j: unknown): PricingProfile {
  if (!j || typeof j !== "object" || !("bands" in (j as object))) return DEFAULT_PROFILE;
  return { ...DEFAULT_PROFILE, ...(j as Partial<PricingProfile>) };
}

export function themeFromJson(j: unknown, venueName: string): ListTheme {
  const t = (j && typeof j === "object" ? j : {}) as Partial<ListTheme>;
  return { ...DEFAULT_THEME, venueName, ...t };
}

export type DocLineRow = {
  id: string;
  raw_text: string;
  proposed: PendingItem["proposed"];
  confidence: number | string | null;
  uncertain: string[];
  match_tenant_item_id: string | null;
  documents: { kind: string; doc_number: string | null; doc_date: string | null; supplier: string | null } | null;
};

export const DOC_LINE_SELECT =
  "id, raw_text, proposed, confidence, uncertain, match_tenant_item_id, documents(kind, doc_number, doc_date, supplier)";

export function rowToPending(r: DocLineRow): PendingItem {
  const d = r.documents;
  const doc =
    d?.doc_number || d?.doc_date
      ? `Documento n. ${d?.doc_number ?? "?"} del ${d?.doc_date ?? "?"}${d?.supplier ? ` · ${d.supplier}` : ""}`
      : "Documento caricato";
  return {
    id: r.id,
    source: (d?.kind ?? "fattura_xml") as PendingSource,
    document: doc,
    rawText: r.raw_text,
    proposed: r.proposed,
    confidence: Number(r.confidence ?? 0.5),
    uncertain: (r.uncertain ?? []) as PendingItem["uncertain"],
    matchId: r.match_tenant_item_id ?? undefined,
  };
}

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export async function sha256Bytes(buf: ArrayBuffer): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(h))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
