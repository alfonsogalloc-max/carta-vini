"use client";

import { useState } from "react";
import { btnSecondary, Card, Loading, PageHeader, Tag } from "@/components/ui";
import { WineForm } from "@/components/wine-form";
import { computePrice, eur } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { SOURCE_LABEL } from "@/lib/types";

export default function PendingPage() {
  const { state, ready, confirmPending, discardPending } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  if (!ready) return <Loading />;

  return (
    <>
      <PageHeader title="Da confermare" />
      <main className="space-y-3 p-4">
        <p className="text-sm text-muted">
          Righe lette da foto e fatture. Controlla i campi evidenziati, poi conferma: solo allora entrano in carta.
        </p>
        {state.pending.length === 0 && <Card className="text-center text-muted">Niente da confermare.</Card>}
        {state.pending.map((p) => {
          const match = p.matchId ? state.wines.find((w) => w.id === p.matchId) : undefined;
          const preview = computePrice(state.profile, { cost: p.proposed.cost });
          return (
            <Card key={p.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Tag>{SOURCE_LABEL[p.source]}</Tag>
                <Tag tone={p.confidence >= 0.85 ? "wine" : "warn"}>Affidabilità {Math.round(p.confidence * 100)}%</Tag>
              </div>
              <div className="text-xs text-muted">{p.document}</div>
              <div className="rounded-lg bg-stone-50 p-2 font-mono text-xs">{p.rawText}</div>
              <div>
                <div className="font-semibold">
                  {p.proposed.producer || "Produttore da indicare"} · {p.proposed.name} {p.proposed.vintage ?? ""}
                </div>
                <div className="text-sm text-muted">
                  Costo {p.proposed.cost ? eur(p.proposed.cost) : "da indicare"}
                  {preview.price !== null && <> · prezzo calcolato {eur(preview.price)}</>}
                </div>
                {match && (
                  <p className="mt-1 text-sm text-wine">
                    Già in carta ({match.name} {match.vintage}): alla conferma si aggiorna solo il costo da {eur(match.cost)} a{" "}
                    {eur(p.proposed.cost)}.
                  </p>
                )}
              </div>
              {open === p.id ? (
                <WineForm
                  initial={p.proposed}
                  uncertain={p.uncertain as string[]}
                  submitLabel={match ? "Conferma e aggiorna costo" : "Conferma e aggiungi"}
                  onSubmit={(d) => {
                    confirmPending(p, d);
                    setOpen(null);
                  }}
                />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button className={btnSecondary} onClick={() => discardPending(p.id)}>
                    Scarta
                  </button>
                  <button className="rounded-xl bg-wine px-4 py-3 font-semibold text-white" onClick={() => setOpen(p.id)}>
                    Controlla
                  </button>
                </div>
              )}
            </Card>
          );
        })}
      </main>
    </>
  );
}
