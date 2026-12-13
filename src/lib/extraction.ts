// Contratto tra la schermata Aggiungi e l'endpoint /api/estrai.
import type { Category, PendingSource } from "./types";

export type ExtractKind = Extract<PendingSource, "foto" | "parete" | "fattura_pdf" | "ddt">;

export const UNCERTAIN_FIELDS = ["producer", "name", "vintage", "formatMl", "category", "region", "cost"] as const;

export type ExtractedItem = {
  producer: string | null;
  wine: string | null;
  vintage: number | null;
  format_ml: number | null;
  category: Category | null;
  region: string | null;
  quantity: number | null;
  unit_price: number | null;
  raw_text: string;
  confidence: number;
  uncertain_fields: (typeof UNCERTAIN_FIELDS)[number][];
};

export type Extraction = {
  supplier: string | null;
  doc_number: string | null;
  doc_date: string | null;
  items: ExtractedItem[];
};

const nullable = (type: string) => ({ type: [type, "null"] });

/** Schema JSON per l'output strutturato del modello. */
export const EXTRACTION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["supplier", "doc_number", "doc_date", "items"],
  properties: {
    supplier: nullable("string"),
    doc_number: nullable("string"),
    doc_date: { type: ["string", "null"], description: "Data del documento in formato AAAA-MM-GG" },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "producer", "wine", "vintage", "format_ml", "category", "region",
          "quantity", "unit_price", "raw_text", "confidence", "uncertain_fields",
        ],
        properties: {
          producer: nullable("string"),
          wine: { type: ["string", "null"], description: "Nome del vino o dell'etichetta, senza produttore né annata" },
          vintage: nullable("integer"),
          format_ml: { type: ["integer", "null"], description: "375, 750, 1500 o 3000" },
          category: {
            anyOf: [{ type: "string", enum: ["Bollicine", "Bianchi", "Rosati", "Rossi", "Dolci e passiti"] }, { type: "null" }],
          },
          region: nullable("string"),
          quantity: nullable("number"),
          unit_price: {
            type: ["number", "null"],
            description: "Prezzo unitario per bottiglia in euro, IVA esclusa, al netto degli sconti di riga",
          },
          raw_text: { type: "string", description: "Il testo letto per questa riga, così come appare" },
          confidence: { type: "number", description: "Da 0 a 1" },
          uncertain_fields: { type: "array", items: { type: "string", enum: [...UNCERTAIN_FIELDS] } },
        },
      },
    },
  },
} as const;

const COMMON = `Rispondi solo con i dati richiesti dallo schema. Non inventare: se un dato non è leggibile o non c'è, usa null e mettilo in uncertain_fields.
La categoria si deduce dal tipo di vino (spumante e Champagne = Bollicine; passito, vendemmia tardiva, Marsala, Porto = Dolci e passiti).
"wine" è il nome del vino o della denominazione, senza il produttore e senza l'annata. Se non c'è annata (es. spumanti senza annata) vintage è null.
"confidence" esprime quanto sei sicuro dell'insieme della riga, da 0 a 1.`;

export const PROMPTS: Record<ExtractKind, string> = {
  foto: `Questa è la foto dell'etichetta di una bottiglia di vino. Estrai un solo elemento in items con produttore, vino, annata, formato, categoria e regione. Prezzo e quantità sono null. supplier, doc_number e doc_date sono null.\n${COMMON}`,
  parete: `Questa è la foto di uno scaffale o di una parete di vini. Elenca in items ogni bottiglia diversa di cui riesci a leggere almeno produttore o nome del vino; se la stessa etichetta compare più volte, indicala una volta con la quantità contata. Prezzi null. supplier, doc_number e doc_date sono null.\n${COMMON}`,
  fattura_pdf: `Questa è una fattura di acquisto di un ristorante. Estrai fornitore, numero e data della fattura, e in items solo le righe che sono vini o bevande alcoliche in bottiglia (escludi trasporto, cauzioni, imballi, sconti generali). unit_price è il prezzo per singola bottiglia IVA esclusa, al netto degli sconti di riga; se la riga è per cartone, dividi per le bottiglie del cartone e segnalo in uncertain_fields con "cost".\n${COMMON}`,
  ddt: `Questo è un documento di trasporto (DDT) di vini. Estrai fornitore, numero e data del DDT, e in items le righe di vino con quantità in bottiglie. Se non ci sono prezzi, unit_price è null.\n${COMMON}`,
};

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // limite del corpo richiesta su Vercel ~4,5 MB
