// Dati di ESEMPIO: produttori, etichette e costi sono inventati per provare l'interfaccia.
import { DEFAULT_PROFILE } from "./pricing";
import type { AppState, Wine } from "./types";

const w = (p: Partial<Wine> & Pick<Wine, "id" | "producer" | "name" | "category" | "cost">): Wine => ({
  vintage: null,
  formatMl: 750,
  region: "",
  byTheGlass: false,
  visible: true,
  override: null,
  ...p,
});

export const SAMPLE_WINES: Wine[] = [
  w({ id: "w1", producer: "Cantina dei Colli", name: "Spumante Brut", category: "Bollicine", region: "Veneto", cost: 7.8, byTheGlass: true }),
  w({ id: "w2", producer: "Maison Exemple", name: "Champagne Brut Réserve", category: "Bollicine", region: "Champagne", cost: 32 }),
  w({ id: "w3", producer: "Tenuta Aurora", name: "Vermentino", vintage: 2024, category: "Bianchi", region: "Toscana", cost: 5.01, byTheGlass: true }),
  w({ id: "w4", producer: "Podere Le Querce", name: "Fiano", vintage: 2023, category: "Bianchi", region: "Campania", cost: 9.5 }),
  w({ id: "w5", producer: "Masseria Sole", name: "Rosato", vintage: 2024, category: "Rosati", region: "Puglia", cost: 6.2, byTheGlass: true }),
  w({ id: "w6", producer: "Fattoria Belvedere", name: "Chianti Classico", vintage: 2021, category: "Rossi", region: "Toscana", cost: 12.4, byTheGlass: true }),
  w({ id: "w7", producer: "Fattoria Belvedere", name: "Chianti Classico Riserva", vintage: 2019, category: "Rossi", region: "Toscana", cost: 22 }),
  w({ id: "w8", producer: "Cantina Monte Alto", name: "Barolo", vintage: 2018, category: "Rossi", region: "Piemonte", cost: 38 }),
  w({ id: "w9", producer: "Cantina Monte Alto", name: "Barolo", vintage: 2016, category: "Rossi", region: "Piemonte", cost: 45 }),
  w({ id: "w10", producer: "Cantina Monte Alto", name: "Barolo", vintage: 2018, formatMl: 1500, category: "Rossi", region: "Piemonte", cost: 85 }),
  w({ id: "w11", producer: "Tenuta Grande", name: "Brunello di Montalcino", vintage: 2017, category: "Rossi", region: "Toscana", cost: 120 }),
  w({ id: "w12", producer: "Cantine del Sud", name: "Passito", vintage: 2020, formatMl: 375, category: "Dolci e passiti", region: "Sicilia", cost: 14 }),
];

export const INITIAL_STATE: AppState = {
  profile: DEFAULT_PROFILE,
  wines: SAMPLE_WINES,
  theme: {
    venueName: "Il tuo locale",
    subtitle: "Carta dei vini",
    accent: "#7a1f2b",
    font: "serif",
    showGlass: true,
  },
  pending: [
    {
      id: "p1",
      source: "foto",
      document: "Foto del 13/12, 18:20",
      rawText: "Etichetta: TENUTA ESEMPIO · NERO D'AVOLA · SICILIA DOC · 2022 · 750 ml",
      proposed: { producer: "Tenuta Esempio", name: "Nero d'Avola", vintage: 2022, formatMl: 750, category: "Rossi", region: "Sicilia", cost: 0 },
      confidence: 0.86,
      uncertain: ["vintage", "cost"],
    },
    {
      id: "p2",
      source: "fattura_xml",
      document: "Fattura n. 418 del 10/12 · Distribuzione Vini Esempio srl",
      rawText: "VERMENT. TOSCANA IGT 24 AURORA CT6 0,75 — 12 pz × 5,10 €",
      proposed: { producer: "Tenuta Aurora", name: "Vermentino", vintage: 2024, formatMl: 750, category: "Bianchi", region: "Toscana", cost: 5.1, supplier: "Distribuzione Vini Esempio srl" },
      confidence: 0.94,
      uncertain: [],
      matchId: "w3",
    },
    {
      id: "p3",
      source: "fattura_xml",
      document: "Fattura n. 418 del 10/12 · Distribuzione Vini Esempio srl",
      rawText: "LANGHE NEBBIOLO 22 MONTE ALTO 0,75 — 6 pz × 14,80 €",
      proposed: { producer: "Cantina Monte Alto", name: "Langhe Nebbiolo", vintage: 2022, formatMl: 750, category: "Rossi", region: "Piemonte", cost: 14.8, supplier: "Distribuzione Vini Esempio srl" },
      confidence: 0.9,
      uncertain: ["name"],
    },
  ],
};
