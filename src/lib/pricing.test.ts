import { describe, expect, it } from "vitest";
import { computePrice, DEFAULT_PROFILE, PricingProfile, roundTo, validateBands } from "./pricing";

const exact: PricingProfile = { ...DEFAULT_PROFILE, roundingStep: 0 };

describe("tabella pilota, moltiplicatore sull'intero costo", () => {
  it.each([
    [5, 17.5],
    [10, 30],
    [15, 40.5],
    [20, 50],
    [25, 57.5],
    [35, 77],
    [50, 100],
    [75, 135],
    [100, 170],
  ])("costo %s € → %s €", (cost, price) => {
    expect(computePrice(exact, { cost }).price).toBe(price);
  });

  it("correttivo: 5,01 € non scende sotto 17,50 €", () => {
    const r = computePrice(exact, { cost: 5.01 });
    expect(r.price).toBe(17.5);
    expect(r.steps.some((s) => s.label === "Minimo dalla fascia precedente")).toBe(true);
  });

  it("correttivo: da 5,84 € in su torna a valere × 3", () => {
    expect(computePrice(exact, { cost: 5.84 }).price).toBe(17.52);
  });

  it("senza correttivo il prezzo scende al bordo", () => {
    const p = { ...exact, edgeRule: "none" as const };
    expect(computePrice(p, { cost: 5.01 }).price).toBe(15.03);
  });

  it("il prezzo non scende mai al crescere del costo (correttivo attivo)", () => {
    let prev = 0;
    for (let c = 0.5; c <= 200; c = Math.round((c + 0.01) * 100) / 100) {
      const p = computePrice(exact, { cost: c }).price as number;
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
  });

  it("oltre 100 €: × 1,6, mai sotto i 170 € della fascia precedente", () => {
    expect(computePrice(exact, { cost: 100.01 }).price).toBe(170);
    expect(computePrice(exact, { cost: 120 }).price).toBe(192);
  });

  it("fascia senza moltiplicatore: nessun prezzo e avviso", () => {
    const p = { ...exact, bands: [...exact.bands.slice(0, -1), { upTo: null, multiplier: null }] };
    const r = computePrice(p, { cost: 120 });
    expect(r.price).toBeNull();
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe("IVA, arrotondamento, calice, override", () => {
  it("IVA aggiunta quando il moltiplicatore è netto", () => {
    const p = { ...exact, multiplierIncludesVat: false };
    expect(computePrice(p, { cost: 10 }).price).toBe(33);
  });

  it("arrotondamento all'euro per eccesso", () => {
    expect(computePrice(DEFAULT_PROFILE, { cost: 15.01 }).price).toBe(41);
    expect(roundTo(57.5, 1, "up")).toBe(58);
    expect(roundTo(57.5, 0.5, "up")).toBe(57.5);
  });

  it("margine calcolato sul prezzo netto IVA", () => {
    const r = computePrice(exact, { cost: 10 });
    expect(r.margin).toBe(17.27); // 30 / 1,10 − 10
  });

  it("prezzo al calice: bottiglia ÷ 5, per eccesso a 0,50 €", () => {
    const r = computePrice(DEFAULT_PROFILE, { cost: 10, byTheGlass: true });
    expect(r.price).toBe(30);
    expect(r.glassPrice).toBe(6);
  });

  it("override manuale vince e resta tracciato", () => {
    const r = computePrice(exact, { cost: 10, override: { price: 28, reason: "Promo" } });
    expect(r.price).toBe(28);
    expect(r.suggestedPrice).toBe(30);
    expect(r.overridden).toBe(true);
  });

  it("scaglioni progressivi", () => {
    const p = { ...exact, edgeRule: "marginal" as const };
    // 5×3,5 + 5×3 + 2×2,7 = 17,5 + 15 + 5,4
    expect(computePrice(p, { cost: 12 }).price).toBe(37.9);
  });

  it("valida l'ordine delle fasce", () => {
    expect(validateBands(DEFAULT_PROFILE.bands)).toEqual([]);
    expect(validateBands([{ upTo: 10, multiplier: 2 }, { upTo: 5, multiplier: 2 }]).length).toBe(1);
  });
});
