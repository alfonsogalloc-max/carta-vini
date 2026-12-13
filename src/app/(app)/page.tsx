"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Loading, PageHeader, Tag } from "@/components/ui";
import { computePrice } from "@/lib/pricing";
import { unpublished, useStore } from "@/lib/store";

export default function Home() {
  const { state, ready, publishPrices, signOut, session } = useStore();
  const [publishing, setPublishing] = useState(false);
  if (!ready) return <Loading />;
  const toPublish = unpublished(state);

  const results = state.wines.map((w) => ({ w, r: computePrice(state.profile, { cost: w.cost, override: w.override }) }));
  const missing = results.filter((x) => x.r.price === null).length;
  const overrides = state.wines.filter((w) => w.override).length;
  const visible = state.wines.filter((w) => w.visible).length;

  return (
    <>
      <PageHeader
        title={state.theme.venueName}
        action={
          <button onClick={signOut} className="text-sm text-muted">
            Esci
          </button>
        }
      />
      <main className="space-y-4 p-4">
        {toPublish.length > 0 && (
          <Card className="space-y-3 border-wine/40">
            <div>
              <div className="font-semibold">{toPublish.length} prezzi da pubblicare</div>
              <p className="text-sm text-muted">
                Calcolati dalle regole ma non ancora in carta. I clienti vedono i prezzi solo dopo la pubblicazione.
              </p>
            </div>
            <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
              {toPublish.map(({ w, r }) => (
                <li key={w.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    {w.name} {w.vintage ?? "s.a."}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {w.publishedPrice != null && <span className="text-muted line-through">{w.publishedPrice.toLocaleString("it-IT")} € </span>}
                    <strong>{r.price?.toLocaleString("it-IT")} €</strong>
                  </span>
                </li>
              ))}
            </ul>
            <button
              className="w-full rounded-xl bg-wine py-3 font-semibold text-white disabled:opacity-50"
              disabled={publishing}
              onClick={async () => {
                setPublishing(true);
                await publishPrices();
                setPublishing(false);
              }}
            >
              {publishing ? "Pubblicazione…" : "Pubblica prezzi"}
            </button>
          </Card>
        )}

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
        <p className="text-center text-xs text-muted">Accesso come {session?.user.email}</p>
      </main>
    </>
  );
}
