// Legge una foto o un PDF con Claude e restituisce righe strutturate da confermare.
// Solo per utenti con login: la chiave API resta sul server (variabile ANTHROPIC_API_KEY su Vercel).
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import {
  EXTRACTION_SCHEMA,
  type ExtractKind,
  type Extraction,
  IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  PROMPTS,
} from "@/lib/extraction";

export const maxDuration = 60;

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gzyrhhyixqbcqkcvqbni.supabase.co";
const SB_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_iVAR2a9l-CpYsep573HFMQ_d2S2DJfq";

const KINDS: ExtractKind[] = ["foto", "parete", "fattura_pdf", "ddt"];

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return fail(503, "Lettura AI non ancora attiva: manca la chiave ANTHROPIC_API_KEY su Vercel.");
  }

  // 1. Utente autenticato su Supabase
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail(401, "Login richiesto.");
  const { data: auth, error: authErr } = await createClient(SB_URL, SB_KEY).auth.getUser(token);
  if (authErr || !auth.user) return fail(401, "Sessione non valida: esci e rientra.");

  // 2. File e tipo di documento
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Richiesta non valida.");
  }
  const kind = form.get("kind") as ExtractKind;
  const file = form.get("file");
  if (!KINDS.includes(kind)) return fail(400, "Tipo di documento non valido.");
  if (!(file instanceof File)) return fail(400, "Manca il file.");
  if (file.size > MAX_UPLOAD_BYTES) return fail(413, "File troppo grande (massimo 4 MB).");

  const isPdf = file.type === "application/pdf";
  const isImage = (IMAGE_TYPES as readonly string[]).includes(file.type);
  if (!isPdf && !isImage) return fail(415, "Formato non supportato: usa una foto (JPG, PNG) o un PDF.");

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const source = isPdf
    ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data } } as const)
    : ({
        type: "image",
        source: { type: "base64", media_type: file.type as (typeof IMAGE_TYPES)[number], data },
      } as const);

  // 3. Estrazione con output strutturato
  const client = new Anthropic();
  try {
    const msg = await client.beta.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: EXTRACTION_SCHEMA } },
      messages: [{ role: "user", content: [source, { type: "text", text: PROMPTS[kind] }] }],
    });

    if (msg.stop_reason === "refusal") return fail(422, "Il documento non può essere letto automaticamente.");
    if (msg.stop_reason === "max_tokens") return fail(422, "Documento troppo lungo: prova a dividerlo.");
    const text = msg.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return fail(502, "Risposta vuota dal servizio AI.");

    const result = JSON.parse(text.text) as Extraction;
    return Response.json({ ...result, usage: { input: msg.usage.input_tokens, output: msg.usage.output_tokens } });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Troppe richieste, riprova tra poco.");
    if (e instanceof Anthropic.AuthenticationError) return fail(503, "Chiave ANTHROPIC_API_KEY non valida.");
    if (e instanceof Anthropic.APIError) return fail(502, `Servizio AI non disponibile (${e.status}).`);
    if (e instanceof SyntaxError) return fail(502, "Risposta AI non leggibile.");
    throw e;
  }
}
