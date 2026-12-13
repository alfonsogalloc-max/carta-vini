import { eur, type PriceResult } from "@/lib/pricing";

export function PriceExplain({ result }: { result: PriceResult }) {
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {result.steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-wine-soft text-[11px] font-bold text-wine">
              {i + 1}
            </span>
            <div className="flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{s.label}</span>
                {s.value !== null && <span className="text-sm font-semibold tabular-nums">{eur(s.value)}</span>}
              </div>
              <p className="text-xs text-muted">{s.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      {result.margin !== null && (
        <p className="rounded-xl bg-stone-50 p-3 text-sm">
          Margine per bottiglia <strong>{eur(result.margin)}</strong> (prezzo senza IVA meno costo)
          {result.effectiveMultiplier !== null && <> · prezzo in carta = costo × {result.effectiveMultiplier.toLocaleString("it-IT")}</>}
        </p>
      )}
      {result.warnings.map((w, i) => (
        <p key={i} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {w}
        </p>
      ))}
    </div>
  );
}
