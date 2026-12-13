import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Indirizzo del progetto e chiave "publishable": sono pensati per stare nel browser,
// la sicurezza dei dati è garantita dalle policy RLS del database.
// Le variabili d'ambiente (es. impostate dall'integrazione Vercel ↔ Supabase) hanno la precedenza.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gzyrhhyixqbcqkcvqbni.supabase.co";
const KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_iVAR2a9l-CpYsep573HFMQ_d2S2DJfq";

let client: SupabaseClient | null = null;

/** Client Supabase per il browser (sessione salvata nel dispositivo). */
export function sb(): SupabaseClient {
  if (!client) {
    client = createClient(URL, KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
    });
  }
  return client;
}
