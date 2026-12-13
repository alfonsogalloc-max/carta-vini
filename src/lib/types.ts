import type { Override, PricingProfile } from "./pricing";

export const CATEGORIES = ["Bollicine", "Bianchi", "Rosati", "Rossi", "Dolci e passiti"] as const;
export type Category = (typeof CATEGORIES)[number];

export const FORMATS: { ml: number; label: string }[] = [
  { ml: 375, label: "0,375 l" },
  { ml: 750, label: "0,75 l" },
  { ml: 1500, label: "Magnum 1,5 l" },
  { ml: 3000, label: "Jeroboam 3 l" },
];

export const formatLabel = (ml: number) => FORMATS.find((f) => f.ml === ml)?.label ?? `${ml / 1000} l`;

export type Wine = {
  id: string;
  producer: string;
  name: string;
  /** null = senza annata (NV) */
  vintage: number | null;
  formatMl: number;
  category: Category;
  region: string;
  /** Costo netto d'acquisto IVA esclusa */
  cost: number;
  supplier?: string;
  byTheGlass: boolean;
  visible: boolean;
  override: Override | null;
  /** Prezzo pubblicato nella carta (approvato), null se mai pubblicato */
  publishedPrice?: number | null;
  publishedGlassPrice?: number | null;
  catalogItemId?: string;
};

export type PendingSource = "foto" | "parete" | "fattura_xml" | "fattura_pdf" | "ddt";

export const SOURCE_LABEL: Record<PendingSource, string> = {
  foto: "Foto bottiglia",
  parete: "Foto parete",
  fattura_xml: "Fattura elettronica XML",
  fattura_pdf: "Fattura PDF",
  ddt: "DDT",
};

export type PendingItem = {
  id: string;
  source: PendingSource;
  document: string;
  rawText: string;
  proposed: Omit<Wine, "id" | "byTheGlass" | "visible" | "override">;
  /** 0–1 */
  confidence: number;
  uncertain: (keyof Wine)[];
  /** id del vino già in carta se l'AI ha trovato una corrispondenza */
  matchId?: string;
};

export type ListTheme = {
  venueName: string;
  subtitle: string;
  accent: string;
  font: "serif" | "sans";
  showGlass: boolean;
};

export type Tenant = { id: string; name: string; slug: string };

export type AppState = {
  profile: PricingProfile;
  wines: Wine[];
  pending: PendingItem[];
  theme: ListTheme;
};
