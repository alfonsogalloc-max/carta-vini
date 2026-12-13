"use client";

import { useSearchParams } from "next/navigation";
import { use, useEffect, useState } from "react";
import { Loading } from "@/components/ui";
import { DEFAULT_THEME } from "@/lib/db";
import { eur } from "@/lib/pricing";
import { sb } from "@/lib/supabase";
import { CATEGORIES, formatLabel, type ListTheme } from "@/lib/types";

type Row = {
  venue_name: string;
  theme: Partial<ListTheme> | null;
  category: string;
  producer: string;
  wine: string;
  vintage: number | null;
  format_ml: number;
  region: string | null;
  price: number;
  glass_price: number | null;
};

export function PublicList({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const print = useSearchParams().get("stampa") === "1";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    sb()
      .rpc("public_wine_list", { p_slug: slug })
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        else setRows((data ?? []) as Row[]);
      });
  }, [slug]);

  useEffect(() => {
    if (rows && print) setTimeout(() => window.print(), 300);
  }, [rows, print]);

  if (err) return <p className="p-8 text-center text-muted">Carta non disponibile.</p>;
  if (!rows) return <Loading />;
  if (!rows.length) return <p className="p-8 text-center text-muted">Questa carta non è ancora stata pubblicata.</p>;

  const t: ListTheme = { ...DEFAULT_THEME, venueName: rows[0].venue_name, ...(rows[0].theme ?? {}) };
  const fontCls = t.font === "serif" ? "font-serif" : "font-sans";
  const cats = [...CATEGORIES, ...new Set(rows.map((r) => r.category).filter((c) => !(CATEGORIES as readonly string[]).includes(c)))];

  return (
    <div className="min-h-dvh bg-white">
      <div className="mx-auto max-w-xl px-5 pb-16 pt-10">
        <header className="mb-8 text-center" style={{ color: t.accent }}>
          <h1 className={`${fontCls} text-3xl font-semibold`}>{t.venueName}</h1>
          <p className="mt-1 text-sm uppercase tracking-[0.2em] text-muted">{t.subtitle}</p>
        </header>
        {cats.map((cat) => {
          const items = rows.filter((r) => r.category === cat);
          if (!items.length) return null;
          return (
            <section key={cat} className="mb-8 break-inside-avoid">
              <h2 className={`${fontCls} mb-3 border-b pb-1 text-xl font-semibold`} style={{ color: t.accent, borderColor: t.accent }}>
                {cat}
              </h2>
              <ul className="space-y-3">
                {items.map((r, i) => (
                  <li key={i} className="flex items-baseline gap-3 break-inside-avoid">
                    <div className="min-w-0 flex-1">
                      <div className={`${fontCls} font-medium`}>
                        {r.wine} <span className="text-muted">{r.vintage ?? "s.a."}</span>
                      </div>
                      <div className="text-sm text-muted">
                        {r.producer}
                        {r.region && ` · ${r.region}`}
                        {r.format_ml !== 750 && ` · ${formatLabel(r.format_ml)}`}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold">{eur(Number(r.price))}</div>
                      {t.showGlass && r.glass_price !== null && (
                        <div className="text-xs text-muted">calice {eur(Number(r.glass_price))}</div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <p className="mt-10 text-center text-xs text-muted">Prezzi in euro, IVA inclusa.</p>
      </div>
    </div>
  );
}
