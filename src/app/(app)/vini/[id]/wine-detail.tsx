"use client";

import Link from "next/link";
import { use, useState } from "react";
import { PriceExplain } from "@/components/price-explain";
import { btnSecondary, Card, Field, inputCls, Loading, PageHeader, parseEuro, Tag } from "@/components/ui";
import { WineForm } from "@/components/wine-form";
import { computePrice, describeBand, eur } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { formatLabel } from "@/lib/types";

export function WineDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { state, ready, updateWine } = useStore();
  const [why, setWhy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [ovPrice, setOvPrice] = useState("");
  const [ovReason, setOvReason] = useState("");

  if (!ready) return <Loading />;
  const w = state.wines.find((x) => x.id === id);
  if (!w)
    return (
      <>
        <PageHeader title="Vino" back />
        <p className="p-6 text-center text-muted">
          Vino non trovato. <Link href="/vini" className="text-wine underline">Torna all&apos;elenco</Link>
        </p>
      </>
    );

  const r = computePrice(state.profile, { cost: w.cost, override: w.override, byTheGlass: w.byTheGlass });
  const ovN = parseEuro(ovPrice);

  return (
    <>
      <PageHeader title={`${w.name} ${w.vintage ?? "s.a."}`} back />
      <main className="space-y-4 p-4">
        <Card>
          <div className="text-sm text-muted">
            {w.producer} · {w.region || "—"} · {formatLabel(w.formatMl)} · {w.category}
          </div>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted">Prezzo in carta</div>
              <div className="text-4xl font-semibold tabular-nums">{r.price !== null ? eur(r.price) : "—"}</div>
              {r.glassPrice !== null && <div className="text-sm text-muted">Calice {eur(r.glassPrice)}</div>}
            </div>
            <div className="text-right text-sm">
              <div className="text-muted">Costo</div>
              <div className="font-semibold tabular-nums">{eur(w.cost)}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1">
            <Tag tone="wine">Fascia {describeBand(state.profile.bands, r.bandIndex)}</Tag>
            {r.overridden && <Tag tone="wine">Prezzo manuale</Tag>}
          </div>
          <button onClick={() => setWhy(!why)} className="mt-4 w-full rounded-xl bg-wine-soft py-2.5 font-semibold text-wine">
            {why ? "Nascondi spiegazione" : "Perché questo prezzo?"}
          </button>
          {why && (
            <div className="mt-4">
              <PriceExplain result={r} />
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">In carta</h2>
          <label className="flex items-center justify-between">
            <span>Visibile nella carta</span>
            <input type="checkbox" className="h-5 w-5 accent-wine" checked={w.visible} onChange={(e) => updateWine(w.id, { visible: e.target.checked })} />
          </label>
          <label className="flex items-center justify-between">
            <span>Servito al calice</span>
            <input type="checkbox" className="h-5 w-5 accent-wine" checked={w.byTheGlass} onChange={(e) => updateWine(w.id, { byTheGlass: e.target.checked })} />
          </label>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">Prezzo manuale</h2>
          {w.override ? (
            <>
              <p className="text-sm">
                Hai fissato <strong>{eur(w.override.price)}</strong>
                {w.override.reason && <> perché “{w.override.reason}”</>}. Il prezzo calcolato sarebbe{" "}
                {r.suggestedPrice !== null ? eur(r.suggestedPrice) : "non disponibile"}.
              </p>
              <button className={btnSecondary + " w-full"} onClick={() => updateWine(w.id, { override: null })}>
                Torna al prezzo calcolato
              </button>
            </>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (ovN > 0) {
                  updateWine(w.id, { override: { price: ovN, reason: ovReason.trim() } });
                  setOvPrice("");
                  setOvReason("");
                }
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <Field label="Prezzo (€)">
                  <input className={inputCls} inputMode="decimal" placeholder="0,00" value={ovPrice} onChange={(e) => setOvPrice(e.target.value)} />
                </Field>
                <Field label="Motivo">
                  <input className={inputCls} placeholder="es. promo" value={ovReason} onChange={(e) => setOvReason(e.target.value)} />
                </Field>
              </div>
              <button className={btnSecondary + " w-full"} disabled={!(ovN > 0)}>
                Fissa prezzo manuale
              </button>
            </form>
          )}
        </Card>

        <Card>
          <button className="flex w-full items-center justify-between font-semibold" onClick={() => setEditing(!editing)}>
            Modifica dati del vino <span>{editing ? "−" : "+"}</span>
          </button>
          {editing && (
            <div className="mt-4">
              <WineForm
                initial={w}
                submitLabel="Salva"
                onSubmit={(d) => {
                  updateWine(w.id, d);
                  setEditing(false);
                }}
              />
            </div>
          )}
        </Card>
      </main>
    </>
  );
}
