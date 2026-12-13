// Documenti in arrivo (fatture XML, estrazioni AI) trasformati in righe "Da confermare".
import type { Invoice } from "./fattura-xml";
import type { Extraction, ExtractKind } from "./extraction";
import type { PendingItem, Wine } from "./types";

export type IncomingLine = {
  rawText: string;
  quantity: number | null;
  unitPrice: number | null;
  proposed: PendingItem["proposed"];
  confidence: number;
  uncertain: string[];
};

export type IncomingDocument = {
  kind: "fattura_xml" | ExtractKind;
  hash: string;
  number: string | null;
  date: string | null;
  supplier: string | null;
  lines: IncomingLine[];
};

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Vino del locale che corrisponde alla riga: stesso produttore, vino, annata e formato. */
export function findMatch(wines: Wine[], p: PendingItem["proposed"]): Wine | undefined {
  const name = norm(p.name);
  if (name.length < 3) return undefined;
  const candidates = wines.filter(
    (w) =>
      (norm(w.name) === name || name.includes(norm(w.name))) &&
      (!p.producer || norm(w.producer) === norm(p.producer)) &&
      (p.vintage === null || w.vintage === p.vintage) &&
      w.formatMl === p.formatMl,
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function fromInvoice(inv: Invoice, hash: string): IncomingDocument {
  return {
    kind: "fattura_xml",
    hash,
    number: inv.number || null,
    date: inv.date || null,
    supplier: inv.supplier,
    lines: inv.lines
      .filter((l) => l.description && (l.unitPrice ?? 0) > 0)
      .map((l) => ({
        rawText: `${l.description} — ${l.quantity ?? "?"} pz × ${l.unitPrice} €`,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        proposed: {
          producer: "",
          name: l.description,
          vintage: null,
          formatMl: 750,
          category: "Rossi",
          region: "",
          cost: l.unitPrice ?? 0,
          supplier: inv.supplier,
        },
        confidence: 0.5,
        uncertain: ["producer", "name", "vintage", "category"],
      })),
  };
}

export function fromExtraction(kind: ExtractKind, ex: Extraction, hash: string): IncomingDocument {
  return {
    kind,
    hash,
    number: ex.doc_number,
    date: ex.doc_date,
    supplier: ex.supplier,
    lines: ex.items.map((i) => {
      const uncertain = new Set<string>(i.uncertain_fields);
      if (!i.producer) uncertain.add("producer");
      if (!i.wine) uncertain.add("name");
      if (!i.unit_price) uncertain.add("cost");
      return {
        rawText: i.raw_text + (i.quantity ? ` — ${i.quantity} pz` : "") + (i.unit_price ? ` × ${i.unit_price} €` : ""),
        quantity: i.quantity,
        unitPrice: i.unit_price,
        proposed: {
          producer: i.producer ?? "",
          name: i.wine ?? "",
          vintage: i.vintage,
          formatMl: [375, 750, 1500, 3000].includes(i.format_ml ?? 0) ? (i.format_ml as number) : 750,
          category: i.category ?? "Rossi",
          region: i.region ?? "",
          cost: i.unit_price ?? 0,
          supplier: ex.supplier ?? undefined,
        },
        confidence: Math.max(0, Math.min(1, i.confidence)),
        uncertain: [...uncertain],
      };
    }),
  };
}
