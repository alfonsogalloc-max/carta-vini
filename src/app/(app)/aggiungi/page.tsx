"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, PageHeader } from "@/components/ui";
import { WineForm, type WineDraft } from "@/components/wine-form";
import { parseFatturaPA } from "@/lib/fattura-xml";
import { useStore } from "@/lib/store";
import type { PendingItem } from "@/lib/types";

const EMPTY: WineDraft = { producer: "", name: "", vintage: null, formatMl: 750, category: "Rossi", region: "", cost: 0 };

type Mode = "foto" | "fattura" | "manuale";

export default function AddPage() {
  const router = useRouter();
  const { addWine, update } = useStore();
  const [mode, setMode] = useState<Mode>("foto");
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onInvoice(file: File) {
    setMsg(null);
    try {
      if (!file.name.toLowerCase().endsWith(".xml")) {
        setMsg({ ok: false, text: "Per ora si leggono le fatture XML. PDF e DDT arrivano con l'AI." });
        return;
      }
      const inv = parseFatturaPA(await file.text());
      const items: PendingItem[] = inv.lines
        .filter((l) => l.description && (l.unitPrice ?? 0) > 0)
        .map((l, i) => ({
          id: `x${Date.now()}${i}`,
          source: "fattura_xml",
          document: `Fattura n. ${inv.number} del ${inv.date} · ${inv.supplier}`,
          rawText: `${l.description} — ${l.quantity ?? "?"} pz × ${l.unitPrice} €`,
          proposed: { ...EMPTY, name: l.description, cost: l.unitPrice ?? 0, supplier: inv.supplier },
          confidence: 0.5,
          uncertain: ["producer", "name", "vintage"],
        }));
      update((s) => ({ ...s, pending: [...items, ...s.pending] }));
      setMsg({ ok: true, text: `Lette ${items.length} righe dalla fattura n. ${inv.number}. Le trovi in "Da confermare".` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  return (
    <>
      <PageHeader title="Aggiungi vino" />
      <main className="space-y-4 p-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
          {(
            [
              ["foto", "Foto"],
              ["fattura", "Fattura"],
              ["manuale", "A mano"],
            ] as [Mode, string][]
          ).map(([m, l]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-lg py-2 text-sm font-semibold ${mode === m ? "bg-white shadow-sm" : "text-muted"}`}
            >
              {l}
            </button>
          ))}
        </div>

        {mode === "foto" && (
          <Card className="space-y-3">
            <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line bg-stone-50 text-center">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="Foto della bottiglia" className="h-full w-full object-contain" />
              ) : (
                <>
                  <span className="text-4xl">📷</span>
                  <span className="mt-2 font-semibold">Scatta o carica la foto dell&apos;etichetta</span>
                  <span className="text-sm text-muted">Una bottiglia, oppure una parete di vini</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setPhoto(URL.createObjectURL(f));
                }}
              />
            </label>
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Il riconoscimento automatico dell&apos;etichetta non è ancora collegato: arriva quando attiviamo il server e
              l&apos;AI. Intanto puoi completare i dati qui sotto.
            </p>
            {photo && (
              <WineForm
                initial={EMPTY}
                submitLabel="Aggiungi alla carta"
                onSubmit={(d) => router.push(`/vini/${addWine({ ...d, byTheGlass: false, visible: true, override: null })}`)}
              />
            )}
          </Card>
        )}

        {mode === "fattura" && (
          <Card className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-stone-50 p-8 text-center">
              <span className="text-4xl">🧾</span>
              <span className="mt-2 font-semibold">Carica la fattura elettronica (.xml)</span>
              <span className="text-sm text-muted">Le righe vanno in &quot;Da confermare&quot;: nulla entra in carta senza il tuo ok</span>
              <input
                type="file"
                accept=".xml,application/xml,text/xml,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onInvoice(f);
                  e.target.value = "";
                }}
              />
            </label>
            {msg && (
              <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-green-50 text-green-900" : "bg-amber-50 text-amber-900"}`}>
                {msg.text}{" "}
                {msg.ok && (
                  <button className="font-semibold underline" onClick={() => router.push("/da-confermare")}>
                    Apri
                  </button>
                )}
              </p>
            )}
          </Card>
        )}

        {mode === "manuale" && (
          <Card>
            <WineForm
              initial={EMPTY}
              submitLabel="Aggiungi alla carta"
              onSubmit={(d) => router.push(`/vini/${addWine({ ...d, byTheGlass: false, visible: true, override: null })}`)}
            />
          </Card>
        )}
      </main>
    </>
  );
}
