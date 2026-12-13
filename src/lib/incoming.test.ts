import { describe, expect, it } from "vitest";
import { findMatch, fromExtraction } from "./incoming";
import { SAMPLE_WINES } from "./sample-data";

describe("righe estratte dall'AI", () => {
  const ex = {
    supplier: "Distribuzione Esempio srl",
    doc_number: "418",
    doc_date: "2026-12-10",
    items: [
      {
        producer: "Fattoria Belvedere", wine: "Chianti Classico", vintage: 2021, format_ml: 750, category: "Rossi" as const,
        region: "Toscana", quantity: 6, unit_price: 12.9, raw_text: "CHIANTI CL. 21 BELVEDERE", confidence: 0.92, uncertain_fields: [],
      },
      {
        producer: null, wine: "Nebbiolo", vintage: null, format_ml: 720, category: null,
        region: null, quantity: null, unit_price: null, raw_text: "nebbiolo ?", confidence: 1.4, uncertain_fields: ["vintage" as const],
      },
    ],
  };
  const doc = fromExtraction("fattura_pdf", ex, "abc");

  it("riporta testata e righe", () => {
    expect(doc).toMatchObject({ kind: "fattura_pdf", number: "418", date: "2026-12-10", supplier: "Distribuzione Esempio srl" });
    expect(doc.lines[0].proposed).toMatchObject({ producer: "Fattoria Belvedere", name: "Chianti Classico", cost: 12.9 });
  });

  it("segna come incerti i campi mancanti e normalizza formato e affidabilità", () => {
    const l = doc.lines[1];
    expect(l.uncertain).toEqual(expect.arrayContaining(["vintage", "producer", "cost"]));
    expect(l.proposed.formatMl).toBe(750);
    expect(l.confidence).toBe(1);
  });

  it("abbina la riga al vino già in carta solo se produttore, annata e formato coincidono", () => {
    expect(findMatch(SAMPLE_WINES, doc.lines[0].proposed)?.id).toBe("w6");
    expect(findMatch(SAMPLE_WINES, { ...doc.lines[0].proposed, vintage: 2019 })).toBeUndefined();
    expect(findMatch(SAMPLE_WINES, { ...doc.lines[0].proposed, formatMl: 1500 })).toBeUndefined();
  });
});
