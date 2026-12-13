"use client";

import Link from "next/link";
import { Card, Loading, PageHeader, Tag } from "@/components/ui";
import { computePrice } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export default function Home() {
  const { state, ready } = useStore();
  if (!ready) return <Loading />;

  const results = state.wines.map((w) => ({ w, r: computePrice(state.profile, { cost: w.cost, override: w.override }) }));
  const missing = results.filter((x) => x.r.price === null).length;
  const overrides = state.wines.filter((w) => w.override).length;
  const visible = state.wines.filter((w) => w.visible).length;

  return (
    <>
      <PageHeader title={state.theme.venueName} />
      <main className="space-y-4 p-4">
        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          Versione di prova: i vini sono dati di esempio inventati e restano salvati solo in questo browser.
        </p>

        <div className="grid grid-cols-3 gap-3">
          <Link href="/aggiungi" className="rounded-2xl bg-wine p-4 text-white">
            <div className="text-2xl">📷</div>
            <div className="mt-2 text-sm font-semibold leading-tight">Aggiungi vino</div>
          </Link>
          <Link href="/vini" className="rounded-2xl border border-line bg-white p-4">
            <div className="text-2xl">€</div>
            <div className="mt-2 text-sm font-semibold leading-tight">Rivedi prezzi</div>
          </Link>
          <Link href="/personalizza" className="rounded-2xl border border-line bg-white p-4">
            <div className="text-2xl">📜</div>
            <div className="mt-2 text-sm font-semibold leading-tight">Carta e QR</div>
          </Link>
        </div>

        {state.pending.length > 0 && (
          <Link href="/da-confermare" className="block">
            <Card className="flex items-center justify-between border-wine/30 bg-wine-soft">
              <div>
                <div className="font-semibold text-wine">{state.pending.length} righe da confermare</div>
                <div className="text-sm text-muted">Estratte da foto e fatture, in attesa del tuo ok</div>
              </div>
              <span className="text-2xl text-wine">›</span>
            </Card>
          </Link>
        )}

        <Card>
          <h2 className="mb-3 font-semibold">La tua carta</h2>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div>
              <dt className="text-xs text-muted">Vini in carta</dt>
              <dd className="text-2xl font-semibold">{visible}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Prezzi manuali</dt>
              <dd className="text-2xl font-semibold">{overrides}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Senza prezzo</dt>
              <dd className={`text-2xl font-semibold ${missing ? "text-amber-700" : ""}`}>{missing}</dd>
            </div>
          </dl>
          {missing > 0 && (
            <p className="mt-3 text-sm text-amber-900">
              {missing} {missing === 1 ? "vino cade" : "vini cadono"} in una fascia senza moltiplicatore.{" "}
              <Link href="/prezzi" className="font-semibold underline">
                Completa le fasce
              </Link>
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-2 font-semibold">Regole di prezzo attive</h2>
          <div className="flex flex-wrap gap-2">
            <Tag tone="wine">{state.profile.bands.length} fasce di costo</Tag>
            <Tag>{state.profile.multiplierIncludesVat ? "IVA già nel moltiplicatore" : `+ IVA ${state.profile.vatRate * 100}%`}</Tag>
            <Tag>{state.profile.roundingStep ? `Arrotondamento ${state.profile.roundingStep.toLocaleString("it-IT")} €` : "Nessun arrotondamento"}</Tag>
            <Tag>Calice = bottiglia ÷ {state.profile.glassesPerBottle}</Tag>
          </div>
          <Link href="/prezzi" className="mt-3 inline-block text-sm font-semibold text-wine">
            Modifica le regole ›
          </Link>
        </Card>
      </main>
    </>
  );
}
