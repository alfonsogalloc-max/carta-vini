"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, PageHeader } from "@/components/ui";
import { WineForm, type WineDraft } from "@/components/wine-form";
import { extractWithAI, shrinkImage } from "@/lib/ai-client";
import { sha256Bytes } from "@/lib/db";
import type { ExtractKind } from "@/lib/extraction";
import { parseFatturaPA } from "@/lib/fattura-xml";
import { fromExtraction, fromInvoice } from "@/lib/incoming";
import { useStore } from "@/lib/store";

const EMPTY: WineDraft = { producer: "", name: "", vintage: null, formatMl: 750, category: "Rossi", region: "", cost: 0 };

type Mode = "foto" | "documento" | "manuale";
type Msg = { ok: boolean; text: string } | null;

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="grid gap-1 rounded-xl bg-stone-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(([v, l]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-lg py-2 text-sm font-semibold ${value === v ? "bg-white shadow-sm" : "text-muted"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export default function AddPage() {
  const router = useRouter();
  const { addWine, importDocument } = useStore();
  const [mode, setMode] = useState<Mode>("foto");
  const [photoKind, setPhotoKind] = useState<"foto" | "parete">("foto");
  const [docKind, setDocKind] = useState<"fattura" | "ddt">("fattura");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [manual, setManual] = useState(false);

  const done = (added: number, duplicate: boolean, what: string) => {
    if (duplicate) setMsg({ ok: false, text: `${what}: già caricato in precedenza.` });
    else if (!added) setMsg({ ok: false, text: `${what}: nessun vino trovato. Puoi inserirlo a mano.` });
    else setMsg({ ok: true, text: `${added} ${added === 1 ? "riga letta" : "righe lette"}: controllale in "Da confermare".` });
  };

  async function readWithAI(kind: ExtractKind, file: File, what: string) {
    setMsg(null);
    setBusy(kind === "foto" || kind === "parete" ? "Sto leggendo la foto…" : "Sto leggendo il documento…");
    try {
      const hash = await sha256Bytes(await file.arrayBuffer());
      const isImage = file.type.startsWith("image/");
      const blob = isImage ? await shrinkImage(file) : file;
      const ex = await extractWithAI(kind, blob, isImage ? "foto.jpg" : file.name);
      const res = await importDocument(fromExtraction(kind, ex, hash));
      done(res.added, res.duplicate, what);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function onDocument(file: File) {
    setMsg(null);
    const name = file.name.toLowerCase();
    if (name.endsWith(".p7m")) {
      setMsg({ ok: false, text: "Le fatture firmate (.p7m) non sono ancora supportate: scarica la versione .xml dal cassetto fiscale." });
      return;
    }
    if (name.endsWith(".xml")) {
      try {
        const xml = await file.text();
        const inv = parseFatturaPA(xml);
        setBusy("Sto leggendo la fattura…");
        const res = await importDocument(fromInvoice(inv, await sha256Bytes(new TextEncoder().encode(xml).buffer as ArrayBuffer)));
        done(res.added, res.duplicate, `Fattura n. ${inv.number}`);
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      } finally {
        setBusy(null);
      }
      return;
    }
    await readWithAI(docKind === "ddt" ? "ddt" : "fattura_pdf", file, docKind === "ddt" ? "DDT" : "Fattura");
  }

  const saveManual = async (d: WineDraft) => {
    const id = await addWine({ ...d, byTheGlass: false, visible: true, override: null });
    if (id) router.push(`/vini/${id}`);
  };

  const status = (
    <>
      {busy && (
        <p className="flex items-center justify-center gap-2 rounded-xl bg-wine-soft p-3 text-sm text-wine">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-wine border-t-transparent" />
          {busy}
        </p>
      )}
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
    </>
  );

  return (
    <>
      <PageHeader title="Aggiungi vino" />
      <main className="space-y-4 p-4">
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m);
            setMsg(null);
          }}
          options={[
            ["foto", "Foto"],
            ["documento", "Fattura / DDT"],
            ["manuale", "A mano"],
          ]}
        />

        {mode === "foto" && (
          <Card className="space-y-3">
            <Segmented
              value={photoKind}
              onChange={setPhotoKind}
              options={[
                ["foto", "Una bottiglia"],
                ["parete", "Parete o scaffale"],
              ]}
            />
            <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line bg-stone-50 text-center">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.url} alt="Foto da leggere" className="h-full w-full object-contain" />
              ) : (
                <>
                  <span className="text-4xl">📷</span>
                  <span className="mt-2 font-semibold">{photoKind === "foto" ? "Fotografa l'etichetta" : "Fotografa lo scaffale"}</span>
                  <span className="px-4 text-sm text-muted">Con buona luce e l&apos;etichetta dritta si legge meglio</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPhoto({ file: f, url: URL.createObjectURL(f) });
                    setMsg(null);
                  }
                  e.target.value = "";
                }}
              />
            </label>
            {photo && (
              <button
                className="w-full rounded-xl bg-wine py-3 font-semibold text-white disabled:opacity-50"
                disabled={!!busy}
                onClick={() => readWithAI(photoKind, photo.file, "Foto")}
              >
                Leggi con l&apos;AI
              </button>
            )}
            {status}
            <p className="text-xs text-muted">L&apos;AI propone, tu confermi: nulla entra in carta senza il tuo ok in &quot;Da confermare&quot;.</p>
            <button className="text-sm font-semibold text-wine" onClick={() => setManual(!manual)}>
              {manual ? "Nascondi il modulo" : "Oppure inserisci i dati a mano"}
            </button>
            {manual && <WineForm initial={EMPTY} submitLabel="Aggiungi alla carta" onSubmit={saveManual} />}
          </Card>
        )}

        {mode === "documento" && (
          <Card className="space-y-3">
            <Segmented
              value={docKind}
              onChange={setDocKind}
              options={[
                ["fattura", "Fattura"],
                ["ddt", "DDT"],
              ]}
            />
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-stone-50 p-8 text-center">
              <span className="text-4xl">🧾</span>
              <span className="mt-2 font-semibold">Carica {docKind === "ddt" ? "il DDT" : "la fattura"}</span>
              <span className="text-sm text-muted">
                {docKind === "fattura" ? "XML elettronico (lettura esatta) oppure PDF o foto (lettura AI)" : "PDF o foto del documento di trasporto"}
              </span>
              <input
                type="file"
                accept={docKind === "fattura" ? ".xml,.p7m,application/xml,text/xml,application/pdf,image/*" : "application/pdf,image/*"}
                className="hidden"
                disabled={!!busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onDocument(f);
                  e.target.value = "";
                }}
              />
            </label>
            {status}
          </Card>
        )}

        {mode === "manuale" && (
          <Card>
            <WineForm initial={EMPTY} submitLabel="Aggiungi alla carta" onSubmit={saveManual} />
          </Card>
        )}
      </main>
    </>
  );
}
