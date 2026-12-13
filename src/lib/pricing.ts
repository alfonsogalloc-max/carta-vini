// Motore di pricing: funzione pura, senza dipendenze da database o UI.
// Ogni passaggio viene registrato in `steps` per la spiegazione "Perché?".

export type Band = {
  /** Limite superiore della fascia di costo (IVA esclusa, €). null = nessun limite. */
  upTo: number | null;
  /** Moltiplicatore della fascia. null = non ancora definito. */
  multiplier: number | null;
};

/**
 * Come trattare il passaggio da una fascia alla successiva.
 * - floor-previous: moltiplicatore sull'intero costo, ma il prezzo non scende mai
 *   sotto il prezzo massimo della fascia precedente (regola confermata per il pilota).
 * - none: moltiplicatore sull'intero costo, senza correttivo (il prezzo può scendere ai bordi).
 * - marginal: scaglioni progressivi, ogni moltiplicatore vale solo per la sua parte di costo.
 */
export type EdgeRule = "floor-previous" | "none" | "marginal";

export type RoundingMode = "up" | "nearest" | "down";

export type PricingProfile = {
  bands: Band[];
  edgeRule: EdgeRule;
  /** true: costo × moltiplicatore è già il prezzo in carta IVA inclusa. */
  multiplierIncludesVat: boolean;
  /** Aliquota IVA di vendita (somministrazione al tavolo: 0.10). */
  vatRate: number;
  /** Passo di arrotondamento in euro (0 = nessun arrotondamento). */
  roundingStep: number;
  roundingMode: RoundingMode;
  /** Calici per bottiglia da 0,75 l. */
  glassesPerBottle: number;
  /** Coefficiente sul prezzo al calice (1 = semplice divisione). */
  glassCoefficient: number;
  glassRoundingStep: number;
};

export type Override = { price: number; reason: string };

export type PriceInput = {
  /** Costo netto unitario d'acquisto, IVA esclusa (€). */
  cost: number;
  override?: Override | null;
  /** Se false non si calcola il prezzo al calice. */
  byTheGlass?: boolean;
};

export type PriceStep = { label: string; value: number | null; detail: string };

export type PriceResult = {
  /** Prezzo in carta IVA inclusa (bottiglia). null se manca una regola. */
  price: number | null;
  /** Prezzo calcolato prima dell'eventuale override. */
  suggestedPrice: number | null;
  glassPrice: number | null;
  /** Margine in euro sul prezzo netto IVA. */
  margin: number | null;
  /** Ricarico effettivo: prezzo netto / costo. */
  effectiveMultiplier: number | null;
  bandIndex: number;
  overridden: boolean;
  steps: PriceStep[];
  warnings: string[];
};

export const eur = (n: number) =>
  n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

const fmt = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 2 });

/** Arrotonda a 2 decimali evitando errori di virgola mobile. */
export const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function roundTo(value: number, step: number, mode: RoundingMode): number {
  if (!step || step <= 0) return cents(value);
  const q = value / step;
  // tolleranza per errori di virgola mobile (es. 57.50000001)
  const r =
    mode === "up"
      ? Math.ceil(q - 1e-9)
      : mode === "down"
        ? Math.floor(q + 1e-9)
        : Math.round(q);
  return cents(r * step);
}

export function findBand(bands: Band[], cost: number): number {
  const i = bands.findIndex((b) => b.upTo === null || cost <= b.upTo + 1e-9);
  return i === -1 ? bands.length - 1 : i;
}

function bandLabel(bands: Band[], i: number): string {
  const lower = i === 0 ? null : bands[i - 1].upTo;
  const upper = bands[i].upTo;
  if (lower === null && upper !== null) return `fino a ${eur(upper)}`;
  if (upper === null) return `oltre ${eur(lower ?? 0)}`;
  return `da ${eur((lower ?? 0) + 0.01)} a ${eur(upper)}`;
}

export function describeBand(bands: Band[], i: number) {
  return bandLabel(bands, i);
}

export function validateBands(bands: Band[]): string[] {
  const errors: string[] = [];
  bands.forEach((b, i) => {
    if (i < bands.length - 1 && b.upTo === null)
      errors.push(`La fascia ${i + 1} non ha un limite superiore ma non è l'ultima.`);
    if (i > 0 && b.upTo !== null && bands[i - 1].upTo !== null && b.upTo <= (bands[i - 1].upTo as number))
      errors.push(`I limiti delle fasce ${i} e ${i + 1} non sono in ordine crescente.`);
    if (b.multiplier !== null && b.multiplier <= 0)
      errors.push(`Il moltiplicatore della fascia ${i + 1} deve essere maggiore di zero.`);
  });
  return errors;
}

/** Prezzo base (prima di IVA e arrotondamento) secondo la regola dei bordi. */
function basePrice(
  profile: PricingProfile,
  cost: number,
  bandIndex: number,
  steps: PriceStep[],
  warnings: string[],
): number | null {
  const { bands } = profile;
  const band = bands[bandIndex];

  if (profile.edgeRule === "marginal") {
    let total = 0;
    let lower = 0;
    for (let i = 0; i <= bandIndex; i++) {
      const b = bands[i];
      if (b.multiplier === null) {
        warnings.push(`La fascia ${bandLabel(bands, i)} non ha un moltiplicatore.`);
        return null;
      }
      const upper = b.upTo === null || i === bandIndex ? cost : b.upTo;
      const portion = Math.max(0, upper - lower);
      total += portion * b.multiplier;
      steps.push({
        label: `Scaglione ${bandLabel(bands, i)}`,
        value: cents(portion * b.multiplier),
        detail: `${eur(portion)} × ${fmt(b.multiplier)}`,
      });
      lower = b.upTo ?? lower;
    }
    return cents(total);
  }

  if (band.multiplier === null) {
    warnings.push(
      `Il costo cade nella fascia ${bandLabel(bands, bandIndex)}, che non ha ancora un moltiplicatore.`,
    );
    return null;
  }

  const raw = cents(cost * band.multiplier);
  steps.push({
    label: `Fascia ${bandLabel(bands, bandIndex)}`,
    value: raw,
    detail: `${eur(cost)} × ${fmt(band.multiplier)}`,
  });

  if (profile.edgeRule === "floor-previous" && bandIndex > 0) {
    // prezzo massimo raggiunto da una qualsiasi fascia precedente
    let floor = 0;
    for (let i = 0; i < bandIndex; i++) {
      const b = bands[i];
      if (b.upTo !== null && b.multiplier !== null) floor = Math.max(floor, b.upTo * b.multiplier);
    }
    floor = cents(floor);
    if (floor > raw) {
      steps.push({
        label: "Minimo dalla fascia precedente",
        value: floor,
        detail: `Il prezzo non scende sotto ${eur(floor)}, il massimo della fascia precedente`,
      });
      return floor;
    }
  }
  return raw;
}

export function computePrice(profile: PricingProfile, input: PriceInput): PriceResult {
  const steps: PriceStep[] = [];
  const warnings: string[] = [];
  const cost = cents(input.cost);
  const vat = profile.vatRate;
  const bandIndex = findBand(profile.bands, cost);

  steps.push({ label: "Costo d'acquisto", value: cost, detail: "IVA esclusa, dalla fattura o inserito a mano" });

  let suggested: number | null = null;
  if (!(cost > 0)) {
    warnings.push("Manca il costo d'acquisto.");
  } else {
    const base = basePrice(profile, cost, bandIndex, steps, warnings);
    if (base !== null) {
      let gross: number;
      if (profile.multiplierIncludesVat) {
        gross = base;
        steps.push({
          label: "IVA",
          value: null,
          detail: `Già inclusa: il moltiplicatore dà il prezzo in carta (IVA ${fmt(vat * 100)}%)`,
        });
      } else {
        gross = cents(base * (1 + vat));
        steps.push({ label: `IVA ${fmt(vat * 100)}%`, value: gross, detail: `${eur(base)} + ${fmt(vat * 100)}%` });
      }
      suggested = roundTo(gross, profile.roundingStep, profile.roundingMode);
      if (suggested !== gross) {
        const modeTxt =
          profile.roundingMode === "up" ? "per eccesso" : profile.roundingMode === "down" ? "per difetto" : "al più vicino";
        steps.push({
          label: "Arrotondamento",
          value: suggested,
          detail: `A ${eur(profile.roundingStep)}, ${modeTxt}`,
        });
      }
    }
  }

  let price = suggested;
  const overridden = !!input.override;
  if (input.override) {
    price = cents(input.override.price);
    steps.push({
      label: "Prezzo manuale",
      value: price,
      detail: input.override.reason ? `Override: ${input.override.reason}` : "Override senza motivo indicato",
    });
  }

  let margin: number | null = null;
  let effectiveMultiplier: number | null = null;
  if (price !== null && cost > 0) {
    const net = price / (1 + vat);
    margin = cents(net - cost);
    effectiveMultiplier = Math.round((price / cost) * 100) / 100;
    if (margin < 0) warnings.push("Il prezzo è sotto il costo: margine negativo.");
  }

  let glassPrice: number | null = null;
  if (input.byTheGlass && price !== null && profile.glassesPerBottle > 0) {
    glassPrice = roundTo(
      (price / profile.glassesPerBottle) * profile.glassCoefficient,
      profile.glassRoundingStep,
      "up",
    );
    steps.push({
      label: "Calice",
      value: glassPrice,
      detail: `${eur(price)} ÷ ${profile.glassesPerBottle} calici × ${fmt(profile.glassCoefficient)}, arrotondato per eccesso`,
    });
  }

  return {
    price,
    suggestedPrice: suggested,
    glassPrice,
    margin,
    effectiveMultiplier,
    bandIndex,
    overridden,
    steps,
    warnings,
  };
}

/** Tabella fornita da Alfonso per il pilota (12/12/2026; oltre 100 € × 1,6 dal 13/12/2026). */
export const PILOT_BANDS: Band[] = [
  { upTo: 5, multiplier: 3.5 },
  { upTo: 10, multiplier: 3 },
  { upTo: 15, multiplier: 2.7 },
  { upTo: 20, multiplier: 2.5 },
  { upTo: 25, multiplier: 2.3 },
  { upTo: 35, multiplier: 2.2 },
  { upTo: 50, multiplier: 2 },
  { upTo: 75, multiplier: 1.8 },
  { upTo: 100, multiplier: 1.7 },
  { upTo: null, multiplier: 1.6 },
];

export const DEFAULT_PROFILE: PricingProfile = {
  bands: PILOT_BANDS,
  edgeRule: "floor-previous",
  multiplierIncludesVat: true, // ipotesi da confermare con Alfonso
  vatRate: 0.1,
  roundingStep: 1, // ipotesi da confermare
  roundingMode: "up",
  glassesPerBottle: 5, // ipotesi da confermare
  glassCoefficient: 1,
  glassRoundingStep: 0.5,
};
