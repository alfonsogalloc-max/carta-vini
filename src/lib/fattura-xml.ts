// Lettura deterministica di una fattura elettronica FatturaPA (XML), senza AI.
// Estrae fornitore, numero, data e righe (descrizione, quantità, prezzo unitario).

export type InvoiceLine = { description: string; quantity: number | null; unitPrice: number | null };
export type Invoice = { supplier: string; number: string; date: string; lines: InvoiceLine[] };

const byName = (root: Element | Document, name: string) =>
  Array.from(root.getElementsByTagName("*")).filter((e) => e.localName === name);

const text = (root: Element | Document, name: string) => byName(root, name)[0]?.textContent?.trim() ?? "";

export function parseFatturaPA(xml: string): Invoice {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Il file non è un XML valido.");
  const body = byName(doc, "FatturaElettronicaBody")[0];
  if (!body) throw new Error("Non sembra una fattura elettronica FatturaPA.");

  const cedente = byName(doc, "CedentePrestatore")[0];
  const supplier =
    (cedente && (text(cedente, "Denominazione") || `${text(cedente, "Nome")} ${text(cedente, "Cognome")}`.trim())) || "Fornitore sconosciuto";

  const num = (s: string) => {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  };

  const lines = byName(body, "DettaglioLinee").map((l) => ({
    description: text(l, "Descrizione"),
    quantity: num(text(l, "Quantita")),
    unitPrice: num(text(l, "PrezzoUnitario")),
  }));

  return { supplier, number: text(body, "Numero"), date: text(body, "Data"), lines };
}
