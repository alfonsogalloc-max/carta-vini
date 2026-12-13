"use client";

import { useState } from "react";
import { CATEGORIES, FORMATS, type Category, type Wine } from "@/lib/types";
import { Field, inputCls, parseEuro } from "./ui";

export type WineDraft = Omit<Wine, "id" | "byTheGlass" | "visible" | "override">;

export function WineForm({
  initial,
  uncertain = [],
  submitLabel,
  onSubmit,
  extra,
}: {
  initial: WineDraft;
  uncertain?: string[];
  submitLabel: string;
  onSubmit: (d: WineDraft) => void;
  extra?: React.ReactNode;
}) {
  const [d, setD] = useState(initial);
  const [cost, setCost] = useState(initial.cost ? String(initial.cost).replace(".", ",") : "");
  const [vintage, setVintage] = useState(initial.vintage ? String(initial.vintage) : "");
  const costN = parseEuro(cost);
  const valid = d.producer.trim() && d.name.trim() && costN > 0;
  const warn = (k: string) => (uncertain.includes(k) ? " border-amber-400 bg-amber-50" : "");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSubmit({ ...d, cost: costN, vintage: vintage ? parseInt(vintage, 10) : null });
      }}
    >
      <Field label="Produttore">
        <input className={inputCls + warn("producer")} value={d.producer} onChange={(e) => setD({ ...d, producer: e.target.value })} />
      </Field>
      <Field label="Vino (etichetta)">
        <input className={inputCls + warn("name")} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Annata" hint="Vuoto = senza annata">
          <input
            className={inputCls + warn("vintage")}
            inputMode="numeric"
            value={vintage}
            onChange={(e) => setVintage(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
        </Field>
        <Field label="Formato">
          <select className={inputCls} value={d.formatMl} onChange={(e) => setD({ ...d, formatMl: Number(e.target.value) })}>
            {FORMATS.map((f) => (
              <option key={f.ml} value={f.ml}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Categoria">
          <select className={inputCls} value={d.category} onChange={(e) => setD({ ...d, category: e.target.value as Category })}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Regione">
          <input className={inputCls} value={d.region} onChange={(e) => setD({ ...d, region: e.target.value })} />
        </Field>
      </div>
      <Field label="Costo d'acquisto (€, IVA esclusa)">
        <input className={inputCls + warn("cost")} inputMode="decimal" placeholder="0,00" value={cost} onChange={(e) => setCost(e.target.value)} />
      </Field>
      <Field label="Fornitore" hint="Facoltativo">
        <input className={inputCls} value={d.supplier ?? ""} onChange={(e) => setD({ ...d, supplier: e.target.value || undefined })} />
      </Field>
      {extra}
      <button type="submit" disabled={!valid} className="w-full rounded-xl bg-wine px-4 py-3 font-semibold text-white disabled:opacity-40">
        {submitLabel}
      </button>
    </form>
  );
}
