"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { btnPrimary, btnSecondary, Card, Field, inputCls, Loading, PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { ListTheme } from "@/lib/types";

const SWATCHES = ["#7a1f2b", "#1f3a5f", "#2f4f3a", "#3b3b3b", "#8a5a1e"];

export default function ThemePage() {
  const { state, ready, update } = useStore();
  const [qr, setQr] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    const u = `${window.location.origin}/carta`;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- l'URL è noto solo nel browser
    setUrl(u);
    QRCode.toDataURL(u, { margin: 1, width: 480, color: { dark: state.theme.accent } }).then(setQr);
  }, [state.theme.accent]);

  if (!ready) return <Loading />;
  const t = state.theme;
  const set = (patch: Partial<ListTheme>) => update((s) => ({ ...s, theme: { ...s.theme, ...patch } }));

  return (
    <>
      <PageHeader title="Carta e QR" />
      <main className="space-y-4 p-4">
        <Card className="space-y-3">
          <h2 className="font-semibold">Aspetto della carta</h2>
          <Field label="Nome del locale">
            <input className={inputCls} value={t.venueName} onChange={(e) => set({ venueName: e.target.value })} />
          </Field>
          <Field label="Sottotitolo">
            <input className={inputCls} value={t.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
          </Field>
          <div>
            <span className="mb-1 block text-sm font-medium">Colore</span>
            <div className="flex items-center gap-2">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  aria-label={`Colore ${c}`}
                  onClick={() => set({ accent: c })}
                  className={`h-9 w-9 rounded-full border-2 ${t.accent === c ? "border-foreground" : "border-white"}`}
                  style={{ background: c }}
                />
              ))}
              <input type="color" value={t.accent} onChange={(e) => set({ accent: e.target.value })} className="h-9 w-12 rounded" />
            </div>
          </div>
          <Field label="Carattere">
            <select className={inputCls} value={t.font} onChange={(e) => set({ font: e.target.value as ListTheme["font"] })}>
              <option value="serif">Classico (serif)</option>
              <option value="sans">Moderno (sans)</option>
            </select>
          </Field>
          <label className="flex items-center justify-between">
            <span>Mostra i prezzi al calice</span>
            <input type="checkbox" className="h-5 w-5 accent-wine" checked={t.showGlass} onChange={(e) => set({ showGlass: e.target.checked })} />
          </label>
          <p className="text-xs text-muted">Logo, ordine delle categorie e verticali personalizzate arrivano nei prossimi passi.</p>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Link href="/carta" className={btnPrimary}>
            Apri la carta
          </Link>
          <Link href="/carta?stampa=1" className={btnSecondary}>
            Scarica PDF
          </Link>
        </div>

        <Card className="space-y-3 text-center">
          <h2 className="font-semibold">QR per i tavoli</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr && <img src={qr} alt="QR della carta" className="mx-auto w-48" />}
          <p className="break-all text-xs text-muted">{url}</p>
          {qr && (
            <a href={qr} download="qr-carta-vini.png" className={btnSecondary + " w-full"}>
              Scarica QR
            </a>
          )}
          <p className="text-xs text-muted">
            In questa versione di prova la carta si apre solo su questo dispositivo. Con il server attivo il QR punterà
            all&apos;indirizzo pubblico del locale e non cambierà più.
          </p>
        </Card>
      </main>
    </>
  );
}
