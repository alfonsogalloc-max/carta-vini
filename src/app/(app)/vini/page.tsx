"use client";

import Link from "next/link";
import { useState } from "react";
import { inputCls, Loading, PageHeader, Tag } from "@/components/ui";
import { computePrice, eur } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { CATEGORIES, formatLabel } from "@/lib/types";

export default function WinesPage() {
  const { state, ready } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("Tutti");
  if (!ready) return <Loading />;

  const needle = q.trim().toLowerCase();
  const rows = state.wines
    .filter((w) => cat === "Tutti" || w.category === cat)
    .filter((w) => !needle || `${w.producer} ${w.name} ${w.vintage ?? ""} ${w.region}`.toLowerCase().includes(needle))
    .map((w) => ({ w, r: computePrice(state.profile, { cost: w.cost, override: w.override, byTheGlass: w.byTheGlass }) }));

  return (
    <>
      <PageHeader
        title="Vini e prezzi"
        action={
          <Link href="/carta" className="text-sm font-semibold text-wine">
            Vedi carta
          </Link>
        }
      />
      <main className="space-y-3 p-4">
        <input className={inputCls} placeholder="Cerca produttore, vino, annata…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {["Tutti", ...CATEGORIES].map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${cat === c ? "border-wine bg-wine text-white" : "border-line bg-white"}`}
            >
              {c}
            </button>
          ))}
        </div>

        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {rows.map(({ w, r }) => (
            <li key={w.id}>
              <Link href={`/vini/${w.id}`} className="flex items-center gap-3 p-3 active:bg-stone-50">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    {w.name} {w.vintage ?? "s.a."}
                  </div>
                  <div className="truncate text-sm text-muted">
                    {w.producer} · {formatLabel(w.formatMl)}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {w.override && <Tag tone="wine">Manuale</Tag>}
                    {w.byTheGlass && <Tag>Al calice</Tag>}
                    {!w.visible && <Tag>Nascosto</Tag>}
                    {r.warnings.length > 0 && <Tag tone="warn">Da completare</Tag>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-semibold tabular-nums">{r.price !== null ? eur(r.price) : "—"}</div>
                  <div className="text-xs text-muted tabular-nums">costo {eur(w.cost)}</div>
                </div>
              </Link>
            </li>
          ))}
          {rows.length === 0 && <li className="p-6 text-center text-muted">Nessun vino trovato.</li>}
        </ul>
      </main>
    </>
  );
}
