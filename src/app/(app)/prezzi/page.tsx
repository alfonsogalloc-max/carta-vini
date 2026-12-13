"use client";

import { useState } from "react";
import { PriceExplain } from "@/components/price-explain";
import { btnSecondary, Card, Field, inputCls, Loading, PageHeader, parseEuro } from "@/components/ui";
import { computePrice, type Band, type EdgeRule, type PricingProfile, type RoundingMode, validateBands } from "@/lib/pricing";
import { useStore } from "@/lib/store";

const num = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

export default function PricingPage() {
  const { state, ready, setProfile } = useStore();
  const [sim, setSim] = useState("12,40");
  if (!ready) return <Loading />;

  const p = state.profile;
  const set = (patch: Partial<PricingProfile>) => setProfile(patch);
  const setBand = (i: number, patch: Partial<Band>) => set({ bands: p.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const errors = validateBands(p.bands);
  const simN = parseEuro(sim);

  return (
    <>
      <PageHeader title="Regole di prezzo" />
      <main className="space-y-4 p-4">
        <Card className="space-y-3">
          <h2 className="font-semibold">Prova un costo</h2>
          <Field label="Costo d'acquisto (€, IVA esclusa)">
            <input className={inputCls} inputMode="decimal" value={sim} onChange={(e) => setSim(e.target.value)} />
          </Field>
          {simN > 0 && <PriceExplain result={computePrice(p, { cost: simN, byTheGlass: true })} />}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">Fasce di costo e moltiplicatori</h2>
          <p className="text-sm text-muted">Il moltiplicatore scende quando il costo sale. Lascia vuoto il limite dell&apos;ultima fascia.</p>
          <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 text-xs font-medium text-muted">
            <span>Costo fino a (€)</span>
            <span>Moltiplicatore</span>
            <span />
          </div>
          {p.bands.map((b, i) => (
            <div key={`${i}-${p.bands.length}-${b.upTo}-${b.multiplier}`} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
              <input
                className={inputCls}
                inputMode="decimal"
                placeholder={i === p.bands.length - 1 ? "oltre" : ""}
                defaultValue={num(b.upTo)}
                onBlur={(e) => setBand(i, { upTo: e.target.value.trim() ? parseEuro(e.target.value) : null })}
              />
              <input
                className={`${inputCls} ${b.multiplier === null ? "border-amber-400 bg-amber-50" : ""}`}
                inputMode="decimal"
                placeholder="da definire"
                defaultValue={num(b.multiplier)}
                onBlur={(e) => setBand(i, { multiplier: e.target.value.trim() ? parseEuro(e.target.value) : null })}
              />
              <button
                aria-label="Rimuovi fascia"
                className="rounded-lg px-2 py-2 text-muted"
                onClick={() => set({ bands: p.bands.filter((_, j) => j !== i) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            className={btnSecondary + " w-full"}
            onClick={() => {
              const last = p.bands[p.bands.length - 1];
              set({ bands: [...p.bands, { upTo: null, multiplier: last?.multiplier ?? null }] });
            }}
          >
            + Aggiungi fascia
          </button>
          {errors.map((e) => (
            <p key={e} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {e}
            </p>
          ))}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">Passaggio tra le fasce</h2>
          {(
            [
              ["floor-previous", "Mai sotto la fascia precedente", "Moltiplicatore su tutto il costo; il prezzo non scende mai quando si cambia fascia."],
              ["none", "Moltiplicatore secco", "Applica la tabella alla lettera: ai bordi il prezzo può scendere."],
              ["marginal", "Scaglioni progressivi", "Ogni moltiplicatore vale solo per la sua parte di costo, come gli scaglioni fiscali."],
            ] as [EdgeRule, string, string][]
          ).map(([v, l, h]) => (
            <label key={v} className="flex gap-3 rounded-xl border border-line p-3 has-[:checked]:border-wine has-[:checked]:bg-wine-soft">
              <input type="radio" name="edge" className="mt-1 accent-wine" checked={p.edgeRule === v} onChange={() => set({ edgeRule: v })} />
              <span>
                <span className="block font-medium">{l}</span>
                <span className="block text-sm text-muted">{h}</span>
              </span>
            </label>
          ))}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">IVA e arrotondamento</h2>
          <label className="flex items-center justify-between gap-3">
            <span>Il moltiplicatore dà già il prezzo IVA inclusa</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-wine"
              checked={p.multiplierIncludesVat}
              onChange={(e) => set({ multiplierIncludesVat: e.target.checked })}
            />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <Field label="IVA (%)">
              <input
                className={inputCls}
                inputMode="decimal"
                defaultValue={num(p.vatRate * 100)}
                onBlur={(e) => set({ vatRate: (parseEuro(e.target.value) || 0) / 100 })}
              />
            </Field>
            <Field label="Arrotonda a">
              <select className={inputCls} value={p.roundingStep} onChange={(e) => set({ roundingStep: Number(e.target.value) })}>
                <option value={0}>nessuno</option>
                <option value={0.5}>0,50 €</option>
                <option value={1}>1 €</option>
                <option value={5}>5 €</option>
              </select>
            </Field>
            <Field label="Verso">
              <select className={inputCls} value={p.roundingMode} onChange={(e) => set({ roundingMode: e.target.value as RoundingMode })}>
                <option value="up">su</option>
                <option value="nearest">vicino</option>
                <option value="down">giù</option>
              </select>
            </Field>
          </div>
          <p className="text-xs text-muted">Somministrazione al tavolo: IVA 10%. Asporto: aliquota da confermare con il commercialista.</p>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">Calice</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calici per bottiglia">
              <input
                className={inputCls}
                inputMode="numeric"
                defaultValue={p.glassesPerBottle}
                onBlur={(e) => set({ glassesPerBottle: parseInt(e.target.value, 10) || 5 })}
              />
            </Field>
            <Field label="Coefficiente" hint="1 = semplice divisione">
              <input
                className={inputCls}
                inputMode="decimal"
                defaultValue={num(p.glassCoefficient)}
                onBlur={(e) => set({ glassCoefficient: parseEuro(e.target.value) || 1 })}
              />
            </Field>
          </div>
        </Card>

        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          Da confermare: moltiplicatore oltre 100 €, IVA inclusa o no nel moltiplicatore, arrotondamento e calice. I valori
          attuali sono ipotesi modificabili.
        </p>

        <p className="text-center text-xs text-muted">
          Le modifiche si salvano da sole. I nuovi prezzi vanno in carta quando premi &quot;Pubblica prezzi&quot; nella Home.
        </p>
      </main>
    </>
  );
}
