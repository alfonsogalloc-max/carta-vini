"use client";

import { useEffect, useState, type ReactNode } from "react";
import { slugify } from "@/lib/db";
import { useStore } from "@/lib/store";
import { sb } from "@/lib/supabase";
import { btnPrimary, Card, Field, inputCls, Loading } from "./ui";

/** Errore restituito da Supabase nel link di accesso (es. link scaduto o già usato). */
function linkError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  const code = params.get("error_code");
  const desc = params.get("error_description");
  if (!code && !desc && !params.get("error")) return null;
  if (code === "otp_expired")
    return "Il link di accesso è scaduto o è già stato usato. Chiedine uno nuovo e aprilo subito, dallo stesso browser.";
  return "Accesso non riuscito: " + (desc ?? code ?? "errore sconosciuto") + ". Chiedi un nuovo link.";
}

function Login() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(linkError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Toglie l'errore dall'indirizzo, così non ricompare ricaricando la pagina.
    if (linkError()) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-6">
      <h1 className="font-serif text-3xl font-semibold text-wine">Carta Vini</h1>
      <p className="mt-1 text-muted">Prezzi spiegabili e carta dei vini per il tuo locale.</p>
      <Card className="mt-8 space-y-4">
        {sent ? (
          <>
            <h2 className="text-lg font-semibold">Controlla la posta</h2>
            <p className="text-sm">
              Abbiamo mandato un link di accesso a <strong>{email}</strong>. Aprilo da questo dispositivo per entrare.
            </p>
            <button className="text-sm font-semibold text-wine" onClick={() => setSent(false)}>
              Usa un altro indirizzo
            </button>
          </>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              const { error } = await sb().auth.signInWithOtp({
                email: email.trim(),
                options: { emailRedirectTo: window.location.origin },
              });
              setBusy(false);
              if (error)
                setErr(
                  error.status === 429
                    ? "Troppe richieste di accesso in poco tempo. Aspetta qualche minuto e riprova."
                    : error.message,
                );
              else setSent(true);
            }}
          >
            <Field label="Email" hint="Ti mandiamo un link per entrare, senza password.">
              <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {err && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{err}</p>}
            <button className={btnPrimary + " w-full"} disabled={busy}>
              {busy ? "Invio…" : "Ricevi il link di accesso"}
            </button>
          </form>
        )}
      </Card>
    </main>
  );
}

function Onboarding() {
  const { createTenant, signOut, session } = useStore();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [samples, setSamples] = useState(true);
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const finalSlug = slugTouched ? slug : slugify(name);

  useEffect(() => {
    if (finalSlug.length < 3) return;
    const t = setTimeout(async () => {
      const { data } = await sb().rpc("slug_available", { p_slug: finalSlug });
      setAvailable(data === true);
    }, 400);
    return () => clearTimeout(t);
  }, [finalSlug]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-6">
      <h1 className="font-serif text-3xl font-semibold text-wine">Il tuo locale</h1>
      <p className="mt-1 text-muted">Ultimo passo: dai un nome al locale e all&apos;indirizzo della carta.</p>
      <Card className="mt-8">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            await createTenant(name.trim(), finalSlug, samples);
            setBusy(false);
          }}
        >
          <Field label="Nome del locale">
            <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field
            label="Indirizzo della carta"
            hint={
              finalSlug.length >= 3
                ? available === false
                  ? "Già in uso, scegline un altro."
                  : `La carta sarà su …/c/${finalSlug}`
                : "Almeno 3 caratteri: lettere, numeri e trattini"
            }
          >
            <input
              className={inputCls}
              value={finalSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
            />
          </Field>
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm">Carica 12 vini di esempio per provare (potrai cancellarli)</span>
            <input type="checkbox" className="h-5 w-5 accent-wine" checked={samples} onChange={(e) => setSamples(e.target.checked)} />
          </label>
          <button className={btnPrimary + " w-full"} disabled={busy || !name.trim() || finalSlug.length < 3 || available === false}>
            {busy ? "Creazione…" : "Crea il locale"}
          </button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-muted">
        Accesso come {session?.user.email} ·{" "}
        <button className="font-semibold text-wine" onClick={signOut}>
          Esci
        </button>
      </p>
    </main>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { phase, error, clearError, saving } = useStore();
  return (
    <>
      {error && (
        <div className="fixed inset-x-0 top-0 z-50 mx-auto max-w-xl p-3 no-print">
          <div className="flex items-start gap-3 rounded-xl bg-red-700 p-3 text-sm text-white shadow-lg">
            <span className="flex-1">{error}</span>
            <button onClick={clearError} aria-label="Chiudi">
              ✕
            </button>
          </div>
        </div>
      )}
      {saving && (
        <div className="fixed right-3 top-3 z-40 rounded-full bg-white/90 px-3 py-1 text-xs text-muted shadow no-print">Salvataggio…</div>
      )}
      {phase === "loading" ? <Loading /> : phase === "signed-out" ? <Login /> : phase === "no-tenant" ? <Onboarding /> : children}
    </>
  );
}
