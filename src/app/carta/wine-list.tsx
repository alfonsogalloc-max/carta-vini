"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/ui";
import { computePrice, eur } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { CATEGORIES, formatLabel, type Wine } from "@/lib/types";

export function WineList() {
  const { state, ready } = useStore();
  const print = useSearchParams().get("stampa") === "1";

  useEffect(() => {
    if (ready && print) setTimeout(() => window.print(), 300);
  }, [ready, print]);

  if (!ready) return <Loading />;
  const t = state.theme;
  const fontCls = t.font === "serif" ? "font-serif" : "font-sans";

  const priced = state.wines
    .filter((w) => w.visible)
    .map((w) => ({ w, r: computePrice(state.profile, { cost: w.cost, override: w.override, byTheGlass: w.byTheGlass }) }))
    .filter((x) => x.r.price !== null);

  // raggruppa per categoria, poi per produttore + etichetta (le verticali stanno insieme)
  const sortKey = (w: Wine) => `${w.region} ${w.producer} ${w.name} ${String(w.formatMl).padStart(5, "0")} ${9999 - (w.vintage ?? 0)}`;

  return (
    <div className="min-h-dvh bg-white">
      <div className="mx-auto max-w-xl px-5 pb-16 pt-10">
        <header className="mb-8 text-center" style={{ color: t.accent }}>
          <h1 className={`${fontCls} text-3xl font-semibold`}>{t.venueName}</h1>
          <p className="mt-1 text-sm uppercase tracking-[0.2em] text-muted">{t.subtitle}</p>
        </header>

        {CATEGORIES.map((cat) => {
          const items = priced.filter((x) => x.w.category === cat).sort((a, b) => sortKey(a.w).localeCompare(sortKey(b.w)));
          if (!items.length) return null;
          return (
            <section key={cat} className="mb-8 break-inside-avoid">
              <h2
                className={`${fontCls} mb-3 border-b pb-1 text-xl font-semibold`}
                style={{ color: t.accent, borderColor: t.accent }}
              >
                {cat}
              </h2>
              <ul className="space-y-3">
                {items.map(({ w, r }) => (
                  <li key={w.id} className="flex items-baseline gap-3 break-inside-avoid">
                    <div className="min-w-0 flex-1">
                      <div className={`${fontCls} font-medium`}>
                        {w.name} <span className="text-muted">{w.vintage ?? "s.a."}</span>
                      </div>
                      <div className="text-sm text-muted">
                        {w.producer}
                        {w.region && ` · ${w.region}`}
                        {w.formatMl !== 750 && ` · ${formatLabel(w.formatMl)}`}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold">{eur(r.price as number)}</div>
                      {t.showGlass && r.glassPrice !== null && <div className="text-xs text-muted">calice {eur(r.glassPrice)}</div>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <p className="mt-10 text-center text-xs text-muted">Anteprima con i prezzi calcolati: i clienti vedono solo quelli pubblicati.</p>
        <div className="no-print mt-6 flex justify-center gap-4 text-sm">
          <Link href="/personalizza" className="font-semibold" style={{ color: t.accent }}>
            ‹ Torna alla gestione
          </Link>
          <button onClick={() => window.print()} className="font-semibold" style={{ color: t.accent }}>
            Stampa / PDF
          </button>
        </div>
      </div>
    </div>
  );
}
